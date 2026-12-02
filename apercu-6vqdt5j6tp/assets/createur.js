// Profil > Espace créateur sur le site (Arnaud, 1er déc. 2026 : « exactement la même chose que sur l'application »).
// Même contenu que l'écran Espace créateur de l'appli : mes profils, chiffres, événements à venir et passés,
// gérants, réseaux. Choix d'Arnaud (1A 2A 3A) : la page publique et les QR sont grisés « Bientôt » ;
// les messages : seulement le nombre de non lus, à lire dans l'appli, sans lien vers l'appli.
// Toutes les règles sont dans la base (fonctions mes_createurs, equipe_createur, inviter_gerant…).
import { CATEGORIES, COLONNES, svgIcone, depuisLigne, pastilleDate, lireLieux } from "./lokal.js?v=c12148eb72";
import { sb, etatMien, emailValide } from "./compte.js?v=c12148eb72";
import { $, occupe } from "./connexion.js?v=c12148eb72";
import {
  MAX_GERANTS, lireStats, statsDe, lireProfils, trierCreateur, totaux, texteStatut, texteMembre, nbGerants, pourcentage,
  messageInvitation, messageReponse, messageDemande, communeReconnue, verifierProfil, nbNonLus, texteNonLus,
} from "./createur-lib.js?v=c12148eb72";

let compte = null;
let aujourdhui = "";
let profils = [];
let choisi = null;
let lieux = null;
const chargerLieux = () => (lieux ??= fetch("/apercu-6vqdt5j6tp/assets/carte/lieux-be.json").then((r) => r.json()).then(lireLieux));

// Petit outil pour fabriquer l'écran : jamais de HTML venant de la base (textContent seulement).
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
const MESSAGE_ERREUR = "Ça n'a pas marché. Réessaie dans un instant.";
const messageErreur = (e) => (/network|fetch|Failed/i.test(String(e?.message ?? "")) ? "Pas de connexion. Vérifie ton internet et réessaie." : MESSAGE_ERREUR);

const corps = () => $("#cr-corps");
const titre2 = (texte) => h("h3", { class: "cr-titre", texte });
const note = (texte) => h("p", { class: "note-f", texte });
const bientot = (texte) => h("button", { class: "btn sec petit bientot", type: "button", disabled: true, "aria-disabled": "true", title: "Bientôt" }, texte, h("span", { class: "etat", texte: "Bientôt" }));

export async function chargerCreateur(c, jour) {
  compte = c;
  aujourdhui = jour;
  $("#createur").hidden = false;
  corps().replaceChildren(h("p", { class: "vide", texte: "Chargement…" }));
  try {
    const [r1, r2] = await Promise.all([sb().rpc("mes_createurs"), sb().rpc("mes_invitations_gerant")]);
    if (r1.error) throw r1.error;
    profils = lireProfils(r1.data);
    afficherInvitations(r2.error ? [] : r2.data ?? []);
    if (!profils.some((p) => p.id === choisi)) choisi = profils[0]?.id ?? null;
    if (!profils.length) return afficherIntro();
    await afficherProfil();
  } catch {
    corps().replaceChildren(h("p", { class: "vide", texte: "L'espace créateur n'a pas pu être chargé. Réessaie dans un moment." }));
  }
}

// Invitations à gérer le profil de quelqu'un d'autre : Accepter ou Refuser.
function afficherInvitations(liste) {
  $("#cr-invitations").replaceChildren(
    ...liste.map((i) =>
      h("div", { class: "cr-invitation" },
        h("b", { texte: `On t'invite à gérer « ${i.nom} »` }),
        note("Tu pourras publier, modifier et répondre aux messages au nom de ce profil."),
        h("div", { class: "cr-boutons" },
          h("button", { class: "btn petit", type: "button", texte: "Accepter", onclick: (ev) => repondre(ev.currentTarget, i.id, true) }),
          h("button", { class: "btn sec petit", type: "button", texte: "Refuser", onclick: (ev) => repondre(ev.currentTarget, i.id, false) }))),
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
    h("p", { class: "cr-intro", texte: "Un profil par comité, club ou café que tu représentes. Tes événements sont publiés à son nom, avec ses chiffres (vues, « J'y vais », personnes venues), un QR code pour ta porte, jusqu'à 3 gérants et des abonnés prévenus à chaque nouvel événement." }),
    h("div", {}, h("button", { class: "btn", type: "button", texte: "Créer mon profil", onclick: afficherNouveau })),
  );
}

// Nouveau profil : nom, commune, téléphone facultatif, astuces par e-mail. Nom déjà pris dans la commune : demander l'accès.
function afficherNouveau() {
  const form = h("form", { class: "champs cr-nouveau", novalidate: true },
    h("p", { class: "kicker", texte: "un comité de plus…" }),
    h("h3", { class: "cr-titre", texte: "Nouveau profil", tabindex: "-1" }),
    note("Un profil par comité, club ou café que tu représentes. Tu passes de l'un à l'autre en haut de l'espace créateur."),
    h("label", { class: "f" }, h("span", { texte: "Nom du comité ou du lieu" }), h("input", { class: "champ", name: "nom", maxlength: "50", placeholder: "Ex. : Club de pétanque de Resteigne", autocomplete: "organization" })),
    h("div", { class: "f-ligne" },
      h("label", { class: "f" }, h("span", { texte: "Commune" }), h("input", { class: "champ", name: "commune", maxlength: "40", placeholder: "Ex. : Tellin", autocomplete: "off" })),
      h("label", { class: "f" }, h("span", { texte: "Téléphone (facultatif)" }), h("input", { class: "champ", name: "tel", type: "tel", maxlength: "20", placeholder: "0470 12 34 56", autocomplete: "tel" }))),
    note(`E-mail d'organisateur : ${compte.email ?? "celui de ton compte"} (déjà vérifié). Il reste privé.`),
    h("label", { class: "case" }, h("input", { type: "checkbox", name: "conseils" }),
      h("span", {}, h("b", { texte: "📣 Reçois nos astuces pour remplir ta salle" }), h("small", { texte: "Conseils et offres pour organisateurs, par e-mail, de temps en temps. Tu peux te désinscrire à tout moment." }))),
    h("p", { class: "erreur", role: "alert", hidden: true }),
    h("div", { class: "cr-pris", hidden: true }),
    h("div", { class: "f-bas" },
      h("button", { class: "btn", type: "submit", texte: "Créer le profil" }),
      h("button", { class: "lien-btn", type: "button", texte: "Annuler", onclick: () => chargerCreateur(compte, aujourdhui) })),
    note("Ton profil est prêt tout de suite : tes événements sont certifiés dès que tu les publies."),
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
    return erreurForm(form, "La liste des communes n'a pas pu être chargée. Réessaie.");
  }
  const v = { nom: form.elements.nom.value, commune: form.elements.commune.value, telephone: form.elements.tel.value };
  const pb = verifierProfil(v, ls);
  if (pb) return erreurForm(form, pb.message, pb.champ);
  const nom = v.nom.trim();
  const co = communeReconnue(v.commune, ls);
  const { data, error } = await sb().rpc("creer_createur", { nom, commune: co, telephone: v.telephone.trim() || null, conseils: form.elements.conseils.checked });
  if (!error) {
    choisi = String(data);
    toast(`Profil « ${nom} » créé`);
    return chargerCreateur(compte, aujourdhui);
  }
  if (error.hint !== "pris") return erreurForm(form, error.message && !/fetch|network/i.test(error.message) ? error.message : messageErreur(error));
  // Ce nom existe déjà dans cette commune : demander l'accès à son créateur.
  pris.replaceChildren(
    note(`« ${nom} » existe déjà à ${co}. Si tu en fais partie, demande l'accès à son créateur. Sinon, signale-le à l'équipe Lokal si c'est le tien.`),
    h("div", {}, h("button", {
      class: "btn petit", type: "button", texte: "Demander l'accès",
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

  const choix = h("select", { class: "champ", id: "cr-profils", onchange: (ev) => {
    if (ev.target.value === "__nouveau") return afficherNouveau();
    choisi = ev.target.value;
    void chargerCreateur(compte, aujourdhui);
  } }, ...profils.map((p) => new Option(p.nom, p.id, false, p.id === profil.id)), new Option("+ Créer un profil", "__nouveau"));

  corps().replaceChildren(
    h("label", { class: "f" }, h("span", { texte: "Mes profils" }), choix),
    h("div", { class: "chiffres cr-chiffres" },
      ...[[t.vues, "vues"], [t.yVais, "J'y vais"], [t.messages, "messages"], [profil.abonnes, "abonnés"]].map(([n, texte]) => h("div", { class: "chiffre" }, h("b", { texte: String(n) }), h("span", { texte })))),
    h("div", {}, h("a", { class: "btn", href: `./ajouter?profil=${encodeURIComponent(profil.id)}`, texte: "+ Créer un événement" })),
    h("div", { class: "cr-boutons" }, bientot("QR de ta page"), bientot("Ma page publique")),
    note(`Le QR de ta page ne change jamais : colle-le sur ta porte ou ton comptoir. Lu ${qrLu} fois dans Lokal.`),

    titre2("Mes événements"),
    aVenir.length ? h("div", { class: "liste-miens" }, ...aVenir.map((e) => carteAVenir(e, statsDe(stats, e.id)))) : note("Aucun événement à venir pour ce profil."),
    note("Pour modifier un de ces événements : dans l'appli, depuis l'espace créateur."),

    titre2("Événements passés"),
    ...(passes.length
      ? [
          h("p", { class: "cr-moyenne" }, "En moyenne, ", h("b", { texte: `${t.presence} %` }), " des « J'y vais » sont vraiment venus."),
          h("div", { class: "liste-miens" }, ...passes.map((e) => cartePasse(e, statsDe(stats, e.id)))),
          note("« Venus » = personnes que Lokal a détectées sur place (appli ouverte à moins de 300 m pendant l'événement). Ceux qui viennent sans ouvrir l'appli ne sont pas comptés : c'est un minimum, utile pour comparer tes événements entre eux."),
        ]
      : [note("Pas encore d'événement passé.")]),

    titre2("Messages reçus"),
    h("p", { class: "cr-messages" }, h("b", { texte: texteNonLus(nonLus) }), h("span", { texte: " · À lire dans l'appli" })),
    note("Les messages des participants arrivent chez tous les gérants du profil."),

    titre2("Gestionnaires"),
    blocEquipe(profil, equipe),

    titre2("Mes réseaux"),
    blocReseaux(profil),
  );
}

function carteAVenir(e, s) {
  const ico = h("span", { class: "ico", "aria-hidden": "true" });
  ico.style.background = (CATEGORIES[e.categorie] ?? CATEGORIES.autre).couleur;
  ico.innerHTML = svgIcone(e.categorie); // icône fixe de l'appli, jamais une donnée
  const statut = texteStatut(e.statut);
  const etat = etatMien(e, aujourdhui);
  return h("article", { class: "mien" }, ico,
    h("div", { class: "mien-corps" },
      h("div", { class: "pills" }, h("span", { class: "pdate", texte: pastilleDate(e, aujourdhui) }), statut ? h("span", { class: "etat alerte", texte: statut }) : null),
      h("b", { texte: e.titre }),
      h("small", { texte: `${e.serie ? "Prochaine date · " : ""}${e.lieu || e.village}` }),
      h("small", { texte: `${s.vues} vues · ${s.yVais} y vont · ${s.interesses} intéressés · QR lu ${s.qr} fois${s.messages ? ` · ${s.messages} messages` : ""}` }),
      h("div", { class: "cr-boutons" },
        etat.carte ? h("a", { class: "btn petit", href: `./?e=${encodeURIComponent(e.id)}#carte`, texte: "Voir" }) : null,
        e.certifie && !e.prive ? bientot("🖨️ Fiche QR") : null)));
}

function cartePasse(e, s) {
  const pc = pourcentage(s.venus, s.yVais);
  const barre = h("div", { class: "cr-barre", role: "img", "aria-label": `${pc} % de présence` }, h("span", {}));
  barre.firstChild.style.width = `${pc}%`;
  return h("article", { class: "mien cr-passe" },
    h("div", { class: "mien-corps" },
      h("b", { texte: e.titre }),
      h("small", { texte: `${pastilleDate(e, aujourdhui)} · ${e.lieu || e.village}` }),
      h("p", { class: "cr-presence", texte: `${s.yVais} « J'y vais » · ${s.venus} venus · ${pc} % de présence` }),
      barre));
}

function blocEquipe(profil, equipe) {
  const proprietaire = !!profil.proprietaire;
  const lignes = equipe.map((m) => {
    let actions = null;
    if (m.statut === "demande" && proprietaire && m.id) {
      actions = [
        h("button", { class: "btn petit", type: "button", texte: "Accepter", onclick: (ev) => repondre(ev.currentTarget, m.id, true) }),
        h("button", { class: "btn sec petit", type: "button", texte: "Refuser", onclick: (ev) => repondre(ev.currentTarget, m.id, false) }),
      ];
    } else if (m.statut !== "proprietaire" && (proprietaire || m.moi) && m.id) {
      actions = [h("button", { class: "btn sec petit", type: "button", texte: m.moi ? "Quitter" : "Retirer", onclick: (ev) => retirer(ev.currentTarget, m) })];
    }
    return h("div", { class: "cr-membre" },
      h("div", {}, h("b", { texte: m.moi ? "Toi" : m.nom }), h("small", { texte: texteMembre(m.statut) })),
      actions ? h("div", { class: "cr-boutons" }, ...actions) : null);
  });
  let inviter = null;
  if (proprietaire && nbGerants(equipe) < MAX_GERANTS) {
    inviter = h("form", { class: "champs", novalidate: true },
      h("label", { class: "f" }, h("span", { texte: "Inviter un gérant : son e-mail" }), h("input", { class: "champ", name: "email", type: "email", maxlength: "254", placeholder: "julie@exemple.be", autocomplete: "off" })),
      h("p", { class: "erreur", role: "alert", hidden: true }),
      h("div", {}, h("button", { class: "btn sec petit", type: "submit", texte: "Envoyer l'invitation" })));
    inviter.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const adresse = inviter.elements.email.value.trim();
      if (!emailValide(adresse)) return erreurForm(inviter, "Écris une adresse e-mail valable.", "email");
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
    inviter = note(`${MAX_GERANTS} gérants maximum en plus de toi.`);
  }
  return h("div", { class: "cr-equipe" }, ...lignes, inviter,
    note("Chacun se connecte avec son propre compte : aucun mot de passe partagé. Un gérant voit l'invitation dans son Espace créateur quand il se connecte avec cette adresse e-mail. Seul le créateur du profil invite ou retire quelqu'un."));
}

async function retirer(bouton, m) {
  await occupe(bouton, async () => {
    try {
      const { error } = await sb().rpc("retirer_gerant", { ligne: m.id });
      if (error) throw error;
      toast(m.moi ? "Tu ne gères plus ce profil" : `${m.nom} n'est plus gérant`);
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
      h("label", { class: "f" }, h("span", { texte: "Facebook" }), h("input", { class: "champ", name: "facebook", maxlength: "60", placeholder: "Nom ou adresse de ta page", autocomplete: "off", value: profil.facebook ?? "" }))),
    h("label", { class: "f" }, h("span", { texte: "Téléphone (facultatif, privé)" }), h("input", { class: "champ", name: "telephone", type: "tel", maxlength: "20", autocomplete: "tel", value: profil.telephone ?? "" })),
    note("Instagram et Facebook sont affichés sur tes événements, sous le bouton « Suivre ». Le téléphone reste privé."),
    h("p", { class: "erreur", role: "alert", hidden: true }),
    h("div", {}, h("button", { class: "btn", type: "submit", texte: "Enregistrer" })),
    profil.proprietaire
      ? h("label", { class: "case" }, h("input", { type: "checkbox", name: "conseils", checked: !!profil.conseils }),
          h("span", {}, h("b", { texte: "📣 Reçois nos astuces pour remplir ta salle" }),
            h("small", { texte: `Conseils et offres pour organisateurs, par e-mail${profil.email ? ` (${profil.email})` : ""}, de temps en temps. Tu peux te désinscrire à tout moment.` })))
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
        toast("Enregistré");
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
