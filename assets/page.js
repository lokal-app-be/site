// Commun à toutes les pages de lokalapp.be : les vraies icônes de l'appli dans les visuels, et « Remonter en haut ».
import { tr } from "./langue.js";
import { CATEGORIES, svgIcone, SUPABASE_URL } from "./lokal.js";
import { animerTousLesDetails } from "./deplier.js";
import { preparerPage } from "./oeil.js";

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
    if (session?.user && !session.user.is_anonymous) lienCompte.textContent = tr("Profil");
  } catch {
    // stockage bloqué : on garde « Se connecter »
  }
}

// Infos légales (Arnaud, 2 déc. 2026) : les anciennes adresses /conditions et /mentions-legales montrent la même page
// (Google Play et l'appli ouvrent ces adresses) : on descend à la bonne partie.
const partie = { "/conditions": "conditions", "/mentions-legales": "mentions-legales" }[location.pathname.replace(/^\/apercu-[^/]+/, "").replace(/^\/(nl|en)(?=\/)/, "").replace(/\.html$/, "")];
if (partie && !location.hash) document.getElementById(partie)?.scrollIntoView({ behavior: "instant" });

// A1 (Arnaud, 1er janv. 2027) : fondu entre les pages du site. Un lien vers une autre page du site efface d'abord le contenu
// (0,15 s), puis la nouvelle page apparaît en fondu (site.css). Liens externes, nouvel onglet, ancres : rien ne change.
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.("a[href]");
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.pathname === location.pathname) return;
    e.preventDefault();
    document.documentElement.classList.add("page-sort");
    setTimeout(() => location.assign(u.href), 150);
  });
  // Retour arrière : la page gardée en mémoire par le navigateur réapparaît tout de suite.
  addEventListener("pageshow", (e) => {
    if (e.persisted) document.documentElement.classList.remove("page-sort");
  });
}

// Langue (W2, W3) : la première visite est en français. Quand la personne choisit NL ou EN avec le bouton, le choix
// est gardé sur son appareil : les pages françaises l'envoient ensuite vers la même page dans sa langue.
const LANGUE_CHOISIE = "lokal-langue";
document.addEventListener("click", (e) => {
  const a = e.target.closest?.(".langues [data-langue]");
  if (a) try { localStorage.setItem(LANGUE_CHOISIE, a.dataset.langue); } catch {}
}, true);
try {
  const choix = localStorage.getItem(LANGUE_CHOISIE);
  const vers = choix && document.documentElement.lang.startsWith("fr") && document.querySelector(`.langues [data-langue="${choix}"]`);
  if (vers) location.replace(vers.href + location.search + location.hash);
} catch {}
