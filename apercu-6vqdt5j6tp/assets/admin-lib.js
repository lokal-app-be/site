// Admin Lokal sur le site : les règles et les textes de l'écran Admin de l'appli (src/lib/admin.ts, src/lib/scan.ts).
// Fonctions sans écran, testées automatiquement (tests/admin.test.mjs). Toute la sécurité est dans la base :
// chaque fonction « admin_… » ou « fondateur_… » vérifie le rôle de la personne connectée.
import { normaliser, estCategorie, chercherLieux, distanceKm, ajouterJours, formatJour } from "./lokal.js?v=ca179a3d96";

export const MOTIFS = [
  { code: "infos_fausses", texte: "Les infos sont fausses ou ont changé" },
  { code: "annule", texte: "Événement annulé" },
  { code: "arnaque", texte: "Arnaque ou faux événement" },
  { code: "choquant", texte: "Contenu choquant ou illégal" },
];
export const texteMotif = (m) => MOTIFS.find((x) => x.code === m)?.texte ?? m;
export const SIGNALEMENTS_POUR_MASQUER = 3;

export const LIGNES_STATS = [
  ["Utilisateurs", [
    ["comptes", "Comptes"], ["comptes_7j", "Nouveaux comptes cette semaine"], ["comptes_mois", "Nouveaux comptes ce mois"],
    ["supprimes_7j", "Comptes supprimés cette semaine"], ["supprimes_mois", "Comptes supprimés ce mois"], ["supprimes_total", "Comptes supprimés en tout"],
    ["invites", "Invités (sans compte)"], ["invites_7j", "Nouveaux invités cette semaine"], ["connectes_7j", "Personnes connectées cette semaine"],
  ]],
  ["Événements", [
    ["evenements_a_venir", "À venir sur la carte"], ["we_ce", "Ce week-end"], ["we_prochain", "Le week-end prochain"], ["certifies_a_venir", "Dont certifiés"], ["evenements_7j", "Ajoutés cette semaine"],
    ["publies_7j", "Publiés par un organisateur cette semaine"], ["scannes_7j", "Scannés ou importés cette semaine"], ["evenements_total", "En tout depuis le début"],
  ]],
  ["Sorties", [["y_vais", "« J'y vais »"], ["interesse", "« Intéressé »"], ["participations_7j", "Nouveaux choix cette semaine"]]],
  ["Scans d'affiches", [["scans_aujourdhui", "Aujourd'hui"], ["scans_mois", "Ce mois"], ["scans_mois_sonnet", "Dont affiches difficiles (plus chères)"]]],
  ["Amis et messages", [["amities", "Paires d'amis"], ["demandes_attente", "Demandes d'ami en attente"], ["conversations", "Conversations"], ["messages_7j", "Messages cette semaine"]]],
  ["Sécurité", [
    ["signalements_attente", "Événements signalés à traiter"], ["evenements_masques", "Événements masqués (3 signalements)"], ["evenements_retires", "Événements retirés"],
    ["messages_signales_attente", "Messages signalés à traiter"], ["admins", "Admins"], ["invitations", "Invitations en attente"],
  ]],
];
export const formatNombre = (v) => (typeof v === "number" || /^\d+$/.test(String(v)) ? Number(v).toLocaleString("fr-BE") : String(v ?? "—"));

// ---- Quand Lokal sert le plus (compteur anonyme, 4 dernières semaines, heure belge) ----
const nombres = (v, n) => Array.from({ length: n }, (_, i) => Number(v?.[i]) || 0);
export function lireActivite(d) {
  d = d ?? {};
  return {
    ouverturesHeure: nombres(d.ouvertures_heure, 24),
    ouverturesJour: nombres(d.ouvertures_jour, 7),
    actionsHeure: nombres(d.actions_heure, 24),
    ecrans: Object.entries(d.ecrans ?? {}).map(([k, v]) => [k, Number(v) || 0]).sort((a, b) => b[1] - a[1]),
  };
}
// Écrans les plus vus, en % de toutes les vues d'écran (demande d'Arnaud du 25 nov. 2026).
// Arrondi à l'unité ; un écran vu mais sous 1 % affiche « < 1 % » plutôt que 0 %.
export function partsEcrans(ecrans) {
  const total = ecrans.reduce((t, [, v]) => t + v, 0);
  return ecrans.map(([k, v]) => {
    const pct = total ? (v / total) * 100 : 0;
    return { k, v, pct, texte: v > 0 && pct < 1 ? "< 1 %" : `${Math.round(pct)} %` };
  });
}
export const NOMS_ECRANS = {
  carte: "Carte", liste: "Liste", fiche: "Fiche d'un événement", ajouter: "Ajouter / Modifier", scan: "Scanner une affiche",
  profil: "Profil", amis: "Amis", messages: "Messages", notifications: "Notifications", "week-end": "Ce week-end à…",
};
export const JOURS_COURTS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const JOURS_LONGS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
export const estNuit = (h) => h >= 22 || h < 6;
export function resumeActivite(a) {
  const total = a.ouverturesHeure.reduce((x, y) => x + y, 0);
  if (!total) return null;
  const h = a.ouverturesHeure.indexOf(Math.max(...a.ouverturesHeure));
  const j = a.ouverturesJour.indexOf(Math.max(...a.ouverturesJour));
  const nuit = a.ouverturesHeure.reduce((x, n, i) => x + (estNuit(i) ? n : 0), 0);
  return { pointe: `${h} h – ${(h + 1) % 24} h`, jour: JOURS_LONGS[j], nuit: Math.round((nuit * 100) / total) };
}

// ---- Alertes d'abus ----
export const RAISONS_ETOILES = { parrainage: "parrainages", scan: "scans", presence: "présences", partage: "partages", organiser: "organisateur", photo: "photos" };
export const detailAlerte = (d) =>
  Object.entries(d ?? {}).sort((a, b) => b[1] - a[1]).map(([r, n]) => `${n} ★ ${RAISONS_ETOILES[r] ?? r}`).join(" · ");

// ---- Événements sans rue, par commune ----
export function parCommune(lignes, communeDe) {
  const m = new Map();
  for (const l of lignes) {
    const c = communeDe(l.village);
    const x = m.get(c) ?? { commune: c, total: 0, sansRue: 0 };
    x.total += Number(l.total) || 0;
    x.sansRue += Number(l.sans_rue) || 0;
    m.set(c, x);
  }
  return [...m.values()].sort((a, b) => b.sansRue - a.sansRue || a.commune.localeCompare(b.commune, "fr"));
}
// La commune d'un village (liste des villages de Belgique) ; inconnu : le nom tel quel.
export function communeDuVillage(village, lieux) {
  const n = normaliser(String(village).replace(/\s*\(.*\)\s*$/, ""));
  const l = lieux.find((x) => normaliser(x.nom) === n);
  return l ? l.commune : String(village);
}

// ---- Scanner (texte, lien ou photo) : les brouillons, comme l'appli ----
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;
const coupe = (s, n) => (typeof s === "string" ? s.trim().slice(0, n) : "");
const BELGIQUE = /^(be|bel|belgique|belgium|belgie|belgië)$/i;
export const lienSourceValide = (u) => {
  const t = u.trim();
  if (t.length > 300 || !/^https?:\/\/[^\s]+$/.test(t)) return false;
  try {
    const l = new URL(t);
    return !l.username && !l.password; // pas d'identifiant caché dans le lien
  } catch {
    return false;
  }
};
export function nomSource(u) {
  const t = u.trim();
  if (/facebook\.com|fb\.com|fb\.me/i.test(t)) return "Facebook";
  if (/instagram\.com/i.test(t)) return "Instagram";
  return (t.replace(/^https?:\/\/(www\.)?/i, "").split(/[/?#]/)[0] || "un texte en ligne").slice(0, 40);
}

export function lirePrixTexte(t) {
  const res = [];
  for (const morceau of t.split(/[;/\n]|,(?!\d)| - |\bet\b/i)) {
    const m = morceau.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:€|eur|euros?)/i) ?? morceau.match(/(?:€|eur)\s*(\d+(?:[.,]\d{1,2})?)/i);
    if (!m) continue;
    const montant = Number(m[1].replace(",", "."));
    if (!Number.isFinite(montant) || montant < 0 || montant > 999) continue;
    let nom = morceau.replace(m[0], "").replace(/[:()]/g, " ").replace(/\s+/g, " ").trim();
    nom = nom ? nom.charAt(0).toUpperCase() + nom.slice(1) : "Entrée";
    res.push({ nom: nom.slice(0, 30), montant });
  }
  return res.slice(0, 6);
}

export function versBrouillons(l, aujourdhui) {
  return (l?.evenements ?? []).map((x, i) => {
    const date = DATE.test(x.date) ? x.date : "";
    const dateFin = DATE.test(x.date_fin) && x.date_fin > date ? x.date_fin : null;
    const pays = coupe(x.pays, 20);
    const prixTexte = coupe(x.prix, 120);
    return {
      cle: `${i}-${normaliser(x.titre || "").replace(/[^a-z0-9]+/g, "-")}-${date}`,
      titre: coupe(x.titre, 60),
      categorie: estCategorie(x.categorie) ? x.categorie : "autre",
      date, dateFin,
      // Heure pas écrite : vide, l'événement sera « Heure à préciser » (comme l'appli depuis la v26).
      heure: HEURE.test(x.heure) ? x.heure : "",
      heureFin: HEURE.test(x.heure_fin) ? x.heure_fin : null,
      lieu: coupe(x.lieu, 50), rue: coupe(x.rue, 60), numero: coupe(x.numero, 8),
      codePostal: /^\d{4}$/.test(x.code_postal?.trim() ?? "") ? x.code_postal.trim() : "",
      village: coupe(x.village, 40), commune: coupe(x.commune, 40),
      organisateur: coupe(x.organisateur, 60) || "Organisateur inconnu",
      email: coupe(x.email, 80),
      prixTexte, prix: lirePrixTexte(prixTexte),
      description: coupe(x.description, 2000),
      resume: !!x.resume,
      cadre: Array.isArray(x.cadre) ? x.cadre : [],
      etranger: !!pays && !BELGIQUE.test(pays),
      passe: !date || (dateFin ?? date) < aujourdhui,
    };
  });
}

// L'affiche seule, découpée dans la photo d'après le cadre lu par Claude : [gauche, haut, droite, bas] de 0 à 1.
export function cadreValide(c) {
  return (
    Array.isArray(c) && c.length === 4 && c.every((v) => typeof v === "number" && v >= 0 && v <= 1) &&
    c[2] > c[0] && c[3] > c[1] && (c[2] - c[0]) * (c[3] - c[1]) > 0.03
  );
}
// Le cadre en pixels ; null : toute la photo (pas de cadre, ou le cadre couvre déjà toute la photo).
export function cadrePixels(c, largeur, hauteur) {
  if (!cadreValide(c) || (c[0] < 0.02 && c[1] < 0.02 && c[2] > 0.98 && c[3] > 0.98)) return null;
  return { x: Math.round(c[0] * largeur), y: Math.round(c[1] * hauteur), l: Math.round((c[2] - c[0]) * largeur), h: Math.round((c[3] - c[1]) * hauteur) };
}
// Le côté le plus long de la photo envoyée à la lecture (comme l'appli).
export const COTE_MAX = 1600;
export function tailleScan(l, h, max = COTE_MAX) {
  if (Math.max(l, h) <= max) return { l, h };
  return l >= h ? { l: max, h: Math.round((h * max) / l) } : { l: Math.round((l * max) / h), h: max };
}


// D'où vient un événement non certifié (mêmes mots que l'appli).
export const ORIGINES = { affiche: "affiche scannée", import: "importé", agenda: "agenda de la commune" };
export const texteOrigine = (source) => ORIGINES[source] ?? "publié par un invité";
export const pluriel = (n, mot, motPluriel = mot + "s") => `${n} ${n > 1 ? motPluriel : mot}`;

// Filtre des non certifiés : recherche sans accents sur le titre, l'organisateur, le village ; et l'origine.
export function filtrerNonCertifies(liste, q, origine) {
  const n = normaliser(q);
  return liste.filter((e) => {
    if (origine === "affiche" && e.source !== "affiche") return false;
    if (origine === "import" && e.source !== "import") return false;
    if (origine === "invite" && (e.source === "affiche" || e.source === "import" || e.source === "agenda")) return false;
    return !n || [e.titre, e.organisateur, e.village].some((t) => normaliser(t ?? "").includes(n));
  });
}

// Journal des imports : « OK · 38 s », ou l'erreur.
export function dureeImport(debut, fin) {
  if (!debut || !fin) return "";
  const s = Math.max(0, Math.round((Date.parse(fin) - Date.parse(debut)) / 1000));
  return s < 90 ? `${s} s` : `${Math.round(s / 60)} min`;
}

export function trouverLieu(b, lieux) {
  const commune = normaliser(b.commune);
  const memeCommune = (l) => !commune || normaliser(l.commune) === commune || normaliser(l.nom) === commune;
  // Règle S2 (relecture du 2 déc. 2026, « Sorry c'est Jeudi » placé à On) : un nom de 3 lettres ou moins (On, Ave, Ny…)
  // ne compte que s'il vient avec son code postal. Sinon le lieu est demandé avant de publier.
  const tropCourt = (q) => normaliser(q).replace(/[^a-z]/g, "").length <= 3 && !String(b.codePostal ?? "").trim();
  for (const q of [b.village, b.commune]) {
    if (!q.trim() || tropCourt(q)) continue;
    const exact = lieux.find((l) => normaliser(l.nom) === normaliser(q) && memeCommune(l));
    if (exact) return exact;
    const proche = chercherLieux(q, lieux, 5).find(memeCommune);
    if (proche && normaliser(proche.nom).startsWith(normaliser(q).slice(0, 4))) return proche;
  }
  return null;
}

export const RAYON_DOUBLON_KM = 3;
const motsTitre = (t) => normaliser(t).replace(/[^a-z0-9]+/g, " ").trim();
const motsUtiles = (t) => new Set(motsTitre(t).split(" ").filter((m) => m.length > 2));
// Même village et même jour, titres différents (« La Tournée des Corridas » et « Corrida de Noël Wellin »,
// remarque d'Arnaud du 1er déc. 2026) : un mot distinctif en commun suffit (corrida = corridas).
// Les mots trop courants (noël, fête, soirée…) et le nom du village ne comptent pas. Même liste que l'appli.
const MOTS_COURANTS = new Set([
  "noel", "fete", "fetes", "soiree", "soirees", "grand", "grande", "edition", "saison", "annuel", "annuelle", "nouvel", "nouvelle",
  "journee", "village", "commune", "place", "salle", "decembre", "janvier", "fevrier", "novembre", "octobre", "septembre",
  "vendredi", "samedi", "dimanche", "retour", "special", "speciale", "sainte", "saint", "annee",
  // Genres d'activités : deux concerts différents le même soir dans le même village restent deux événements.
  "concert", "spectacle", "theatre", "balade", "marche", "souper", "diner", "repas", "tournoi", "brocante", "cinema",
  "exposition", "atelier", "ateliers", "stage", "conference", "course", "animation", "animations", "festival",
]);
const racine = (m) => m.replace(/(s|x)$/, "");
const motsDistinctifs = (t, village) => {
  const v = new Set(motsTitre(village).split(" ").map(racine));
  return new Set([...motsUtiles(t)].filter((m) => m.length >= 5 && !MOTS_COURANTS.has(m)).map(racine).filter((m) => !v.has(m)));
};
export function titresLies(a, b, village) {
  if (titresProches(a, b)) return true;
  const ma = motsDistinctifs(a, village);
  for (const m of motsDistinctifs(b, village)) if (ma.has(m)) return true;
  return false;
}
export function titresProches(a, b) {
  const t = motsTitre(a);
  const u = motsTitre(b);
  if (!t || !u) return false;
  if (u === t || (Math.min(u.length, t.length) >= 6 && (u.includes(t) || t.includes(u)))) return true;
  const ma = motsUtiles(a);
  const mb = motsUtiles(b);
  if (!ma.size || !mb.size) return false;
  const [petit, grand] = ma.size <= mb.size ? [ma, mb] : [mb, ma];
  let communs = 0;
  for (const m of petit) if (grand.has(m)) communs++;
  return communs / petit.size >= 0.6;
}
// Règle S4 (relecture du 2 déc. 2026) : deux villages de la même commune comptent comme le même lieu
// (« Parade de Noël Ave et Auffe » et la parade des tracteurs à Ave-et-Auffe ; Anlier et Léglise).
export function dejaSurLokal(b, existants, lieu, lieux = []) {
  const officielle = (l) => normaliser(l?.communeOfficielle ?? l?.commune ?? "");
  const commune = officielle(lieu);
  const memeCommune = (village) => !!commune && lieux.some((l) => normaliser(l.nom) === normaliser(village) && officielle(l) === commune);
  return (
    existants.find((e) => {
      if (!(e.date <= b.date && (e.dateFin ?? e.date) >= b.date)) return false;
      const memeVillage = !!lieu && (normaliser(e.village) === normaliser(lieu.nom) || memeCommune(e.village));
      if (lieu && !memeVillage && distanceKm(e, lieu) > RAYON_DOUBLON_KM) return false;
      return memeVillage && e.date === b.date ? titresLies(b.titre, e.titre, lieu.nom) : titresProches(b.titre, e.titre);
    }) ?? null
  );
}

// Messages d'erreur du scan (mêmes codes que la fonction « lire-affiche »).
export function messageScan(code) {
  return {
    limite: "Plafond atteint : 300 scans par jour pour l'équipe Lokal.",
    pas_de_cle: "Le scan n'est pas encore branché sur le serveur.",
    occupe: "Le serveur est occupé. Réessaie dans un instant.",
    admin: "Lire plusieurs photos ensemble est réservé à l'équipe Lokal.",
    lien: "Ce lien ne s'ouvre pas. Copie plutôt le texte de la page.",
    reseau_social: "Facebook et Instagram ne se lisent pas par un lien. Copie le texte du post à la place.",
    page: "Cette page n'a pas assez de texte à lire.",
    reseau: "Pas de connexion. Vérifie ton internet et réessaie.",
  }[code] ?? "La lecture n'a pas marché. Réessaie, ou essaie avec une autre photo.";
}

// Inviter un admin : une adresse complète (même règle que l'appli).
export const emailAdminValide = (t) => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(t.trim()) && t.trim().length <= 254;

// ---- Code Google Authenticator de l'équipe (comme l'appli, décision d'Arnaud du 24 nov. 2026) ----
// Réponse de admin_statut() : « non », « code_a_creer », « code_a_taper » ou « ok ». Tout le reste : « non ».
export const lireStatutAdmin = (v) => (["code_a_creer", "code_a_taper", "ok"].includes(v) ? v : "non");
export const codeValide = (s) => /^\d{6}$/.test(String(s ?? "").trim());
export function messageErreurCode(e) {
  const m = e && typeof e === "object" && "message" in e ? String(e.message) : "";
  const code = e && typeof e === "object" && "code" in e ? String(e.code) : "";
  if (code === "mfa_verification_failed" || /invalid|expired/i.test(m)) return "Ce code n'est pas bon. Prends le code affiché maintenant dans Google Authenticator.";
  if (/network|fetch|Failed/i.test(m)) return "Pas de connexion. Vérifie ton internet et réessaie.";
  return "Ça n'a pas marché. Réessaie dans un instant.";
}
// Le carré QR envoyé par Supabase (« data:image/svg+xml;utf-8,<svg…> ») : on ré-encode le dessin pour que
// tous les navigateurs l'affichent. Seule une image SVG fournie ainsi est acceptée, jamais une adresse.
export function imageQr(brut) {
  const m = /^data:image\/svg\+xml(?:;[^,]*)?,([\s\S]*)$/.exec(String(brut ?? ""));
  if (!m) return "";
  let svg = m[1];
  if (!svg.trimStart().startsWith("<")) {
    try {
      svg = decodeURIComponent(svg);
    } catch {
      return "";
    }
  }
  return svg.trimStart().startsWith("<svg") || svg.trimStart().startsWith("<?xml") ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : "";
}

// ---------- Capture d'écran (appli 28.1-28.2, 1er déc. 2026) ----------
// Facebook, Instagram, site web : jamais la photo sur la fiche (noms, photos de profil, commentaires…),
// Lokal dessine l'affiche à la place. Reconnue par la lecture (capture_ecran) ou par le nom du fichier.
export const NOM_CAPTURE = /screen[\s_-]?shot|capture[\s_-]?d?[\s_'-]?[ée]cran|bildschirmfoto|schermafbeelding/i;
export const estCapture = (nomFichier) => !!nomFichier && NOM_CAPTURE.test(nomFichier);

// ---------- Compléter un événement déjà sur Lokal (choix 1 d'Arnaud, 1er déc. 2026, appli 28.3) ----------
// Le scan remplit seulement les cases vides d'un événement non certifié (affiche scannée, infos importées,
// agenda d'une commune). La base revérifie tout (completer_evenement) : ceci montre d'avance ce qui sera ajouté.
export const NOMS_COMPLEMENTS = {
  heure: "l'heure", heure_fin: "l'heure de fin", prix: "le prix", lieu: "la salle", rue: "l'adresse", description: "la description", photo: "l'affiche",
};
const plein = (s) => !!s && String(s).trim() !== "";
export function aCompleter(b, photo, e) {
  if (e.certifie || e.prive || e.statut === "annule" || !["affiche", "import", "agenda"].includes(e.source)) return [];
  const r = [];
  const heure = plein(b.heure) && !plein(e.heure);
  if (heure) r.push("heure");
  if (plein(b.heureFin) && !plein(e.heureFin) && (plein(e.heure) || heure)) r.push("heure_fin");
  if (b.prix.length && !(e.prix ?? []).length) r.push("prix");
  if (plein(b.lieu) && !plein(e.lieu)) r.push("lieu");
  if (plein(b.rue) && !plein(e.rue)) r.push("rue");
  if (plein(b.description) && !plein(e.description)) r.push("description");
  if (photo && !e.photo) r.push("photo");
  return r;
}
// « l'heure, le prix et l'affiche »
export function listeAjouts(champs) {
  const n = champs.filter((c) => c in NOMS_COMPLEMENTS).map((c) => NOMS_COMPLEMENTS[c]);
  return n.length <= 1 ? n[0] ?? "" : `${n.slice(0, -1).join(", ")} et ${n[n.length - 1]}`;
}
// « L'heure et le prix ajoutés à « Bal du Patro » »
export function texteComplement(champs, titre) {
  const liste = listeAjouts(champs);
  if (!liste) return `Rien de nouveau à ajouter à « ${titre} »`;
  const n = champs.filter((c) => c in NOMS_COMPLEMENTS).length;
  return `${liste.charAt(0).toUpperCase()}${liste.slice(1)} ajouté${n > 1 ? "s" : ""} à « ${titre} »`;
}

// ---------- Plusieurs lectures du même événement dans un même scan (appli 28.4 à 28.5, 1er déc. 2026) ----------
const INCONNU = "Organisateur inconnu";
const villagesCompatibles = (a, b) => !a.trim() || !b.trim() || normaliser(a) === normaliser(b);
const finDe = (x) => x.dateFin ?? x.date;
// Même événement : titre proche, village identique ou inconnu, et des jours qui se recouvrent ou se suivent
// (« Noël à Saint-Hubert » ven. 11, sam. 12 et dim. 13 = un seul événement).
export function memeEvenementLu(a, b) {
  const seSuivent = b.date <= ajouterJours(finDe(a), 1) && a.date <= ajouterJours(finDe(b), 1);
  if (!seSuivent || !villagesCompatibles(a.village, b.village)) return false;
  // Le même jour, dans le même village connu : un mot distinctif en commun suffit.
  const village = a.village.trim() && b.village.trim() ? a.village : "";
  return a.date === b.date && village ? titresLies(a.titre, b.titre, village) : titresProches(a.titre, b.titre);
}
const joursDe = (x) => x.horaires ?? (x.dateFin ? [] : [{ date: x.date, heure: x.heure, heureFin: x.heureFin }]);
export function fusionnerBrouillons(a, b) {
  const texte = (x, y) => (x.trim() ? x : y);
  const plusLong = (x, y) => (y.trim().length > x.trim().length ? y : x);
  const description = plusLong(a.description, b.description);
  const prixDe = b.prix.length > a.prix.length ? b : a;
  const horaires = [...joursDe(a)];
  for (const j of joursDe(b)) {
    const k = horaires.findIndex((h) => h.date === j.date);
    if (k < 0) horaires.push(j);
    else if ((!horaires[k].heure && j.heure) || (horaires[k].heure === j.heure && !horaires[k].heureFin && j.heureFin)) horaires[k] = j;
  }
  horaires.sort((x, y) => (x.date < y.date ? -1 : 1));
  const progDe = (x) => x.programme ?? (x.heure ? [{ heure: x.heure, titre: x.titre }] : []);
  const programme = a.date === b.date ? [...progDe(a)] : undefined;
  if (programme) for (const q of progDe(b)) if (!programme.some((x) => x.heure === q.heure && normaliser(x.titre) === normaliser(q.titre))) programme.push(q);
  programme?.sort((x, y) => (x.heure < y.heure ? -1 : 1));
  const memeJourDeuxHeures = a.date === b.date && !!a.heure && !!b.heure && a.heure !== b.heure;
  const debut = a.date < b.date ? a.date : b.date;
  const fin = finDe(a) > finDe(b) ? finDe(a) : finDe(b);
  return {
    ...a,
    categorie: a.categorie === "autre" ? b.categorie : a.categorie,
    date: debut,
    dateFin: fin > debut ? fin : null,
    // Même jour, deux heures (deux concerts d'une même fête) : de la première heure à la dernière.
    heure: memeJourDeuxHeures ? (a.heure < b.heure ? a.heure : b.heure) : texte(a.heure, b.heure),
    heureFin: memeJourDeuxHeures ? [a.heureFin, b.heureFin, a.heure, b.heure].filter(Boolean).sort().pop() ?? null : a.heureFin || b.heureFin,
    lieu: texte(a.lieu, b.lieu),
    rue: texte(a.rue, b.rue),
    numero: a.rue.trim() ? a.numero : texte(a.numero, b.numero),
    codePostal: texte(a.codePostal, b.codePostal),
    village: texte(a.village, b.village),
    commune: texte(a.commune, b.commune),
    organisateur: a.organisateur && a.organisateur !== INCONNU ? a.organisateur : b.organisateur || a.organisateur,
    email: texte(a.email, b.email),
    prixTexte: prixDe.prixTexte,
    prix: prixDe.prix,
    description,
    resume: description === a.description ? a.resume : b.resume,
    etranger: a.etranger && b.etranger,
    passe: a.passe && b.passe,
    horaires,
    programme,
  };
}
// Le programme d'une même journée (« 19:00 Gary Gang · 21:00 la Sono du Borq »), ajouté à la description.
export function finaliserProgramme(b) {
  const p = b.programme ?? [];
  if (p.length < 2 || new Set(p.map((x) => x.heure)).size < 2) return b;
  const ligne = p.map((x) => `${x.heure} ${x.titre}`).join(" · ");
  const sans = b.description.replace(/\n?Programme : [^\n]*$/, "").trim();
  return { ...b, description: `${sans}${sans ? "\n" : ""}Programme : ${ligne}.`.slice(0, 2000) };
}
// Après la fusion de plusieurs jours : l'heure du premier jour, et l'horaire de chaque jour dans la description
// quand il change d'un jour à l'autre (un événement Lokal n'a qu'une heure de début et de fin).
export function finaliserJours(b) {
  const h = (b.horaires ?? []).filter((x) => x.date >= b.date && x.date <= finDe(b));
  if (h.length < 2) return b;
  const premier = h.find((x) => x.heure) ?? h[0];
  const memes = h.every((x) => x.heure === premier.heure && x.heureFin === premier.heureFin);
  const heure = premier.heure || b.heure;
  if (memes) return { ...b, heure, heureFin: premier.heureFin ?? b.heureFin };
  const jour = (iso) => formatJour(iso).replace(/^./, (c) => c.toLowerCase());
  const ligne = h
    .filter((x) => x.heure)
    .map((x) => `${jour(x.date)} ${x.heureFin ? `de ${x.heure} à ${x.heureFin}` : `dès ${x.heure}`}`)
    .join(", ");
  const sans = b.description.replace(/\n?Horaires : [^\n]*$/, "").trim();
  const description = ligne ? `${sans}${sans ? "\n" : ""}Horaires : ${ligne}.`.slice(0, 2000) : b.description;
  return { ...b, heure, heureFin: null, description };
}
// Deux lectures du même jour, venues du même endroit d'une même photo (cadres qui se recouvrent en grande partie) :
// c'est une seule affiche, par exemple un programme de plusieurs concerts.
export function memeAffiche(x, p) {
  if (!x.origine || x.origine !== p.origine || x.b.date !== p.b.date) return false;
  const a = x.b.cadre;
  const c = p.b.cadre;
  if (!cadreValide(a) || !cadreValide(c)) return false;
  const inter = Math.max(0, Math.min(a[2], c[2]) - Math.max(a[0], c[0])) * Math.max(0, Math.min(a[3], c[3]) - Math.max(a[1], c[1]));
  const plusPetit = Math.min((a[2] - a[0]) * (a[3] - a[1]), (c[2] - c[0]) * (c[3] - c[1]));
  return inter / plusPetit >= 0.6;
}
// Plusieurs lectures du même événement : une seule fiche. Chaque lecture : { b, lieu, photo, doublon, origine }.
// La photo gardée est la première trouvée ; « Déjà sur Lokal » et les ajouts sont recalculés.
// perdu(p) : appelé quand la photo d'une lecture absorbée n'est pas gardée (pour la libérer).
// groupes : les cases (photos) d'où viennent les lectures réunies (champ g de chaque lecture).
export function fusionnerLectures(liste, perdu = () => undefined) {
  const avecAjouts = (x) => {
    const ajouts = x.doublon && !x.b.passe ? aCompleter(x.b, x.photo, x.doublon) : [];
    return { ...x, ajouts, coche: !x.b.passe && (!x.doublon || ajouts.length > 0) };
  };
  const r = [];
  for (const p of [...liste].sort((x, y) => (x.b.date < y.b.date ? -1 : x.b.date > y.b.date ? 1 : 0))) {
    const i = r.findIndex((x) => (memeEvenementLu(x.b, p.b) || memeAffiche(x, p)) && (!x.lieu || !p.lieu || x.lieu.nom === p.lieu.nom));
    if (i < 0) {
      // Déjà préparée (une première réunion photo par photo) : on garde sa case cochée ou non.
      r.push(p.ajouts ? p : avecAjouts(p));
      continue;
    }
    const x = r[i];
    if (x.photo && p.photo && x.photo !== p.photo) perdu(p);
    const groupes = [...new Set([...(x.groupes ?? [x.g]), ...(p.groupes ?? [p.g])])];
    r[i] = avecAjouts({ ...x, b: fusionnerBrouillons(x.b, p.b), lieu: x.lieu ?? p.lieu, photo: x.photo ?? p.photo, url: x.url ?? p.url, cleCadre: x.photo ? x.cleCadre : p.cleCadre, doublon: x.doublon ?? p.doublon, groupes });
  }
  return r.map((x) => ((x.b.horaires?.length ?? 0) < 2 && (x.b.programme?.length ?? 0) < 2 ? x : avecAjouts({ ...x, b: finaliserProgramme(finaliserJours(x.b)) })));
}

// Règle S3 (relecture du 2 déc. 2026, pièces de théâtre affichées « chaque jour » pendant un mois) :
// un spectacle sur plus de 7 jours, sans la liste de ses jours, demande de vérifier les dates avant de publier.
const SPECTACLE = /\b(theatre|piece|spectacle|concert|comedie|representation|seule? en scene|one man show|humour)\b/;
export function joursAVerifier(b) {
  if (!b.dateFin || b.passe) return false;
  const jours = (Date.parse(b.dateFin) - Date.parse(b.date)) / 86400000;
  const texte = normaliser(`${b.titre} ${b.description ?? ""} ${b.organisateur ?? ""}`);
  return jours > 7 && SPECTACLE.test(texte) && !/\bexpo/.test(texte) && !/(horaires|programme) :/i.test(b.description ?? "");
}

// « Quels jours ? » (test S12 d'Arnaud, 9 déc. 2026) : les jours d'une période, pour choisir ceux où l'on joue.
// Au-delà de 62 jours, pas de liste (trop long à cocher) : null.
export const JOURS_CHOIX_MAX = 62;
export const DATES_SCAN_MAX = 26; // comme une série de l'appli
export function joursPeriode(debut, fin) {
  if (!debut || !fin || fin < debut) return null;
  const jours = [];
  for (let d = debut; d <= fin; d = ajouterJours(d, 1)) {
    jours.push(d);
    if (jours.length > JOURS_CHOIX_MAX) return null;
  }
  return jours;
}
// Ce que le choix des jours change à la publication : toute la période (rien de changé), des dates séparées, ou un blocage.
export function choixJours(toutes, choisis) {
  if (!toutes || !choisis || choisis.length === toutes.length) return { mode: "periode" };
  if (!choisis.length) return { mode: "bloque", message: "Choisis au moins un jour" };
  if (choisis.length > DATES_SCAN_MAX) return { mode: "bloque", message: `${DATES_SCAN_MAX} jours au plus, ou garde toute la période` };
  return { mode: "dates", dates: [...choisis].sort() };
}

// Plusieurs photos d'un seul événement (appli 28.9, oui d'Arnaud du 9 déc. 2026) : 5 au plus, lues en un seul appel.
export const PHOTOS_UN_EVENEMENT_MAX = 5;
// La photo de la fiche : celle que Claude désigne comme l'affiche (photo_affiche, compté à partir de 1), jamais une capture
// d'écran. 0 ou absent : pas de photo (-1), Lokal dessine l'affiche. Le cadre vaut toute la photo, comme dans l'appli.
export function photoDeLaFiche(lecture, nbPhotos) {
  const n = Number.isInteger(lecture?.photo_affiche) ? lecture.photo_affiche : 0;
  return {
    index: n >= 1 && n <= nbPhotos ? n - 1 : -1,
    lecture: { ...lecture, capture_ecran: false, evenements: (lecture?.evenements ?? []).map((e) => ({ ...e, cadre: [0, 0, 1, 1] })) },
  };
}
