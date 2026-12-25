// node get.mjs <url> [outfile] [--fresh] : polite GET, the only way to fetch a page. Max 5 in flight over all agents,
// 1.1 s between two hits on a host, cache on disk. Run it from the collect folder (start.mjs puts it there).
import {writeFileSync,readFileSync,existsSync,mkdirSync,rmdirSync,statSync,readdirSync} from "node:fs";
import {createHash} from "node:crypto"; import {dirname,join} from "node:path"; import {fileURLToPath} from "node:url";
const D=dirname(fileURLToPath(import.meta.url)); const url=process.argv[2]; const fresh=process.argv.includes("--fresh");
const f=join(D,"cache",createHash("sha1").update(url).digest("hex")+".txt");
const sleep=ms=>new Promise(r=>setTimeout(r,ms)); const host=new URL(url).host;
if(!existsSync(f)||fresh){
  const take=async(names,stale)=>{for(;;){for(const n of names){const p=join(D,"locks",n);try{mkdirSync(p);return p}catch{try{if(Date.now()-statSync(p).mtimeMs>stale)rmdirSync(p)}catch{}}}await sleep(150+Math.random()*200)}};
  const h=await take(["h-"+host.replace(/[^\w.-]/g,"_")],60000); const s=await take([0,1,2,3,4].map(i=>"slot"+i),60000);
  let err=null;
  try{
    const r=await fetch(url,{headers:{"user-agent":"Mozilla/5.0 (compatible; personal-catalogue-reader)","accept-language":"vi,en;q=0.8"},redirect:"follow",signal:AbortSignal.timeout(40000)});
    const t=await r.text(); if(!r.ok) err=`HTTP ${r.status} ${t.slice(0,150).replace(/\s+/g," ")}`; else writeFileSync(f,t);
    if(r.ok&&r.url!==url)console.error("REDIRECTED TO "+r.url);
  }catch(e){err=String(e.cause?.code||e.message||e)}
  try{rmdirSync(s)}catch{} await sleep(1100); try{rmdirSync(h)}catch{}
  if(err){console.log("FAILED "+url+" : "+err);process.exit(2)}
}
const t=readFileSync(f,"utf8"); const out=process.argv[3]&&!process.argv[3].startsWith("--")?process.argv[3]:null; if(out)writeFileSync(out,t);
console.log(`OK ${t.length} chars, file ${f}`);
