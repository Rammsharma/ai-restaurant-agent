// Shared by the site layout (server) and the theme toggle (client).
export const SITE_ID = "site-root";

// The class on <html> that switches the public site to dark.
export const DARK_CLASS = "site-dark";

// Runs in the root layout's <head>, before first paint, so there's no flash of the wrong theme.
// It sits on <html> (not the site wrapper) so it also holds after client-side navigation.
export const THEME_INIT = `(function(){try{var t=localStorage.getItem("theme");var d=t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches;if(d)document.documentElement.classList.add("${DARK_CLASS}")}catch(e){}})()`;
