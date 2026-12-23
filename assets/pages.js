var r=document.documentElement,k='ai-club-theme';try{r.dataset.theme=localStorage.getItem(k)||'dark'}catch(e){}
function toggleTheme(){var t=r.dataset.theme==='light'?'dark':'light';r.dataset.theme=t;try{localStorage.setItem(k,t)}catch(e){}}
