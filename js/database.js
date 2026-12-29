/* FORGE local data layer — IndexedDB with safe fallback */
(function(){
  const DB_NAME='forge-local-db', STORE='state', KEY='main';
  const defaults={profile:{name:'',age:'',height:'',startWeight:'',currentWeight:'',goalWeight:'',sex:'',activityLevel:'1.375',goal:'Perte de poids puis prise de muscle'},setup:{completed:false,level:'Débutant',modules:{activities:true,training:true,nutrition:true,progress:true}},phase:'cut',weights:[],measurements:[],workouts:[],activities:[],meals:[],water:[],sleep:[],photos:[],chat:[]};
  let dbPromise;
  function clone(v){return JSON.parse(JSON.stringify(v));}
  function open(){
    if(!('indexedDB' in window)) return Promise.resolve(null);
    if(dbPromise) return dbPromise;
    dbPromise=new Promise((resolve,reject)=>{
      const req=indexedDB.open(DB_NAME,1);
      req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE);};
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    }).catch(()=>null);
    return dbPromise;
  }
  function normalize(raw){
    const data=Object.assign(clone(defaults),raw||{});
    data.profile=Object.assign(clone(defaults.profile),(raw&&raw.profile)||{});\n    data.setup=Object.assign(clone(defaults.setup),(raw&&raw.setup)||{});\n    data.setup.modules=Object.assign(clone(defaults.setup.modules),((raw&&raw.setup)||{}).modules||{});
    for(const key of ['weights','measurements','workouts','activities','meals','water','sleep','photos','chat']){
      if(!Array.isArray(data[key]))data[key]=[];
    }
    return data;
  }
  async function get(){
    const db=await open();
    if(!db){try{return normalize(JSON.parse(localStorage.getItem('forge-fallback')||'{}'));}catch{return clone(defaults);}}
    return new Promise(resolve=>{
      const tx=db.transaction(STORE,'readonly'),req=tx.objectStore(STORE).get(KEY);
      req.onsuccess=()=>resolve(normalize(req.result));
      req.onerror=()=>resolve(clone(defaults));
      tx.onerror=()=>resolve(clone(defaults));
    });
  }
  async function save(data){
    const db=await open();
    if(!db){localStorage.setItem('forge-fallback',JSON.stringify(data));return;}
    return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(data,KEY);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
  }
  async function clear(){const db=await open();if(!db){localStorage.removeItem('forge-fallback');return;}return new Promise(resolve=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).clear();tx.oncomplete=resolve;});}
  window.ForgeDB={get,save,clear,defaults:clone(defaults)};
})();