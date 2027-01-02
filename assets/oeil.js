// Accessibilité et confort, communs à toutes les pages (Arnaud, 20 déc. 2026) :
// 1. un œil dans chaque case « Mot de passe » pour voir ce qu'on a tapé (utile sur téléphone) ;
// 2. un lien caché « Aller au contenu », visible seulement quand on navigue au clavier.
import { tr } from "./langue.js";
const SVG = "http://www.w3.org/2000/svg";

function icone(ouvert) {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const traits = ouvert
    ? ["M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z", "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"]
    : ["M2 12s3.6-7 10-7c2 0 3.7.7 5.1 1.6M22 12s-3.6 7-10 7c-2 0-3.7-.7-5.1-1.6", "M9.9 9.9a3 3 0 0 0 4.2 4.2", "M3 3l18 18"];
  for (const d of traits) {
    const p = document.createElementNS(SVG, "path");
    p.setAttribute("d", d);
    svg.append(p);
  }
  return svg;
}

export function ajouterOeil(champ) {
  if (champ.dataset.oeil) return;
  champ.dataset.oeil = "1";
  const boite = document.createElement("span");
  boite.className = "mdp-boite";
  champ.replaceWith(boite);
  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.className = "oeil";
  const montrer = (visible) => {
    champ.type = visible ? "text" : "password";
    bouton.setAttribute("aria-pressed", String(visible));
    bouton.setAttribute("aria-label", visible ? tr("Masquer le mot de passe") : tr("Afficher le mot de passe"));
    bouton.replaceChildren(icone(!visible));
  };
  bouton.addEventListener("click", () => montrer(champ.type === "password"));
  // Après l'envoi du formulaire, le mot de passe redevient masqué.
  champ.form?.addEventListener("submit", () => montrer(false));
  boite.append(champ, bouton);
  montrer(false);
}

export function ajouterAllerAuContenu() {
  const principal = document.querySelector("main:not([hidden])") || document.querySelector("main");
  if (!principal || document.querySelector(".aller-contenu")) return;
  if (!principal.id) principal.id = "contenu";
  if (!principal.hasAttribute("tabindex")) principal.tabIndex = -1;
  const lien = document.createElement("a");
  lien.className = "aller-contenu";
  lien.href = `#${principal.id}`;
  lien.textContent = tr("Aller au contenu");
  document.body.prepend(lien);
}

export function preparerPage() {
  ajouterAllerAuContenu();
  document.querySelectorAll('input[type="password"]').forEach(ajouterOeil);
}
