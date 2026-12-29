// Shared by the site layout (server) and the theme toggle (client).
export const SITE_ID = "site-root";

// Runs before first paint (inlined in the site layout) so there's no flash of the wrong theme.
export const THEME_INIT = `(function(){try{var t=localStorage.getItem("theme");var d=t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches;if(d)document.getElementById("${SITE_ID}").classList.add("dark")}catch(e){}})()`;
