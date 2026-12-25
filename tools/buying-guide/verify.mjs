// node verify.mjs <collect folder> [n=30] [agent letters]   opens again n random coffees of new.json, live,
// and compares the price and the name with the page. More than two wrong ones in an agent's lot: redo the lot.
// "NO<price>" is often a price the page computes (variant difference, own page per size): look before you judge.
import {readFileSync as R} from "node:fs";
import {join} from "node:path";
const [,,dir,n="30",lots=""]=process.argv;
const pool=JSON.parse(R(join(dir,"new.json"),"utf8")).add.filter(e=>(!lots||lots.includes(e._src))&&!/shopee/.test(e.links[0][1]));
const pick=[];while(pick.length<Number(n)&&pool.length)pick.push(...pool.splice(Math.floor(Math.random()*pool.length),1));
const strip=t=>t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/gi,"d").toLowerCase();
const out=await Promise.all(pick.map(async(e,i)=>{
 await new Promise(r=>setTimeout(r,(i%5)*500+Math.floor(i/5)*2500));let t="",st="";
 try{const r=await fetch(e.links[0][1],{headers:{"user-agent":"Mozilla/5.0 (compatible; personal-catalogue-reader)","accept-language":"vi"},signal:AbortSignal.timeout(20000)});st=r.status;t=await r.text()}catch(x){st=x.cause?.code||x.name}
 const txt=t.replace(/&#8217;/g,"'").replace(/&nbsp;|&#160;/g," "),d=txt.replace(/(\d)[.,\s](?=\d{3})/g,"$1"),T=strip(txt);
 const hit=(e.sizes||[]).map(z=>d.includes(String(z[1]))||d.includes(String(Math.round(z[1]/1.08)))?"ok":"NO"+z[1]).join(",")||e.price;
 const words=strip(e.name).split(/[^a-z0-9]+/).filter(w=>w.length>2);
 return [st,e._src,e.id,"price "+hit,"name "+words.filter(w=>T.includes(w)).length+"/"+words.length,/"availability":\s*"[^"]*OutOfStock/i.test(t)?"OUT?":"",e.process,"roast "+e.roast].join(" | ")}));
console.log(out.join("\n"));
