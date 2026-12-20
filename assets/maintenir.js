// Maintenir pour confirmer (S1, oui d'Arnaud du 20 déc. 2026, comme l'appli) : pour une action qu'on ne peut pas
// défaire, on garde le bouton appuyé (doigt ou clic) pendant 1,2 s ; le rouge remplit le bouton. Lâché trop tôt :
// « Maintiens le bouton appuyé jusqu'au bout pour confirmer ». Au clavier ou avec un lecteur d'écran, la fenêtre
// de confirmation reste (secours), car on ne peut pas « maintenir » une touche Entrée.
export const DUREE_MAINTIEN = 1200;
export const TEXTE_MAINTIEN = "Maintiens le bouton appuyé jusqu'au bout pour confirmer";

export function maintenirPourConfirmer(bouton, { confirmer, clavier, dire }) {
  bouton.classList.add("maintien");
  bouton.style.setProperty("--duree-maintien", `${DUREE_MAINTIEN}ms`);
  let minuterie = null;
  let pointeur = false;
  const arreter = (tropTot) => {
    if (!minuterie) return;
    clearTimeout(minuterie);
    minuterie = null;
    bouton.classList.remove("en-cours");
    if (tropTot) dire(TEXTE_MAINTIEN);
  };
  bouton.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0 || bouton.disabled) return;
    pointeur = true;
    bouton.setPointerCapture?.(ev.pointerId);
    bouton.classList.add("en-cours");
    minuterie = setTimeout(() => {
      minuterie = null;
      bouton.classList.remove("en-cours");
      confirmer();
    }, DUREE_MAINTIEN);
  });
  bouton.addEventListener("pointerup", () => arreter(true));
  bouton.addEventListener("pointercancel", () => arreter(false));
  bouton.addEventListener("lostpointercapture", () => arreter(true));
  bouton.addEventListener("contextmenu", (ev) => ev.preventDefault()); // appui long sur téléphone : pas de menu
  // Un « clic » sans pointeur (Entrée, Espace, lecteur d'écran) : la fenêtre de confirmation.
  bouton.addEventListener("click", (ev) => {
    if (pointeur) {
      pointeur = false;
      ev.preventDefault();
      return;
    }
    clavier();
  });
}
