// QR de la carte des boissons : lokalapp.be/b/<id> tombe sur la page 404 du site (GitHub Pages).
// Choix G2 d'Arnaud (18 déc. 2026) : jusqu'à la sortie sur les stores, la page dit seulement
// « Cette carte se consulte dans l'appli Lokal », sans lien vers l'appli ni contenu de la carte.
import { tr } from "./langue.js";
if (/^\/b\/[0-9a-f-]{36}\/?$/i.test(location.pathname)) {
  document.title = tr("Carte des boissons · Lokal");
  document.querySelector("h1").textContent = tr("Cette carte se consulte dans l'appli Lokal.");
  document.querySelector(".carte p").hidden = true;
}
