export const THEME_KEY = "travessia-tema";

// Roda antes da página aparecer, para não piscar o tema claro à noite.
// Sem escolha salva, segue o tema do aparelho.
export const themeScript = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");var d=t?t==="escuro":matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;

