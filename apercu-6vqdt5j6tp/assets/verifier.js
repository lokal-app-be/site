// S3 (oui d'Arnaud du 20 déc. 2026, comme l'appli) : un champ est vérifié quand on le quitte, pas seulement à l'envoi.
// Le message s'affiche sous le champ ; il disparaît dès que la valeur devient bonne.
export function verifierALaSortie(champ, regle, { apres = null } = {}) {
  const aide = document.createElement("p");
  aide.className = "aide-champ";
  aide.id = `aide-${Math.random().toString(36).slice(2, 9)}`;
  aide.hidden = true;
  (apres ?? champ.closest("label.f") ?? champ).after(aide);
  champ.setAttribute("aria-describedby", [champ.getAttribute("aria-describedby"), aide.id].filter(Boolean).join(" "));
  const montrer = (message) => {
    aide.textContent = message;
    aide.hidden = !message;
    if (message) champ.setAttribute("aria-invalid", "true");
    else champ.removeAttribute("aria-invalid");
  };
  champ.addEventListener("blur", async () => montrer(await regle(champ.value)));
  champ.addEventListener("input", async () => {
    if (!aide.hidden && !(await regle(champ.value))) montrer("");
  });
  return montrer;
}
