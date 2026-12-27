// node build.mjs [new.json]   writes js/buy-*.js again, from the list the site has now plus new.json {add, patch}.
// node build.mjs --check      says whether the files are exactly what this script writes, and writes nothing.
// patch: { "<id>": { field: value } }, null removes the field. js/buy-list.js (types, shops, rules) is edited by hand.
import {readFileSync as R,writeFileSync as W} from "node:fs";
import {join} from "node:path";
import {SITE,FILES,KINDS,SHOPS,LIST} from "./list.mjs";
const arg=process.argv[2],check=arg==="--check",extra=arg&&!check?JSON.parse(R(arg,"utf8")):{add:[],patch:{}};
const ids=new Set(LIST.map(c=>c.id));
for(const id in extra.patch||{})if(!ids.has(id))throw new Error("patch of an unknown coffee: "+id);
for(const e of extra.add){if(ids.has(e.id))throw new Error("already there: "+e.id+" (was new.json built twice?)");ids.add(e.id)}
const all=[...LIST.map(c=>({...c,...((extra.patch||{})[c.id]||{})})),...extra.add];
const text=c=>String(c.price).replace(/[ \u00a0\u202f]/g," ");
const fromSizes=c=>(c.sizes||[]).slice().sort((a,b)=>Math.abs(a[0]-250)-Math.abs(b[0]-250)).map(([g,v])=>String(v).replace(/\B(?=(\d{3})+$)/g," ")+" ₫ / "+(g>=1000?String(g/1000).replace(".",",")+" kg":g+" g")).join(", ");
const q=v=>JSON.stringify(v);
const clean=s=>s.replace(/\s*[\u2012-\u2015]\s*/g,(m,i,t)=>/\d$/.test(t.slice(0,i))&&/^\d/.test(t.slice(i+m.length))?" à ":", ").replace(/\s+/g," ").trim();
function line(c){
 if(c.price&&text(c)===fromSizes(c))delete c.price;
 const p=(k,v)=>`${k}: ${typeof v==="string"?q(clean(v)):q(v).replace(/","/g,'", "').replace(/\],\[/g,"], [").replace(/(\d),(\d)/g,"$1, $2")}`;
 const has=k=>c[k]!==undefined&&c[k]!==null&&c[k]!==""&&c[k]!==false&&!(Array.isArray(c[k])&&!c[k].length);
 const opt=ks=>ks.filter(has).map(k=>p(k,c[k]));
 const L1=[p("id",c.id),p("kind",c.kind),p("name",c.name),p("roaster",c.roaster),p("species",c.species||"")].join(", ");
 const L2=[...opt(["origin"]),p("process",c.process||""),"roast: "+(c.roast===undefined?null:c.roast),...opt(["notes"])].join(", ");
 const L3=[...opt(["sizes","price","read","added","stock"]),...(c.out?["out: true"]:[]),...opt(["delivery"]),...(c.fast?["fast: true"]:[])].join(", ");
 const L4=[p("links",c.links),p("beans",c.beans),...opt(["crowd"])].join(", ");
 const L5=[p("recipes",c.recipes||[]),p("verdict",c.verdict),...opt(["top","state","logbook"]),p("why",c.why||"")].join(", ");
 return `  { ${L1},\n    ${L2},\n    ${L3?L3+",\n    ":""}${L4},\n    ${L5} },`;
}
const placed=new Set(),out={};
for(const [f,[title,ks]] of Object.entries(FILES)){
 const body=ks.map(q=>{const [k,from,to]=Array.isArray(q)?q:[q,0,1e9];const l=all.filter(c=>c.kind===k).slice(from,to);l.forEach(c=>placed.add(c.id));return l.length?`  // ---- ${KINDS.find(x=>x.id===k).name} ----\n`+l.map(line).join("\n"):""}).filter(Boolean).join("\n\n");
 out[f]=`/* The buying list, ${title}. The fields are described in\n * js/buy-list.js, which must load first. */\n"use strict";\n\nBUY_LIST.push(\n${body}\n);\n`;
}
const lost=all.filter(c=>!placed.has(c.id));if(lost.length)throw new Error("no file for "+lost.map(c=>c.id+":"+c.kind).join());
for(const [f,s] of Object.entries(out)){
 const file=join(SITE,"js",f+".js"),n=s.split("\n").length;
 if(check){if(R(file,"utf8").replace(/\r\n/g,"\n")!==s){console.log("DIFFERENT",f);process.exitCode=1}}else W(file,s);
 console.log(f,n,"lines"+(n>1200?"  TOO LONG, split it in FILES (list.mjs)":""));
}
console.log(all.length,"coffees, before",LIST.length);
const noShop=[...new Set(all.map(c=>c.roaster))].filter(r=>!SHOPS[r]);if(noShop.length)console.log("no delivery in BUY_SHOPS:",noShop.join(", "));
