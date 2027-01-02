// Page « Communes et salles » : diaporama des modules dont la maquette est validée (Arnaud, 22 déc. 2026).
// On glisse au doigt (téléphone, tablette) ou avec les flèches et les points (ordinateur). Pas de défilement automatique.
const piste = document.getElementById("mod-piste");
if (piste) {
  const slides = [...piste.querySelectorAll(".mod-slide")];
  const points = [...document.querySelectorAll(".mod-point")];
  const avant = document.getElementById("mod-avant");
  const apres = document.getElementById("mod-apres");
  const doux = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
  const actuel = () => Math.round(piste.scrollLeft / piste.clientWidth);
  const aller = (i) => {
    const n = Math.max(0, Math.min(slides.length - 1, i));
    piste.scrollTo({ left: n * piste.clientWidth, behavior: doux() });
  };
  const maj = () => {
    const i = actuel();
    points.forEach((p, j) => (j === i ? p.setAttribute("aria-current", "true") : p.removeAttribute("aria-current")));
    slides.forEach((s, j) => s.toggleAttribute("inert", j !== i));
    avant.disabled = i === 0;
    apres.disabled = i === slides.length - 1;
  };
  points.forEach((p, j) => p.addEventListener("click", () => aller(j)));
  avant.addEventListener("click", () => aller(actuel() - 1));
  apres.addEventListener("click", () => aller(actuel() + 1));
  piste.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); aller(actuel() + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); aller(actuel() - 1); }
  });
  let attente;
  piste.addEventListener("scroll", () => { clearTimeout(attente); attente = setTimeout(maj, 60); }, { passive: true });
  addEventListener("resize", () => aller(actuel()));
  maj();
}
