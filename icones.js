// Icônes au trait, dessinées pour l’application (aucune dépendance extérieure).
const T = {
  accueil:'<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  taches:'<path d="M4 6l1.5 1.5L8 5M4 13l1.5 1.5L8 12M4 20l1.5 1.5L8 19M12 6h8M12 13h8M12 20h8"/>',
  agenda:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  budget:'<path d="M17 7V4H6a2 2 0 000 4h13a1 1 0 011 1v10a1 1 0 01-1 1H6a2 2 0 01-2-2V6"/><path d="M16 14h.01"/>',
  coche:'<path d="M5 12.5l4.5 4.5L19 7.5"/>', plus:'<path d="M12 5v14M5 12h14"/>', retour:'<path d="M19 12H5M11 6l-6 6 6 6"/>',
  suite:'<path d="M9 6l6 6-6 6"/>', fermer:'<path d="M6 6l12 12M18 6L6 18"/>',
  reglages:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  sante:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>',
  chat:'<path d="M5 4l4 3h6l4-3v9a7 7 0 01-14 0z"/><path d="M9.5 12h.01M14.5 12h.01M12 15v1"/>',
  document:'<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8zM14 3v5h5M9 13h6M9 17h4"/>',
  bateau:'<path d="M3 15h18l-3 5H6zM6 15V9h12v6M10 9V5h4v4"/>',
  voiture:'<path d="M4 17v-5l2-5h12l2 5v5zM4 12h16"/><circle cx="8" cy="17" r="2"/><circle cx="16" cy="17" r="2"/>',
  batiment:'<path d="M4 9l8-5 8 5zM4 20h16M6 9v8M10 9v8M14 9v8M18 9v8"/>',
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18"/>',
  carte:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h3"/>',
  ordinateur:'<rect x="5" y="5" width="14" height="10" rx="1"/><path d="M2 19h20"/>', liste:'<path d="M5 6h14M5 12h14M5 18h9"/>',
};
export const icone = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${T[n] ?? T.liste}</svg>`;
export const CHOIX = ["liste","sante","chat","document","bateau","voiture","batiment","globe","carte","ordinateur"];
