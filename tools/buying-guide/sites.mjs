// node sites.mjs <collect folder>   adds to sites.json what the agents say of each shop they tried (the last word wins).
import {readFileSync as R,writeFileSync as W,readdirSync,existsSync} from "node:fs";
import {dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
const F=join(dirname(fileURLToPath(import.meta.url)),"sites.json"),dir=join(process.argv[2],"out"),all=existsSync(F)?JSON.parse(R(F,"utf8")):{};
const clean=s=>(s||"").replace(/\s*[\u2012-\u2015]\s*/g,(m,i,t)=>/\d$/.test(t.slice(0,i))&&/^\d/.test(t.slice(i+m.length))?" à ":", ").replace(/\s+/g," ").trim();
const day=new Date().toISOString().slice(0,10);
for(const f of readdirSync(dir).filter(f=>f.endsWith(".json")).sort())for(const s of JSON.parse(R(join(dir,f),"utf8")).sites||[]){
 const k=s.site.replace(/^https?:\/\/(www\.)?/,"").replace(/\/$/,""),was=all[k];if(was&&was.result==="read"&&s.result!=="read"&&was.day===day)continue;
 all[k]={result:s.result,day,kept:s.kept||0,how:clean(s.how).slice(0,160),note:clean(s.note).slice(0,220)}}
W(F,"{\n"+Object.entries(all).sort((a,b)=>a[1].result.localeCompare(b[1].result)||a[0].localeCompare(b[0])).map(([k,v])=>JSON.stringify(k)+": "+JSON.stringify(v)).join(",\n")+"\n}\n");
console.log(Object.keys(all).length,"shops in sites.json");
