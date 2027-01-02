// S6 (oui d'Arnaud du 20 déc. 2026, comme l'appli) : les blocs dépliants s'ouvrent en douceur en 0,2 s (ease-out)
// et se ferment en 0,16 s. Rien ne bouge si le téléphone demande moins d'animations.
export const OUVRIR_MS = 200;
export const FERMER_MS = 160;
export function animerDetails(d) {
  const s = d.querySelector(":scope > summary");
  if (!s || d.dataset.anime) return;
  d.dataset.anime = "1";
  let anim = null;
  s.addEventListener("click", (ev) => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !d.animate) return;
    ev.preventDefault();
    const debut = d.getBoundingClientRect().height;
    anim?.cancel();
    const ouvrir = !d.open || d.dataset.fermeture === "1";
    d.style.overflow = "hidden";
    let fin;
    if (ouvrir) {
      delete d.dataset.fermeture;
      d.open = true;
      fin = d.getBoundingClientRect().height;
    } else {
      d.dataset.fermeture = "1";
      d.open = false;
      fin = d.getBoundingClientRect().height;
      d.open = true;
    }
    anim = d.animate({ height: [`${debut}px`, `${fin}px`] }, { duration: ouvrir ? OUVRIR_MS : FERMER_MS, easing: ouvrir ? "ease-out" : "ease-in" });
    anim.onfinish = () => {
      if (!ouvrir) d.open = false;
      delete d.dataset.fermeture;
      d.style.overflow = "";
      anim = null;
    };
    anim.oncancel = () => (d.style.overflow = "");
  });
}
export const animerTousLesDetails = (racine = document) => racine.querySelectorAll("details").forEach(animerDetails);
