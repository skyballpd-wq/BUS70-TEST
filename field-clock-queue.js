// Encrypted, device-local duty entries. The service re-issues the owner's
// opaque secret only after login. Never persist that secret or a session.
(function(global){
  'use strict';
  const transitions={
    TO_WORK:['IN'],IN:['START'],START:['DRIVE','REST','END'],DRIVE:['STOP'],
    STOP:['DRIVE','REST','END'],REST:['RESUME'],RESUME:['DRIVE','REST','END'],
    END:['OUT'],OUT:['HOME'],HOME:[]
  };
  function project(clock,items) {
    let {version,allowed}=clock;
    for(const {payload:p} of items){
      if(p.version!==version||!allowed.includes(p.event)||!Object.hasOwn(transitions,p.event))
        return {allowed:[],version,conflict:true};
      const finish=p.event==='END'&&p.finish===true;
      version+=finish?2:1;
      allowed=transitions[finish?'OUT':p.event];
    }
    return {allowed,version,conflict:false};
  }
  const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
  const bytes=s=>{
    if(typeof s!=='string'||!/^(?:[a-f\d]{2})+$/.test(s))throw Error('encoding');
    return new Uint8Array(s.match(/../g).map(n=>parseInt(n,16)));
  };
  const scope=({route,date,office,shift})=>({route,date,office,shift});
  async function open(owner,data) {
    if(typeof owner!=='string'||owner.length<20)throw Error('owner');
    const storage=global.localStorage,crypto=global.crypto,subtle=crypto.subtle,encoder=new TextEncoder();
    const encode=s=>encoder.encode(s);
    const material=label=>subtle.digest('SHA-256',encode('bus70-duty-v1/'+label+'/'+owner));
    const prefix='bus70.duty.1.'+hex(await material('index')).slice(0,32)+'.';
    const key=await subtle.importKey('raw',await material('key'),'AES-GCM',false,['encrypt','decrypt']);
    const here=scope(data), items=[], archived=[], others=new Set();
    const keyOf=id=>{
      if(!/^req-[a-z0-9-]{20,70}$/.test(id))throw Error('request');
      return prefix+id;
    };
    const params=(id,iv)=>({name:'AES-GCM',iv,additionalData:encode(keyOf(id))});
    async function write({id,payload,at},archive) {
      const iv=crypto.getRandomValues(new Uint8Array(12));
      const {event,version,reason,finish}=payload;
      const plain=JSON.stringify({id,at,scope:here,payload:{event,version,reason,finish},archived:archive});
      const cipher=await subtle.encrypt(params(id,iv),key,encode(plain));
      const name=keyOf(id);
      if((storage.getItem(name)!==null)!==archive)throw Error('changed');
      storage.setItem(name,hex(iv)+hex(cipher));
    }
    const save=entry=>write(entry,false);
    // Replace a single authenticated envelope atomically. A failed write
    // leaves the original pending packet intact.
    const archive=entry=>write(entry,true);
    const remove=id=>storage.removeItem(keyOf(id));
    // Snapshot the keys before asynchronous reads. Reordering or transplanting a
    // ciphertext cannot change the owner, the dispatch scope, or the request id.
    const names=[];
    for(let i=0;i<storage.length;i++){
      const name=storage.key(i);
      if(name?.startsWith(prefix))names.push(name);
    }
    let unreadable=0;
    for(const name of names){
      const value=storage.getItem(name);
      if(!value)continue;
      try{
        const id=name.slice(prefix.length);
        const plain=await subtle.decrypt(params(id,bytes(value.slice(0,24))),key,bytes(value.slice(24)));
        const entry=JSON.parse(new TextDecoder().decode(plain));
        if(entry.id!==id||!Object.hasOwn(transitions,entry.payload.event))throw Error('event');
        if(JSON.stringify(scope(entry.scope))!==JSON.stringify(here)){
          const s=entry.scope;
          if(!entry.archived)others.add(s.date+' · '+s.route+'번 '+s.shift+'조');
        }else if(entry.archived)archived.push(entry);
        else items.push(entry);
      }catch{unreadable++;}
    }
    items.sort((a,b)=>a.payload.version-b.payload.version||a.at.localeCompare(b.at));
    archived.sort((a,b)=>a.at.localeCompare(b.at));
    return {items,archived,others:[...others],unreadable,save,archive,remove};
  }
  global.BusFieldQueue={open,project};
})(window);
