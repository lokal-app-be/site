// Règles du scan tirées de la relecture des événements du 2 déc. 2026 (S2, S3, S4).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lireLieux } from "../assets/lokal.js";
import { trouverLieu, dejaSurLokal, joursAVerifier } from "../assets/admin-lib.js";

const lieux = lireLieux(JSON.parse(readFileSync(new URL("../assets/carte/lieux-be.json", import.meta.url))));
const brouillon = (x) => ({ titre: "", date: "2027-04-29", dateFin: null, village: "", commune: "", codePostal: "", description: "", ...x });

test("S2 : un village de 3 lettres ou moins sans code postal n'est pas pris (« On »)", () => {
  assert.equal(trouverLieu(brouillon({ village: "On" }), lieux), null);
  const avecCp = trouverLieu(brouillon({ village: "On", codePostal: "6900" }), lieux);
  assert.equal(avecCp?.nom, "On");
  assert.equal(trouverLieu(brouillon({ village: "Han-sur-Lesse" }), lieux)?.nom, "Han-sur-Lesse");
});

test("S4 : deux villages de la même commune comptent comme le même lieu pour les doublons", () => {
  const lieu = trouverLieu(brouillon({ village: "Ave", codePostal: "5580" }), lieux);
  assert.equal(lieu?.nom, "Ave");
  const existant = { id: "x", titre: "Parade de Noël des tracteurs illuminés", date: "2026-12-12", dateFin: null, village: "Ave-et-Auffe", lat: 50.1112, lng: 5.1339 };
  const b = brouillon({ titre: "Parade de Noël Ave et Auffe", date: "2026-12-12", village: "Ave", codePostal: "5580" });
  assert.equal(dejaSurLokal(b, [existant], lieu, lieux)?.id, "x");
  // Un autre village d'une autre commune, à plus de 3 km, reste un autre événement.
  assert.equal(dejaSurLokal(b, [{ ...existant, village: "Wellin", lat: 50.081, lng: 5.114 }], lieu, lieux), null);
});

test("S3 : un spectacle sur plus de 7 jours sans ses jours demande de vérifier les dates", () => {
  assert.equal(joursAVerifier(brouillon({ titre: "La souricière", description: "Pièce d'Agatha Christie.", date: "2026-12-02", dateFin: "2026-12-31" })), true);
  assert.equal(joursAVerifier(brouillon({ titre: "Exposition de peintures", description: "Expo au château.", date: "2026-12-02", dateFin: "2026-12-31" })), false);
  assert.equal(joursAVerifier(brouillon({ titre: "Concert de Noël", date: "2026-12-12", dateFin: "2026-12-13" })), false);
  assert.equal(joursAVerifier(brouillon({ titre: "Théâtre wallon", description: "Horaires : ven. 20h, sam. 20h", date: "2026-12-01", dateFin: "2026-12-20" })), false);
});
