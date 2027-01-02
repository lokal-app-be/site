// Espace créateur sur le site (Profil), comme l'écran « Espace créateur » de l'appli (src/app/createur, src/lib/createurs.ts).
// Fonctions sans écran, testées automatiquement (tests/createur.test.mjs). Toutes les règles (qui peut quoi) sont
// vérifiées par la base : le site ne fait qu'afficher.
import { tr } from "./langue.js";
import { normaliser } from "./lokal.js";

export const MAX_GERANTS = 3;
export const STATS_VIDES = { vues: 0, yVais: 0, interesses: 0, venus: 0, messages: 0, qr: 0 };

// Le pourcentage de « J'y vais » vraiment venus (0 si personne n'avait dit « J'y vais »).
export const pourcentage = (venus, annonces) => (annonces > 0 ? Math.round((100 * Math.min(venus, annonces)) / annonces) : 0);

// Les chiffres par événement, tels que la base les renvoie (stats_createur).
export function lireStats(lignes) {
  const out = {};
  for (const l of Array.isArray(lignes) ? lignes : []) {
    out[String(l.evenement)] = {
      vues: Number(l.vues) || 0, yVais: Number(l.y_vais) || 0, interesses: Number(l.interesses) || 0,
      venus: Number(l.venus) || 0, messages: Number(l.messages) || 0, qr: Number(l.qr) || 0,
    };
  }
  return out;
}
export const statsDe = (stats, id) => stats[id] ?? STATS_VIDES;

// Mes profils, tels que la base les renvoie (mes_createurs).
export const lireProfils = (lignes) => (Array.isArray(lignes) ? lignes : []).map((c) => ({ ...c, abonnes: Number(c.abonnes) || 0 }));

const dernierJour = (e) => e.dateFin || e.date;

// À venir (une série : seulement sa prochaine date) et passés (les 30 derniers, sans les annulés, du plus récent au plus ancien).
export function trierCreateur(evs, aujourdhui) {
  const tries = [...evs].sort((a, b) => `${a.date} ${a.heure || ""}`.localeCompare(`${b.date} ${b.heure || ""}`));
  const vuSerie = new Set();
  const aVenir = tries.filter((e) => dernierJour(e) >= aujourdhui).filter((e) => !e.serie || (!vuSerie.has(e.serie) && !!vuSerie.add(e.serie)));
  const passes = tries.filter((e) => dernierJour(e) < aujourdhui && e.statut !== "annule").reverse().slice(0, 30);
  return { aVenir, passes };
}

// Les quatre chiffres du haut (vues, « J'y vais », messages sur tous les événements du profil) et la présence moyenne.
export function totaux(evs, stats, passes) {
  const t = evs.reduce((a, e) => {
    const s = statsDe(stats, e.id);
    return { vues: a.vues + s.vues, yVais: a.yVais + s.yVais, messages: a.messages + s.messages };
  }, { vues: 0, yVais: 0, messages: 0 });
  const annonces = passes.reduce((n, e) => n + statsDe(stats, e.id).yVais, 0);
  const venus = passes.reduce((n, e) => n + statsDe(stats, e.id).venus, 0);
  return { ...t, presence: pourcentage(venus, annonces) };
}

// « Annulé », « Reporté », « Complet » à côté de la date (rien pour un événement prévu).
export const texteStatut = (s) => (s === "annule" ? tr("Annulé") : s === "reporte" ? tr("Reporté") : s === "complet" ? tr("Complet") : "");

// Gestionnaires : la ligne sous le nom.
export const texteMembre = (statut) =>
  statut === "proprietaire" ? tr("Créateur du profil")
    : statut === "membre" ? tr("Peut publier, modifier et répondre aux messages")
    : statut === "invite" ? tr("Invitation envoyée")
    : tr("Demande l'accès");
export const nbGerants = (equipe) => equipe.filter((m) => m.statut === "membre" || m.statut === "invite").length;

// Les réponses de la base, en phrases (les mêmes que l'appli).
export const messageInvitation = (r) =>
  r === "ok" ? tr("Invitation envoyée. Il la verra dans son Espace créateur en se connectant avec cette adresse.")
    : r === "plein" ? tr("{1} gérants au plus en plus de toi", [MAX_GERANTS])
    : r === "deja" ? tr("Cette personne est déjà invitée")
    : tr("C'est ta propre adresse");
export const messageReponse = (r) => (r === "membre" ? tr("C'est fait : tu gères ce profil") : r === "plein" ? tr("L'équipe est déjà complète (3 gérants)") : tr("Invitation refusée"));
export const messageDemande = (r) => (r === "ok" ? tr("Demande envoyée : le créateur du profil va te répondre") : r === "deja" ? tr("Tu as déjà demandé l'accès") : tr("Profil introuvable"));

// Nouveau profil : la commune telle qu'elle est écrite dans la liste des lieux de Belgique (un village donne sa commune).
export function communeReconnue(texte, lieux) {
  const n = normaliser(texte ?? "");
  if (!n) return null;
  const l = lieux.find((x) => normaliser(x.commune) === n) ?? lieux.find((x) => normaliser(x.nom) === n);
  return l ? l.commune : null;
}
export const telephoneValide = (t) => !String(t ?? "").trim() || /^[0-9 +./()-]{6,20}$/.test(String(t).trim());

// Nouveau profil : le premier problème à corriger, ou null.
export function verifierProfil({ nom, commune, telephone }, lieux) {
  if (String(nom ?? "").trim().length < 2) return { message: tr("Ajoute le nom du profil."), champ: "nom" };
  const co = communeReconnue(commune, lieux);
  if (!co) return { message: tr("Écris le nom d'une commune de Belgique (par exemple Tellin)."), champ: "commune" };
  if (!telephoneValide(telephone)) return { message: tr("Ce numéro de téléphone n'est pas valable."), champ: "tel" };
  return null;
}

// Messages non lus (comme « Messages · 2 non lus » dans l'appli) : les conversations pas lues et pas supprimées.
export const nbNonLus = (convs) => (Array.isArray(convs) ? convs : []).filter((c) => c.non_lu && !c.supprime_le).length;
export const texteNonLus = (n) => (n ? (n > 1 ? tr("{1} messages non lus", [n]) : tr("1 message non lu")) : tr("Aucun message non lu"));

// ---- Carte des boissons de l'organisateur (Arnaud, 17-18 déc. 2026 ; mêmes règles que l'appli) ----
// Une carte permanente par profil ; pour un événement : pas de carte, la permanente, ou une carte spéciale.
export const MAX_BOISSONS = 200;
export const CHAMPS_CARTE = "id, createur, evenement, boissons_carte(categorie, nom, prix, ordre)";
// « 2,50 » ou « 2.5 » → 2.5 ; vide, zéro ou faux → null
export function lirePrixBoisson(p) {
  const t = String(p ?? "").trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const v = Number(t);
  return v > 0 && v < 1000 ? Math.round(v * 100) / 100 : null;
}
export const prixTexte = (v) => `${Number(v).toFixed(2).replace(".", ",")} €`;
export const prixChamp = (v) => Number(v).toFixed(2).replace(".", ",");
export function versCarte(l) {
  if (!l) return null;
  const b = [...(l.boissons_carte ?? [])].sort((a, z) => a.ordre - z.ordre);
  return { id: l.id, createur: l.createur, evenement: l.evenement ?? null, boissons: b.map((x) => ({ categorie: x.categorie, nom: x.nom, prix: Number(x.prix) })) };
}
export const categoriesDe = (boissons) => [...new Set(boissons.map((b) => b.categorie))];
// « 12 boissons · 3 catégories » et « Bière 2,50 € · Spéciale 3,50 € · Soft 2 €… »
export function resumeCarte(boissons) {
  const n = boissons.length, k = categoriesDe(boissons).length;
  const apercu = boissons.slice(0, 3).map((b) => `${b.nom} ${prixTexte(b.prix).replace(",00 €", " €")}`).join(" · ");
  return { compte: `${n > 1 ? tr("{1} boissons", [n]) : tr("{1} boisson", [n])} · ${k > 1 ? tr("{1} catégories", [k]) : tr("{1} catégorie", [k])}`, apercu: apercu + (n > 3 ? "…" : "") };
}
// Une boisson ajoutée va à la fin de sa catégorie (les catégories restent groupées).
export function ajouterBoisson(lignes, nouvelle) {
  const fin = lignes.map((l) => l.categorie).lastIndexOf(nouvelle.categorie);
  return fin < 0 ? [...lignes, nouvelle] : [...lignes.slice(0, fin + 1), nouvelle, ...lignes.slice(fin + 1)];
}
// Avant d'enregistrer : un message d'erreur, ou la liste prête pour le serveur.
export function verifierCarte(lignes) {
  if (!lignes.length) return { erreur: tr("Ajoute au moins une boisson.") };
  if (lignes.length > MAX_BOISSONS) return { erreur: tr("{1} boissons au plus.", [MAX_BOISSONS]) };
  const mauvaise = lignes.find((l) => !l.nom.trim() || !lirePrixBoisson(l.prix));
  if (mauvaise) return { erreur: mauvaise.nom.trim() ? tr("Prix obligatoire : vérifie « {1} ».", [mauvaise.nom.trim()]) : tr("Chaque boisson a besoin d'un nom.") };
  return { boissons: lignes.map((l) => ({ categorie: l.categorie.trim().slice(0, 30) || tr("Boissons"), nom: l.nom.trim().slice(0, 40), prix: lirePrixBoisson(l.prix) })) };
}
// Le choix enregistré pour un événement : la carte qu'il montre (ou aucune), comparée à la permanente.
export const choixCarte = (carteLiee, permanenteId) => (!carteLiee ? "aucune" : carteLiee === permanenteId ? "permanente" : "speciale");
export const TEXTES_CHOIX_CARTE = { aucune: tr("Pas de carte"), permanente: tr("Ma carte permanente"), speciale: tr("Carte spéciale") };
export function messageErreurCarte(e) {
  const m = String(e?.message ?? "");
  if (/Prix obligatoire|Ajoute au moins|200 boissons|Crée d'abord/.test(m)) return m;
  if (/network|fetch|Failed/i.test(m)) return tr("Pas de connexion. Vérifie ton internet et réessaie.");
  if (/gérants/i.test(m)) return tr("Seuls les gérants de ce profil peuvent modifier sa carte.");
  return tr("Ça n'a pas marché. Réessaie dans un instant.");
}
