// Page « Profil » (ex-« Mon compte », choix 1 d'Arnaud du 24 nov. 2026, renommée le 1er déc. 2026) : se connecter avec le même compte que l'appli,
// voir son profil et ses événements publiés, se déconnecter, supprimer son compte (comme dans l'appli).
// Les règles d'accès de la base (RLS) ne donnent que MES événements et MON profil.
import { tr } from "./langue.js";
import { CATEGORIES, COLONNES, svgIcone, aujourdhuiBelgique, depuisLigne, pastilleDate } from "./lokal.js";
import { sb, moi, seDeconnecter, etatMien, trierMiens } from "./compte.js";
import { $, erreur, occupe, brancherConnexion } from "./connexion.js";
import { chargerCreateur, oublierCreateur } from "./createur.js";
import { maintenirPourConfirmer } from "./maintenir.js";
import { squelettes } from "./squelette.js";

const aujourdhui = aujourdhuiBelgique();
const VUES = ["chargement", "connexion", "creer", "code", "oubli"];
const BLOCS_COMPTE = ["compte", "miens", "createur", "supprimer"];
let compte = null;

function el(tag, cls, txt) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (txt != null) n.textContent = txt;
  return n;
}

function montrer(vue) {
  for (const v of VUES) $("#" + v).hidden = v !== vue;
  if (vue !== "connexion") $("#t-cnx").textContent = tr("Connecte-toi");
  for (const v of BLOCS_COMPTE) $("#" + v).hidden = vue !== "compte";
  const lien = $("#lien-compte");
  if (lien) lien.textContent = vue === "compte" ? tr("Profil") : tr("Se connecter");
  if (vue === "chargement" || document.activeElement === document.body) return;
  $(vue === "compte" ? "#t-compte" : `#${vue} h2, #${vue} input`)?.focus?.({ preventScroll: false });
}

function rang(dl, etiquette, valeur) {
  const r = el("div", "rang");
  r.append(el("dt", "", etiquette), el("dd", "", valeur));
  dl.append(r);
}

const FOURNISSEURS = { google: "Google", facebook: "Facebook", apple: "Apple", email: "e-mail et mot de passe" };

// Un seul démarrage à la fois (la session est aussi annoncée par Supabase au chargement de la page).
let demarrage = null;
function demarrer(message = "") {
  demarrage ??= lancer(message).finally(() => (demarrage = null));
  return demarrage;
}
async function lancer(message) {
  try {
    compte = await moi();
  } catch {
    compte = null;
  }
  if (!compte) return montrer("connexion");
  $("#mon-nom").textContent = compte.nom;
  const infos = $("#infos");
  infos.replaceChildren();
  const p = compte.profil;
  if (p) rang(infos, tr("Nom (privé)"), `${p.prenom} ${p.nom}`);
  rang(infos, tr("Pseudo"), p?.pseudo?.trim() || tr("pas encore de pseudo"));
  if (compte.email) rang(infos, "E-mail", compte.email);
  rang(infos, tr("Connexion"), `avec ${FOURNISSEURS[compte.fournisseur] ?? compte.fournisseur}`);
  const msg = $("#message-compte");
  msg.textContent = message;
  msg.hidden = !message;
  montrer("compte");
  chargerMiens();
  // Arrivée par « Créer mon profil créateur » (page Organisateurs) : on descend jusqu'à l'Espace créateur.
  chargerCreateur(compte, aujourdhui).finally(() => {
    if (location.hash === "#createur") $("#createur").scrollIntoView({ block: "start" });
  });
  // Équipe Lokal : le lien vers l'Admin (la base vérifie elle-même, ce lien n'ouvre rien d'autre).
  sb().rpc("admin_statut").then(({ data }) => ($("#lien-admin").hidden = !["ok", "code_a_creer", "code_a_taper"].includes(data)), () => undefined);
}

function ligneMien(e) {
  const etat = etatMien(e, aujourdhui);
  const ligne = el("article", `mien${etat.passe ? " passe" : ""}`);
  const ico = el("span", "ico");
  ico.style.background = CATEGORIES[e.categorie].couleur;
  ico.innerHTML = svgIcone(e.categorie); // icône fixe de l'appli, jamais une donnée
  ico.setAttribute("aria-hidden", "true");
  const corps = el("div", "mien-corps");
  const pills = el("div", "pills");
  pills.append(el("span", "pdate", pastilleDate(e, aujourdhui)));
  if (etat.texte) pills.append(el("span", `etat${etat.alerte ? " alerte" : ""}`, etat.texte));
  corps.append(pills, el("b", "", e.titre), el("small", "", [e.lieu, e.village].filter(Boolean).join(" · ")));
  if (etat.carte) {
    const a = el("a", "", tr("Voir sur la carte"));
    a.href = `./?e=${encodeURIComponent(e.id)}#carte`; // relatif : marche aussi dans l'aperçu caché
    corps.append(a);
  }
  ligne.append(ico, corps);
  return ligne;
}

// Mes événements et Scannés par toi : deux listes repliées, avec leur nombre (demande d'Arnaud du 24 nov. 2026).
function remplir(cle, liste, vide) {
  const zone = $(`#liste-${cle}`);
  const nombre = $(`#n-${cle}`);
  nombre.textContent = String(liste.length);
  nombre.hidden = false;
  zone.replaceChildren(...(liste.length ? liste.map(ligneMien) : [el("p", "vide", vide)]));
}

async function chargerMiens() {
  const zone = $("#liste-miens");
  $("#n-miens").hidden = true;
  $("#d-scannes").hidden = true;
  zone.replaceChildren(squelettes(2));
  try {
    const { data, error } = await sb().from("evenements").select(`${COLONNES},visibilite,prive`).eq("cree_par", compte.id).order("date_debut").limit(500);
    if (error) throw error;
    const liste = (data ?? []).map((l) => ({ ...depuisLigne(l), visibilite: l.visibilite, prive: !!l.prive }));
    const { miens, scannes } = trierMiens(liste, aujourdhui);
    remplir("miens", miens, scannes.length ? tr("Tu n'as encore publié aucun événement toi-même.") : tr("Tu n'as encore publié aucun événement."));
    if (scannes.length) {
      remplir("scannes", scannes, "");
      $("#d-scannes").hidden = false;
    }
  } catch {
    zone.replaceChildren(el("p", "vide", tr("Tes événements n'ont pas pu être chargés. Réessaie dans un moment.")));
  }
}

brancherConnexion({ montrer, apres: (message) => demarrer(message) });

$("#deconnexion").addEventListener("click", async () => {
  await seDeconnecter();
  compte = null;
  oublierCreateur();
  montrer("connexion");
});

// Supprimer mon compte : comme dans l'appli (photos de profil, photos d'affiches, puis le compte dans la base).
const fenetre = $("#confirmer");
// S1 : on maintient le bouton 1,2 s pour supprimer ; au clavier, la fenêtre de confirmation reste.
const aideSupprimer = $("#aide-supprimer");
maintenirPourConfirmer($("#bouton-supprimer"), {
  confirmer: () => supprimerCompte($("#bouton-supprimer")),
  clavier: () => fenetre.showModal(),
  dire: (t) => ((aideSupprimer.textContent = t), (aideSupprimer.hidden = false)),
});
$("#non-supprimer").addEventListener("click", () => fenetre.close());
$("#oui-supprimer").addEventListener("click", (ev) => supprimerCompte(ev.currentTarget));
const supprimerCompte = (bouton) => occupe(bouton, async () => {
  aideSupprimer.hidden = true;
  const bloc = $("#supprimer");
  try {
    const id = compte?.id;
    if (!id) throw new Error(tr("Pas de compte"));
    for (const seau of ["photos-profil", "affiches"]) {
      // Une photo qui ne s'efface pas : on s'arrête avant de supprimer le compte, pour ne rien laisser derrière.
      const { data: fichiers, error: e1 } = await sb().storage.from(seau).list(id, { limit: 1000 });
      if (e1) throw e1;
      if (fichiers?.length) {
        const { error: e2 } = await sb().storage.from(seau).remove(fichiers.map((f) => `${id}/${f.name}`));
        if (e2) throw e2;
      }
    }
    const { error } = await sb().rpc("supprimer_mon_compte");
    if (error) throw error;
    await sb().auth.signOut({ scope: "local" });
    if (fenetre.open) fenetre.close();
    compte = null;
    erreur(bloc, "");
    montrer("connexion");
    const t = $("#t-cnx");
    t.textContent = tr("Ton compte est supprimé");
  } catch {
    if (fenetre.open) fenetre.close();
    erreur(bloc, tr("La suppression n'a pas marché. Réessaie."));
  }
});

// La session peut changer ailleurs (retour de Google ou Facebook, déconnexion dans un autre onglet).
try {
  sb().auth.onAuthStateChange((evenement) => {
    if (evenement === "SIGNED_IN" && !compte) setTimeout(demarrer, 0);
    if (evenement === "SIGNED_OUT" && compte) {
      compte = null;
      montrer("connexion");
    }
  });
} catch {
  // Supabase pas chargé : message ci-dessous
}
demarrer().catch(() => {
  $("#chargement").textContent = tr("La page ne se charge pas. Vérifie ta connexion et recharge la page.");
});
