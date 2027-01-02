// Langue du site (néerlandais et anglais demandés par Arnaud le 2 janv. 2027). Le français reste la langue d'origine :
// chaque texte du code est écrit en français et t() le remplace par sa traduction sur les pages /nl/ et /en/.
// Les titres et descriptions des événements ne sont jamais traduits (ils restent dans la langue de l'organisateur).
const code = typeof document !== "undefined" ? (document.documentElement.lang || "fr").slice(0, 2) : "fr";
export const LANGUE = ["nl", "en"].includes(code) ? code : "fr";
// Dates et nombres dans la langue de la page (Belgique pour le néerlandais).
export const LOCALE = { fr: "fr-BE", nl: "nl-BE", en: "en-GB" }[LANGUE];
const dico = LANGUE === "fr" ? {} : (await import(`./langues/${LANGUE}.js`)).default;

// t("Pas encore de sortie {quand} sur Lokal.", { quand }) : texte traduit, variables remplies.
export function t(fr, vars) {
  const s = dico[fr] || fr;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}

// Adresse d'une page du site dans la langue en cours : « /organisateurs » devient « /nl/organisateurs ».
export const adresse = (chemin) => (LANGUE === "fr" || !chemin.startsWith("/") || chemin.startsWith("/assets/") ? chemin : `/${LANGUE}${chemin}`);
