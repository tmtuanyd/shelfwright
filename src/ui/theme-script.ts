export const THEME_KEY = "shelfwright-theme";

/** Runs before first paint, so a saved choice never flashes. Without one, the system decides. */
export const themeScript = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="day"||t==="evening")document.documentElement.dataset.theme=t}catch(e){}`;
