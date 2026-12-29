(()=> {
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const today=()=>new Date().toISOString().slice(0,10);
const fmtDate=d=>new Date(d+'T12:00:00').toLocaleDateString('fr-FR',{day:'2-digit',month:'short',year:'numeric'});
const num=n=>Number(n||0);
let state, chartHome, chartProgress, currentEntry=null, toastTimer, gps={watch:null,start:0,elapsed:0,paused:false,points:[],distance:0,last:null,timer:null};
const labels={weight:'Poids',measure:'Mensuration',workout:'Séance',walk:'Activité',meal:'Repas',water:'Hydratation',sleep:'Sommeil'};
const todayData=arr=>arr.filter(x=>x.date===today());
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2300);}
async function persist(){await ForgeDB.save(state);renderAll();}
function showView(name){$$('.view').forEach(v=>v.classList.toggle('active',v.id==='view-'+name));$$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===name));if(name==='coach')renderCoach();if(name==='progress')drawProgress();window.scrollTo({top:0,behavior:'smooth'});}
function openModal(type){
 currentEntry=type;$('#modalTitle').textContent=labels[type]||'Ajouter';const f=$('#modalFields');const date=`<label>Date<input name="date" type="date" value="${today()}" required></label>`;
 const fields={
 weight:date+`<label>Poids (kg)<input name="value" type="number" step=".1" min="20" max="500" required placeholder="Ex. 78.5"></label><label>Note (facultatif)<input name="note" placeholder="Commentaire"></label>`,
 measure:date+`<label>Mensuration<select name="kind"><option value="waist">Tour de taille (cm)</option><option value="chest">Tour de poitrine (cm)</option><option value="hips">Tour de hanches (cm)</option><option value="shoulders">Tour d'épaules (cm)</option><option value="armLeft">Bras gauche (cm)</option><option value="armRight">Bras droit (cm)</option><option value="thigh">Cuisse (cm)</option><option value="calf">Mollet (cm)</option><option value="bodyFat">Masse grasse (%)</option></select></label><label>Valeur<input name="value" type="number" step=".1" min="0" required></label>`,
 workout:date+`<label>Programme prédéfini<select name="preset" id="workoutPreset"><option value="custom">Personnalisée</option><option value="upper" selected>Haut du corps</option><option value="push">Push · Pectoraux / épaules / triceps</option><option value="pull">Pull · Dos / biceps</option><option value="full">Full body</option><option value="legs">Jambes</option><option value="core">Abdominaux / gainage</option></select></label><label>Nom de la séance<input name="name" required value="Haut du corps" placeholder="Ex. Haut du corps"></label><label>Exercices / détails<input name="details" value="Pompes, développé haltères, rowing haltère, élévations latérales, curls" placeholder="Choisis un programme ou détaille tes exercices"></label><div class="form-grid"><label>Durée (min)<input name="duration" type="number" min="0" value="45"></label><label>Volume (kg, facultatif)<input name="volume" type="number" min="0" placeholder="Facultatif"></label></div><label>Commentaire<input name="note" placeholder="Ressenti, progression..."></label>`,
 walk:date+`<label>Type<select name="kind"><option>Marche</option><option>Vélo</option><option>Course</option><option>Autre</option></select></label><div class="form-grid"><label>Distance (km)<input name="distance" type="number" step=".01" min="0" required></label><label>Durée (min)<input name="duration" type="number" min="0" required></label></div><label>Pas (marche)<input name="steps" type="number" min="0" placeholder="Facultatif"></label><label>Commentaire<input name="note"></label>`,
 meal:date+`<label>Repas<select name="kind"><option>Petit-déjeuner</option><option>Déjeuner</option><option>Collation</option><option>Dîner</option></select></label><label>Aliment / repas<input name="name" required placeholder="Ex. Poulet, riz, légumes"></label><div class="form-grid"><label>Calories (kcal)<input name="calories" type="number" min="0" value="0"></label><label>Protéines (g)<input name="protein" type="number" min="0" value="0"></label></div><div class="form-grid"><label>Glucides (g)<input name="carbs" type="number" min="0" value="0"></label><label>Lipides (g)<input name="fat" type="number" min="0" value="0"></label></div>`,
 water:date+`<label>Quantité (ml)<input name="amount" type="number" min="1" value="250" required></label>`,
 sleep:date+`<div class="form-grid"><label>Durée (heures)<input name="hours" type="number" step=".25" min="0" max="24" required placeholder="7.5"></label><label>Qualité / 5<input name="quality" type="number" min="1" max="5" value="3"></label></div><label>Commentaire<input name="note"></label>`
 };
 f.innerHTML=fields[type]||'';if(type==='workout'){const presets={upper:{name:'Haut du corps',details:'Pompes, développé haltères, rowing haltère, élévations latérales, curls',duration:45},push:{name:'Push',details:'Pompes, développé haltères, développé épaules, élévations latérales, extensions triceps',duration:45},pull:{name:'Pull',details:'Rowing haltère, oiseau, curls biceps, curls marteau',duration:45},full:{name:'Full body',details:'Squats, pompes, rowing haltère, fentes, gainage',duration:50},legs:{name:'Jambes',details:'Squats, fentes, soulevé de terre roumain, mollets',duration:40},core:{name:'Abdominaux / gainage',details:'Planche, gainage latéral, dead bug, crunch',duration:20}};$('#workoutPreset').onchange=e=>{const p=presets[e.target.value];if(!p)return;f.elements.name.value=p.name;f.elements.details.value=p.details;f.elements.duration.value=p.duration;};}$('#modalBackdrop').hidden=false;
}
function closeModal(){$('#modalBackdrop').hidden=true;currentEntry=null;}
function addEntry(type,obj){const map={weight:'weights',measure:'measurements',workout:'workouts',walk:'activities',meal:'meals',water:'water',sleep:'sleep'};obj.id=crypto.randomUUID?crypto.randomUUID():String(Date.now());state[map[type]].push(obj);persist();toast('Enregistré dans NFT ✓');}
function latestWeight(){return [...state.weights].sort((a,b)=>b.date.localeCompare(a.date))[0];}
function renderAll(){renderHome();renderActivities();renderTraining();renderProgress();renderNutrition();renderProfile();}
function renderHome(){
 const w=latestWeight(),goal=num(state.profile.goalWeight),start=num(state.profile.startWeight);
 $('#homeWeight').textContent=w?num(w.value).toFixed(1):'—';$('#homeGoal').textContent=goal?goal.toFixed(1):'—';
 $('#weightDelta').textContent=w?(start?`${(num(w.value)-start)>0?'+':''}${(num(w.value)-start).toFixed(1)} kg depuis le départ`:`Mesuré le ${fmtDate(w.date)}`):'Ajoute ta première mesure';
 const steps=todayData(state.activities).reduce((s,a)=>s+num(a.steps),0);$('#homeSteps').textContent=steps.toLocaleString('fr-FR');$('#stepsProgress').style.width=Math.min(100,steps/8000*100)+'%';$('#stepsFoot').textContent=`Objectif 8 000 pas · ${Math.round(steps/8000*100)}%`;
 const weekAgo=new Date();weekAgo.setDate(weekAgo.getDate()-6);const wk=state.workouts.filter(x=>new Date(x.date+'T12:00:00')>=weekAgo);$('#homeWorkouts').textContent=wk.length;
 $('#phaseLabel').textContent=state.phase==='cut'?'Perte de poids':'Développement musculaire';
 const names=['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'],now=new Date(),monday=new Date(now);monday.setDate(now.getDate()-(now.getDay()+6)%7);
 $('#weekDots').innerHTML=names.map((n,i)=>{const d=new Date(monday);d.setDate(monday.getDate()+i);const iso=d.toISOString().slice(0,10),done=[...state.workouts,...state.activities].some(x=>x.date===iso);return `<div class="week-day">${n}<i class="${done?'done':''}">${done?'✓':d.getDate()}</i></div>`}).join('');
 $('#weekSummary').textContent=wk.length?`${wk.length} séance(s) enregistrée(s) sur les 7 derniers jours.`:'Chaque entrée compte : note ta première séance ou sortie.';
 const dates=state.weights.slice().sort((a,b)=>a.date.localeCompare(b.date)).filter(x=>new Date(x.date)>=new Date(Date.now()-30*864e5));drawChart('homeWeightChart',dates.map(x=>x.date),dates.map(x=>num(x.value)),'kg');$('#homeChartEmpty').hidden=dates.length>0;
 $('#todayLabel').textContent=`TON ESPACE${state.profile.name?' · '+state.profile.name.toUpperCase(): ' PERSONNEL'}`;$('#dateChip').textContent=new Date().toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
}
function drawChart(id,labels,data,suffix){const el=document.getElementById(id);if(!el||!window.Chart)return;const existing=Chart.getChart(el);if(existing)existing.destroy();if(!data.length)return;new Chart(el,{type:'line',data:{labels:labels.map(x=>new Date(x+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'})),datasets:[{data,borderColor:'#a78bfa',backgroundColor:'rgba(167,139,250,.09)',fill:true,tension:.35,pointRadius:3,pointBackgroundColor:'#a78bfa',borderWidth:2}]},options:{responsive:true,plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>`${c.raw} ${suffix}`}}},scales:{x:{grid:{display:false},ticks:{color:'#778179',font:{size:9},maxTicksLimit:5}},y:{grid:{color:'#273029'},ticks:{color:'#778179',font:{size:9}}}}}});}
function renderActivities(){
 const list=[...state.activities].sort((a,b)=>b.date.localeCompare(a.date));$('#activityList').innerHTML=list.length?list.map(a=>`<div class="list-item"><div class="list-icon">${a.kind==='Vélo'?'↗':'⌁'}</div><div class="list-main"><b>${esc(a.kind)}</b><small>${fmtDate(a.date)} · ${num(a.duration)} min · ${num(a.steps).toLocaleString('fr-FR')} pas</small></div><div class="list-value">${num(a.distance).toFixed(2)}<small>km</small></div></div>`).join(''):'<div class="empty-card">Aucune activité enregistrée. Ajoute une marche ou un vélo pour commencer.</div>';
 $('#totalDistance').textContent=list.reduce((s,a)=>s+num(a.distance),0).toFixed(1);$('#totalActivityTime').textContent=list.reduce((s,a)=>s+num(a.duration),0);
}
function renderTraining(){
 const list=[...state.workouts].sort((a,b)=>b.date.localeCompare(a.date));$('#workoutList').innerHTML=list.length?list.map(w=>`<div class="list-item"><div class="list-icon">✳</div><div class="list-main"><b>${esc(w.name)}</b><small>${fmtDate(w.date)} · ${num(w.duration)} min${w.details?' · '+esc(w.details):''}</small></div><div class="list-value">${w.volume?num(w.volume).toLocaleString('fr-FR'):'—'}<small>${w.volume?'kg volume':'volume'}</small></div></div>`).join(''):'<div class="empty-card">Aucune séance pour le moment. Enregistre ton premier entraînement.</div>';
 const best=Math.max(0,...state.workouts.map(w=>num(w.volume)));$('#recordsPanel').innerHTML=`<article class="metric-card"><span class="eyebrow">VOLUME MAX SAISI</span><div class="metric-value"><strong>${best?best.toLocaleString('fr-FR'):'—'}</strong><small>kg</small></div></article><article class="metric-card"><span class="eyebrow">SÉANCES TOTALES</span><div class="metric-value"><strong>${list.length}</strong></div></article>`;
}
const measureNames={waist:'Tour de taille',chest:'Tour de poitrine',hips:'Tour de hanches',shoulders:"Tour d'épaules",armLeft:'Bras gauche',armRight:'Bras droit',thigh:'Cuisse',calf:'Mollet',bodyFat:'Masse grasse'};
function renderProgress(){
 const w=latestWeight(),m=[...state.measurements].sort((a,b)=>b.date.localeCompare(a.date));const items=[['POIDS ACTUEL',w?num(w.value).toFixed(1)+' kg':'—'],['TOUR DE TAILLE',m.find(x=>x.kind==='waist')?num(m.find(x=>x.kind==='waist').value).toFixed(1)+' cm':'—'],['MASSE GRASSE',m.find(x=>x.kind==='bodyFat')?num(m.find(x=>x.kind==='bodyFat').value).toFixed(1)+' %':'—'],['TAILLE',state.profile.height?state.profile.height+' cm':'—']];
 $('#bodyMetrics').innerHTML=items.map(([a,b])=>`<article class="metric-card"><span class="eyebrow">${a}</span><div class="metric-value"><strong style="font-size:22px">${b}</strong></div></article>`).join('');
 $('#measurementList').innerHTML=m.length?m.map(x=>`<div class="list-item"><div class="list-icon">◉</div><div class="list-main"><b>${measureNames[x.kind]||esc(x.kind)}</b><small>${fmtDate(x.date)}</small></div><div class="list-value">${num(x.value).toFixed(1)}<small>${x.kind==='bodyFat'?'%':'cm'}</small></div></div>`).join(''):'<div class="empty-card">Tes mensurations apparaîtront ici.</div>';
 renderPhotos();drawProgress();
}
function drawProgress(){const range=$('#weightRange')?.value||'30';let arr=state.weights.slice().sort((a,b)=>a.date.localeCompare(b.date));if(range!=='all')arr=arr.filter(x=>new Date(x.date)>=new Date(Date.now()-Number(range)*864e5));drawChart('progressWeightChart',arr.map(x=>x.date),arr.map(x=>num(x.value)),'kg');$('#progressChartEmpty').hidden=arr.length>0;}
function renderPhotos(){$('#photoGrid').innerHTML=state.photos.length?state.photos.slice().reverse().map(p=>`<div class="photo-card"><img src="${p.data}" alt="Photo de progression du ${fmtDate(p.date)}"><small>${fmtDate(p.date)}</small></div>`).join(''):'<div class="photo-empty">Ajoute une photo pour commencer ta timeline.</div>';}
function renderNutrition(){
 const meals=todayData(state.meals),sum=k=>meals.reduce((s,x)=>s+num(x[k]),0);$('#caloriesToday').textContent=Math.round(sum('calories')).toLocaleString('fr-FR');$('#proteinToday').textContent=Math.round(sum('protein'))+'g';
 $('#macroGrid').innerHTML=[['PROTÉINES',sum('protein'),'g'],['GLUCIDES',sum('carbs'),'g'],['LIPIDES',sum('fat'),'g']].map(x=>`<div class="macro-card"><span>${x[0]}</span><b>${Math.round(x[1])} ${x[2]}</b></div>`).join('');
 $('#mealList').innerHTML=meals.length?meals.map(x=>`<div class="list-item"><div class="list-icon">◒</div><div class="list-main"><b>${esc(x.name)}</b><small>${esc(x.kind)} · ${num(x.protein)} g protéines</small></div><div class="list-value">${num(x.calories)}<small>kcal</small></div></div>`).join(''):"<div class=\"empty-card\">Aucun repas saisi aujourd'hui.</div>";
 const water=todayData(state.water).reduce((s,x)=>s+num(x.amount),0);$('#waterToday').textContent=water.toLocaleString('fr-FR');$('#waterProgress').style.width=Math.min(100,water/2000*100)+'%';const sl=state.sleep.slice().sort((a,b)=>b.date.localeCompare(a.date))[0];$('#sleepLast').textContent=sl?num(sl.hours).toFixed(1):'—';
}
function renderProfile(){const f=$('#profileForm');Object.entries(state.profile).forEach(([k,v])=>{if(f.elements[k])f.elements[k].value=v;});}
function renderCoach(){
 const w=latestWeight(),start=num(state.profile.startWeight),goal=num(state.profile.goalWeight),steps=todayData(state.activities).reduce((s,a)=>s+num(a.steps),0),wk=state.workouts.filter(x=>new Date(x.date+'T12:00:00')>=new Date(Date.now()-7*864e5));
 const insights=[];
 if(w){insights.push(['◉','Poids suivi',`Dernière mesure : ${num(w.value).toFixed(1)} kg, enregistrée le ${fmtDate(w.date)}.`]);if(start)insights.push(['↗','Évolution depuis le départ',`${(num(w.value)-start)>0?'+':''}${(num(w.value)-start).toFixed(1)} kg par rapport à ton poids de départ renseigné.`]);}else insights.push(['＋','Commence ton suivi','Ajoute ton poids de départ et une première mesure pour rendre mes analyses plus pertinentes.']);
 insights.push(['✳','Activité récente',`${wk.length} séance(s) de musculation enregistrée(s) sur les 7 derniers jours.`]);
 insights.push(['⌁','Mouvement',`${steps.toLocaleString('fr-FR')} pas enregistrés aujourd'hui. Les pas non importés doivent être ajoutés manuellement.`]);
 if(goal&&w)insights.push(['◎','Objectif de poids',`Ton objectif renseigné est de ${goal.toFixed(1)} kg. Compare la tendance sur plusieurs semaines plutôt qu'une mesure isolée.`]);
 $('#coachInsights').innerHTML=insights.map(x=>`<article class="insight"><span class="insight-icon">${x[0]}</span><div><b>${x[1]}</b><p>${x[2]}</p></div></article>`).join('');
}
function coachReply(q){
 const s=q.toLowerCase(),w=latestWeight(),n=state.weights.length,work=state.workouts.length,acts=state.activities.length;
 if(s.includes('bilan')||s.includes('progression')){if(!n&&!work&&!acts)return"Je n'ai pas encore assez de données pour établir un bilan. Commence par enregistrer ton poids, une séance ou une marche. Je pourrai ensuite comparer tes périodes.";return`Voici ton bilan NFT à partir des données saisies :\n• ${n} mesure(s) de poids enregistrée(s)${w?`\n• Dernier poids : ${num(w.value).toFixed(1)} kg (${fmtDate(w.date)})`:''}\n• ${work} séance(s) de musculation au total\n• ${acts} activité(s) extérieure(s)\n\nPour rendre le bilan plus précis, conserve une fréquence de mesure régulière et note les performances de chaque séance. Je ne peux pas conclure à une évolution fiable sans plusieurs mesures comparables.`;}
 if(s.includes('entraînement')||s.includes('entrainement')||s.includes('muscle')||s.includes('travailler'))return`Pour ton objectif de développement du haut du corps, tu peux organiser ta semaine autour de mouvements de poussée (pectoraux, épaules, triceps), de tirage (dos, biceps) et d'un travail de gainage.\n\nAvec tes haltères et le poids du corps, pense notamment aux pompes, développés au sol, rowing haltère, élévations latérales et curls. Ajuste le volume à ta récupération et note tes séries et répétitions pour suivre la progression.`;
 if(s.includes('poids')||s.includes('stagne'))return w?`Ta dernière mesure est de ${num(w.value).toFixed(1)} kg, datée du ${fmtDate(w.date)}. Une seule mesure ne suffit pas à identifier une stagnation : compare plutôt les moyennes sur plusieurs semaines et complète avec le tour de taille et tes performances.`:"Ajoute plusieurs mesures de poids datées pour que je puisse analyser une tendance. Pèse-toi dans des conditions similaires, sans te focaliser sur les variations quotidiennes.";
 if(s.includes('semaine'))return`Cette semaine, vise une routine réaliste : des séances de renforcement adaptées à ta récupération, de la marche régulière et un suivi simple de tes repas et de ton sommeil. Je pourrai personnaliser davantage quand ton historique sera renseigné.`;
 return"Je peux t'aider à analyser ton poids, tes mensurations, tes entraînements, tes activités et tes habitudes. Essaie une question comme « Fais-moi le bilan de ma progression » ou « Que travailler cette semaine ? ». Mes réponses actuelles sont générées localement à partir des données disponibles.";
}
function addChat(role,text){state.chat.push({role,text,date:new Date().toISOString()});state.chat=state.chat.slice(-40);ForgeDB.save(state);const el=document.createElement('div');el.className='chat-bubble '+role;el.textContent=text;$('#chatMessages').append(el);$('#chatMessages').scrollTop=$('#chatMessages').scrollHeight;}
function startGps(){
 if(!navigator.geolocation){toast('Géolocalisation non disponible');return;}
 gps={watch:null,start:Date.now(),elapsed:0,paused:false,points:[],distance:0,last:null,timer:null};$('#gpsPanel').hidden=false;$('#gpsStatus').textContent='Recherche GPS…';$('#startGpsBtn').disabled=true;
 gps.timer=setInterval(()=>{if(!gps.paused){gps.elapsed=Math.floor((Date.now()-gps.start)/1000);$('#gpsClock').textContent=new Date(gps.elapsed*1000).toISOString().slice(14,19);}},1000);
 gps.watch=navigator.geolocation.watchPosition(pos=>{if(gps.paused)return;const p={lat:pos.coords.latitude,lon:pos.coords.longitude,time:pos.timestamp};if(gps.last){const d=haversine(gps.last,p);if(d<1)gps.distance+=d;}gps.last=p;gps.points.push(p);$('#gpsStatus').textContent='GPS actif';$('#gpsDistance').textContent=(gps.distance/1000).toFixed(2);$('#gpsSpeed').textContent=((pos.coords.speed||0)*3.6).toFixed(1);$('#mapPlaceholder').textContent=`Position enregistrée · ${gps.points.length} point(s) GPS`;},err=>{toast(err.code===1?'Autorisation GPS refusée':'Signal GPS indisponible');$('#gpsStatus').textContent='GPS indisponible';},{enableHighAccuracy:true,maximumAge:3000,timeout:15000});
}
function haversine(a,b){const r=6371000,rad=x=>x*Math.PI/180,dl=rad(b.lat-a.lat),dn=rad(b.lon-a.lon),q=Math.sin(dl/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dn/2)**2;return 2*r*Math.asin(Math.sqrt(q));}
function stopGps(){if(gps.watch!==null)navigator.geolocation.clearWatch(gps.watch);clearInterval(gps.timer);$('#gpsPanel').hidden=true;$('#startGpsBtn').disabled=false;if(gps.distance>0||gps.elapsed>0){addEntry('walk',{date:today(),kind:'Marche',distance:Number((gps.distance/1000).toFixed(2)),duration:Math.round(gps.elapsed/60),steps:0,note:`Parcours GPS : ${gps.points.length} points enregistrés`});}}
function download(name,content,type){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([content],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function exportData(){download('forge-sauvegarde-'+today()+'.json',JSON.stringify(state,null,2),'application/json');toast('Sauvegarde exportée');}
function bind(){
 $$('[data-view]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
 $$('[data-action]').forEach(b=>b.addEventListener('click',()=>openModal(b.dataset.action)));
 $$('[data-go]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.go)));
 $('#quickAddBtn').onclick=()=>openModal('weight');$('#closeModal').onclick=closeModal;$('#cancelModal').onclick=closeModal;
 $('#modalBackdrop').addEventListener('click',e=>{if(e.target.id==='modalBackdrop')closeModal();});
 $('#entryForm').onsubmit=e=>{e.preventDefault();const o=Object.fromEntries(new FormData(e.target).entries());for(const k in o){if(k!=='date'&&k!=='kind'&&k!=='name'&&k!=='details'&&k!=='note')o[k]=o[k]===''?0:Number(o[k]);}addEntry(currentEntry,o);closeModal();};
 $('#phaseToggle').onclick=()=>{state.phase=state.phase==='cut'?'build':'cut';persist();toast('Phase mise à jour');};
 $('#profileForm').onsubmit=e=>{e.preventDefault();state.profile=Object.fromEntries(new FormData(e.target).entries());persist();toast('Profil enregistré ✓');};
 $('#weightRange').onchange=drawProgress;
 $('#addPhotoBtn').onclick=()=>$('#photoInput').click();
 $('#photoInput').onchange=async e=>{const file=e.target.files[0];if(!file)return;if(file.size>8*1024*1024){toast('Photo trop volumineuse (max. 8 Mo)');return;}const reader=new FileReader();reader.onload=()=>{state.photos.push({date:today(),data:reader.result});persist();toast('Photo ajoutée');};reader.readAsDataURL(file);e.target.value='';};
 $('#startGpsBtn').onclick=startGps;$('#pauseGpsBtn').onclick=()=>{gps.paused=!gps.paused;$('#pauseGpsBtn').textContent=gps.paused?'Reprendre':'Pause';$('#gpsStatus').textContent=gps.paused?'En pause':'GPS actif';};$('#finishGpsBtn').onclick=stopGps;
 $('#refreshCoach').onclick=renderCoach;
 $('#chatForm').onsubmit=e=>{e.preventDefault();const q=$('#chatInput').value.trim();if(!q)return;addChat('user',q);$('#chatInput').value='';setTimeout(()=>addChat('assistant',coachReply(q)),150);};
 $$('[data-question]').forEach(b=>b.onclick=()=>{$('#chatInput').value=b.dataset.question;$('#chatForm').requestSubmit();});
 $('#exportBtn').onclick=exportData;
 $('#importBtn').onclick=()=>$('#importInput').click();
 $('#importInput').onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=async()=>{try{const d=JSON.parse(r.result);if(!d.profile||!Array.isArray(d.weights))throw Error();state=Object.assign(ForgeDB.defaults,d);await persist();toast('Données importées ✓');}catch{toast('Fichier de sauvegarde invalide');}};r.readAsText(f);e.target.value='';};
 $('#exportCsvBtn').onclick=()=>{const rows=[['date','poids_kg'],...state.weights.map(x=>[x.date,x.value])];download('forge-mesures.csv',rows.map(r=>r.join(';')).join('\n'),'text/csv;charset=utf-8');};
 $('#resetBtn').onclick=async()=>{if(confirm('Effacer toutes les données NFT de cet appareil ? Cette action est irréversible.')){await ForgeDB.clear();state=ForgeDB.defaults;await persist();toast('Données effacées');}};
}
async function init(){
 state=await ForgeDB.get();$('#todayLabel').textContent='TON ESPACE PERSONNEL';$('#dateChip').textContent=new Date().toLocaleDateString('fr-FR',{day:'numeric',month:'short'});bind();renderAll();
 if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./service-worker.js').catch(()=>{});
}
document.addEventListener('DOMContentLoaded',init);
})();