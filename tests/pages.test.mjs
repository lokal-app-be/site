// Les pages du site : sécurité (règles du navigateur, pas de clé secrète), mêmes en-tête et pied partout,
// et les règles d'Arnaud (aucun lien vers l'appli ou Google Play avant la sortie dans les stores).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const lire = (f) => readFileSync(join(racine, f), "utf8");
const pages = readdirSync(racine).filter((f) => f.endsWith(".html"));
const nosScripts = readdirSync(join(racine, "assets")).filter((f) => f.endsWith(".js")).map((f) => `assets/${f}`);

test("chaque page a ses règles de sécurité (CSP) et aucun script écrit dans la page", () => {
  for (const f of pages) {
    const s = lire(f);
    const csp = s.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
    assert.ok(csp, `${f} : pas de CSP`);
    assert.match(csp, /default-src 'none'/, f);
    assert.doesNotMatch(csp, /unsafe-eval/, f);
    assert.doesNotMatch(csp, /script-src[^;]*unsafe-inline/, f);
    assert.match(csp, /base-uri 'none'/, f);
    for (const m of s.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
      if (/type="application\/ld\+json"/.test(m[1])) continue; // données pour Google, pas du code
      assert.match(m[1], /src="\//, `${f} : script écrit dans la page`);
      assert.equal(m[2].trim(), "", f);
    }
    assert.doesNotMatch(s, /\son[a-z]+="/i, `${f} : code dans un attribut onclick=…`);
  }
});

test("aucun lien vers l'appli ou les stores avant la sortie (règle d'Arnaud du 19 nov. 2026)", () => {
  for (const f of [...pages, ...nosScripts]) {
    assert.doesNotMatch(lire(f), /play\.google\.com|apps\.apple\.com|itunes\.apple\.com|expo\.dev\/|testflight/i, f);
  }
});

test("les fonctions refusées n'apparaissent nulle part", () => {
  for (const f of [...pages, ...nosScripts]) {
    assert.doesNotMatch(lire(f), /covoiturage|r[ée]clame[rz]? ton [ée]v[ée]nement|m[ée]t[ée]o/i, f);
  }
});

test("aucune clé secrète dans le site", () => {
  for (const f of [...pages, ...nosScripts]) {
    const s = lire(f);
    assert.doesNotMatch(s, /service_role|sb_secret_|sk-ant-|re_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}/, f);
  }
  assert.match(lire("assets/lokal.js"), /SUPABASE_CLE = "sb_publishable_/);
});

test("aucune donnée insérée comme du code : innerHTML seulement pour les icônes fixes de l'appli", () => {
  for (const f of nosScripts.filter((x) => !x.includes("maplibre"))) {
    for (const ligne of lire(f).split("\n")) {
      if (/insertAdjacentHTML|outerHTML\s*=|document\.write|\beval\(|new Function\(/.test(ligne)) assert.fail(`${f} : ${ligne.trim()}`);
      if (/innerHTML\s*=/.test(ligne)) assert.match(ligne, /innerHTML = (svgIcone\(|(telephone|retour) \? SVG_RETOUR : SVG_FERMER|SVG_AGRANDIR;)/, `${f} : ${ligne.trim()}`);
    }
  }
});

test("mêmes en-tête et pied de page sur toutes les pages publiques", () => {
  const publiques = ["index.html", "organisateurs.html", "communes.html", "ajouter.html", "compte.html", "infos-legales.html", "conditions.html", "confidentialite.html", "mentions-legales.html", "supprimer-compte.html"];
  const sans = (x) => x?.replace(/ aria-current="page"/g, "").replaceAll('href="/#', 'href="#').replace(/<span class="langues"[\s\S]*?<\/span>/, ""); // le bouton des langues pointe vers la page elle-même // sur l'accueil, « La carte » est sur la même page
  const tete = (f) => sans(lire(f).match(/<header class="tete[\s\S]*?<\/header>/)?.[0]);
  const pied = (f) => sans(lire(f).match(/<footer[\s\S]*?<\/footer>/)?.[0]);
  for (const f of publiques) {
    assert.ok(tete(f), `${f} : pas d'en-tête`);
    assert.equal(tete(f), tete("index.html"), `${f} : en-tête différent`);
    assert.equal(pied(f), pied("index.html"), `${f} : pied de page différent`);
  }
});

test("Admin et Ajouter ne sont pas proposées aux moteurs de recherche", () => {
  assert.match(lire("admin.html"), /<meta name="robots" content="noindex, nofollow">/);
  assert.match(lire("ajouter.html"), /<meta name="robots" content="noindex/);
  assert.match(lire("compte.html"), /<meta name="robots" content="noindex/);
  assert.doesNotMatch(lire("sitemap.xml"), /\/admin|\/ajouter/);
});

test("la page de suppression du compte reste en place (Google Play la demande)", () => {
  const s = lire("supprimer-compte.html");
  assert.match(s, /supprimer ton compte/i);
  assert.match(lire("sitemap.xml") + lire("robots.txt") + s, /supprimer-compte/);
});

test("Infos légales : une seule page, les anciennes adresses montrent la même, le nom de l'éditeur seulement en bas", () => {
  const page = lire("infos-legales.html");
  for (const f of ["confidentialite.html", "conditions.html", "mentions-legales.html"]) assert.equal(lire(f), page, `${f} doit être une copie exacte de infos-legales.html`);
  const ordre = ["id=\"confidentialite\"", "id=\"conditions\"", "id=\"mentions-legales\""].map((x) => page.indexOf(x));
  assert.ok(ordre[0] > 0 && ordre[0] < ordre[1] && ordre[1] < ordre[2], "ordre : confidentialité, conditions, mentions légales");
  const nom = /G[ée]rome/g;
  assert.equal(page.match(nom)?.length, 1, "le nom n'apparaît qu'une fois");
  assert.ok(page.search(nom) > ordre[2], "le nom est dans les mentions légales, en dernier");
  assert.match(lire("sitemap.xml"), /infos-legales/);
});

test("chaque case « Mot de passe » a son œil, et chaque page son lien « Aller au contenu » (Arnaud, 20 déc. 2026)", () => {
  assert.match(lire("assets/page.js"), /import \{ preparerPage \} from "\.\/oeil\.js";[\s\S]*preparerPage\(\);/);
  const oeil = lire("assets/oeil.js");
  assert.match(oeil, /Afficher le mot de passe/);
  assert.match(oeil, /Aller au contenu/);
  assert.doesNotMatch(oeil, /innerHTML/);
  for (const f of pages) {
    const s = lire(f);
    if (f === "404.html" || f === "admin.html") continue; // 404 : page simple en ligne ; admin : connexion Google seulement
    assert.match(s, /src="\/assets\/page\.js"/, `${f} : page.js manque (œil et lien « Aller au contenu »)`);
    if (/type="password"/.test(s)) assert.match(s, /src="\/assets\/page\.js"/, f);
  }
});

test("K1-K2 : les réglages oui/non sont des interrupteurs, les cases roses servent seulement à choisir plusieurs éléments (Arnaud, 21 déc. 2026)", () => {
  const ajouter = lire("ajouter.html");
  const cases = [...ajouter.matchAll(/<input type="checkbox"[^>]*>/g)].map((m) => m[0]);
  assert.equal(cases.length, 4);
  for (const c of cases) assert.match(c, /role="switch"/, c);
  assert.equal((ajouter.match(/<span class="inter" aria-hidden="true"><i><\/i><\/span>/g) || []).length, 4);
  const createur = lire("assets/createur.js");
  for (const m of createur.matchAll(/h\("input", \{ type: "checkbox"[^}]*\}\)(, interrupteur\(\))?/g)) {
    assert.match(m[0], /role: "switch"/, m[0]);
    assert.ok(m[1], `${m[0]} : il manque l'interrupteur`);
  }
  assert.match(lire("assets/admin.css"), /\.brouillon input\[type=checkbox\][^}]*accent-color: var\(--rose\)/);
  assert.match(lire("assets/ajouter.css"), /prefers-reduced-motion: reduce\) \{ \.inter/);
});

test("affiche en grand, fiche qui glisse, page Communes en construction (Arnaud, 22 déc. 2026)", () => {
  const js = lire("assets/accueil.js"), css = lire("assets/accueil.css");
  assert.match(js, /classList\.toggle\("deplie", ouvert\)/, "l'affiche s'agrandit dans la fiche, pas en plein écran");
  assert.match(js, /"Agrandir l'affiche"/);
  assert.match(js, /const classe = !dejaOuvert \? "entre"/);
  assert.match(js, /PANNEAU\.classList\.add\(classe\)/);
  assert.match(js, /if \(deplie\) deplie\.click\(\);\s*else fermerFiche\(\);/, "Échap remet d'abord l'affiche");
  assert.doesNotMatch(js, /visionneuse/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.panneau\.entre/);
  assert.match(lire("communes.html"), /Page en construction/);
});

test("Communes et salles : diaporama des modules validés, images présentes, aucun badge de store (Arnaud, 22 déc. 2026)", () => {
  const s = lire("communes.html");
  const images = [...s.matchAll(/<img src="\/assets\/modules\/([a-z-]+\.webp)"/g)].map((m) => m[1]);
  assert.equal(images.length, 6);
  for (const f of images) assert.ok(readdirSync(join(racine, "assets/modules")).includes(f), f);
  assert.equal((s.match(/class="mod-point"/g) || []).length, 6);
  assert.match(s, /src="\/assets\/modules\.js"/);
  assert.doesNotMatch(s, /Google Play|App Store/);
});

test("Haut de page : Profil / Se connecter en bouton noir lisible, « Bientôt » en texte (choix 1, 23 déc. 2026)", () => {
  const css = readFileSync(new URL("../assets/site.css", import.meta.url), "utf8");
  assert.match(css, /\.nav \.btn\.lien-compte \{[^}]*color: #fff/);
  assert.match(css, /\.nav \.lien-compte:hover \{ color: #fff; \}/);
  assert.match(css, /\.nav \.bientot \{[^}]*background: none/);
  for (const f of readdirSync(new URL("..", import.meta.url)).filter((n) => n.endsWith(".html"))) {
    const html = readFileSync(new URL("../" + f, import.meta.url), "utf8");
    if (html.includes('id="lien-compte"')) assert.match(html, /class="btn petit lien-compte"/, f);
  }
});

test("Menus déroulants : chaque liste du site passe par la liste Lokal (Arnaud, 23 déc. 2026)", () => {
  const nb = (f, re) => (lire(f).match(re) ?? []).length;
  // Autant d'appels à liste(…) que de <select> créés : aucun menu du navigateur ne reste visible.
  assert.equal(nb("assets/ajouter.js", /liste\(form\.(repeter|createur)\)/g), 2);
  assert.equal(nb("ajouter.html", /<select/g), 2);
  assert.match(lire("assets/accueil.js"), /liste\(choixWe, \{ declencheur: \$\("#puce-we"\) \}\)/);
  assert.equal(nb("index.html", /<select/g), 1);
  assert.equal(nb("assets/createur.js", /h\("select"/g), nb("assets/createur.js", /liste\((choix|champ)\)/g));
  for (const f of pages.filter((p) => !["index.html", "ajouter.html"].includes(p))) assert.doesNotMatch(lire(f), /<select/, f);
  assert.match(lire("assets/site.css"), /\.liste-cachee \{ display: none !important; \}/);
  assert.doesNotMatch(lire("assets/liste.js"), /innerHTML|insertAdjacentHTML/);
});

test("Autre date : calendrier Lokal, pas celui du navigateur (Arnaud, 24 déc. 2026)", () => {
  assert.match(lire("assets/accueil.js"), /calendrier\(champDate, \{ declencheur: puceDate \}\)/);
  assert.doesNotMatch(lire("assets/accueil.js"), /showPicker/);
  assert.doesNotMatch(lire("assets/calendrier.js"), /innerHTML|insertAdjacentHTML/);
  assert.match(lire("assets/site.css"), /\.cal-jour\[aria-pressed="true"\]/);
});

test("Boutons à maintenir : animation B, ruban à rayures (Arnaud, 24 déc. 2026)", () => {
  const js = lire("assets/maintenir.js"), css = lire("assets/site.css");
  assert.match(js, /maintien-ruban/);
  assert.match(js, /ruban\.setAttribute\("aria-hidden", "true"\)/); // le nom du bouton n'est pas lu deux fois
  assert.match(css, /@keyframes maintien-rayures/);
  assert.match(css, /\.btn\.maintien\.non \{ animation: maintien-non/);
  assert.doesNotMatch(css, /\.btn\.maintien::before/);
});

test("Carrousel : seules les images des slides passent en 3D, immobiles si moins de mouvement (Arnaud, 25 déc. 2026)", () => {
  const css = lire("assets/accueil.css"), js = lire("assets/accueil.js");
  assert.match(css, /\.collage \{\s*transform-style: preserve-3d;/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.collage, [^}]*animation: none; \}/);
  assert.match(css, /@media \(max-width: 899px\) \{\s*\.collage \{ transform: perspective/); // téléphone et tablette définis
  assert.match(js, /if \(doux && matchMedia\("\(hover: hover\) and \(pointer: fine\)"\)\.matches\)/); // souris : ordinateur seulement
  // Les textes du carrousel ne reçoivent ni ombre ni contour (charte, Arnaud 25 déc.).
  assert.match(css, /\.collage \.photo, \.collage \.evc, \.affiche-b, \.navig \{ box-shadow: none; \}/); // ombre coupée au bord (25 déc.)
  assert.doesNotMatch(css, /\.slide h[12][^{]*\{[^}]*(text-shadow|-webkit-text-stroke)/);
});

// Règle d'Arnaud (29 déc. 2026) : aucune image du site ne dépasse 1 Mo. Une image plus lourde doit être compressée avant d'être ajoutée.
test("Images : aucune ne dépasse 1 Mo (règle d'Arnaud, 29 déc. 2026)", async () => {
  const { statSync } = await import("node:fs");
  const lourdes = [];
  const parcourir = (dossier) => {
    for (const e of readdirSync(join(racine, dossier), { withFileTypes: true })) {
      if ([".git", "node_modules"].includes(e.name)) continue;
      const chemin = dossier ? `${dossier}/${e.name}` : e.name;
      if (e.isDirectory()) parcourir(chemin);
      else if (/\.(png|jpe?g|webp|gif|svg|avif|ico)$/i.test(e.name) && statSync(join(racine, chemin)).size > 1024 * 1024) lourdes.push(chemin);
    }
  };
  parcourir("");
  assert.deepEqual(lourdes, []);
});

test("Vitesse : la carte de l'accueil ne se charge que lorsqu'on descend vers elle (V1, 29 déc. 2026)", () => {
  const html = lire("index.html"), js = lire("assets/accueil.js");
  assert.doesNotMatch(html, /maplibre-gl-csp\.js|maplibre-gl\.css/); // plus chargée d'office
  assert.match(js, /prog\.src = "\/assets\/maplibre\/maplibre-gl-csp\.js"/);
  assert.match(js, /\{ threshold: 0\.12 \}/);
  assert.match(js, /addEventListener\("load", surveiller, \{ once: true \}\)/);
});

test("Icône Lokal dans l'onglet du navigateur sur chaque page (V2, 29 déc. 2026)", () => {
  for (const f of readdirSync(racine).filter((x) => x.endsWith(".html") && x !== "404.html"))
    assert.match(lire(f), /<link rel="icon" href="\/assets\/images\/icone-32\.png"/, f);
});

test("Ajouter : la page ne saute plus au chargement, « Bientôt dans l'appli » lisible (V3, V4, 29 déc. 2026)", () => {
  const css = lire("assets/ajouter.css");
  assert.match(css, /\.ajout-grille \{ min-height: min\(640px, 75vh\); \}/);
  assert.doesNotMatch(css, /\.facon\.off \{ opacity/);
});

test("F1 : « Continuer avec Facebook » caché tant que Meta n'a pas vérifié l'entreprise (Arnaud, 29 déc. 2026)", () => {
  for (const f of ["admin.html", "ajouter.html", "compte.html"])
    assert.match(lire(f), /data-fournisseur="facebook" hidden>/, f);
  assert.match(lire("assets/site.css"), /\.btn\[hidden\] \{ display: none; \}/);
});

test("Fiche : le contenu glisse d'une fiche à l'autre et la fiche repart en glissant (Arnaud, 1er janv. 2027)", () => {
  const js = lire("assets/accueil.js"), css = lire("assets/accueil.css");
  assert.match(js, /ouvrirGroupe\(groupeOuvert, \{ sens: "retour" \}\)/); // retour à la liste : depuis la gauche
  assert.match(js, /sens: "aucun"/); // tourner la tablette ne relance pas d'animation
  assert.match(js, /finFermeture = setTimeout\(cacherPanneau, 200\)/);
  assert.match(css, /@keyframes contenu-suivant/);
  assert.match(css, /@keyframes panneau-sort/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.panneau\.entre, \.panneau\.suivant > \*, \.panneau\.revient > \*, \.panneau\.sort \{ animation: none; \}/);
});

test("A1 : fondu entre les pages du site, coupé si moins d'animations (Arnaud, 1er janv. 2027)", () => {
  const css = lire("assets/site.css"), js = lire("assets/page.js");
  assert.match(css, /main, \.pied \{ animation: page-entre \.25s ease-out; \}/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ main, \.pied \{ animation: none; \}/);
  assert.match(js, /if \(!matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches\) \{\s*document\.addEventListener\("click"/);
  assert.match(js, /u\.origin !== location\.origin \|\| u\.pathname === location\.pathname/); // liens externes et ancres : rien
});
