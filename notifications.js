(() => {
'use strict';
const $=id=>document.getElementById(id);
const key='mavie-notifications-v1';
const status=t=>{$('notify-status').textContent=t};
let prefs={morning:false,recipes:false,time:'09:00'};
try{const p=JSON.parse(localStorage.getItem(key));if(p&&typeof p==='object')prefs={morning:p.morning===true,recipes:p.recipes===true,time:/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(p.time)?p.time:'09:00'}}catch{}
$('notify-morning').checked=prefs.morning;
$('notify-recipes').checked=prefs.recipes;
$('notify-time').value=prefs.time;
for(const id of ['notify-morning','notify-recipes','notify-time'])$(id).addEventListener('change',()=>{
  prefs={morning:$('notify-morning').checked,recipes:$('notify-recipes').checked,time:$('notify-time').value||'09:00'};
  try{localStorage.setItem(key,JSON.stringify(prefs));status('Préférences locales enregistrées. Envois automatiques non actifs.')}catch{status('Préférences non enregistrées.')}
});
$('notify-test').addEventListener('click',async()=>{
  if(!('Notification' in window)||!('serviceWorker' in navigator)){status('Notifications indisponibles. Sur iPhone, ouvre Ma Vie depuis son icône installée.');return}
  $('notify-test').disabled=true;
  try{
    const permission=await Notification.requestPermission();
    if(permission!=='granted'){status('Notifications non autorisées. Vérifie les réglages de ton appareil.');return}
    const registration=await navigator.serviceWorker.getRegistration();
    if(!registration?.active){status('Service worker pas encore actif. Recharge Ma Vie puis réessaie.');return}
    await registration.showNotification('Ma Vie',{body:'Les notifications sont autorisées sur cet appareil.',icon:'icon-192.png',tag:'mavie-test',data:{route:'aujourdhui'}});
    status('Notification de test demandée. Aucun envoi automatique actif.');
  }catch{status('Impossible d’afficher la notification de test sur cet appareil.')}finally{$('notify-test').disabled=false}
});
})();