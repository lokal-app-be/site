// Commun à toutes les pages de lokalapp.be : les vraies icônes de l'appli dans les visuels, et « Remonter en haut ».
import { CATEGORIES, svgIcone, SUPABASE_URL } from "./lokal.js?v=ba519b3a3f";
import { animerTousLesDetails } from "./deplier.js?v=ba519b3a3f";
import { preparerPage } from "./oeil.js?v=ba519b3a3f";

// Œil des mots de passe et lien « Aller au contenu » (Arnaud, 20 déc. 2026).
preparerPage();

// S6 : les blocs dépliants (« Plus de détails », « Mes événements »…) s'ouvrent en douceur.
animerTousLesDetails();

document.querySelectorAll("[data-icone]").forEach((n) => {
  const cat = n.getAttribute("data-icone");
  if (!CATEGORIES[cat]) return;
  n.style.background = CATEGORIES[cat].couleur;
  n.innerHTML = svgIcone(cat); // texte fixe de l'appli, jamais une donnée
});

const haut = document.getElementById("haut");
if (haut) {
  haut.addEventListener("click", () => {
    const doux = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: doux ? "smooth" : "auto" });
    document.querySelector(".marque")?.focus({ preventScroll: true });
  });
}

// En-tête : « Profil » (comme l'onglet de l'appli, Arnaud 1er déc. 2026) au lieu de « Se connecter » quand ce navigateur garde une session Lokal
// (la clé de connexion du site, voir la politique de confidentialité). Lecture seule, rien n'est envoyé.
const lienCompte = document.getElementById("lien-compte");
if (lienCompte) {
  try {
    const cle = `sb-${new URL(SUPABASE_URL).hostname.split(".")[0]}-auth-token`;
    const session = JSON.parse(localStorage.getItem(cle) || "null");
    if (session?.user && !session.user.is_anonymous) lienCompte.textContent = "Profil";
  } catch {
    // stockage bloqué : on garde « Se connecter »
  }
}

// Infos légales (Arnaud, 2 déc. 2026) : les anciennes adresses /conditions et /mentions-legales montrent la même page
// (Google Play et l'appli ouvrent ces adresses) : on descend à la bonne partie.
const partie = { "/conditions": "conditions", "/mentions-legales": "mentions-legales" }[location.pathname.replace(/^\/apercu-[^/]+/, "").replace(/\.html$/, "")];
if (partie && !location.hash) document.getElementById(partie)?.scrollIntoView({ behavior: "instant" });
