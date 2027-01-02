// Menus déroulants aux couleurs de Lokal (Arnaud, 23 déc. 2026 : la liste du navigateur « ne ressemble à rien »).
// Le vrai <select> reste dans la page (caché) : il garde la valeur, les formulaires et les écouteurs « change » ne changent pas.
// On montre à la place un bouton et une liste dessinés comme les suggestions de villages. Même chose sur téléphone, tablette et ordinateur.
// Clavier : flèches, Début/Fin, Entrée ou Espace pour choisir, Échap pour fermer.

const NS = "http://www.w3.org/2000/svg";
const proto = HTMLSelectElement.prototype;
const valeur = Object.getOwnPropertyDescriptor(proto, "value");
const rang = Object.getOwnPropertyDescriptor(proto, "selectedIndex");
let numero = 0;

function chevron() {
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("class", "liste-chevron");
  const p = document.createElementNS(NS, "path");
  p.setAttribute("d", "m6 9 6 6 6-6");
  s.append(p);
  return s;
}

/**
 * Remplace l'affichage d'un <select>. Rend l'enveloppe (à placer là où était le select s'il n'était pas encore dans la page).
 * declencheur : un bouton déjà présent qui ouvre la liste (la puce « Ce week-end ») ; sinon un bouton « champ » est créé.
 */
export function liste(select, { declencheur } = {}) {
  const id = `liste-${++numero}`;
  const enveloppe = declencheur ? declencheur.parentElement : document.createElement("span");
  if (!declencheur) {
    enveloppe.className = "liste";
    if (select.parentNode) select.replaceWith(enveloppe);
  }
  const bouton = declencheur ?? document.createElement("button");
  const texte = declencheur ? null : document.createElement("span");
  if (!declencheur) {
    bouton.type = "button";
    bouton.className = "champ liste-bouton";
    texte.className = "liste-texte";
    bouton.append(texte, chevron());
    if (select.getAttribute("aria-label")) bouton.setAttribute("aria-label", select.getAttribute("aria-label"));
  }
  bouton.tabIndex = 0;
  bouton.setAttribute("aria-haspopup", "listbox");
  bouton.setAttribute("aria-expanded", "false");
  bouton.setAttribute("aria-controls", id);

  const boite = document.createElement("ul");
  boite.className = "liste-boite";
  boite.id = id;
  boite.setAttribute("role", "listbox");
  boite.hidden = true;
  if (select.getAttribute("aria-label")) boite.setAttribute("aria-label", select.getAttribute("aria-label"));

  select.classList.add("liste-cachee");
  select.tabIndex = -1;
  select.setAttribute("aria-hidden", "true");
  // Le bouton passe avant le select : un <label> qui les entoure nomme alors le bouton.
  if (!declencheur) enveloppe.append(bouton, select, boite);
  else enveloppe.append(boite);

  const options = () => [...select.options].filter((o) => !o.hidden);
  function montrer() {
    const o = select.options[rang.get.call(select)];
    if (texte) texte.textContent = o && !o.hidden ? o.text : "";
    bouton.disabled = select.disabled;
    bouton.classList.toggle("faux", select.classList.contains("faux"));
  }
  // Une valeur posée par le code (select.value = …) met aussi le bouton à jour.
  Object.defineProperty(select, "value", { configurable: true, get: () => valeur.get.call(select), set: (v) => (valeur.set.call(select, v), montrer()) });
  Object.defineProperty(select, "selectedIndex", { configurable: true, get: () => rang.get.call(select), set: (v) => (rang.set.call(select, v), montrer()) });
  // Le formulaire qui met le curseur sur ce champ (erreur) le met sur le bouton.
  select.focus = (o) => bouton.focus(o);
  new MutationObserver(montrer).observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "class"] });
  select.addEventListener("change", montrer);
  select.form?.addEventListener("reset", () => setTimeout(montrer));

  const lignes = () => [...boite.querySelectorAll('[role="option"]')];
  function remplir() {
    boite.replaceChildren(
      ...options().map((o, i) => {
        const li = document.createElement("li");
        li.setAttribute("role", "option");
        li.id = `${id}-${i}`;
        li.dataset.valeur = o.value;
        li.textContent = o.text;
        li.setAttribute("aria-selected", String(o.index === rang.get.call(select)));
        if (o.disabled) li.setAttribute("aria-disabled", "true");
        li.addEventListener("click", () => !o.disabled && choisir(o.value));
        li.addEventListener("pointermove", () => allumer(li));
        return li;
      }),
    );
  }
  function allumer(li) {
    for (const l of lignes()) l.classList.toggle("allume", l === li);
    if (li) {
      boite.setAttribute("aria-activedescendant", li.id);
      li.scrollIntoView({ block: "nearest" });
    }
  }
  function ouvrir() {
    if (select.disabled || !boite.hidden) return;
    remplir();
    boite.hidden = false;
    bouton.setAttribute("aria-expanded", "true");
    enveloppe.classList.add("ouverte");
    boite.tabIndex = -1;
    boite.focus({ preventScroll: true });
    allumer(lignes().find((l) => l.getAttribute("aria-selected") === "true") ?? lignes().find((l) => !l.hasAttribute("aria-disabled")));
    document.addEventListener("pointerdown", dehors, true);
  }
  function fermer(rendre = true) {
    if (boite.hidden) return;
    boite.hidden = true;
    bouton.setAttribute("aria-expanded", "false");
    enveloppe.classList.remove("ouverte");
    document.removeEventListener("pointerdown", dehors, true);
    if (rendre) bouton.focus({ preventScroll: true });
  }
  function dehors(e) {
    if (!enveloppe.contains(e.target)) fermer(false);
  }
  function choisir(v) {
    const avant = valeur.get.call(select);
    fermer();
    valeur.set.call(select, v);
    montrer();
    // Comme un vrai menu : « change » seulement si le choix change (la puce du week-end vide son menu hors week-end).
    if (v !== avant) select.dispatchEvent(new Event("change", { bubbles: true }));
  }

  bouton.addEventListener("click", () => (boite.hidden ? ouvrir() : fermer()));
  bouton.addEventListener("keydown", (e) => {
    if (["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      ouvrir();
    }
  });
  boite.addEventListener("keydown", (e) => {
    const ls = lignes().filter((l) => !l.hasAttribute("aria-disabled"));
    const i = ls.findIndex((l) => l.classList.contains("allume"));
    const aller = { ArrowDown: Math.min(i + 1, ls.length - 1), ArrowUp: Math.max(i - 1, 0), Home: 0, End: ls.length - 1 }[e.key];
    if (aller !== undefined) {
      e.preventDefault();
      allumer(ls[aller]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (ls[i]) choisir(ls[i].dataset.valeur);
    } else if (e.key === "Escape") {
      // Échap ferme seulement la liste, pas la fiche ou la page derrière.
      e.preventDefault();
      e.stopPropagation();
      fermer();
    } else if (e.key === "Tab") {
      fermer(false);
    }
  });
  boite.addEventListener("focusout", (e) => {
    if (!enveloppe.contains(e.relatedTarget)) fermer(false);
  });

  montrer();
  return enveloppe;
}
