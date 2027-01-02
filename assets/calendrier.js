// Calendrier aux couleurs de Lokal pour « Autre date » (Arnaud, 24 déc. 2026 : celui du navigateur « n'a rien à voir avec notre style »).
// Le vrai <input type="date"> reste dans la page (caché) : il garde la valeur, son minimum et l'écouteur « change ».
// La semaine commence le lundi (Belgique). Même rendu sur téléphone, tablette et ordinateur.
// Clavier : flèches (jour, semaine), Page précédente / suivante (mois), Entrée pour choisir, Échap pour fermer.
import { tr, LOCALE } from "./langue.js";

const MOIS = new Intl.DateTimeFormat(LOCALE, { month: "long", year: "numeric", timeZone: "UTC" });
const JOUR = new Intl.DateTimeFormat(LOCALE, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
// Initiales des jours, du lundi 4 au dimanche 10 janv. 2027, dans la langue de la page (« lu », « ma »… en français).
const JOURS = [4, 5, 6, 7, 8, 9, 10].map((d) =>
  new Intl.DateTimeFormat(LOCALE, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2027, 0, d))).replace(".", "").slice(0, 2).toLowerCase());
let numero = 0;

// Dates en « AAAA-MM-JJ », calculées en UTC pour ne jamais glisser d'un jour.
const versDate = (iso) => new Date(`${iso}T00:00:00Z`);
const versIso = (d) => d.toISOString().slice(0, 10);
const plusJours = (iso, n) => versIso(new Date(versDate(iso).getTime() + n * 86400000));
const debutMois = (iso) => `${iso.slice(0, 7)}-01`;
function plusMois(iso, n) {
  const d = versDate(debutMois(iso));
  d.setUTCMonth(d.getUTCMonth() + n);
  return versIso(d);
}
const majuscule = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function bouton(classe, etiquette, sens) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = classe;
  b.setAttribute("aria-label", etiquette);
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("aria-hidden", "true");
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", sens < 0 ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6");
  s.append(p);
  b.append(s);
  return b;
}

/** Remplace le calendrier du navigateur d'un champ date ; declencheur = le bouton qui l'ouvre (la puce « Autre date »). */
export function calendrier(champ, { declencheur }) {
  const id = `cal-${++numero}`;
  const enveloppe = declencheur.parentElement;
  champ.classList.add("liste-cachee");
  champ.tabIndex = -1;
  champ.setAttribute("aria-hidden", "true");
  declencheur.tabIndex = 0;
  declencheur.setAttribute("aria-haspopup", "dialog");
  declencheur.setAttribute("aria-expanded", "false");
  declencheur.setAttribute("aria-controls", id);

  const boite = document.createElement("div");
  boite.className = "cal-boite";
  boite.id = id;
  boite.hidden = true;
  boite.setAttribute("role", "dialog");
  boite.tabIndex = -1;
  boite.setAttribute("aria-label", tr("Choisir une date"));
  const tete = document.createElement("div");
  tete.className = "cal-tete";
  const avant = bouton("rond petit cal-avant", tr("Mois précédent"), -1);
  const apres = bouton("rond petit cal-apres", tr("Mois suivant"), 1);
  const titre = document.createElement("b");
  titre.className = "cal-titre";
  titre.setAttribute("aria-live", "polite");
  tete.append(avant, titre, apres);
  const noms = document.createElement("div");
  noms.className = "cal-noms";
  noms.setAttribute("aria-hidden", "true");
  for (const j of JOURS) noms.append(Object.assign(document.createElement("span"), { textContent: j }));
  const grille = document.createElement("div");
  grille.className = "cal-grille";
  boite.append(tete, noms, grille);
  enveloppe.append(boite);

  let vue = null; // premier jour du mois montré
  let actif = null; // jour qui a le curseur clavier
  const minimum = () => champ.min || "0000-01-01";

  function dessiner() {
    const aujourdhui = champ.min || versIso(new Date());
    titre.textContent = majuscule(MOIS.format(versDate(vue)));
    avant.disabled = vue <= debutMois(minimum());
    const decalage = (versDate(vue).getUTCDay() + 6) % 7; // lundi = 0
    const cases = [];
    for (let i = 0; i < decalage; i++) cases.push(Object.assign(document.createElement("span"), { className: "cal-vide" }));
    for (let iso = vue; iso.slice(0, 7) === vue.slice(0, 7); iso = plusJours(iso, 1)) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cal-jour";
      b.dataset.jour = iso;
      b.textContent = String(Number(iso.slice(8)));
      b.setAttribute("aria-label", JOUR.format(versDate(iso)));
      b.tabIndex = iso === actif ? 0 : -1;
      if (iso === aujourdhui) b.setAttribute("aria-current", "date");
      if (iso === champ.value) b.setAttribute("aria-pressed", "true");
      if (iso < minimum()) b.disabled = true;
      b.addEventListener("click", () => choisir(iso));
      cases.push(b);
    }
    grille.replaceChildren(...cases);
  }
  function aller(iso, focus = true) {
    if (iso < minimum()) iso = minimum();
    actif = iso;
    if (debutMois(iso) !== vue) vue = debutMois(iso);
    dessiner();
    if (focus) grille.querySelector(`[data-jour="${iso}"]`)?.focus({ preventScroll: true });
  }
  function placer() {
    boite.style.left = "";
    const r = boite.getBoundingClientRect();
    const marge = 12;
    if (r.right > innerWidth - marge) boite.style.left = `${Math.min(0, innerWidth - marge - r.right)}px`;
  }
  // À la souris, aucun jour ne prend le curseur (pas de cadre rose) ; au clavier, le jour choisi ou aujourd'hui le prend.
  function ouvrir(clavier = true) {
    if (!boite.hidden) return;
    boite.hidden = false;
    declencheur.setAttribute("aria-expanded", "true");
    enveloppe.classList.add("ouverte");
    const depart = champ.value && champ.value >= minimum() ? champ.value : minimum();
    vue = debutMois(depart);
    aller(depart, clavier);
    if (!clavier) boite.focus({ preventScroll: true });
    placer();
    document.addEventListener("pointerdown", dehors, true);
  }
  function fermer(rendre = true) {
    if (boite.hidden) return;
    boite.hidden = true;
    declencheur.setAttribute("aria-expanded", "false");
    enveloppe.classList.remove("ouverte");
    document.removeEventListener("pointerdown", dehors, true);
    if (rendre) declencheur.focus({ preventScroll: true });
  }
  function dehors(e) {
    if (!enveloppe.contains(e.target)) fermer(false);
  }
  function choisir(iso) {
    fermer();
    champ.value = iso;
    champ.dispatchEvent(new Event("change", { bubbles: true }));
  }

  declencheur.addEventListener("click", (e) => (boite.hidden ? ouvrir(e.detail === 0) : fermer()));
  declencheur.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      ouvrir();
    }
  });
  avant.addEventListener("click", () => aller(plusMois(vue, -1) < minimum() ? minimum() : plusMois(vue, -1), false));
  apres.addEventListener("click", () => aller(plusMois(vue, 1), false));
  boite.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      // Échap ferme seulement le calendrier, pas la fiche derrière.
      e.preventDefault();
      e.stopPropagation();
      return fermer();
    }
    const pas = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!e.target.classList.contains("cal-jour")) {
      if (pas) (e.preventDefault(), aller(plusJours(actif, pas)));
      return;
    }
    if (pas) {
      e.preventDefault();
      aller(plusJours(actif, pas));
    } else if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      const cible = plusMois(actif, e.key === "PageUp" ? -1 : 1);
      const fin = plusJours(plusMois(cible, 1), -1);
      const jour = `${cible.slice(0, 8)}${actif.slice(8)}`;
      aller(jour > fin ? fin : jour);
    }
  });
  boite.addEventListener("focusout", (e) => {
    if (e.relatedTarget && !enveloppe.contains(e.relatedTarget)) fermer(false);
  });
}
