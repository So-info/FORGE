(()=> {
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const today=()=>new Date().toISOString().slice(0,10);
const fmtDate=d=>new Date(d+'T12:00:00').toLocaleDateString('fr-FR',{day:'2-digit',month:'short',year:'numeric'});
const num=n=>Number(n||0);
let state, chartHome, chartProgress, currentEntry=null, toastTimer, setupCurrentStep=0, gps={watch:null,start:0,elapsed:0,paused:false,points:[],distance:0,last:null,timer:null};
const labels={weight:'Poids',measure:'Mensuration',workout:'Séance',walk:'Activité',meal:'Repas',water:'Hydratation',sleep:'Sommeil'};
const todayData=arr=>arr.filter(x=>x.date===today());
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2300);}
async function persist(){await ForgeDB.save(state);renderAll();}
function showView(name){
 $$$('.view').forEach(v=>v.classList.toggle('active',v.id==='view-'+name));
 const navItems=$$$('.nav-item').filter(b=>!b.hidden);
 navItems.forEach(b=>{const active=b.dataset.view===name;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
 const nav=$('.bottom-nav');
 const navIndex=navItems.findIndex(b=>b.dataset.view===name);
 if(nav&&navIndex>=0)nav.style.setProperty('--nav-index',navIndex);
 if(name==='coach')renderCoach();
 if(name==='progress')drawProgress();
 window.scrollTo({top:0,behavior:'smooth'});
}
function openModal(type){
 currentEntry=type;$('#modalTitle').textContent=labels[type]||'Ajouter';const f=$('#modalFields');const date=`<label>Date<input name="date" type="date" value="${today()}" required></label>`;
 const fields={
 weight:date+`<label>Poids (kg)<input name="value" type="number" step=".1" min="20" max="500" required placeholder="Ex. 78.5"></label><label>Note (facultatif)<input name="note" placeholder="Commentaire"></label>`,
 measure:date+`<p class="tiny muted">Renseigne uniquement les mesures que tu souhaites enregistrer. Tu peux toutes les compléter à la même date.</p><div class="measurement-form-grid"><label>Tour de poitrine (cm)<input name="chest" type="number" step=".1" min="1" placeholder="Ex. 98"></label><label>Tour de taille (cm)<input name="waist" type="number" step=".1" min="1" placeholder="Ex. 82"></label><label>Tour de hanches (cm)<input name="hips" type="number" step=".1" min="1" placeholder="Ex. 96"></label><label>Épaules (cm)<input name="shoulders" type="number" step=".1" min="1" placeholder="Ex. 112"></label><label>Bras gauche (cm)<input name="armLeft" type="number" step=".1" min="1" placeholder="Ex. 34"></label><label>Bras droit (cm)<input name="armRight" type="number" step=".1" min="1" placeholder="Ex. 35"></label><label>Cuisse (cm)<input name="thigh" type="number" step=".1" min="1" placeholder="Ex. 56"></label><label>Mollet (cm)<input name="calf" type="number" step=".1" min="1" placeholder="Ex. 37"></label><label>Masse grasse (%)<input name="bodyFat" type="number" step=".1" min="1" max="70" placeholder="Facultatif"></label></div><label>Note (facultatif)<input name="note" placeholder="Commentaire sur tes mesures"></label>`,
 workout:date+`<label>Programme prédéfini<select name="preset" id="workoutPreset"><option value="custom">Personnalisée</option><option value="upper" selected>Haut du corps</option><option value="push">Push · Pectoraux / épaules / triceps</option><option value="pull">Pull · Dos / biceps</option><option value="full">Full body</option><option value="legs">Jambes</option><option value="core">Abdominaux / gainage</option></select></label><label>Nom de la séance<input name="name" required value="Haut du corps" placeholder="Ex. Haut du corps"></label><label>Exercices / détails<input name="details" value="Pompes, développé haltères, rowing haltère, élévations latérales, curls" placeholder="Choisis un programme ou détaille tes exercices"></label><div class="form-grid"><label>Durée (min)<input name="duration" type="number" min="0" value="45"></label><label>Volume (kg, facultatif)<input name="volume" type="number" min="0" placeholder="Facultatif"></label></div><label>Commentaire<input name="note" placeholder="Ressenti, progression..."></label>`,
 walk:date+`<label>Type<select name="kind"><option>Marche</option><option>Vélo</option><option>Course</option><option>Autre</option></select></label><div class="form-grid"><label>Distance (km)<input name="distance" type="number" step=".01" min="0" required></label><label>Durée (min)<input name="duration" type="number" min="0" required></label></div><label>Pas (marche)<input name="steps" type="number" min="0" placeholder="Facultatif"></label><label>Commentaire<input name="note"></label>`,
 meal:date+`<label>Repas<select name="kind"><option>Petit-déjeuner</option><option>Déjeuner</option><option>Collation</option><option>Dîner</option></select></label><label>Aliment prédéfini<select name="foodPreset" id="foodPreset"><option value="">Choisir un aliment…</option><option value="oats">Flocons d'avoine · 40 g</option><option value="skyr">Skyr nature · 150 g</option><option value="banana">Banane · 120 g</option><option value="egg">Œuf · 1 pièce (60 g)</option><option value="chicken">Poulet cuit · 100 g</option><option value="rice">Riz cuit · 100 g</option><option value="pasta">Pâtes cuites · 100 g</option><option value="salmon">Saumon · 100 g</option><option value="potato">Pomme de terre cuite · 150 g</option><option value="bread">Pain complet · 50 g</option><option value="apple">Pomme · 150 g</option><option value="whey">Whey · 30 g</option><option value="custom">Autre aliment / repas</option></select></label><label>Aliment / repas<input name="name" required placeholder="Ex. Poulet, riz, légumes"></label><label>Quantité (g)<input name="quantity" id="foodQuantity" type="number" min="1" value="100"></label><div class="form-grid"><label>Calories (kcal)<input name="calories" id="foodCalories" type="number" min="0" value="0"></label><label>Protéines (g)<input name="protein" id="foodProtein" type="number" min="0" value="0"></label></div><div class="form-grid"><label>Glucides (g)<input name="carbs" id="foodCarbs" type="number" min="0" value="0"></label><label>Lipides (g)<input name="fat" id="foodFat" type="number" min="0" value="0"></label></div><p class="tiny muted">Valeurs nutritionnelles indicatives par portion. Vérifie l'emballage pour les valeurs exactes.</p>`,
 water:date+`<label>Quantité (ml)<input name="amount" type="number" min="1" value="250" required></label>`,
 sleep:date+`<div class="form-grid"><label>Durée (heures)<input name="hours" type="number" step=".25" min="0" max="24" required placeholder="7.5"></label><label>Qualité / 5<input name="quality" type="number" min="1" max="5" value="3"></label></div><label>Commentaire<input name="note"></label>`
 };
 f.innerHTML=fields[type]||'';if(type==='meal'){const foods={oats:{name:"Flocons d'avoine",q:40,k:152,p:5.2,c:24.0,l:2.8},skyr:{name:"Skyr nature",q:150,k:90,p:15,c:5.4,l:0.3},banana:{name:"Banane",q:120,k:107,p:1.3,c:27.4,l:0.4},egg:{name:"Œuf",q:60,k:86,p:7.6,c:0.4,l:5.7},chicken:{name:"Poulet cuit",q:100,k:165,p:31,c:0,l:3.6},rice:{name:"Riz cuit",q:100,k:130,p:2.7,c:28.2,l:0.3},pasta:{name:"Pâtes cuites",q:100,k:158,p:5.8,c:30.9,l:0.9},salmon:{name:"Saumon",q:100,k:208,p:20,c:0,l:13},potato:{name:"Pomme de terre cuite",q:150,k:131,p:2.9,c:30.2,l:0.2},bread:{name:"Pain complet",q:50,k:124,p:6.2,c:20.5,l:1.8},apple:{name:"Pomme",q:150,k:78,p:0.4,c:20.7,l:0.3},whey:{name:"Whey",q:30,k:120,p:24,c:3,l:2}};let selected=null;const qty=$('#entryForm').elements.quantity;const update=()=>{if(!selected)return;const factor=Math.max(0,Number(qty.value)||0)/selected.q;$('#entryForm').elements.calories.value=Math.round(selected.k*factor);$('#entryForm').elements.protein.value=(selected.p*factor).toFixed(1);$('#entryForm').elements.carbs.value=(selected.c*factor).toFixed(1);$('#entryForm').elements.fat.value=(selected.l*factor).toFixed(1);};$('#foodPreset').onchange=e=>{selected=foods[e.target.value]||null;if(selected){$('#entryForm').elements.name.value=selected.name;qty.value=selected.q;update();}else if(e.target.value==='custom'){$('#entryForm').elements.name.value='';qty.value=100;$('#entryForm').elements.calories.value=0;$('#entryForm').elements.protein.value=0;$('#entryForm').elements.carbs.value=0;$('#entryForm').elements.fat.value=0;}};qty.oninput=update;}if(type==='workout'){const presets={upper:{name:'Haut du corps',details:'Pompes, développé haltères, rowing haltère, élévations latérales, curls',duration:45},push:{name:'Push',details:'Pompes, développé haltères, développé épaules, élévations latérales, extensions triceps',duration:45},pull:{name:'Pull',details:'Rowing haltère, oiseau, curls biceps, curls marteau',duration:45},full:{name:'Full body',details:'Squats, pompes, rowing haltère, fentes, gainage',duration:50},legs:{name:'Jambes',details:'Squats, fentes, soulevé de terre roumain, mollets',duration:40},core:{name:'Abdominaux / gainage',details:'Planche, gainage latéral, dead bug, crunch',duration:20}};$('#workoutPreset').onchange=e=>{const p=presets[e.target.value];if(!p)return;$('#entryForm').elements.name.value=p.name;$('#entryForm').elements.details.value=p.details;$('#entryForm').elements.duration.value=p.duration;};}$('#modalBackdrop').hidden=false;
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
function drawChart(id,labels,data,suffix){
 const el=document.getElementById(id);if(!el)return;
 if(window.Chart){const existing=Chart.getChart(el);if(existing)existing.destroy();if(!data.length)return;new Chart(el,{type:'line',data:{labels:labels.map(x=>new Date(x+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'})),datasets:[{data,borderColor:'#a78bfa',backgroundColor:'rgba(167,139,250,.09)',fill:true,tension:.35,pointRadius:3,pointBackgroundColor:'#a78bfa',borderWidth:2}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>`${c.raw} ${suffix}`}}},scales:{x:{grid:{display:false},ticks:{color:'#a69bb8',font:{size:9},maxTicksLimit:5}},y:{grid:{color:'#352b49'},ticks:{color:'#a69bb8',font:{size:9}}}}}});return;}
 const ctx=el.getContext('2d');if(!ctx)return;
 const rect=el.getBoundingClientRect(),width=Math.max(280,rect.width||300),height=Math.max(140,Number(el.getAttribute('height'))||160),ratio=window.devicePixelRatio||1;
 el.width=Math.round(width*ratio);el.height=Math.round(height*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);
 if(!data.length)return;
 const pad={l:34,r:12,t:12,b:26},min=Math.min(...data),max=Math.max(...data),span=Math.max(1,max-min),lo=min-span*.12,hi=max+span*.12;
 ctx.strokeStyle='#352b49';ctx.fillStyle='#a69bb8';ctx.lineWidth=1;ctx.font='10px sans-serif';
 for(let i=0;i<4;i++){const y=pad.t+(height-pad.t-pad.b)*i/3;ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(width-pad.r,y);ctx.stroke();ctx.fillText((hi-(hi-lo)*i/3).toFixed(1),2,y+3);}
 const px=i=>pad.l+(width-pad.l-pad.r)*(data.length===1?.5:i/(data.length-1)),py=v=>pad.t+(height-pad.t-pad.b)*(1-(v-lo)/(hi-lo));
 ctx.beginPath();data.forEach((v,i)=>{if(i===0)ctx.moveTo(px(i),py(v));else ctx.lineTo(px(i),py(v));});ctx.strokeStyle='#a78bfa';ctx.lineWidth=2.5;ctx.stroke();
 data.forEach((v,i)=>{ctx.beginPath();ctx.arc(px(i),py(v),3,0,Math.PI*2);ctx.fillStyle='#c4b5fd';ctx.fill();});
 const first=new Date(labels[0]+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'}),last=new Date(labels[labels.length-1]+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
 ctx.fillStyle='#a69bb8';ctx.fillText(first,pad.l,height-7);if(labels.length>1)ctx.fillText(last,width-pad.r-34,height-7);
}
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
function nutritionTargets(){
 const p=state.profile||{},w=latestWeight(),weight=num(w?.value)||num(p.currentWeight)||num(p.startWeight),age=num(p.age),height=num(p.height),sex=p.sex,activity=num(p.activityLevel)||1.2;
 if(!weight||!age||age<18||!height||!sex)return null;
 const bmr=10*weight+6.25*height-5*age+(sex==='male'?5:-161),maintenance=bmr*activity;
 const goal=String(p.goal||'').toLowerCase();
 const adjustment=goal.includes('perte de poids')?-300:goal.includes('développement musculaire')?200:0;
 const calories=Math.max(1200,Math.round((maintenance+adjustment)/50)*50);
 const protein=Math.round(weight*(goal.includes('perte de poids')?1.8:goal.includes('développement musculaire')?1.9:1.6));
 const fat=Math.round(weight*.8),carbs=Math.max(0,Math.round((calories-protein*4-fat*9)/4));
 return {weight,calories,protein,fat,carbs,maintenance:Math.round(maintenance),goal};
}
function renderNutrition(){
 const meals=todayData(state.meals),sum=k=>meals.reduce((s,x)=>s+num(x[k]),0);$('#caloriesToday').textContent=Math.round(sum('calories')).toLocaleString('fr-FR');$('#proteinToday').textContent=Math.round(sum('protein'))+'g';
 const target=nutritionTargets(),panel=$('#nutritionTargets');
 const calorieProgress=$('#calorieProgress'),calorieCaption=$('#calorieCaption');
 if(calorieProgress&&calorieCaption){if(target){const eaten=Math.round(sum('calories')),remaining=target.calories-eaten;calorieProgress.style.width=Math.min(100,Math.round(eaten/target.calories*100))+'%';calorieCaption.textContent=remaining>=0?remaining.toLocaleString('fr-FR')+' kcal restantes sur ton objectif':Math.abs(remaining).toLocaleString('fr-FR')+' kcal au-dessus de ton objectif';}else{calorieProgress.style.width='0%';calorieCaption.textContent='Complète ton profil pour afficher ton objectif calorique.';}}
 if(panel){if(target){const pct=(v,t)=>Math.min(100,t?Math.round(v/t*100):0);panel.innerHTML=`<div class="nutrition-target-head"><div><span class="eyebrow">CIBLE CALORIQUE ESTIMÉE</span><div class="metric-value"><strong>${target.calories.toLocaleString('fr-FR')}</strong><small>kcal / jour</small></div></div><span class="nutrition-target-tag">Profil calculé</span></div><p class="tiny muted">Dépense de maintien estimée : ${target.maintenance.toLocaleString('fr-FR')} kcal. Cible ajustée selon ton objectif.</p><div class="target-macro-grid"><div><span>PROTÉINES</span><b>${target.protein} g</b><i><em style="width:${pct(sum('protein'),target.protein)}%"></em></i><small>${Math.round(sum('protein'))} / ${target.protein} g</small></div><div><span>GLUCIDES</span><b>${target.carbs} g</b><i><em style="width:${pct(sum('carbs'),target.carbs)}%"></em></i><small>${Math.round(sum('carbs'))} / ${target.carbs} g</small></div><div><span>LIPIDES</span><b>${target.fat} g</b><i><em style="width:${pct(sum('fat'),target.fat)}%"></em></i><small>${Math.round(sum('fat'))} / ${target.fat} g</small></div></div><p class="tiny muted">Estimation indicative (formule de Mifflin-St Jeor), à ajuster selon l'évolution réelle. Ce calcul ne remplace pas un avis médical ou diététique.</p>`;}else{panel.innerHTML='<p class="muted tiny">Pour calculer tes besoins, renseigne ton âge, ta taille, ton poids actuel, ton sexe et ton niveau d’activité dans ton profil.</p><button class="secondary-btn" type="button" data-go="profile">Compléter mon profil</button>';panel.querySelector('[data-go="profile"]').onclick=()=>showView('profile');}}

 $('#macroGrid').innerHTML=[['PROTÉINES',sum('protein'),'g'],['GLUCIDES',sum('carbs'),'g'],['LIPIDES',sum('fat'),'g']].map(x=>`<div class="macro-card"><span>${x[0]}</span><b>${Math.round(x[1])} ${x[2]}</b></div>`).join('');
 $('#mealList').innerHTML=meals.length?meals.map(x=>`<div class="list-item"><div class="list-icon">◒</div><div class="list-main"><b>${esc(x.name)}</b><small>${esc(x.kind)}${x.quantity?` · ${num(x.quantity)} g`:''} · ${num(x.protein)} g protéines · ${num(x.carbs)} g glucides</small></div><div class="list-value">${num(x.calories)}<small>kcal</small></div></div>`).join(''):"<div class=\"empty-card\">Aucun repas saisi aujourd'hui.</div>";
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
 $$$('[data-view]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
 $$$('[data-action]').forEach(b=>b.addEventListener('click',()=>openModal(b.dataset.action)));
 $$$('[data-go]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.go)));
 $('#quickAddBtn').onclick=()=>openModal('weight');$('#closeModal').onclick=closeModal;$('#cancelModal').onclick=closeModal;
 $('#modalBackdrop').addEventListener('click',e=>{if(e.target.id==='modalBackdrop')closeModal();});
 $('#entryForm').onsubmit=e=>{e.preventDefault();const o=Object.fromEntries(new FormData(e.target).entries());if(currentEntry==='measure'){const date=o.date,note=o.note,keys=['chest','waist','hips','shoulders','armLeft','armRight','thigh','calf','bodyFat'];const entered=keys.filter(k=>o[k]!==''&&o[k]!==undefined);if(!entered.length){toast('Renseigne au moins une mensuration');return;}entered.forEach(k=>addEntry('measure',{date,kind:k,value:Number(o[k]),note}));closeModal();toast(entered.length+' mensuration(s) enregistrée(s) ✓');return;}for(const k in o){if(k!=='date'&&k!=='kind'&&k!=='foodPreset'&&k!=='name'&&k!=='details'&&k!=='note')o[k]=o[k]===''?0:Number(o[k]);}addEntry(currentEntry,o);closeModal();};
 $('#openSetupBtn').onclick=openSetup;
 $('#setupBackBtn').onclick=()=>setupStep(0);
 $('#setupNextBtn').onclick=()=>{
  if(setupCurrentStep===0){setupStep(1);return;}
  if(setupCurrentStep===1){setupStep(2);return;}
  if(setupCurrentStep===2){finishSetup();}
 };
 $$('[name="setupModule"]').forEach(el=>{
  const sync=()=>el.closest('label')?.classList.toggle('is-selected',el.checked);
  el.addEventListener('change',sync);
  sync();
 });
 $('#setupSkipBtn').onclick=()=>{state.setup.completed=true;persist();$('#setupWizard').hidden=true;applyModules();toast('Tu pourras personnaliser NFT depuis Profil');};
 $('#phaseToggle').onclick=()=>{state.phase=state.phase==='cut'?'build':'cut';persist();toast('Phase mise à jour');};
 $('#profileForm').onsubmit=async e=>{e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget).entries());state.profile=Object.assign({},state.profile,values);try{await persist();toast('Profil enregistré ✓');}catch(err){console.error('NFT profile save failed',err);toast('Erreur de sauvegarde. Réessaie et exporte tes données.');}};
 $('#weightRange').onchange=drawProgress;
 $('#addPhotoBtn').onclick=()=>$('#photoInput').click();
 $('#photoInput').onchange=async e=>{const file=e.target.files[0];if(!file)return;if(file.size>8*1024*1024){toast('Photo trop volumineuse (max. 8 Mo)');return;}const reader=new FileReader();reader.onload=()=>{state.photos.push({date:today(),data:reader.result});persist();toast('Photo ajoutée');};reader.readAsDataURL(file);e.target.value='';};
 $('#startGpsBtn').onclick=startGps;$('#pauseGpsBtn').onclick=()=>{gps.paused=!gps.paused;$('#pauseGpsBtn').textContent=gps.paused?'Reprendre':'Pause';$('#gpsStatus').textContent=gps.paused?'En pause':'GPS actif';};$('#finishGpsBtn').onclick=stopGps;
 $('#refreshCoach').onclick=renderCoach;
 $('#chatForm').onsubmit=e=>{e.preventDefault();const q=$('#chatInput').value.trim();if(!q)return;addChat('user',q);$('#chatInput').value='';setTimeout(()=>addChat('assistant',coachReply(q)),150);};
 $$$('[data-question]').forEach(b=>b.onclick=()=>{$('#chatInput').value=b.dataset.question;$('#chatForm').requestSubmit();});
 $('#exportBtn').onclick=exportData;
 $('#importBtn').onclick=()=>$('#importInput').click();
 $('#importInput').onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=async()=>{try{const d=JSON.parse(r.result);if(!d.profile||!Array.isArray(d.weights))throw Error();state=Object.assign(ForgeDB.defaults,d);await persist();toast('Données importées ✓');}catch{toast('Fichier de sauvegarde invalide');}};r.readAsText(f);e.target.value='';};
 $('#exportCsvBtn').onclick=()=>{const rows=[['date','poids_kg'],...state.weights.map(x=>[x.date,x.value])];download('forge-mesures.csv',rows.map(r=>r.join(';')).join('\n'),'text/csv;charset=utf-8');};
 $('#resetBtn').onclick=async()=>{if(confirm('Effacer toutes les données NFT de cet appareil ? Cette action est irréversible.')){await ForgeDB.clear();state=ForgeDB.defaults;await persist();toast('Données effacées');}};
}
function applyModules(){
 const modules=state.setup&&state.setup.modules||{};
 ['activities','training','nutrition','progress'].forEach(name=>{
  const visible=modules[name]!==false;
  const section=$('#view-'+name),nav=$('.nav-item[data-view="'+name+'"]');
  if(section)section.hidden=!visible;
  if(nav)nav.hidden=!visible;
 });
 if(!$('.view.active')||$('.view.active').hidden)showView('home');
}
function setupStep(step){
 step=Math.max(0,Math.min(2,Number(step)||0));
 setupCurrentStep=step;
 $$$('.setup-step').forEach(el=>el.hidden=Number(el.dataset.setupStep)!==step);
 $('#setupStepLabel').textContent='ÉTAPE '+(step+1)+' SUR 3';
 $('#setupProgressBar').style.width=((step+1)/3*100)+'%';
 $('#setupBackBtn').hidden=step===0;
 $('#setupNextBtn').textContent=step===2?'Terminer':'Continuer';
 $('#setupSkipBtn').hidden=step===2;
 if(step===2){
  const names={activities:'Activités',training:'Entraînement',nutrition:'Alimentation',progress:'Progression'};
  const selected=Object.keys(names).filter(k=>document.querySelector('[name="setupModule"][value="'+k+'"]').checked).map(k=>names[k]);
  $('#setupSummary').innerHTML='<b>'+esc($('#setupName').value.trim()||'Ton espace personnel')+'</b><small>'+esc($('#setupGoal').value)+' · '+esc($('#setupLevel').value)+'</small><div>'+ (selected.length?selected.map(x=>'<span>'+esc(x)+'</span>').join(''):'<span>Accueil et Profil</span>')+'</div>';
 }
}
function openSetup(){
 $('#setupName').value=state.profile.name||'';
 $('#setupGoal').value=state.profile.goal||'Perte de poids';
 $('#setupLevel').value=state.setup.level||'Débutant';
 $$('[name="setupModule"]').forEach(el=>{el.checked=state.setup.modules[el.value]!==false;el.closest('label')?.classList.toggle('is-selected',el.checked);});
 $('#setupWizard').hidden=false;setupStep(0);
}
function finishSetup(){
 const selected={};$$('[name="setupModule"]').forEach(el=>selected[el.value]=el.checked);
 state.profile.name=$('#setupName').value.trim();
 state.profile.goal=$('#setupGoal').value;
 state.setup={completed:true,level:$('#setupLevel').value,modules:selected};
 applyModules();$('#setupWizard').hidden=true;persist();toast('Ton espace NFT est personnalisé ✓');
}
async function init(){
 state=await ForgeDB.get();
 state.setup=Object.assign({completed:false,level:'Débutant',modules:{activities:true,training:true,nutrition:true,progress:true}},state.setup||{});
 state.setup.modules=Object.assign({activities:true,training:true,nutrition:true,progress:true},state.setup.modules||{});
 $('#todayLabel').textContent=state.profile.name?('BIENVENUE '+state.profile.name.toLocaleUpperCase()):'TON ESPACE PERSONNEL';
 $('#dateChip').textContent=new Date().toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
 bind();renderAll();applyModules();
 if(!state.setup.completed)openSetup();
 if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./service-worker.js').catch(()=>{});
}
document.addEventListener('DOMContentLoaded',init);
})();