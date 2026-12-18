// Les règles de scan ajoutées dans l'appli le 1er déc. 2026 (versions 28.1 à 28.5), reprises telles quelles sur le site.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  titresLies, dejaSurLokal, estCapture, aCompleter, listeAjouts, texteComplement, memeEvenementLu, fusionnerBrouillons,
  finaliserJours, finaliserProgramme, memeAffiche, fusionnerLectures,
} from "../assets/admin-lib.js";
import { normaliser } from "../assets/lokal.js";

const br = (o = {}) => ({
  cle: "k", titre: "Noël à Saint-Hubert", categorie: "fete", date: "2026-12-11", dateFin: null, heure: "", heureFin: null,
  lieu: "", rue: "", numero: "", codePostal: "", village: "Saint-Hubert", commune: "", organisateur: "Organisateur inconnu",
  email: "", prixTexte: "", prix: [], description: "", resume: false, cadre: [], etranger: false, passe: false, ...o,
});
const ev = (o = {}) => ({ id: "x", titre: "Bal", date: "2026-12-12", dateFin: null, village: "Bure", lat: 50.09, lng: 5.26, certifie: false, prive: false,
  source: "agenda", heure: "", heureFin: null, prix: [], lieu: "", rue: "", description: "", photo: null, statut: "prevu", ...o });

test("œ = oe dans les recherches (« cœur » = « coeur »)", () => {
  assert.equal(normaliser("Cœur de Bure"), "coeur de bure");
});

test("Capture d'écran reconnue au nom du fichier", () => {
  assert.equal(estCapture("Screenshot_20261201_Facebook.jpg"), true);
  assert.equal(estCapture("Capture d'écran 2026-12-01.png"), true);
  assert.equal(estCapture("IMG_2031.jpg"), false);
  assert.equal(estCapture(null), false);
});

test("Doublon : même village et même jour, un mot distinctif en commun suffit (Corrida de Wellin)", () => {
  assert.equal(titresLies("La Tournée des Corridas", "Corrida de Noël Wellin", "Wellin"), true);
  assert.equal(titresLies("Concert de Noël", "Concert rock", "Wellin"), false); // mots trop courants
  const lieu = { nom: "Wellin", lat: 50.08, lng: 5.11 };
  const existant = ev({ titre: "Corrida de Noël Wellin", village: "Wellin", date: "2026-12-12", lat: 50.08, lng: 5.11 });
  assert.equal(dejaSurLokal(br({ titre: "La Tournée des Corridas", date: "2026-12-12", village: "Wellin" }), [existant], lieu)?.id, "x");
});

test("Compléter : seulement les cases vides d'un événement non certifié", () => {
  const b = br({ heure: "19:00", heureFin: "23:00", prix: [{ nom: "Entrée", montant: 5 }], lieu: "Salle", description: "Bal" });
  assert.deepEqual(aCompleter(b, "photo", ev()), ["heure", "heure_fin", "prix", "lieu", "description", "photo"]);
  assert.deepEqual(aCompleter(b, null, ev({ heure: "20:00", lieu: "Café" })), ["heure_fin", "prix", "description"]);
  assert.deepEqual(aCompleter(b, "photo", ev({ certifie: true })), []);
  assert.deepEqual(aCompleter(b, "photo", ev({ source: "appli" })), []);
  assert.equal(listeAjouts(["heure", "prix", "photo"]), "l'heure, le prix et l'affiche");
  assert.equal(texteComplement(["heure", "prix"], "Bal du Patro"), "L'heure et le prix ajoutés à « Bal du Patro »");
  assert.equal(texteComplement(["heure"], "Bal"), "L'heure ajoutée à « Bal »".replace("ajoutée", "ajouté"));
  assert.equal(texteComplement([], "Bal"), "Rien de nouveau à ajouter à « Bal »");
});

test("Jours qui se suivent = un seul événement avec la ligne « Horaires »", () => {
  const v = br({ heure: "19:00", heureFin: "23:00" });
  const s = br({ date: "2026-12-12", heure: "15:00", heureFin: "23:00" });
  const d = br({ date: "2026-12-13", heure: "10:00", heureFin: "19:00" });
  assert.equal(memeEvenementLu(v, s), true);
  assert.equal(memeEvenementLu(v, br({ date: "2026-12-20" })), false);
  const f = finaliserJours(fusionnerBrouillons(fusionnerBrouillons(v, s), d));
  assert.equal(f.date, "2026-12-11");
  assert.equal(f.dateFin, "2026-12-13");
  assert.equal(f.heure, "19:00");
  assert.match(f.description, /Horaires : ven\. 11 déc\. de 19:00 à 23:00, sam\. 12 déc\. de 15:00 à 23:00, dim\. 13 déc\. de 10:00 à 19:00\./);
});

test("Plusieurs concerts sur une même affiche = un seul événement avec la ligne « Programme »", () => {
  const cadre = [0.1, 0.1, 0.9, 0.9];
  const x = { b: br({ titre: "Gary Gang", heure: "19:00", date: "2026-12-12", cadre, village: "Bure" }), origine: "photo-1" };
  const y = { b: br({ titre: "La Sono du Borq", heure: "21:00", date: "2026-12-12", cadre: [0.12, 0.1, 0.9, 0.88], village: "Bure" }), origine: "photo-1" };
  assert.equal(memeAffiche(x, y), true);
  assert.equal(memeAffiche(x, { ...y, origine: "photo-2" }), false);
  const [seul, ...reste] = fusionnerLectures([{ ...x, lieu: null, photo: null, doublon: null }, { ...y, lieu: null, photo: null, doublon: null }]);
  assert.equal(reste.length, 0);
  assert.equal(seul.b.heure, "19:00");
  assert.equal(seul.b.heureFin, "21:00");
  assert.match(seul.b.description, /Programme : 19:00 Gary Gang · 21:00 La Sono du Borq\./);
  assert.equal(finaliserProgramme(br({ programme: [{ heure: "19:00", titre: "A" }] })).description, "");
});

test("Deux photos du même événement : une seule fiche, qui garde ce qui manque à l'autre", () => {
  const g1 = {};
  const g2 = {};
  const a = { b: br({ titre: "Féeries nocturnes", date: "2026-12-12", village: "Bure", heure: "18:00" }), lieu: { nom: "Bure" }, photo: "p1", doublon: null, origine: "1", g: g1 };
  const c = { b: br({ titre: "Les Féeries nocturnes de Bure", date: "2026-12-12", village: "", prixTexte: "5 €", prix: [{ nom: "Entrée", montant: 5 }] }), lieu: null, photo: "p2", doublon: null, origine: "2", g: g2 };
  const perdus = [];
  const r = fusionnerLectures([a, c], (x) => perdus.push(x.photo));
  assert.equal(r.length, 1);
  assert.equal(r[0].g, g1);
  assert.deepEqual(r[0].groupes, [g1, g2]);
  assert.equal(r[0].photo, "p1");
  assert.deepEqual(perdus, ["p2"]);
  assert.equal(r[0].b.prix.length, 1);
  assert.equal(r[0].coche, true);
  // Déjà sur Lokal sans heure : la fiche réunie propose de le compléter.
  const r2 = fusionnerLectures([{ ...a, doublon: ev({ titre: "Féeries nocturnes", date: "2026-12-12" }) }]);
  assert.deepEqual(r2[0].ajouts, ["heure", "photo"]);
  assert.equal(r2[0].coche, true);
});
