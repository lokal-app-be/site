// S2 (oui d'Arnaud du 20 déc. 2026, comme l'appli) : pendant le chargement, des formes grises qui « respirent »
// à la place du texte « Chargement… ». Le texte reste lu par les lecteurs d'écran.
export function squelettes(n = 3, texte = "Chargement…") {
  const zone = document.createElement("div");
  zone.className = "squelettes";
  zone.setAttribute("role", "status");
  const lu = document.createElement("span");
  lu.className = "lu-seulement";
  lu.textContent = texte;
  zone.append(lu);
  for (let i = 0; i < n; i++) {
    const c = document.createElement("div");
    c.className = "squelette-carte";
    c.setAttribute("aria-hidden", "true");
    const forme = (cls) => Object.assign(document.createElement("span"), { className: cls });
    const lignes = forme("sq-lignes");
    lignes.append(forme("sq sq-court"), forme("sq sq-long"), forme("sq sq-moyen"));
    c.append(forme("sq sq-rond"), lignes);
    zone.append(c);
  }
  return zone;
}
