// Site en néerlandais et en anglais (demande d'Arnaud du 2 janv. 2027). Le français reste la langue d'origine :
// on écrit et on modifie les pages françaises, puis ce script fabrique les copies /nl/ et /en/.
//
// Utilisation : node outils/langues.mjs
// - lit les traductions dans traductions/textes-site.md (copie du fichier du fil de traduction) ;
// - écrit nl/*.html, en/*.html et assets/langues/nl.js, en.js (textes des scripts) ;
// - met à jour le bouton « FR · NL · EN » et les liens hreflang des pages françaises.
// Un texte sans traduction reste en français et est listé : le test « langues » échoue tant qu'il en manque.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { traduire, normaliser } from "./langues-lib.mjs";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
export const LANGUES = ["nl", "en"];
const NOMS = { fr: "Français", nl: "Nederlands", en: "English" };
// Pages traduites. Admin et Fondateur restent en français (proposition W4) ; la page d'erreur aussi.
export const PAGES = ["index", "organisateurs", "communes", "ajouter", "compte", "infos-legales", "supprimer-compte", "conditions", "confidentialite", "mentions-legales"];
const LEGALES = new Set(["infos-legales", "conditions", "confidentialite", "mentions-legales"]);
export const FICHIER_TRADUCTIONS = join(RACINE, "traductions", "textes-site.md");

// Le tableau « | # | Français | Néerlandais | Anglais | Où | » : { nl: {fr: texte}, en: {…}, js: Set des textes des scripts }.
export function lireTraductions(md) {
  const res = { nl: {}, en: {}, js: new Set() };
  for (const l of md.split("\n")) {
    if (!/^\| \d+ \|/.test(l)) continue;
    const c = []; let cur = "";
    for (let i = 1; i < l.length; i++) {
      if (l[i] === "\\" && l[i + 1] === "|") { cur += "|"; i++; } else if (l[i] === "|") { c.push(cur.trim()); cur = ""; } else cur += l[i];
    }
    const [, fr, nl, en, ou = ""] = c;
    if (!fr) continue;
    const cle = normaliser(fr);
    if (nl) res.nl[cle] = nl;
    if (en) res.en[cle] = en;
    // Dans les scripts, un retour à la ligne est écrit <br> dans le tableau.
    if (/\.js/.test(ou)) {
      const k = fr.replace(/<br>/g, "\n");
      res.js.add(k);
      if (nl) res.nl[k] = nl.replace(/<br>/g, "\n");
      if (en) res.en[k] = en.replace(/<br>/g, "\n");
    }
  }
  return res;
}

// Adresse d'une page : « index » -> « / », « organisateurs » -> « /organisateurs » ; dans une langue : « /nl/organisateurs ».
export const adressePage = (page, langue = "fr") => `${langue === "fr" ? "" : `/${langue}`}/${page === "index" ? "" : page}`;

// Bouton « FR · NL · EN » : la même page dans chaque langue. La langue de la page est en noir, sans lien.
export function barreLangues(page, langue) {
  const liens = ["fr", ...LANGUES].map((l) =>
    l === langue
      ? `<b lang="${l}" aria-current="true" title="${NOMS[l]}">${l.toUpperCase()}</b>`
      : `<a href="${adressePage(page, l)}" hreflang="${l}" lang="${l}" title="${NOMS[l]}" data-langue="${l}">${l.toUpperCase()}</a>`);
  return `<span class="langues" translate="no" role="group" aria-label="Langue · Taal · Language">${liens.join('<i aria-hidden="true">·</i>')}</span>`;
}
const liensHreflang = (page) =>
  ["fr", ...LANGUES].map((l) => `<link rel="alternate" hreflang="${l}" href="https://lokalapp.be${adressePage(page, l)}">`).join("\n") +
  `\n<link rel="alternate" hreflang="x-default" href="https://lokalapp.be${adressePage(page)}">`;

// Met (ou remet) le bouton des langues et les liens hreflang dans une page, à la même place à chaque fois.
export function poserLangues(html, page, langue) {
  let s = html.replace(/\s*<span class="langues"[\s\S]*?<\/span>(?=\s*<a class="btn petit lien-compte")/, "");
  s = s.replace(/(\s*)(<a class="btn petit lien-compte")/, `$1${barreLangues(page, langue)}$1$2`);
  s = s.replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*">\n/g, "");
  s = s.replace(/(<link rel="canonical"[^>]*>\n)/, `$1${liensHreflang(page)}\n`);
  return s;
}

const NOTE_LEGALE = {
  nl: "Vertaling ter informatie. Alleen de Franse versie is juridisch bindend.",
  en: "Translation for information only. Only the French version is legally binding.",
};

// Une page française traduite : textes, langue, liens internes vers la même langue, adresse officielle.
export function pageTraduite(html, page, langue, dico, manque = () => {}) {
  let s = traduire(html, dico, manque);
  s = s.replace(/<html lang="fr[^"]*"/, `<html lang="${langue}"`);
  // Liens vers une autre page du site : « /organisateurs » -> « /nl/organisateurs » (pas les fichiers /assets/, ni /b/).
  s = s.replace(/(\shref=")\/(?!\/|assets\/|b\/|nl\/|en\/|admin\b)([^"]*)"/g, (m, a, reste) => `${a}/${langue}/${reste}"`);
  s = s.replace(/(<link rel="canonical" href="https:\/\/lokalapp\.be)\/[^"]*"/, `$1${adressePage(page, langue)}"`);
  s = s.replace(/(<meta property="og:url" content="https:\/\/lokalapp\.be)\/[^"]*"/, `$1${adressePage(page, langue)}"`);
  s = s.replace(/<meta property="og:locale" content="[^"]*">/, `<meta property="og:locale" content="${langue === "nl" ? "nl_BE" : "en_GB"}">`);
  s = poserLangues(s, page, langue);
  if (LEGALES.has(page)) s = s.replace(/(<main[^>]*>)/, `$1\n<p class="note-langue">${NOTE_LEGALE[langue]}</p>`);
  return s;
}

// Les textes des scripts, pour assets/langues/<langue>.js.
export function dicoScripts(trad, langue) {
  const d = {};
  for (const k of [...trad.js].sort()) if (trad[langue][k] && trad[langue][k] !== k) d[k] = trad[langue][k];
  return `// Fabriqué par outils/langues.mjs à partir de traductions/textes-site.md : ne pas modifier à la main.\n// Traduction automatique, à relire par une personne qui parle ${langue === "nl" ? "néerlandais" : "anglais"}.\nexport default ${JSON.stringify(d, null, 1)};\n`;
}

// Tout ce que le script écrit : { chemin relatif: contenu }, et les textes qui manquent.
export function fabriquer(md = readFileSync(FICHIER_TRADUCTIONS, "utf8")) {
  const trad = lireTraductions(md);
  const fichiers = {}; const manques = [];
  for (const p of PAGES) {
    const fr = readFileSync(join(RACINE, `${p}.html`), "utf8");
    // /conditions, /confidentialite, /mentions-legales sont des copies exactes de /infos-legales (même adresse officielle).
    const q = LEGALES.has(p) ? "infos-legales" : p;
    fichiers[`${p}.html`] = poserLangues(fr, q, "fr");
    for (const l of LANGUES) fichiers[`${l}/${p}.html`] = pageTraduite(fichiers[`${p}.html`], q, l, trad[l], (t) => manques.push(`${l} ${p}: ${t}`));
  }
  for (const l of LANGUES) fichiers[`assets/langues/${l}.js`] = dicoScripts(trad, l);
  return { fichiers, manques, trad };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { fichiers, manques } = fabriquer();
  for (const [f, c] of Object.entries(fichiers)) { mkdirSync(dirname(join(RACINE, f)), { recursive: true }); writeFileSync(join(RACINE, f), c); }
  console.log(`${Object.keys(fichiers).length} fichiers écrits.`);
  if (manques.length) console.log(`${manques.length} textes sans traduction :\n${manques.join("\n")}`);
}
