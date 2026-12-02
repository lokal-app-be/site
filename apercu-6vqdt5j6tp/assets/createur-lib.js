// Espace créateur sur le site (Profil), comme l'écran « Espace créateur » de l'appli (src/app/createur, src/lib/createurs.ts).
// Fonctions sans écran, testées automatiquement (tests/createur.test.mjs). Toutes les règles (qui peut quoi) sont
// vérifiées par la base : le site ne fait qu'afficher.
import { normaliser } from "./lokal.js?v=2be0397a02";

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
export const texteStatut = (s) => (s === "annule" ? "Annulé" : s === "reporte" ? "Reporté" : s === "complet" ? "Complet" : "");

// Gestionnaires : la ligne sous le nom.
export const texteMembre = (statut) =>
  statut === "proprietaire" ? "Créateur du profil"
    : statut === "membre" ? "Peut publier, modifier et répondre aux messages"
    : statut === "invite" ? "Invitation envoyée"
    : "Demande l'accès";
export const nbGerants = (equipe) => equipe.filter((m) => m.statut === "membre" || m.statut === "invite").length;

// Les réponses de la base, en phrases (les mêmes que l'appli).
export const messageInvitation = (r) =>
  r === "ok" ? "Invitation envoyée. Il la verra dans son Espace créateur en se connectant avec cette adresse."
    : r === "plein" ? `${MAX_GERANTS} gérants au plus en plus de toi`
    : r === "deja" ? "Cette personne est déjà invitée"
    : "C'est ta propre adresse";
export const messageReponse = (r) => (r === "membre" ? "C'est fait : tu gères ce profil" : r === "plein" ? "L'équipe est déjà complète (3 gérants)" : "Invitation refusée");
export const messageDemande = (r) => (r === "ok" ? "Demande envoyée : le créateur du profil va te répondre" : r === "deja" ? "Tu as déjà demandé l'accès" : "Profil introuvable");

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
  if (String(nom ?? "").trim().length < 2) return { message: "Ajoute le nom du profil.", champ: "nom" };
  const co = communeReconnue(commune, lieux);
  if (!co) return { message: "Écris le nom d'une commune de Belgique (par exemple Tellin).", champ: "commune" };
  if (!telephoneValide(telephone)) return { message: "Ce numéro de téléphone n'est pas valable.", champ: "tel" };
  return null;
}

// Messages non lus (comme « Messages · 2 non lus » dans l'appli) : les conversations pas lues et pas supprimées.
export const nbNonLus = (convs) => (Array.isArray(convs) ? convs : []).filter((c) => c.non_lu && !c.supprime_le).length;
export const texteNonLus = (n) => (n ? `${n} message${n > 1 ? "s" : ""} non lu${n > 1 ? "s" : ""}` : "Aucun message non lu");
