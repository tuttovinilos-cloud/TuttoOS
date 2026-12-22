(()=>{'use strict';
const isLocal=['localhost','127.0.0.1','[::1]','::1'].includes(location.hostname), webDemo=location.protocol==='https:'&&['tuttovinilos.com','www.tuttovinilos.com'].includes(location.hostname), local=isLocal||webDemo, mode=isLocal?'development':webDemo?'demo':'disabled', storage=()=>isLocal?localStorage:sessionStorage, prefix='tuttoos.core.v2.', configKey='tuttoos.config.demo.v3';
const read=(k,f)=>{if(!local)return f;try{return JSON.parse(storage().getItem(k))??f}catch{return f}};
const write=(k,v)=>{if(!local)throw Error('Solo disponible en prueba local');storage().setItem(k,JSON.stringify(v))};
const emit=name=>window.dispatchEvent(new Event('tutto:'+name));
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const normalize=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const validRoute=r=>/^\/app\/[a-zA-Z0-9_-]+\/$/.test(r);
const valid=m=>m&&typeof m.id==='string'&&typeof m.name==='string'&&validRoute(m.route);
const modules=()=>{const base=window.TuttoModules||[],saved=read(configKey,{}).modules;const list=Array.isArray(saved)?[...saved,...base.filter(m=>!saved.some(x=>x?.id===m.id))]:base;return list.filter(valid).filter((m,i,a)=>a.findIndex(x=>x.id===m.id)===i)};
const root=()=>{const match=location.pathname.match(/^(.*\/app\/)/);return new URL(match?match[1]:'./',location.href)};
const url=m=>{if(!validRoute(m.route))throw Error('Ruta inválida');return new URL(m.route.slice(5)+'index.html',root()).href};
const defaults={
 naturaleza_cliente:['Empresa','Persona natural'], categorias_cliente:[],funciones_contacto:['Solicitar pedidos','Recibir cotizaciones','Autorizar trabajos','Coordinar entregas','Facturación','Pagos'],
 monedas:['USD','VES'],modalidades_pago:['DIVISA','BCV'],metodos_pago:['Efectivo','Transferencia','Zelle','Pago móvil'],unidades_medida:['unidad','m','m²','cm','mm'],
 departamentos:[],tipos_entrega:['Por definir','Retiro','Delivery','Envío'],materiales:[],tipos_impresion:[],tipos_documento:[],estados_operativos:[]
};
const validKey=k=>/^[a-z][a-z0-9_]{0,49}$/.test(k)&&!['constructor','prototype'].includes(k);
const catalogRecords=()=>{const legacy=read(prefix+'catalogs',{}),stored=read(prefix+'catalogRecords',{}),out={};for(const k of new Set([...Object.keys(defaults),...Object.keys(legacy),...Object.keys(stored)])){if(!validKey(k))continue;const old=Array.isArray(legacy[k])?legacy[k]:defaults[k]||[];out[k]=Array.isArray(stored[k])?stored[k].filter(r=>r&&typeof r.id==='string'&&typeof r.label==='string'):old.filter(v=>typeof v==='string'&&v.trim()).map((label,i)=>({id:k+':legacy:'+i,label,active:true}));}return out};
const catalogs=()=>Object.fromEntries(Object.entries(catalogRecords()).map(([k,rows])=>[k,rows.filter(r=>r.active).map(r=>r.label)]));
const catalogSave=(key,rows)=>{if(!validKey(key)||!Array.isArray(rows)||rows.some(r=>!r||typeof r.id!=='string'||typeof r.label!=='string'||!r.label.trim()||typeof r.active!=='boolean'))throw Error('Catálogo inválido');if(new Set(rows.map(r=>r.id)).size!==rows.length||new Set(rows.map(r=>normalize(r.label))).size!==rows.length)throw Error('No se permiten duplicados');const all=catalogRecords(),prev=all[key]||[];if(prev.some(r=>!rows.some(x=>x.id===r.id)))throw Error('Desactiva registros; no los elimines');all[key]=rows.map(r=>({...r,label:r.label.trim()}));write(prefix+'catalogRecords',all);emit('catalogs');record('catalogos','Catálogo actualizado');};
const setCatalog=(key,values)=>{if(!validKey(key)||!Array.isArray(values)||values.some(v=>typeof v!=='string'||!v.trim()))throw Error('Catálogo inválido');const old=catalogRecords()[key]||[],next=old.map(r=>({...r,active:false}));for(const label of [...new Set(values.map(v=>v.trim()))]){const r=next.find(r=>normalize(r.label)===normalize(label));if(r)r.active=true;else next.push({id:uid(),label,active:true})}catalogSave(key,next)};
const session=()=>{if(!local)return null;try{return JSON.parse(sessionStorage.getItem(prefix+'session'))}catch{return null}};
const signIn=profile=>{if(!local)throw Error('Solo prueba local');sessionStorage.setItem(prefix+'session',JSON.stringify({profile:String(profile)}))};
const signOut=()=>{sessionStorage.removeItem(prefix+'session');location.href=new URL('login/index.html',root()).href};
const list=k=>{const v=read(prefix+k,[]);return Array.isArray(v)?v:[]};
const notifications=()=>list('notifications');
const notify=message=>{const n=notifications();n.unshift({id:uid(),message:String(message),date:new Date().toISOString(),read:false});write(prefix+'notifications',n.slice(0,100));emit('notifications')};
const markRead=()=>{write(prefix+'notifications',notifications().map(n=>({...n,read:true})));emit('notifications')};
const audit=()=>list('audit');
function record(module,action){try{const a=audit();a.unshift({id:uid(),module,action,date:new Date().toISOString(),actor:session()?.profile||'Prueba local'});write(prefix+'audit',a.slice(0,300));notify(action)}catch{/* event log must not invalidate a saved operation */}}
const preferences=()=>({compact:false,...read(prefix+'preferences',{})});
const setPreferences=p=>{write(prefix+'preferences',{compact:!!p.compact});emit('preferences')};
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const button=(text,fn)=>{const b=node('button',text,'tc-button');b.type='button';b.addEventListener('click',fn);return b};
const dialog=(title,content)=>{const d=node('dialog',null,'tc-dialog');const h=node('h2',title);h.id='tc-title-'+uid();d.setAttribute('aria-labelledby',h.id);d.append(h,content,button('Cerrar',()=>{if(!d.querySelector('[data-dirty=true]')||confirm('¿Descartar cambios sin guardar?'))d.close()}));d.addEventListener('cancel',e=>{if(d.querySelector('[data-dirty=true]')&&!confirm('¿Descartar cambios sin guardar?'))e.preventDefault()});d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();return d};
window.TuttoCore={version:'2.3.1',local,isLocal,webDemo,mode,storage,modules,url,root,validRoute,catalogs,catalogRecords,catalogSave,setCatalog,uid,normalize,notifications,notify,markRead,audit,record,session,signIn,signOut,preferences,setPreferences,ui:{node,button,dialog},emit};
})();
