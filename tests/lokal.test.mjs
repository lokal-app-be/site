// Outils communs du site (assets/lokal.js). Lancer : node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  aujourdhuiBelgique, feuilleDate, heureCarte, joursDuWeekend, joursWeekendProchain, periode, dansPeriode, pastilleDate, bientot, ajouterJours, depuisLigne, urlAffiche,
  imageAgendaOk, texteEntree, adresseComplete, lireLieux, chercherLieux, distanceKm, ecarter, TELLIN, svgIcone, texteQuand, autreAnnee } from "../assets/lokal.js";

test("aujourd'hui est la date belge, pas celle de l'ordinateur", () => {
  assert.equal(aujourdhuiBelgique(new Date("2026-11-22T23:30:00Z")), "2026-11-23"); // 0 h 30 à Bruxelles
});

test("« Ce week-end » va du vendredi au dimanche, le vendredi à partir de 18 h", () => {
  assert.deepEqual(joursDuWeekend("2026-11-24"), ["2026-11-27", "2026-11-28", "2026-11-29"]); // un mardi
  assert.deepEqual(joursDuWeekend("2026-11-28"), ["2026-11-28", "2026-11-29"]); // un samedi
  assert.deepEqual(joursDuWeekend("2026-11-29"), ["2026-11-29"]); // un dimanche
  const p = periode("weekend", "2026-11-24");
  assert.equal(dansPeriode({ date: "2026-11-27", heure: "14:00" }, p), false);
  assert.equal(dansPeriode({ date: "2026-11-27", heure: "20:00" }, p), true);
  assert.equal(dansPeriode({ date: "2026-11-27", heure: "14:00", dateFin: "2026-11-28" }, p), true);
});

test("pastille de date et « c'est ce soir ! » comme l'appli", () => {
  assert.equal(pastilleDate({ date: "2026-11-23", heure: "20:00" }, "2026-11-23"), "AUJ. · 20:00");
  assert.match(pastilleDate({ date: "2026-11-28", heure: "20:00" }, "2026-11-23"), /^SAM 28\.11 · 20:00$/);
  assert.equal(pastilleDate({ date: "2026-10-25", dateFin: "2026-10-27", heure: "14:00" }, "2026-10-01"), "25.10 → 27.10 · 14:00");
  assert.equal(bientot({ date: "2026-11-23", heure: "20:00" }, "2026-11-23"), "c'est ce soir !");
  assert.equal(bientot({ date: ajouterJours("2026-11-23", 1), heure: "20:00" }, "2026-11-23"), "c'est demain !");
});

test("photo d'affiche : seulement le dossier public de Lokal ou les images des agendas", () => {
  assert.match(urlAffiche("abc/1.jpg"), /\/storage\/v1\/object\/public\/affiches\/abc\/1\.jpg$/);
  assert.equal(urlAffiche("https://exemple.com/x.jpg"), null);
  assert.equal(urlAffiche("../secret.jpg"), null);
  assert.equal(imageAgendaOk("https://www.odwb.be/api/explore/v2.1/catalog/datasets/evenements-en-wallonie/files/a"), true);
  assert.equal(imageAgendaOk("https://pirate.be/x.jpg"), false);
  const e = depuisLigne({ id: "1", source: "agenda", image_url: "https://pirate.be/x.jpg", categorie: "inconnue", date_debut: "2026-11-28", heure_debut: "20:00:00", prix: [{ nom: "Entrée", montant: "5" }, { montant: -1 }], lat: "50", lng: "5", source_url: "javascript:alert(1)" });
  assert.equal(e.photo, null);
  assert.equal(e.categorie, "autre");
  assert.equal(e.heure, "20:00");
  assert.equal(e.sourceUrl, null);
  assert.deepEqual(e.prix, [{ nom: "Entrée", montant: 5 }]);
});

test("entrée et adresse comme la fiche de l'appli", () => {
  assert.equal(texteEntree({ prix: [], source: "appli" }), "Gratuit");
  assert.equal(texteEntree({ prix: [], source: "agenda" }), "Pas précisé (voir la description)");
  assert.equal(texteEntree({ prix: [{ nom: "Entrée", montant: 12.5 }], source: "appli" }), "Entrée : 12,50 €");
  assert.equal(adresseComplete({ rue: "Rue de la Gare", numero: "3", codePostal: "6927", village: "Tellin" }), "Rue de la Gare 3, 6927 Tellin");
  assert.equal(adresseComplete({ village: "Bure" }), "Bure");
});

test("recherche de villages : accents, fautes de frappe, villages avant communes homonymes", () => {
  const lieux = lireLieux([["Tellin", "Tellin", 50.08, 5.21, 1], ["Bure", "Tellin", 50.09, 5.26, 2], ["Resteigne", "Tellin", 50.09, 5.18, 2], ["Rochefort", "Rochefort", 50.16, 5.22, 1]]);
  assert.equal(chercherLieux("bure", lieux)[0].nom, "Bure");
  assert.equal(chercherLieux("Resteinge", lieux)[0].nom, "Resteigne");
  assert.equal(chercherLieux("r", lieux).length, 0);
  assert.equal(lieux[1].estCommune, false);
});

test("Tellin par défaut, jamais Bruxelles ; distances ; points écartés à la même adresse", () => {
  assert.ok(Math.abs(TELLIN.lat - 50.08) < 0.01 && Math.abs(TELLIN.lng - 5.22) < 0.01);
  assert.ok(Math.abs(distanceKm({ lat: 50.08, lng: 5.21 }, { lat: 50.16, lng: 5.22 }) - 8.9) < 0.5);
  const r = ecarter([{ id: "a", lat: 50, lng: 5 }, { id: "b", lat: 50, lng: 5 }]);
  assert.notEqual(r[0].latAff, r[1].latAff);
});

test("les icônes sont le dessin fixe de l'appli (aucune donnée dedans)", () => {
  assert.match(svgIcone("fete"), /^<svg /);
  assert.equal(svgIcone("<script>"), svgIcone("autre"));
});


test("dates sur deux années : l'année est écrite (yoga de Baillonville, bug du 26 nov.)", () => {
  const yoga = { date: "2026-08-24", dateFin: "2027-01-25", heure: "", journee: true, heureFin: null, source: "agenda" };
  assert.ok(autreAnnee(yoga, "2026-11-26"));
  assert.equal(pastilleDate(yoga, "2026-11-26"), "24.08.26 → 25.01.27");
  assert.equal(texteQuand(yoga, "2026-11-26"), "Du lundi 24 août 2026 au lundi 25 janvier 2027\nHeure à préciser");
  assert.equal(pastilleDate({ date: "2027-02-13", heure: "19:00" }, "2026-11-26"), "SAM 13.02.27 · 19:00");
  // Même année : pas d'année
  const marche = { date: "2026-12-05", dateFin: "2026-12-06", heure: "", journee: true, heureFin: null, source: "appli" };
  assert.equal(pastilleDate(marche, "2026-11-26"), "05.12 → 06.12");
  assert.equal(texteQuand(marche, "2026-11-26"), "Du samedi 5 décembre au dimanche 6 décembre\nToute la journée");
});

test("agenda des communes : minuit sans « toute la journée » = heure non donnée, jamais « 00:00 »", () => {
  const ligne = { id: "x", source: "agenda", titre: "Yoga", categorie: "sport", date_debut: "2026-08-24", date_fin: "2027-01-25", heure_debut: "00:00:00", heure_fin: null, journee: false, prix: [] };
  const e = depuisLigne(ligne);
  assert.equal(e.heure, "");
  assert.ok(e.journee);
  assert.ok(!pastilleDate(e, "2026-11-26").includes("00:00"));
  assert.equal(depuisLigne({ ...ligne, source: "appli" }).heure, "00:00"); // une vraie soirée à minuit publiée dans l'appli reste
});

test("horaires sur plusieurs jours : jamais « Chaque jour de 20:00 à 17:00 » (Concerts de Noël d'Enghien)", () => {
  const base = { date: "2026-12-12", dateFin: "2026-12-13", journee: false, source: "agenda" };
  assert.equal(texteQuand({ ...base, heure: "20:00", heureFin: "17:00" }, "2026-11-26"), "Du samedi 12 décembre au dimanche 13 décembre\nDès 20:00 le premier jour, jusqu'à 17:00 le dernier jour");
  assert.equal(texteQuand({ ...base, heure: "10:00", heureFin: "18:00" }, "2026-11-26").split("\n")[1], "Chaque jour de 10:00 à 18:00");
  assert.equal(texteQuand({ ...base, heure: "20:00", heureFin: "20:00" }, "2026-11-26").split("\n")[1], "Dès 20:00 le premier jour, jusqu'à 20:00 le dernier jour");
  assert.equal(texteQuand({ date: "2026-12-12", heure: "20:00", heureFin: "23:00", journee: false }, "2026-11-26"), "De 20:00 à 23:00");
});

// ---- Code postal (Arnaud, 30 nov. 2026, comme l'appli 27.4) ----
import { readFileSync } from "node:fs";
import { estCodePostal, communesDuCode, cadreCommunes, nomsCommunes, indexerParNom, communeEvenement, evenementsDuCode, codePostalDuLieu } from "../assets/lokal.js";
const VRAIS_LIEUX = lireLieux(JSON.parse(readFileSync(new URL("../assets/carte/lieux-be.json", import.meta.url))));
const PAR_NOM = indexerParNom(VRAIS_LIEUX);

test("code postal : 4 chiffres seulement", () => {
  assert.equal(estCodePostal(" 6927 "), true);
  assert.equal(estCodePostal("692"), false);
  assert.equal(estCodePostal("Bure"), false);
});
test("code postal : 6927 propose Tellin d'abord, puis Bure, Grupont et Resteigne", () => {
  const noms = chercherLieux("6927", VRAIS_LIEUX, 8).map((l) => l.nom);
  assert.equal(noms[0], "Tellin");
  assert.deepEqual(noms.slice(1).sort(), ["Bure", "Grupont", "Resteigne"]);
});
test("code postal : la commune d'aujourd'hui (mêmes réponses que l'appli)", () => {
  assert.deepEqual(communesDuCode("6927", VRAIS_LIEUX), ["Tellin"]);
  assert.deepEqual(communesDuCode("5377", VRAIS_LIEUX), ["Somme-Leuze"]);
  assert.deepEqual(communesDuCode("5580", VRAIS_LIEUX), ["Rochefort"]);
  assert.deepEqual(communesDuCode("5362", VRAIS_LIEUX), ["Hamois"]);
  assert.deepEqual(communesDuCode("5530", VRAIS_LIEUX), ["Yvoir"]);
  assert.deepEqual(communesDuCode("0000", VRAIS_LIEUX), []);
});
test("noms de communes : « Tellin » ou « Rochefort et Wellin »", () => {
  assert.equal(nomsCommunes(["Tellin"]), "Tellin");
  assert.equal(nomsCommunes(["Rochefort", "Wellin"]), "Rochefort et Wellin");
  assert.equal(nomsCommunes(["A", "B", "C"]), "A, B et C");
});
test("cadre de la commune : tous ses villages, avec 0,01° de marge", () => {
  const [[o, s], [e, n]] = cadreCommunes(["Tellin"], VRAIS_LIEUX);
  assert.ok(Math.abs(o - (5.17782 - 0.01)) < 1e-9 && Math.abs(e - (5.27979 + 0.01)) < 1e-9);
  assert.ok(Math.abs(s - (50.08102 - 0.01)) < 1e-9 && Math.abs(n - (50.09234 + 0.01)) < 1e-9);
  assert.equal(cadreCommunes(["Nulle-part"], VRAIS_LIEUX), null);
});
test("commune d'un événement : par son village, le plus proche à 15 km au plus", () => {
  assert.equal(communeEvenement({ village: "Bure (Tellin)", lat: 50.088, lng: 5.261 }, PAR_NOM), "Tellin");
  assert.equal(communeEvenement({ village: "Han-sur-Lesse", lat: 50.126, lng: 5.186 }, PAR_NOM), "Rochefort");
  assert.equal(communeEvenement({ village: "Bure", lat: 51.2, lng: 4.4 }, PAR_NOM), ""); // trop loin
  assert.equal(communeEvenement({ village: "Inconnu", lat: 50, lng: 5 }, PAR_NOM), "");
});
test("liste d'un code postal : les événements de la commune, plus ceux qui ont ce code dans l'adresse", () => {
  const evs = [
    { id: 1, village: "Bure", lat: 50.088, lng: 5.261, codePostal: "" },
    { id: 2, village: "Resteigne", lat: 50.083, lng: 5.178, codePostal: null },
    { id: 3, village: "Rochefort", lat: 50.162, lng: 5.222, codePostal: "5580" },
    { id: 4, village: "Ailleurs", lat: 50.5, lng: 4.5, codePostal: "6927" },
  ];
  assert.deepEqual(evenementsDuCode(evs, "6927", ["Tellin"], PAR_NOM).map((e) => e.id), [1, 2, 4]);
});
test("Ajouter : le code postal vient du village, pas pour une grande ville", () => {
  assert.equal(codePostalDuLieu(VRAIS_LIEUX.find((l) => l.nom === "Bure")), "6927");
  assert.equal(codePostalDuLieu(VRAIS_LIEUX.find((l) => l.nom === "Charleroi")), "");
  assert.equal(codePostalDuLieu(null), "");
});

// ---- Relecture du 1er déc. 2026 ----
test("prix : un montant absent n'est pas « gratuit »", () => {
  const e = depuisLigne({ id: "x", titre: "T", categorie: "fete", date_debut: "2026-12-05", lat: 50, lng: 5, prix: [{ nom: "Entrée", montant: null }, { nom: "Enfant", montant: 0 }, { nom: "Adulte", montant: 8 }] });
  assert.deepEqual(e.prix.map((p) => p.montant), [0, 8]);
});
test("coordonnées absentes : pas de point en 0, 0", () => {
  const e = depuisLigne({ id: "x", titre: "T", categorie: "fete", date_debut: "2026-12-05", lat: null, lng: undefined, prix: [] });
  assert.equal(Number.isFinite(e.lat), false);
  assert.equal(Number.isFinite(e.lng), false);
});
test("recherche : une saisie très longue reste rapide", () => {
  const debut = Date.now();
  chercherLieux("a".repeat(5000) + " bure", VRAIS_LIEUX, 5);
  assert.ok(Date.now() - debut < 1000);
});

test("week-end prochain : celui qui suit le week-end en cours, du vendredi au dimanche", () => {
  assert.deepEqual(joursWeekendProchain("2026-11-24"), ["2026-12-04", "2026-12-05", "2026-12-06"]); // un mardi
  assert.deepEqual(joursWeekendProchain("2026-11-27"), ["2026-12-04", "2026-12-05", "2026-12-06"]); // un vendredi
  assert.deepEqual(joursWeekendProchain("2026-11-28"), ["2026-12-04", "2026-12-05", "2026-12-06"]); // un samedi
  assert.deepEqual(joursWeekendProchain("2026-11-29"), ["2026-12-04", "2026-12-05", "2026-12-06"]); // un dimanche
  const p = periode("prochain", "2026-11-24");
  assert.equal(p.vendrediDes18h, true);
  assert.deepEqual(p.jours, ["2026-12-04", "2026-12-05", "2026-12-06"]);
});

test("carte B2 : feuille de calendrier et pastille de l'heure", () => {
  const auj = "2026-12-04"; // un vendredi
  assert.deepEqual(feuilleDate({ date: "2026-12-04", heure: "20:00" }, auj), { mois: "DÉC.", num: "4", sem: "AUJ." });
  assert.deepEqual(feuilleDate({ date: "2026-12-05" }, auj), { mois: "DÉC.", num: "5", sem: "SAM." });
  assert.deepEqual(feuilleDate({ date: "2026-12-04", dateFin: "2026-12-06" }, auj), { mois: "DÉC.", num: "4", sem: "→ DIM. 6" });
  assert.equal(feuilleDate({ date: "2027-01-09" }, auj).mois, "JANV. 27");
  assert.equal(feuilleDate({ date: "2027-06-09", dateFin: "2027-06-09" }, "2027-01-01").mois, "JUIN");
  assert.equal(heureCarte({ date: "2026-12-04", heure: "20:00" }, auj), "Ce soir · 20:00");
  assert.equal(heureCarte({ date: "2026-12-04", heure: "14:00" }, auj), "Aujourd'hui · 14:00");
  assert.equal(heureCarte({ date: "2026-12-05", heure: "18:00" }, auj), "Demain · 18:00");
  assert.equal(heureCarte({ date: "2026-12-04", dateFin: "2026-12-06", heure: "14:00" }, auj), "Dès 14:00 · jusqu'à dim. 6");
  assert.equal(heureCarte({ date: "2026-12-01", dateFin: "2026-12-06", heure: "14:00" }, auj), "En ce moment · jusqu'à dim. 6");
  assert.equal(heureCarte({ date: "2026-12-12", heure: "21:00" }, auj), "21:00");
  // Fin dans un autre mois : le mois est écrit (comme l'appli).
  assert.equal(feuilleDate({ date: "2026-08-24", dateFin: "2027-01-25" }, auj).sem, "→ 25 JANV.");
  assert.equal(heureCarte({ date: "2026-08-24", dateFin: "2027-01-25", heure: "10:00" }, auj), "En ce moment · jusqu'au 25 janv.");
  assert.equal(heureCarte({ date: "2026-12-28", dateFin: "2027-01-03" }, auj), "Jusqu'au 3 janv.");
  assert.equal(heureCarte({ date: "2026-12-12", journee: true, source: "agenda" }, auj), "Heure à préciser");
  assert.equal(heureCarte({ date: "2026-12-12", journee: true, source: "appli" }, auj), "Toute la journée");
});
