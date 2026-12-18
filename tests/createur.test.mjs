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

test("Carte des boissons : prix, résumé, ajout groupé par catégorie, vérification", async () => {
  const L = await import("../assets/createur-lib.js");
  assert.equal(L.lirePrixBoisson("2,50"), 2.5);
  assert.equal(L.lirePrixBoisson("3"), 3);
  assert.equal(L.lirePrixBoisson(""), null);
  assert.equal(L.lirePrixBoisson("0"), null);
  assert.equal(L.lirePrixBoisson("abc"), null);
  assert.equal(L.lirePrixBoisson("1000"), null);
  assert.equal(L.prixTexte(2.5), "2,50 €");
  const carte = L.versCarte({ id: "c", createur: "p", evenement: null, boissons_carte: [{ categorie: "Softs", nom: "Coca", prix: "2.00", ordre: 2 }, { categorie: "Bières", nom: "Bière", prix: "2.50", ordre: 0 }, { categorie: "Bières", nom: "Spéciale", prix: 3.5, ordre: 1 }] });
  assert.deepEqual(carte.boissons.map((b) => b.nom), ["Bière", "Spéciale", "Coca"]);
  assert.deepEqual(L.resumeCarte(carte.boissons), { compte: "3 boissons · 2 catégories", apercu: "Bière 2,50 € · Spéciale 3,50 € · Coca 2 €" });
  const l = [{ categorie: "Bières", nom: "Bière", prix: "2,50" }, { categorie: "Softs", nom: "Coca", prix: "2" }];
  assert.deepEqual(L.ajouterBoisson(l, { categorie: "Bières", nom: "Kriek", prix: "3" }).map((x) => x.nom), ["Bière", "Kriek", "Coca"]);
  assert.deepEqual(L.ajouterBoisson(l, { categorie: "Vins", nom: "Vin", prix: "3" }).map((x) => x.nom), ["Bière", "Coca", "Vin"]);
  assert.equal(L.verifierCarte([]).erreur, "Ajoute au moins une boisson.");
  assert.equal(L.verifierCarte([{ categorie: "Bières", nom: "Bière", prix: "" }]).erreur, "Prix obligatoire : vérifie « Bière ».");
  assert.deepEqual(L.verifierCarte(l).boissons[0], { categorie: "Bières", nom: "Bière", prix: 2.5 });
  assert.equal(L.choixCarte(null, "p"), "aucune");
  assert.equal(L.choixCarte("p", "p"), "permanente");
  assert.equal(L.choixCarte("s", "p"), "speciale");
});
