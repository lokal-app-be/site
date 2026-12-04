// Carte d'une sortie, maquette B2 « feuille de calendrier » (choix d'Arnaud du 4 déc. 2026, comme l'appli),
// pour toutes les listes de sorties du site : la feuille (mois, jour, semaine), la pastille de l'heure,
// le titre, puis le lieu avec la petite icône du type. Seulement du texte venant des données (jamais de HTML).
import { CATEGORIES, svgIcone, feuilleDate, heureCarte } from "./lokal.js";

function el(tag, cls, txt) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (txt != null) n.textContent = txt;
  return n;
}

export function feuille(e, aujourdhui) {
  const f = feuilleDate(e, aujourdhui);
  const b = el("span", "feuille-date");
  b.setAttribute("aria-hidden", "true");
  // « → 25 JANV. » est plus long : un peu plus petit pour tenir dans la feuille.
  b.append(el("span", "fd-mois", f.mois), el("span", "fd-num", f.num), el("span", f.sem.length > 8 ? "fd-sem long" : "fd-sem", f.sem));
  return b;
}

export function pastilleHeure(e, aujourdhui) {
  return el("span", "pheure", heureCarte(e, aujourdhui));
}

export function badgeCertif(e) {
  return e.certifie ? el("span", "certif", "✓ Certifié") : el("span", "non-certif", "Non certifié");
}

export function ligneLieu(e) {
  const p = el("small", "lieu-sortie");
  const ico = el("span", "ico-mini");
  ico.style.background = CATEGORIES[e.categorie]?.couleur ?? CATEGORIES.autre.couleur;
  ico.innerHTML = svgIcone(CATEGORIES[e.categorie] ? e.categorie : "autre"); // icône fixe de l'appli, jamais une donnée
  ico.setAttribute("role", "img");
  ico.setAttribute("aria-label", (CATEGORIES[e.categorie] ?? CATEGORIES.autre).nom);
  p.append(ico, el("span", "", [e.lieu, e.village].filter(Boolean).join(" · ")));
  return p;
}
