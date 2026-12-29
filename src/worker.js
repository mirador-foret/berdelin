// Portail + relais du jeu. Un seul Durable Object : liste des joueurs acceptés (gardée) et parties en cours (mémoire).
import {DurableObject} from 'cloudflare:workers';
export default {fetch(q,env){if(new URL(q.url).pathname=='/ws'){const o=q.headers.get('Origin');if(o&&new URL(o).host!=new URL(q.url).host)return new Response('non',{status:403});return env.COLLEGE.get(env.COLLEGE.idFromName('college')).fetch(q)}return env.ASSETS.fetch(q)}};
const lundi=()=>{const d=new Date(new Date().toLocaleString('en-US',{timeZone:'Europe/Paris'}));d.setDate(d.getDate()-(d.getDay()+6)%7);return[d.getFullYear(),d.getMonth()+1,d.getDate()].join('-')};
const st0=p=>p&&p.st!='own';
const hash=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');
export class College extends DurableObject{
 constructor(c,e){super(c,e);this.soc=new Set();this.rooms=new Map();this.fails=[];this.P=new Map();c.blockConcurrencyWhile(async()=>{for(const[k,v]of await c.storage.list({prefix:'p:'}))this.P.set(k.slice(2),v);this.W=new Map();this.wk=lundi();for(const[k,v]of await c.storage.list({prefix:'w:'})){const[,s,id]=k.split(':');if(s==this.wk)this.W.set(id,v);else await c.storage.delete(k)}})}
 async semaine(){const k=lundi();if(k!=this.wk){const o=this.wk;this.wk=k;const L=[...this.W.keys()];this.W.clear();for(const id of L)await this.ctx.storage.delete('w:'+o+':'+id)}}
 async top(c){await this.semaine();const L=[...this.W].filter(([id])=>['ok','own'].includes(this.P.get(id)?.st)).slice(0,200);for(const s of c?[c]:this.soc)if(['ok','own'].includes(this.st(s)))this.tx(s,{top:L.map(([id,v])=>({n:v.n,tot:v.tot,f:v.f,c:v.c,g:v.g,b:v.b,me:id==s.id}))})}
 async fetch(q){if(q.headers.get('Upgrade')!='websocket')return new Response('ws',{status:426});const[a,b]=Object.values(new WebSocketPair());b.accept();const c={ws:b,id:null,room:null,k:Math.random().toString(36).slice(2,8),n:0,t:0,q:Promise.resolve()};this.soc.add(c);
  b.addEventListener('message',e=>{c.q=c.q.then(()=>this.msg(c,e.data)).catch(()=>{})});const bye=()=>{if(!this.soc.delete(c))return;this.leave(c);const p=c.id&&this.P.get(c.id);if(p){this.put(c.id,{...p,last:Date.now()});this.list()}};b.addEventListener('close',bye);b.addEventListener('error',bye);return new Response(null,{status:101,webSocket:a})}
 tx(c,o){try{c.ws.send(typeof o=='string'?o:JSON.stringify(o))}catch(e){}}
 st(c){return c.id&&this.P.get(c.id)?.st||'new'}
 you(c,err){this.tx(c,{you:{st:this.st(c),n:this.P.get(c.id)?.n||'',c:this.P.get(c.id)?.c||''},err});if(this.st(c)=='own')this.list(c);if(['ok','own'].includes(this.st(c)))this.top(c)}
 list(c){const list=[...this.P].filter(([,p])=>p.st!='own').sort((a,b)=>b[1].at-a[1].at).map(([id,p])=>({id,n:p.n,st:p.st,c:p.c,note:p.note||'',at:p.at,last:p.last,on:[...this.soc].some(s=>s.id==id)}));for(const s of c?[c]:this.soc)if(this.st(s)=='own')this.tx(s,{list})}
 async put(id,p){this.P.set(id,p);await this.ctx.storage.put('p:'+id,p)}
 async msg(c,raw){if(typeof raw!='string'||raw.length>8000)return;const now=Date.now();if(now-c.t>1000){c.t=now;c.n=0}if(++c.n>40)return;const d=JSON.parse(raw);
  if(typeof d.hi=='string'&&!c.id&&d.hi.length>=32&&d.hi.length<100){c.id=await hash(d.hi);this.you(c);if(st0(this.P.get(c.id)))this.list();return}
  if(!c.id)return;const st=this.st(c);
  if(typeof d.ask=='string'){if(st!='new')return this.you(c);const n=d.ask.trim().slice(0,12);if(!n)return;if([...this.P.values()].filter(p=>p.st=='wait').length>=60)return this.you(c,'Il y a trop de monde au portail, reviens plus tard.');const pris=new Set([...this.P.values()].map(p=>p.c));let code,k=0;do code=String((k++<200?10:100)+Math.floor(Math.random()*(k<200?90:900)));while(pris.has(code)&&k<900);await this.put(c.id,{n,c:code,st:'wait',at:now});this.you(c);return this.list()}
  if(typeof d.own=='string'){this.fails=this.fails.filter(t=>now-t<600000);if(!this.env.GARDIEN)return this.you(c,'Le mot de passe du gardien n’est pas encore réglé.');if(this.fails.length>=10)return this.you(c,'Trop d’essais. Attends dix minutes.');if(await hash(d.own)!=await hash(this.env.GARDIEN)){this.fails.push(now);return this.you(c,'Mauvais mot de passe.')}await this.put(c.id,{n:'Gardien',st:'own',at:now});return this.you(c)}
  if(d.set&&st=='own'&&typeof d.note=='string'){const p=this.P.get(d.set);if(p&&p.st!='own')await this.put(d.set,{...p,note:d.note.slice(0,24)});return this.list()}
  if(typeof d.nom=='string'&&st=='ok'){const n=d.nom.trim().slice(0,12),p=this.P.get(c.id);if(n&&n!=p.n){await this.put(c.id,{...p,n});this.list()}return}
  if(d.set&&st=='own'&&['ok','ban'].includes(d.st)){const p=this.P.get(d.set);if(!p||p.st=='own')return;await this.put(d.set,{...p,st:d.st});for(const s of this.soc)if(s.id==d.set){if(d.st=='ban')this.leave(s);this.you(s)}this.list();return this.top()}
  if(st!='ok'&&st!='own')return; // rien de plus sans accord du gardien
  if(d.score){await this.semaine();const s=d.score,o=this.W.get(c.id);if(o&&now-o.at<40000)return;const tps=(v,a,b)=>typeof v=='number'&&v>=a&&v<=b?Math.round(v*10)/10:null,nb=v=>Math.max(0,Math.min(200,v|0)),min=(a,b)=>a==null?b:b==null?a:Math.min(a,b),f=[0,1,2].map(i=>tps(s.f?.[i],3,90)),tot=f.every(x=>x!=null)?Math.round((f[0]+f[1]+f[2])*10)/10:null;
   const v={n:String(s.n||'Élève').trim().slice(0,12)||'Élève',tot:min(o?.tot??null,tot),f:f.map((x,i)=>min(o?.f[i]??null,x)),c:(o?.c||0)+nb(s.c),g:(o?.g||0)+nb(s.g),b:(o?.b||0)+nb(s.b),at:now};this.W.set(c.id,v);await this.ctx.storage.put('w:'+this.wk+':'+c.id,v);return this.top()}
  if(d.leave)return this.leave(c);
  if(typeof d.make=='string'&&/^[A-Z0-9]{4}$/.test(d.make)){this.leave(c);if(this.rooms.has(d.make))return this.tx(c,{end:'Ce code est déjà pris, recommence.'});this.rooms.set(d.make,{h:c,m:new Set([c])});c.room=d.make;return}
  if(typeof d.join=='string'){this.leave(c);const r=this.rooms.get(d.join);if(!r)return this.tx(c,{end:'Aucune partie avec ce code.'});if(r.m.size>=10)return this.tx(c,{end:'La partie est pleine (10 joueurs).'});r.m.add(c);c.room=d.join;return}
  if(d.s&&c.room){const r=this.rooms.get(c.room);if(c!=r.h)delete d.s.S;const o=JSON.stringify({f:c.k,s:d.s});for(const s of r.m)if(s!=c)this.tx(s,o)}}
 leave(c){const r=c.room&&this.rooms.get(c.room);if(!r)return;const code=c.room;c.room=null;r.m.delete(c);if(r.h==c){for(const s of r.m){s.room=null;this.tx(s,{end:'L’organisateur a quitté la partie.'})}this.rooms.delete(code)}else for(const s of r.m)this.tx(s,{bye:c.k})}}
