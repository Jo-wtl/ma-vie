const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
/* Icônes Lucide (licence ISC) */
const P={"citrus":"<path d=\"M21.66 17.67a1.08 1.08 0 0 1-.04 1.6A12 12 0 0 1 4.73 2.38a1.1 1.1 0 0 1 1.61-.04z\" />\n  <path d=\"M19.65 15.66A8 8 0 0 1 8.35 4.34\" />\n  <path d=\"m14 10-5.5 5.5\" />\n  <path d=\"M14 17.85V10H6.15\" />","pill":"<path d=\"m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z\" />\n  <path d=\"m8.5 8.5 7 7\" />","droplet":"<path d=\"M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z\" />","calendar":"<path d=\"M8 2v4\" />\n  <path d=\"M16 2v4\" />\n  <rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\" />\n  <path d=\"M3 10h18\" />","check":"<path d=\"M20 6 9 17l-5-5\" />","plus":"<path d=\"M5 12h14\" />\n  <path d=\"M12 5v14\" />","minus":"<path d=\"M5 12h14\" />","x":"<path d=\"M18 6 6 18\" />\n  <path d=\"m6 6 12 12\" />","chart":"<line x1=\"18\" x2=\"18\" y1=\"20\" y2=\"10\" />\n  <line x1=\"12\" x2=\"12\" y1=\"20\" y2=\"4\" />\n  <line x1=\"6\" x2=\"6\" y1=\"20\" y2=\"14\" />","pot":"<path d=\"M2 12h20\" />\n  <path d=\"M20 12v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8\" />\n  <path d=\"m4 8 16-4\" />\n  <path d=\"m8.86 6.78-.45-1.81a2 2 0 0 1 1.45-2.43l1.94-.48a2 2 0 0 1 2.43 1.46l.45 1.8\" />","utensils":"<path d=\"M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2\" />\n  <path d=\"M7 2v20\" />\n  <path d=\"M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7\" />","shuffle":"<path d=\"M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22\" />\n  <path d=\"m18 2 4 4-4 4\" />\n  <path d=\"M2 6h1.9c1.5 0 2.9.9 3.6 2.2\" />\n  <path d=\"M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8\" />\n  <path d=\"m18 14 4 4-4 4\" />","bag":"<path d=\"M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z\" />\n  <path d=\"M3 6h18\" />\n  <path d=\"M16 10a4 4 0 0 1-8 0\" />","heart":"<path d=\"M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z\" />","copy":"<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\" ry=\"2\" />\n  <path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\" />","chevron":"<path d=\"m6 9 6 6 6-6\" />","settings":"<path d=\"M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.09a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.09a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.09a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.51a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.09a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>"};
const ic=(n,s=20,c='currentColor',w=2)=>`<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${P[n]}</svg>`;
for(const el of document.querySelectorAll('[data-i]')){const big=el.id==='fab';el.innerHTML=ic(el.dataset.i,big?28:20,big?'#0e0e10':'currentColor',big?2.4:2)+(el.dataset.l?'<span>'+el.dataset.l+'</span>':'')}
function label(i){return i.quantity.toLocaleString('fr-FR')+' '+i.unit+' — '+i.name}

const dlg=$('cook-dialog');
const toast=$('recipe-toast');
let toastTimer;
const toastQueue=[];
let currentToast=null;
function pauseToast(){clearTimeout(toastTimer)}
function resumeToast(){
  pauseToast();
  if(currentToast&&!document.hidden&&!dlg.open&&!toast.contains(document.activeElement))
    toastTimer=setTimeout(dismissToast,currentToast.kind==='success'?3500:8000);
}
function displayNextToast(){
  if(currentToast||!toastQueue.length||document.hidden||dlg.open)return;
  currentToast=toastQueue.shift();
  toast.dataset.kind=currentToast.kind;
  $('recipe-view').hidden=currentToast.kind!=='recipes';
  toast.hidden=false;
  $('recipe-message').textContent=currentToast.message;
  resumeToast();
}
function dismissToast(){
  pauseToast();
  toast.hidden=true;
  currentToast=null;
  displayNextToast();
}
function notify(message,kind='success'){
  const last=toastQueue.at(-1)||currentToast;
  if(last?.message===message&&last.kind===kind)return;
  toastQueue.push({message,kind});
  displayNextToast();
}
toast.addEventListener('focusin',pauseToast);
toast.addEventListener('focusout',()=>queueMicrotask(resumeToast));
toast.addEventListener('mouseenter',pauseToast);
toast.addEventListener('mouseleave',resumeToast);
$('recipe-dismiss').addEventListener('click',dismissToast);

// Navigation et défilement
{
let previous=Math.max(0,window.scrollY),travel=0,direction=0,timer;
const restore=()=>{document.body.classList.remove('scroll-quiet');travel=0;direction=0};
addEventListener('scroll',()=>{const y=Math.max(0,window.scrollY),delta=y-previous;previous=y;if(y<30){restore();return}if(Math.sign(delta)!==direction){travel=0;direction=Math.sign(delta)}travel+=Math.abs(delta);if(travel>18){document.body.classList.toggle('scroll-quiet',direction>0);travel=0}clearTimeout(timer);timer=setTimeout(restore,650)},{passive:true});
addEventListener('hashchange',()=>{restore();previous=Math.max(0,window.scrollY)});
document.getElementById('meal-go-shopping').addEventListener('click',()=>{const heading=document.getElementById('meal-shopping-heading');heading.focus({preventScroll:true});heading.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})});
}

export { $, esc, ic, label, dlg, notify, pauseToast, resumeToast, displayNextToast, dismissToast };
