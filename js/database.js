/* NounoursFitTrack — local-first data layer
   Compatible with the historical forge-local-db / state / main record. */
(() => {
  'use strict';
  const DB_NAME='forge-local-db', STORE='state', KEY='main', FALLBACK='forge-fallback';
  const defaults={
    profile:{name:'',age:'',height:'',sex:'',startWeight:'',currentWeight:'',goalWeight:'',activityLevel:'1.375',goal:'Perte de poids'},
    setup:{completed:false,level:'Débutant',modules:{activities:true,training:true,nutrition:true,progress:true}},
    phase:'cut',weights:[],measurements:[],workouts:[],activities:[],meals:[],water:[],sleep:[],photos:[],chat:[]
  };
  let dbPromise;
  const clone=v=>JSON.parse(JSON.stringify(v));
  function normalize(raw){
    const src=raw&&typeof raw==='object'?raw:{};
    const out=Object.assign(clone(defaults),src);
    out.profile=Object.assign(clone(defaults.profile),src.profile||{});
    out.setup=Object.assign(clone(defaults.setup),src.setup||{});
    out.setup.modules=Object.assign(clone(defaults.setup.modules),(src.setup&&src.setup.modules)||{});
    for(const k of ['weights','measurements','workouts','activities','meals','water','sleep','photos','chat']) if(!Array.isArray(out[k])) out[k]=[];
    return out;
  }
  function open(){
    if(!('indexedDB' in window)) return Promise.resolve(null);
    if(dbPromise) return dbPromise;
    dbPromise=new Promise(resolve=>{
      let req;
      try{req=indexedDB.open(DB_NAME,1);}catch(_){resolve(null);return;}
      req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE);};
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>resolve(null);
      req.onblocked=()=>resolve(null);
    });
    return dbPromise;
  }
  async function get(){
    // The fallback is written before IndexedDB on every save. Prefer it when
    // present so a failed IndexedDB transaction cannot make an older record win.
    try{
      const cached=localStorage.getItem(FALLBACK);
      if(cached) return normalize(JSON.parse(cached));
    }catch(_){}
    const d=await open();
    if(d){
      try{
        const saved=await new Promise((resolve,reject)=>{
          const tx=d.transaction(STORE,'readonly'),q=tx.objectStore(STORE).get(KEY);
          q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
        });
        if(saved) return normalize(saved);
      }catch(_){}
    }
    return clone(defaults);
  }
  async function save(data){
    const safe=normalize(data), json=JSON.stringify(safe);
    // Keep a fallback copy as well, so an IndexedDB failure does not silently lose edits.
    try{localStorage.setItem(FALLBACK,json);}catch(e){if(!('indexedDB' in window))throw e;}
    const d=await open();
    if(!d)return safe;
    await new Promise((resolve,reject)=>{
      let tx;
      try{tx=d.transaction(STORE,'readwrite');tx.objectStore(STORE).put(safe,KEY);}
      catch(e){reject(e);return;}
      tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error('Échec IndexedDB'));tx.onabort=()=>reject(tx.error||new Error('Transaction annulée'));
    });
    return safe;
  }
  async function clear(){
    const d=await open();
    try{localStorage.removeItem(FALLBACK);}catch(_){}
    if(!d)return;
    await new Promise((resolve,reject)=>{
      const tx=d.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(KEY);
      tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
    });
  }
  async function exportJSON(data){return JSON.stringify(normalize(data),null,2);}
  window.ForgeDB={get,save,clear,defaults:clone(defaults),normalize,exportJSON};
})();