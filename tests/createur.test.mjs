// Profil > Espace créateur sur le site (assets/createur-lib.js) : mêmes règles et mêmes textes que l'appli.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  pourcentage, lireStats, statsDe, lireProfils, trierCreateur, totaux, texteStatut, texteMembre, nbGerants,
  messageInvitation, messageReponse, messageDemande, communeReconnue, telephoneValide, verifierProfil, nbNonLus, texteNonLus,
} from "../assets/createur-lib.js";
import { lireLieux } from "../assets/lokal.js";

const lieux = lireLieux([["Tellin", "Tellin", 50.08, 5.21, 1, "6927", "Tellin"], ["Bure", "Tellin", 50.09, 5.26, 2, "6927", "Tellin"]]);
const ev = (id, date, o = {}) => ({ id, date, heure: "20:00", titre: id, statut: "prevu", serie: null, ...o });

test("Pourcentage de présence : jamais plus de 100 %, 0 sans « J'y vais »", () => {
  assert.equal(pourcentage(3, 4), 75);
  assert.equal(pourcentage(9, 4), 100);
  assert.equal(pourcentage(2, 0), 0);
});

test("Chiffres lus depuis la base", () => {
  const s = lireStats([{ evenement: "a", vues: "12", y_vais: 3, interesses: null, venus: 2, messages: 1, qr: 4 }]);
  assert.deepEqual(s.a, { vues: 12, yVais: 3, interesses: 0, venus: 2, messages: 1, qr: 4 });
  assert.equal(statsDe(s, "b").vues, 0);
  assert.equal(lireProfils([{ id: "p", nom: "Club", abonnes: "7" }])[0].abonnes, 7);
  assert.deepEqual(lireStats(null), {});
});

test("À venir : une série n'apparaît qu'une fois (sa prochaine date) ; passés : sans les annulés, du plus récent", () => {
  const evs = [
    ev("s2", "2026-12-12", { serie: "S" }), ev("s1", "2026-12-05", { serie: "S" }), ev("u", "2026-12-08"),
    ev("p1", "2026-11-20"), ev("p2", "2026-11-25"), ev("annule", "2026-11-28", { statut: "annule" }),
    ev("long", "2026-11-30", { dateFin: "2026-12-02" }),
  ];
  const { aVenir, passes } = trierCreateur(evs, "2026-12-01");
  assert.deepEqual(aVenir.map((e) => e.id), ["long", "s1", "u"]);
  assert.deepEqual(passes.map((e) => e.id), ["p2", "p1"]);
});

test("Totaux et présence moyenne sur les événements passés", () => {
  const evs = [ev("a", "2026-11-20"), ev("b", "2026-12-20")];
  const stats = lireStats([{ evenement: "a", vues: 10, y_vais: 4, venus: 3, messages: 1 }, { evenement: "b", vues: 5, y_vais: 2, messages: 2 }]);
  const { passes } = trierCreateur(evs, "2026-12-01");
  assert.deepEqual(totaux(evs, stats, passes), { vues: 15, yVais: 6, messages: 3, presence: 75 });
});

test("Textes des états, des gérants et des réponses (comme l'appli)", () => {
  assert.equal(texteStatut("annule"), "Annulé");
  assert.equal(texteStatut("prevu"), "");
  assert.equal(texteMembre("proprietaire"), "Créateur du profil");
  assert.equal(texteMembre("demande"), "Demande l'accès");
  assert.equal(nbGerants([{ statut: "proprietaire" }, { statut: "membre" }, { statut: "invite" }, { statut: "demande" }]), 2);
  assert.match(messageInvitation("ok"), /^Invitation envoyée/);
  assert.equal(messageInvitation("plein"), "3 gérants au plus en plus de toi");
  assert.equal(messageReponse("membre"), "C'est fait : tu gères ce profil");
  assert.equal(messageDemande("deja"), "Tu as déjà demandé l'accès");
});

test("Nouveau profil : nom, commune de Belgique (un village donne sa commune), téléphone facultatif", () => {
  assert.equal(communeReconnue("bure", lieux), "Tellin");
  assert.equal(communeReconnue(" TELLIN ", lieux), "Tellin");
  assert.equal(communeReconnue("Paris", lieux), null);
  assert.equal(telephoneValide(""), true);
  assert.equal(telephoneValide("0470 12 34 56"), true);
  assert.equal(telephoneValide("appelle-moi"), false);
  assert.equal(verifierProfil({ nom: "C", commune: "Tellin", telephone: "" }, lieux).champ, "nom");
  assert.equal(verifierProfil({ nom: "Club", commune: "Nulle part", telephone: "" }, lieux).champ, "commune");
  assert.equal(verifierProfil({ nom: "Club", commune: "Bure", telephone: "abc" }, lieux).champ, "tel");
  assert.equal(verifierProfil({ nom: "Club de pétanque", commune: "Bure", telephone: "" }, lieux), null);
});

test("Messages non lus : seulement les conversations pas lues et pas supprimées", () => {
  assert.equal(nbNonLus([{ non_lu: true }, { non_lu: true, supprime_le: "2026-11-30" }, { non_lu: false }]), 1);
  assert.equal(texteNonLus(0), "Aucun message non lu");
  assert.equal(texteNonLus(1), "1 message non lu");
  assert.equal(texteNonLus(3), "3 messages non lus");
});
