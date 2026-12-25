// node start.mjs <collect folder>   prepares a collection outside the repository: tools, brief, and the list
// of the coffees already in the guide (existing.txt), which the agents grep before they add anything.
import {readFileSync as R,writeFileSync as W,mkdirSync,copyFileSync} from "node:fs";
import {dirname,join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {LIST} from "./list.mjs";
if(!process.argv[2]){console.log("node start.mjs <collect folder>");process.exit(1)}
const here=dirname(fileURLToPath(import.meta.url)),dir=resolve(process.argv[2]),today=new Date().toISOString().slice(0,10);
for(const d of ["out","work","cache","locks"])mkdirSync(join(dir,d),{recursive:true});
for(const f of ["get.mjs","check.mjs","sites.json"])copyFileSync(join(here,f),join(dir,f));
W(join(dir,"BRIEF.md"),R(join(here,"BRIEF.md"),"utf8").replaceAll("{FOLDER}",dir.replaceAll("\\","/")).replaceAll("{TODAY}",today).replaceAll("{COUNT}",LIST.length));
W(join(dir,"existing.txt"),LIST.map(c=>[c.id,c.name,c.roaster,c.species,c.process,c.price||(c.sizes||[]).map(s=>s[1]+"/"+s[0]+"g").join(" "),c.out?"SOLD OUT":"","read "+(c.read||""),c.links.map(l=>l[1]).join(" ")].join(" | ")).join("\n")+"\n");
console.log("ready:",dir,"("+LIST.length+" coffees known). Give each agent BRIEF.md and its own list of shops.");
