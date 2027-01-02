// Profil > Espace créateur sur le site (Arnaud, 1er déc. 2026 : « exactement la même chose que sur l'application »).
// Même contenu que l'écran Espace créateur de l'appli : mes profils, chiffres, événements à venir et passés,
// gérants, réseaux. Choix d'Arnaud (1A 2A 3A) : la page publique et les QR sont grisés « Bientôt » ;
// les messages : seulement le nombre de non lus, à lire dans l'appli, sans lien vers l'appli.
// Toutes les règles sont dans la base (fonctions mes_createurs, equipe_createur, inviter_gerant…).
import { tr } from "./langue.js";
import { CATEGORIES, COLONNES, svgIcone, depuisLigne, pastilleDate, lireLieux } from "./lokal.js";
import { sb, etatMien, emailValide } from "./compte.js";
import { $, occupe } from "./connexion.js";
import {
  MAX_GERANTS, lireStats, statsDe, lireProfils, trierCreateur, totaux, texteStatut, texteMembre, nbGerants, pourcentage,
  messageInvitation, messageReponse, messageDemande, communeReconnue, verifierProfil, nbNonLus, texteNonLus,
  CHAMPS_CARTE, MAX_BOISSONS, versCarte, resumeCarte, categoriesDe, lirePrixBoisson, prixChamp, prixTexte, ajouterBoisson, verifierCarte,
  choixCarte, TEXTES_CHOIX_CARTE, messageErreurCarte,
} from "./createur-lib.js";
import { squelettes } from "./squelette.js";
import { liste } from "./liste.js";

let compte = null;
let aujourdhui = "";
let profils = [];
let choisi = null;
let lieux = null;
const chargerLieux = () => (lieux ??= fetch("/assets/carte/lieux-be.json").then((r) => r.json()).then(lireLieux));

// Petit outil pour fabriquer l'écran : jamais de HTML venant de la base (textContent seulement).
// Interrupteur Lokal (K1, Arnaud 21 déc. 2026) : se place juste après la case, qui reste la vraie commande (cachée, au clavier aussi).
const interrupteur = () => h("span", { class: "inter", "aria-hidden": "true" }, h("i"));

function h(tag, attrs = {}, ...enfants) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "texte") n.textContent = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const e of enfants.flat()) if (e != null && e !== false) n.append(e);
  return n;
}

let tToast;
function toast(texte) {
  const t = $("#toast");
  t.textContent = texte;
  t.hidden = false;
  clearTimeout(tToast);
  tToast = setTimeout(() => (t.hidden = true), 4500);
}
const MESSAGE_ERREUR = tr("Ça n'a pas marché. Réessaie dans un instant.");
const messageErreur = (e) => (/network|fetch|Failed/i.test(String(e?.message ?? "")) ? tr("Pas de connexion. Vérifie ton internet et réessaie.") : MESSAGE_ERREUR);

const corps = () => $("#cr-corps");
const titre2 = (texte) => h("h3", { class: "cr-titre", texte });
const note = (texte) => h("p", { class: "note-f", texte });
const bientot = (texte) => h("button", { class: "btn sec petit bientot", type: "button", disabled: true, "aria-disabled": "true", title: tr("Bientôt") }, texte, h("span", { class: "etat", texte: tr("Bientôt") }));

export async function chargerCreateur(c, jour) {
  compte = c;
  aujourdhui = jour;
  $("#createur").hidden = false;
  corps().replaceChildren(squelettes(3));
  try {
    const [r1, r2] = await Promise.all([sb().rpc("mes_createurs"), sb().rpc("mes_invitations_gerant")]);
    if (r1.error) throw r1.error;
    profils = lireProfils(r1.data);
    afficherInvitations(r2.error ? [] : r2.data ?? []);
    if (!profils.some((p) => p.id === choisi)) choisi = profils[0]?.id ?? null;
    if (!profils.length) return afficherIntro();
    await afficherProfil();
  } catch {
    corps().replaceChildren(h("p", { class: "vide", texte: tr("L'espace créateur n'a pas pu être chargé. Réessaie dans un moment.") }));
  }
}

// Invitations à gérer le profil de quelqu'un d'autre : Accepter ou Refuser.
function afficherInvitations(liste) {
  $("#cr-invitations").replaceChildren(
    ...liste.map((i) =>
      h("div", { class: "cr-invitation" },
        h("b", { texte: tr("On t'invite à gérer « {1} »", [i.nom]) }),
        note(tr("Tu pourras publier, modifier et répondre aux messages au nom de ce profil.")),
        h("div", { class: "cr-boutons" },
          h("button", { class: "btn petit", type: "button", texte: tr("Accepter"), onclick: (ev) => repondre(ev.currentTarget, i.id, true) }),
          h("button", { class: "btn sec petit", type: "button", texte: tr("Refuser"), onclick: (ev) => repondre(ev.currentTarget, i.id, false) }))),
    ),
  );
}

async function repondre(bouton, ligne, accepter) {
  await occupe(bouton, async () => {
    try {
      const { data, error } = await sb().rpc("repondre_gerant", { ligne, accepter });
      if (error) throw error;
      toast(messageReponse(String(data)));
      await chargerCreateur(compte, aujourdhui);
    } catch (e) {
      toast(messageErreur(e));
    }
  });
}

// Pas encore de profil : l'explication de l'appli et « Créer mon profil ».
function afficherIntro() {
  corps().replaceChildren(
    h("p", { class: "cr-intro", texte: tr("Un profil par comité, club ou café que tu représentes. Tes événements sont publiés à son nom, avec ses chiffres (vues, « J'y vais », personnes venues), un QR code pour ta porte, jusqu'à 3 gérants et des abonnés prévenus à chaque nouvel événement.") }),
    h("div", {}, h("button", { class: "btn", type: "button", texte: tr("Créer mon profil"), onclick: afficherNouveau })),
  );
}

// Nouveau profil : nom, commune, téléphone facultatif, astuces par e-mail. Nom déjà pris dans la commune : demander l'accès.
function afficherNouveau() {
  const form = h("form", { class: "champs cr-nouveau", novalidate: true },
    h("p", { class: "kicker", texte: tr("un comité de plus…") }),
    h("h3", { class: "cr-titre", texte: tr("Nouveau profil"), tabindex: "-1" }),
    note(tr("Un profil par comité, club ou café que tu représentes. Tu passes de l'un à l'autre en haut de l'espace créateur.")),
    h("label", { class: "f" }, h("span", { texte: tr("Nom du comité ou du lieu") }), h("input", { class: "champ", name: "nom", maxlength: "50", placeholder: tr("Ex. : Club de pétanque de Resteigne"), autocomplete: "organization" })),
    h("div", { class: "f-ligne" },
      h("label", { class: "f" }, h("span", { texte: tr("Commune") }), h("input", { class: "champ", name: "commune", maxlength: "40", placeholder: tr("Ex. : Tellin"), autocomplete: "off" })),
      h("label", { class: "f" }, h("span", { texte: tr("Téléphone (facultatif)") }), h("input", { class: "champ", name: "tel", type: "tel", maxlength: "20", placeholder: "0470 12 34 56", autocomplete: "tel" }))),
    note(tr("E-mail d'organisateur : {1} (déjà vérifié). Il reste privé.", [compte.email ?? tr("celui de ton compte")])),
    h("label", { class: "case" }, h("input", { type: "checkbox", role: "switch", name: "conseils" }), interrupteur(),
      h("span", {}, h("b", { texte: tr("📣 Reçois nos astuces pour remplir ta salle") }), h("small", { texte: tr("Conseils et offres pour organisateurs, par e-mail, de temps en temps. Tu peux te désinscrire à tout moment.") }))),
    h("p", { class: "erreur", role: "alert", hidden: true }),
    h("div", { class: "cr-pris", hidden: true }),
    h("div", { class: "f-bas" },
      h("button", { class: "btn", type: "submit", texte: tr("Créer le profil") }),
      h("button", { class: "lien-btn", type: "button", texte: tr("Annuler"), onclick: () => chargerCreateur(compte, aujourdhui) })),
    note(tr("Ton profil est prêt tout de suite : tes événements sont certifiés dès que tu les publies.")),
  );
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    void occupe(form.querySelector("[type=submit]"), () => creerProfil(form));
  });
  corps().replaceChildren(form);
  form.querySelector("h3").focus();
  chargerLieux().catch(() => undefined);
}

function erreurForm(form, message, champ) {
  const p = form.querySelector(".erreur");
  p.textContent = message;
  p.hidden = !message;
  if (champ) form.elements[champ]?.focus();
}

async function creerProfil(form) {
  erreurForm(form, "");
  const pris = form.querySelector(".cr-pris");
  pris.hidden = true;
  let ls;
  try {
    ls = await chargerLieux();
  } catch {
    return erreurForm(form, tr("La liste des communes n'a pas pu être chargée. Réessaie."));
  }
  const v = { nom: form.elements.nom.value, commune: form.elements.commune.value, telephone: form.elements.tel.value };
  const pb = verifierProfil(v, ls);
  if (pb) return erreurForm(form, pb.message, pb.champ);
  const nom = v.nom.trim();
  const co = communeReconnue(v.commune, ls);
  const { data, error } = await sb().rpc("creer_createur", { nom, commune: co, telephone: v.telephone.trim() || null, conseils: form.elements.conseils.checked });
  if (!error) {
    choisi = String(data);
    toast(tr("Profil « {1} » créé", [nom]));
    return chargerCreateur(compte, aujourdhui);
  }
  if (error.hint !== "pris") return erreurForm(form, error.message && !/fetch|network/i.test(error.message) ? error.message : messageErreur(error));
  // Ce nom existe déjà dans cette commune : demander l'accès à son créateur.
  pris.replaceChildren(
    note(tr("« {1} » existe déjà à {2}. Si tu en fais partie, demande l'accès à son créateur. Sinon, signale-le à l'équipe Lokal si c'est le tien.", [nom, co])),
    h("div", {}, h("button", {
      class: "btn petit", type: "button", texte: tr("Demander l'accès"),
      onclick: (ev) => occupe(ev.currentTarget, async () => {
        try {
          const r = await sb().rpc("demander_acces_createur", { nom, commune: co });
          if (r.error) throw r.error;
          toast(messageDemande(String(r.data)));
          if (r.data === "ok") await chargerCreateur(compte, aujourdhui);
        } catch (e) {
          toast(messageErreur(e));
        }
      }),
    })),
  );
  pris.hidden = false;
}

async function afficherProfil() {
  const profil = profils.find((p) => p.id === choisi) ?? profils[0];
  const [rEv, rStats, rEquipe, rQr, rConv] = await Promise.all([
    sb().from("evenements").select(`${COLONNES},serie,prive,visibilite`).eq("createur", profil.id).order("date_debut").limit(500),
    sb().rpc("stats_createur", { cr: profil.id }),
    sb().rpc("equipe_createur", { cr: profil.id }),
    sb().rpc("qr_page_lu", { cr: profil.id }),
    sb().rpc("mes_conversations"),
  ]);
  const evs = (rEv.error ? [] : rEv.data ?? []).map((l) => ({ ...depuisLigne(l), serie: l.serie, prive: !!l.prive, visibilite: l.visibilite }));
  const stats = rStats.error ? {} : lireStats(rStats.data);
  const equipe = rEquipe.error ? [] : rEquipe.data ?? [];
  const qrLu = rQr.error ? 0 : Number(rQr.data) || 0;
  const nonLus = rConv.error ? 0 : nbNonLus(rConv.data);
  const { aVenir, passes } = trierCreateur(evs, aujourdhui);
  const t = totaux(evs, stats, passes);
  // Carte des boissons : la permanente du profil, et la carte que montre chaque événement à venir.
  // Pas encore de tables (base pas à jour) : le bloc ne s'affiche pas.
  const [rCarte, rLiens] = await Promise.all([
    sb().from("cartes_boissons").select(CHAMPS_CARTE).eq("createur", profil.id).is("evenement", null).maybeSingle(),
    aVenir.length ? sb().from("cartes_evenements").select("evenement, carte").in("evenement", aVenir.map((e) => e.id)) : Promise.resolve({ data: [] }),
  ]);
  const cartesOk = !rCarte.error;
  const permanente = cartesOk ? versCarte(rCarte.data) : null;
  const liens = new Map((rLiens.error ? [] : rLiens.data ?? []).map((l) => [l.evenement, l.carte]));

  const choix = h("select", { class: "champ", id: "cr-profils", onchange: (ev) => {
    if (ev.target.value === "__nouveau") return afficherNouveau();
    choisi = ev.target.value;
    void chargerCreateur(compte, aujourdhui);
  } }, ...profils.map((p) => new Option(p.nom, p.id, false, p.id === profil.id)), new Option(tr("+ Créer un profil"), "__nouveau"));

  corps().replaceChildren(
    h("label", { class: "f" }, h("span", { texte: tr("Mes profils") }), liste(choix)),
    h("div", { class: "chiffres cr-chiffres" },
      ...[[t.vues, "vues"], [t.yVais, tr("J'y vais")], [t.messages, "messages"], [profil.abonnes, tr("abonnés")]].map(([n, texte]) => h("div", { class: "chiffre" }, h("b", { texte: String(n) }), h("span", { texte })))),
    h("div", {}, h("a", { class: "btn", href: `./ajouter?profil=${encodeURIComponent(profil.id)}`, texte: tr("+ Créer un événement") })),
    h("div", { class: "cr-boutons" }, bientot(tr("QR de ta page")), bientot(tr("Ma page publique"))),
    note(tr("Le QR de ta page ne change jamais : colle-le sur ta porte ou ton comptoir. Lu {1} fois dans Lokal.", [qrLu])),

    ...(cartesOk ? [titre2(tr("Ma carte des boissons")), blocCarte(profil, permanente)] : []),

    titre2(tr("Mes événements")),
    aVenir.length ? h("div", { class: "liste-miens" }, ...aVenir.map((e) => carteAVenir(e, statsDe(stats, e.id), cartesOk ? { profil, permanente, liee: liens.get(e.id) ?? null } : null))) : note(tr("Aucun événement à venir pour ce profil.")),
    note(tr("Pour modifier un de ces événements : dans l'appli, depuis l'espace créateur.")),

    titre2(tr("Événements passés")),
    ...(passes.length
      ? [
          h("p", { class: "cr-moyenne" }, tr("En moyenne, "), h("b", { texte: `${t.presence} %` }), tr(" des « J'y vais » sont vraiment venus.")),
          h("div", { class: "liste-miens" }, ...passes.map((e) => cartePasse(e, statsDe(stats, e.id)))),
          note("« Venus » = personnes que Lokal a détectées sur place (appli ouverte à moins de 300 m pendant l'événement). Ceux qui viennent sans ouvrir l'appli ne sont pas comptés : c'est un minimum, utile pour comparer tes événements entre eux."),
        ]
      : [note(tr("Pas encore d'événement passé."))]),

    titre2(tr("Messages reçus")),
    h("p", { class: "cr-messages" }, h("b", { texte: texteNonLus(nonLus) }), h("span", { texte: tr(" · À lire dans l'appli") })),
    note(tr("Les messages des participants arrivent chez tous les gérants du profil.")),

    titre2(tr("Gestionnaires")),
    blocEquipe(profil, equipe),

    titre2(tr("Mes réseaux")),
    blocReseaux(profil),
  );
}

function carteAVenir(e, s, cartes) {
  const ico = h("span", { class: "ico", "aria-hidden": "true" });
  ico.style.background = (CATEGORIES[e.categorie] ?? CATEGORIES.autre).couleur;
  ico.innerHTML = svgIcone(e.categorie); // icône fixe de l'appli, jamais une donnée
  const statut = texteStatut(e.statut);
  const etat = etatMien(e, aujourdhui);
  return h("article", { class: "mien" }, ico,
    h("div", { class: "mien-corps" },
      h("div", { class: "pills" }, h("span", { class: "pdate", texte: pastilleDate(e, aujourdhui) }), statut ? h("span", { class: "etat alerte", texte: statut }) : null),
      h("b", { texte: e.titre }),
      h("small", { texte: `${e.serie ? tr("Prochaine date · ") : ""}${e.lieu || e.village}` }),
      h("small", { texte: tr("{1} vues · {2} y vont · {3} intéressés · QR lu {4} fois{5}", [s.vues, s.yVais, s.interesses, s.qr, s.messages ? tr(" · {1} messages", [s.messages]) : ""]) }),
      h("div", { class: "cr-boutons" },
        etat.carte ? h("a", { class: "btn petit", href: `./?e=${encodeURIComponent(e.id)}#carte`, texte: tr("Voir") }) : null,
        e.certifie && !e.prive ? bientot(tr("🖨️ Fiche QR")) : null),
      cartes ? choixCarteEvenement(e, cartes) : null));
}

// ---- Carte des boissons (Arnaud, 17-18 déc. 2026 : « également dans la partie Espace Créateur » du site) ----
// Le QR de la carte reste grisé « Bientôt », comme les autres QR du site.
function blocCarte(profil, permanente) {
  if (!permanente) {
    return h("div", { class: "cr-carte" },
      note(tr("Crée ta carte permanente : tes boissons et leurs prix. Elle sert de base pour chacun de tes événements.")),
      h("div", {}, h("button", { class: "btn", type: "button", texte: tr("Créer ma carte"), onclick: () => afficherEditeur(profil, null) })));
  }
  const r = resumeCarte(permanente.boissons);
  return h("div", { class: "cr-carte" },
    h("div", { class: "cr-carte-tete" }, h("b", { texte: tr("Carte permanente") }), h("span", { class: "pastille-rose", texte: tr("Permanente") })),
    h("small", { texte: r.compte }),
    h("p", { class: "cr-carte-apercu", texte: r.apercu }),
    h("div", { class: "cr-boutons" },
      h("button", { class: "btn", type: "button", texte: tr("Modifier ma carte"), onclick: () => afficherEditeur(profil, null) }),
      bientot(tr("🖨️ QR de ma carte"))),
    note(tr("💡 Imprime ce QR et place-le au bar.")),
    note(tr("Ta carte sert de base. Pour chaque événement, tu l'utilises telle quelle ou tu en fais une copie à adapter.")));
}

// Pour chaque événement à venir : pas de carte, la carte permanente (elle suit ses changements) ou une carte spéciale.
function choixCarteEvenement(e, { profil, permanente, liee }) {
  const actuel = choixCarte(liee, permanente?.id);
  const champ = h("select", { class: "champ", "aria-label": tr("Carte des boissons de « {1} »", [e.titre]) },
    ...["aucune", "permanente", "speciale"].map((k) => new Option(TEXTES_CHOIX_CARTE[k], k, false, k === actuel)));
  if (!permanente) champ.disabled = true;
  champ.addEventListener("change", async () => {
    const choix = champ.value;
    champ.disabled = true;
    const { error } = await sb().rpc("choisir_carte_evenement", { ev: e.id, choix });
    if (error) {
      toast(messageErreurCarte(error));
      champ.value = actuel;
      champ.disabled = false;
      return;
    }
    toast(choix === "aucune" ? tr("Pas de carte pour cet événement") : choix === "permanente" ? tr("Cet événement montre ta carte permanente") : tr("Carte spéciale créée : modifie-la pour cet événement"));
    void chargerCreateur(compte, aujourdhui);
  });
  return h("div", { class: "cr-carte-ev" },
    h("label", { class: "f" }, h("span", { texte: tr("Carte des boissons") }), liste(champ)),
    !permanente ? h("small", { texte: tr("Crée d'abord ta carte permanente, plus haut.") }) : null,
    actuel === "speciale" ? h("div", { class: "cr-boutons" }, h("button", { class: "btn sec petit", type: "button", texte: tr("Modifier cette carte"), onclick: () => afficherEditeur(profil, e) }), bientot(tr("🖨️ QR de cette carte"))) : null);
}

// Créer ou modifier une carte : la permanente (evenement vide) ou la carte spéciale d'un événement.
// Des catégories (Bières, Softs…), et pour chaque boisson un nom et un prix obligatoire.
const DEPART = [
  { categorie: tr("Bières"), nom: tr("Bière"), prix: "" },
  { categorie: tr("Softs"), nom: tr("Coca, Fanta, eau"), prix: "" },
];
async function afficherEditeur(profil, evenement) {
  corps().replaceChildren(squelettes(2));
  const q = sb().from("cartes_boissons").select(CHAMPS_CARTE);
  const { data, error } = await (evenement ? q.eq("evenement", evenement.id) : q.eq("createur", profil.id).is("evenement", null)).maybeSingle();
  if (error) {
    toast(messageErreurCarte(error));
    return void chargerCreateur(compte, aujourdhui);
  }
  const k = versCarte(data);
  let lignes = k ? k.boissons.map((b) => ({ categorie: b.categorie, nom: b.nom, prix: prixChamp(b.prix) })) : DEPART.map((x) => ({ ...x }));
  let categorie = lignes[0]?.categorie ?? tr("Bières");
  let nouvelleCat = null;
  const liste = h("div", { class: "cr-boissons" });
  const puces = h("div", { class: "cr-boutons" });
  const champCat = h("input", { class: "champ", type: "text", maxlength: "30", placeholder: tr("Nom de la catégorie (ex. Vins)"), "aria-label": tr("Nom de la catégorie"), hidden: true });
  const champNom = h("input", { class: "champ", type: "text", maxlength: "40", placeholder: tr("Nouvelle boisson"), "aria-label": tr("Nouvelle boisson") });
  const champPrix = h("input", { class: "champ cr-prix", type: "text", inputmode: "decimal", maxlength: "7", placeholder: tr("Prix *"), "aria-label": tr("Prix de la nouvelle boisson") });
  const erreur = h("p", { class: "erreur", role: "alert", hidden: true });
  const dire = (t) => ((erreur.textContent = t), (erreur.hidden = !t));
  const retour = () => void chargerCreateur(compte, aujourdhui);

  function dessiner() {
    const cats = categoriesDe(lignes);
    liste.replaceChildren(
      ...cats.map((cat) => h("div", { class: "cr-cat" },
        h("p", { class: "cr-cat-nom", texte: cat }),
        ...lignes.map((l, i) => (l.categorie !== cat ? null : ligne(l, i))).filter(Boolean))),
      ...(lignes.length ? [] : [note(tr("Aucune boisson. Ajoutes-en une ci-dessous."))]));
    puces.replaceChildren(
      ...cats.map((cat) => h("button", { class: nouvelleCat === null && categorie === cat ? "chip actif" : "chip", type: "button", "aria-pressed": String(nouvelleCat === null && categorie === cat), texte: cat, onclick: () => ((categorie = cat), (nouvelleCat = null), (champCat.hidden = true), dessiner()) })),
      h("button", { class: nouvelleCat !== null ? "chip actif" : "chip", type: "button", "aria-pressed": String(nouvelleCat !== null), texte: tr("+ Catégorie"), onclick: () => ((nouvelleCat = ""), (champCat.hidden = false), dessiner(), champCat.focus()) }));
  }
  function ligne(l, i) {
    const nom = h("input", { class: "champ cr-nom", type: "text", maxlength: "40", value: l.nom, "aria-label": tr("Nom de la boisson") });
    nom.addEventListener("input", () => (lignes[i].nom = nom.value));
    const prix = h("input", { class: lirePrixBoisson(l.prix) ? "champ cr-prix" : "champ cr-prix manque", type: "text", inputmode: "decimal", maxlength: "7", value: l.prix, placeholder: tr("Prix *"), "aria-label": tr("Prix de {1}", [l.nom]) });
    prix.addEventListener("input", () => {
      lignes[i].prix = prix.value;
      prix.classList.toggle("manque", !lirePrixBoisson(prix.value));
    });
    return h("div", { class: "cr-boisson" },
      h("button", { class: "cr-retirer", type: "button", "aria-label": tr("Retirer {1}", [l.nom]), texte: "×", onclick: () => ((lignes = lignes.filter((_, j) => j !== i)), dessiner()) }),
      nom, prix, h("span", { class: "cr-euro", texte: "€" }));
  }
  function ajouter() {
    const n = champNom.value.trim();
    const cat = ((nouvelleCat !== null ? champCat.value : categorie) || "").trim() || tr("Boissons");
    if (!n) return dire(tr("Écris le nom de la boisson."));
    if (!lirePrixBoisson(champPrix.value)) return dire(tr("Prix obligatoire (par exemple 2,50)."));
    if (lignes.length >= MAX_BOISSONS) return dire(tr("{1} boissons au plus.", [MAX_BOISSONS]));
    lignes = ajouterBoisson(lignes, { categorie: cat.slice(0, 30), nom: n.slice(0, 40), prix: champPrix.value.trim() });
    categorie = cat;
    nouvelleCat = null;
    champCat.hidden = true;
    champCat.value = champNom.value = champPrix.value = "";
    dire("");
    dessiner();
    champNom.focus();
  }
  [champNom, champPrix].forEach((c) => c.addEventListener("keydown", (ev) => ev.key === "Enter" && (ev.preventDefault(), ajouter())));
  const enregistrer = h("button", { class: "btn", type: "button", texte: tr("Enregistrer") });
  enregistrer.addEventListener("click", async () => {
    const v = verifierCarte(lignes);
    if (v.erreur) return dire(v.erreur);
    dire("");
    const { error: e } = await occupe(enregistrer, () => sb().rpc("enregistrer_carte_boissons", { cr: profil.id, ev: evenement?.id ?? null, boissons: v.boissons }));
    if (e) return dire(messageErreurCarte(e));
    toast(tr("Carte enregistrée"));
    retour();
  });
  dessiner();
  const titre = h("h3", { class: "cr-titre", tabindex: "-1", texte: evenement ? tr("Carte « {1} »", [evenement.titre]) : tr("Carte permanente") });
  corps().replaceChildren(
    h("div", {}, h("button", { class: "btn sec petit", type: "button", texte: tr("‹ Retour"), onclick: retour })),
    titre,
    evenement ? note(tr("Carte spéciale : tes changements ne valent que pour cet événement. Ta carte permanente ne bouge pas.")) : note(tr("Les prix sont obligatoires. Tes événements avec « Ma carte permanente » suivent tes changements.")),
    h("div", { class: "cr-carte" }, liste),
    h("div", { class: "cr-ajout" },
      h("p", { class: "cr-cat-nom", texte: tr("Ajouter une boisson") }),
      puces, champCat,
      h("div", { class: "cr-ajout-ligne" }, champNom, champPrix),
      h("small", { texte: tr("* Prix obligatoire") }),
      h("div", {}, h("button", { class: "btn sec", type: "button", texte: tr("+ Ajouter"), onclick: ajouter }))),
    erreur,
    h("div", {}, enregistrer));
  titre.focus();
}

function cartePasse(e, s) {
  const pc = pourcentage(s.venus, s.yVais);
  const barre = h("div", { class: "cr-barre", role: "img", "aria-label": tr("{1} % de présence", [pc]) }, h("span", {}));
  barre.firstChild.style.width = `${pc}%`;
  return h("article", { class: "mien cr-passe" },
    h("div", { class: "mien-corps" },
      h("b", { texte: e.titre }),
      h("small", { texte: `${pastilleDate(e, aujourdhui)} · ${e.lieu || e.village}` }),
      h("p", { class: "cr-presence", texte: tr("{1} « J'y vais » · {2} venus · {3} % de présence", [s.yVais, s.venus, pc]) }),
      barre));
}

function blocEquipe(profil, equipe) {
  const proprietaire = !!profil.proprietaire;
  const lignes = equipe.map((m) => {
    let actions = null;
    if (m.statut === "demande" && proprietaire && m.id) {
      actions = [
        h("button", { class: "btn petit", type: "button", texte: tr("Accepter"), onclick: (ev) => repondre(ev.currentTarget, m.id, true) }),
        h("button", { class: "btn sec petit", type: "button", texte: tr("Refuser"), onclick: (ev) => repondre(ev.currentTarget, m.id, false) }),
      ];
    } else if (m.statut !== "proprietaire" && (proprietaire || m.moi) && m.id) {
      actions = [h("button", { class: "btn sec petit", type: "button", texte: m.moi ? tr("Quitter") : tr("Retirer"), onclick: (ev) => retirer(ev.currentTarget, m) })];
    }
    return h("div", { class: "cr-membre" },
      h("div", {}, h("b", { texte: m.moi ? tr("Toi") : m.nom }), h("small", { texte: texteMembre(m.statut) })),
      actions ? h("div", { class: "cr-boutons" }, ...actions) : null);
  });
  let inviter = null;
  if (proprietaire && nbGerants(equipe) < MAX_GERANTS) {
    inviter = h("form", { class: "champs", novalidate: true },
      h("label", { class: "f" }, h("span", { texte: tr("Inviter un gérant : son e-mail") }), h("input", { class: "champ", name: "email", type: "email", maxlength: "254", placeholder: "julie@exemple.be", autocomplete: "off" })),
      h("p", { class: "erreur", role: "alert", hidden: true }),
      h("div", {}, h("button", { class: "btn sec petit", type: "submit", texte: tr("Envoyer l'invitation") })));
    inviter.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const adresse = inviter.elements.email.value.trim();
      if (!emailValide(adresse)) return erreurForm(inviter, tr("Écris une adresse e-mail valable."), "email");
      erreurForm(inviter, "");
      void occupe(inviter.querySelector("[type=submit]"), async () => {
        try {
          const { data, error } = await sb().rpc("inviter_gerant", { cr: profil.id, adresse });
          if (error) throw error;
          toast(messageInvitation(String(data)));
          if (data === "ok") await chargerCreateur(compte, aujourdhui);
        } catch (e) {
          toast(messageErreur(e));
        }
      });
    });
  } else if (proprietaire) {
    inviter = note(tr("{1} gérants maximum en plus de toi.", [MAX_GERANTS]));
  }
  return h("div", { class: "cr-equipe" }, ...lignes, inviter,
    note(tr("Chacun se connecte avec son propre compte : aucun mot de passe partagé. Un gérant voit l'invitation dans son Espace créateur quand il se connecte avec cette adresse e-mail. Seul le créateur du profil invite ou retire quelqu'un.")));
}

async function retirer(bouton, m) {
  await occupe(bouton, async () => {
    try {
      const { error } = await sb().rpc("retirer_gerant", { ligne: m.id });
      if (error) throw error;
      toast(m.moi ? tr("Tu ne gères plus ce profil") : tr("{1} n'est plus gérant", [m.nom]));
      if (m.moi) choisi = null;
      await chargerCreateur(compte, aujourdhui);
    } catch (e) {
      toast(messageErreur(e));
    }
  });
}

function blocReseaux(profil) {
  const form = h("form", { class: "champs", novalidate: true },
    h("div", { class: "f-ligne" },
      h("label", { class: "f" }, h("span", { texte: "Instagram" }), h("input", { class: "champ", name: "instagram", maxlength: "31", placeholder: "@ta.page", autocomplete: "off", value: profil.instagram ?? "" })),
      h("label", { class: "f" }, h("span", { texte: "Facebook" }), h("input", { class: "champ", name: "facebook", maxlength: "60", placeholder: tr("Nom ou adresse de ta page"), autocomplete: "off", value: profil.facebook ?? "" }))),
    h("label", { class: "f" }, h("span", { texte: tr("Téléphone (facultatif, privé)") }), h("input", { class: "champ", name: "telephone", type: "tel", maxlength: "20", autocomplete: "tel", value: profil.telephone ?? "" })),
    note(tr("Instagram et Facebook sont affichés sur tes événements, sous le bouton « Suivre ». Le téléphone reste privé.")),
    h("p", { class: "erreur", role: "alert", hidden: true }),
    h("div", {}, h("button", { class: "btn", type: "submit", texte: tr("Enregistrer") })),
    profil.proprietaire
      ? h("label", { class: "case" }, h("input", { type: "checkbox", role: "switch", name: "conseils", checked: !!profil.conseils }), interrupteur(),
          h("span", {}, h("b", { texte: tr("📣 Reçois nos astuces pour remplir ta salle") }),
            h("small", { texte: tr("Conseils et offres pour organisateurs, par e-mail{1}, de temps en temps. Tu peux te désinscrire à tout moment.", [profil.email ? ` (${profil.email})` : ""]) })))
      : null,
  );
  const valeurs = (conseils = null) => ({
    cr: profil.id, telephone: form.elements.telephone.value, instagram: form.elements.instagram.value.replace(/^@/, ""), facebook: form.elements.facebook.value, conseils,
  });
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    void occupe(form.querySelector("[type=submit]"), async () => {
      try {
        const { error } = await sb().rpc("modifier_createur", valeurs());
        if (error) throw error;
        toast(tr("Enregistré"));
      } catch (e) {
        toast(messageErreur(e));
      }
    });
  });
  form.elements.conseils?.addEventListener("change", async (ev) => {
    const oui = ev.target.checked;
    const { error } = await sb().rpc("modifier_createur", valeurs(oui));
    if (error) {
      ev.target.checked = !oui;
      toast(messageErreur(error));
    } else profil.conseils = oui;
  });
  return form;
}

// Déconnexion : on oublie le profil choisi.
export function oublierCreateur() {
  compte = null;
  profils = [];
  choisi = null;
}
