// Textes à traduire d'une page du site (néerlandais et anglais, demande d'Arnaud du 2 janv. 2027).
// Sans dépendance : un petit lecteur de HTML suffit, nos pages sont écrites à la main et bien formées.
// Une « unité » est le contenu d'un élément qui ne contient que du texte et des balises de mise en forme
// (b, em, a, span, small…) : une phrase reste entière, avec ses mots en gras, pour la personne qui traduit.

const VIDES = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const EN_LIGNE = new Set(["a", "abbr", "b", "br", "code", "em", "i", "mark", "small", "span", "strong", "sub", "sup", "time", "u"]);
const BRUTS = new Set(["script", "style", "svg", "template"]);
const ATTRIBUTS = ["alt", "aria-label", "placeholder", "title", "aria-roledescription", "content"];
const META = /^(description|og:title|og:description|og:image:alt|twitter:title|twitter:description)$/;

export const normaliser = (s) => s.replace(/\s+/g, " ").trim();
const aDesLettres = (s) => /[A-Za-zÀ-ÿ]{2,}/.test(s.replace(/<[^>]+>/g, "").replace(/&[a-z]+;/g, ""));

// Découpe le HTML en éléments avec la position de leur contenu. Renvoie la racine.
export function lire(html) {
  const racine = { nom: "#racine", enfants: [], debut: 0, fin: html.length, attrs: [] };
  const pile = [racine];
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/?([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
  let m, dernier = 0;
  const texte = (a, b) => { if (b > a) pile.at(-1).enfants.push({ nom: "#texte", debut: a, fin: b }); };
  while ((m = re.exec(html))) {
    const [tout, nomBrut, reste = ""] = m;
    texte(dernier, m.index);
    dernier = m.index + tout.length;
    if (!nomBrut) continue; // commentaire, doctype
    const nom = nomBrut.toLowerCase();
    if (tout[1] === "/") {
      const i = pile.findLastIndex((e) => e.nom === nom);
      if (i > 0) { for (let k = pile.length - 1; k >= i; k--) pile[k].fin = m.index; pile.length = i; }
      continue;
    }
    const attrs = [];
    const debutAttrs = m.index + 1 + nomBrut.length;
    for (const a of reste.matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
      if (a[2] === undefined) { attrs.push({ nom: a[1].toLowerCase(), valeur: null }); continue; }
      const v = a[3] ?? a[4] ?? a[5];
      const decal = a[3] !== undefined || a[4] !== undefined ? 1 : 0;
      const pos = debutAttrs + a.index + a[0].length - a[2].length + decal;
      attrs.push({ nom: a[1].toLowerCase(), valeur: v, debut: pos, fin: pos + v.length });
    }
    const el = { nom, attrs, enfants: [], ouverture: [m.index, dernier], debut: dernier, fin: dernier };
    pile.at(-1).enfants.push(el);
    if (VIDES.has(nom) || tout.endsWith("/>")) continue;
    if (BRUTS.has(nom)) {
      const fin = html.toLowerCase().indexOf(`</${nom}`, dernier);
      el.fin = fin < 0 ? html.length : fin;
      re.lastIndex = dernier = el.fin;
      continue;
    }
    pile.push(el);
  }
  texte(dernier, html.length);
  return racine;
}

const attr = (el, n) => el.attrs?.find((a) => a.nom === n);
const toutEnLigne = (el) => el.enfants.every((e) => e.nom === "#texte" || (EN_LIGNE.has(e.nom) && toutEnLigne(e)));

// Liste des unités : { type, debut, fin, fr } (fr = texte normalisé, clé du dictionnaire).
export function unites(html) {
  const out = [];
  const ajoute = (type, debut, fin) => {
    const brut = html.slice(debut, fin);
    if (aDesLettres(brut)) out.push({ type, debut, fin, fr: normaliser(brut) });
  };
  const marcher = (el, traduire = true) => {
    if (el.nom === "#texte") { if (traduire) ajoute("texte", el.debut, el.fin); return; }
    if (BRUTS.has(el.nom)) return;
    // translate="no" : ce bloc ne se traduit jamais (noms propres, adresse e-mail…)
    const non = attr(el, "translate")?.valeur === "no";
    const ok = traduire && !non;
    if (ok) {
      for (const a of el.attrs || []) {
        if (a.valeur == null || !ATTRIBUTS.includes(a.nom)) continue;
        if (a.nom === "content" && !(el.nom === "meta" && META.test(attr(el, "name")?.valeur || attr(el, "property")?.valeur || ""))) continue;
        ajoute("attr:" + a.nom, a.debut, a.fin);
      }
    }
    if (el.nom === "title" && ok) return ajoute("titre", el.debut, el.fin);
    // Une phrase : l'élément a du texte à lui (pas seulement des balises) et rien que de la mise en forme dedans.
    const texteDirect = el.enfants.some((e) => e.nom === "#texte" && /\S/.test(html.slice(e.debut, e.fin)));
    if (ok && el.nom !== "#racine" && texteDirect && toutEnLigne(el) && !el.enfants.some((e) => e.nom !== "#texte" && attr(e, "translate")?.valeur === "no")) {
      // les balises de mise en forme restent dans la phrase (avec leurs attributs) : on les garde telles quelles en traduisant
      return ajoute("texte", el.debut, el.fin);
    }
    for (const c of el.enfants) marcher(c, ok);
  };
  marcher(lire(html));
  return out.sort((a, b) => a.debut - b.debut);
}

// Remplace chaque unité par sa traduction. manque(fr) est appelé pour chaque texte sans traduction (gardé en français).
export function traduire(html, dico, manque = () => {}) {
  let s = html;
  for (const u of unites(html).reverse()) {
    const t = dico[normaliser(u.fr)];
    if (t == null || t === "") { manque(u.fr, u.type); continue; }
    const brut = html.slice(u.debut, u.fin);
    const avant = brut.match(/^\s*/)[0], apres = brut.match(/\s*$/)[0];
    const val = u.type.startsWith("attr:") ? t.replace(/"/g, "&quot;") : t;
    s = s.slice(0, u.debut) + avant + val + apres + s.slice(u.fin);
  }
  return s;
}
