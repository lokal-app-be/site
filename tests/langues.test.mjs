// Site en néerlandais et en anglais (Arnaud, 2 janv. 2027) : les pages /nl/ et /en/ sont à jour, rien ne manque,
// les variables et les balises sont gardées, et le français reste la langue d'origine.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { fabriquer, PAGES, LANGUES } from "../outils/langues.mjs";
import { unites, normaliser } from "../outils/langues-lib.mjs";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const lire = (f) => readFileSync(join(racine, f), "utf8");
const { fichiers, manques, trad } = fabriquer();
const scripts = readdirSync(join(racine, "assets")).filter((f) => f.endsWith(".js") && !f.startsWith("admin"));
const clesScripts = [...new Set(scripts.flatMap((f) => [...lire(`assets/${f}`).matchAll(/\btr\(("(?:[^"\\]|\\.)*")/g)].map((m) => JSON.parse(m[1]))))];

test("langues : les pages /nl/ et /en/ et les textes des scripts sont à jour (node outils/langues.mjs)", () => {
  for (const [f, c] of Object.entries(fichiers)) assert.equal(lire(f), c, `${f} n'est pas à jour : lance node outils/langues.mjs`);
});

test("langues : aucun texte des pages sans traduction", () => {
  assert.deepEqual(manques, []);
});

test("langues : chaque texte des scripts a sa traduction en néerlandais et en anglais", () => {
  assert.ok(clesScripts.length > 300, `${clesScripts.length} textes trouvés`);
  for (const k of clesScripts) for (const l of LANGUES) assert.ok(trad[l][k] || trad[l][k.trim()], `${l} : « ${k} » sans traduction`);
});

test("langues : les variables {1} et les balises sont les mêmes dans chaque traduction", () => {
  const balises = (s) => [...s.matchAll(/<\/?([a-z]+)/g)].map((m) => m[0]).sort().join(" ");
  const vars = (s) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join(" ");
  const cles = new Set([...clesScripts, ...PAGES.flatMap((p) => unites(lire(`${p}.html`)).map((u) => normaliser(u.fr)))]);
  for (const k of cles) for (const l of LANGUES) {
    const t = trad[l][k] || trad[l][k.trim()];
    if (!t) continue;
    assert.equal(vars(t), vars(k), `${l} : variables différentes pour « ${k} »`);
    assert.equal(balises(t), balises(k), `${l} : balises différentes pour « ${k} »`);
  }
});

test("langues : chaque page traduite est dans sa langue, avec ses liens, le bouton FR · NL · EN et les hreflang", () => {
  for (const l of LANGUES) for (const p of PAGES) {
    const s = lire(`${l}/${p}.html`);
    assert.match(s, new RegExp(`<html lang="${l}"`), `${l}/${p}`);
    assert.match(s, new RegExp(`<b lang="${l}" aria-current="true"`), `${l}/${p} : bouton des langues`);
    assert.match(s, /hreflang="x-default"/, `${l}/${p}`);
    // Les liens vers les autres pages restent dans la langue (sauf le bouton FR).
    const nav = s.match(/<nav class="nav"[\s\S]*?<\/nav>/)[0].replace(/<span class="langues"[\s\S]*?<\/span>/, "");
    for (const m of nav.matchAll(/href="(\/[^"]*)"/g)) assert.ok(m[1].startsWith(`/${l}/`), `${l}/${p} : lien ${m[1]}`);
    assert.doesNotMatch(s, /play\.google|apps\.apple|itunes\.apple/, `${l}/${p} : pas de lien vers les stores avant la sortie`);
  }
  for (const p of PAGES) assert.match(lire(`${p}.html`), /<b lang="fr" aria-current="true"/, `${p} : bouton des langues`);
});

test("langues : Admin, Fondateur et la page d'erreur restent en français, sans copie traduite", () => {
  for (const l of LANGUES) {
    const faites = readdirSync(join(racine, l));
    assert.ok(!faites.includes("admin.html") && !faites.includes("404.html"), l);
  }
  assert.doesNotMatch(lire("admin.html"), /class="langues"/);
});

test("langues : les pages légales traduites disent que la version française fait foi", () => {
  for (const l of LANGUES) for (const p of ["infos-legales", "conditions", "confidentialite", "mentions-legales"]) assert.match(lire(`${l}/${p}.html`), /class="note-langue"/, `${l}/${p}`);
});

test("langues : le choix de langue est gardé, la première visite reste en français (pas de langue du navigateur)", () => {
  const s = lire("assets/page.js");
  assert.match(s, /localStorage\.setItem\(LANGUE_CHOISIE/);
  assert.doesNotMatch(s, /navigator\.languages?/);
});
