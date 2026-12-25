// node check.mjs out/<agent>.json : validates the shape of an agent's file.
import {readFileSync} from "node:fs";
const a=JSON.parse(readFileSync(process.argv[2],"utf8")); let bad=0; const e=(c,m)=>{bad++;console.log("BAD",c.name||"?","->",m)};
const seen=new Set();
for(const c of a.coffees){
 for(const k of ["name","roaster","url"])if(!c[k]&&!(k==="url"&&c.shopee_url))e(c,"empty "+k);
 if(!["arabica","robusta","liberica","excelsa","blend",""].includes(c.species))e(c,"species "+c.species);
 if(!["in","out","unknown"].includes(c.stock))e(c,"stock"); if(c.stock!=="unknown"&&!c.stock_proof)e(c,"stock without stock_proof");
 if(!Array.isArray(c.prices))e(c,"prices"); else c.prices.forEach(p=>{if(!(p.vnd>=10000&&p.vnd<2e7))e(c,"vnd "+p.vnd);if(p.grams!==null&&!(p.grams>=10&&p.grams<=5000))e(c,"grams "+p.grams);if(!["whole","ground","unknown"].includes(p.form))e(c,"form")});
 if(!/^\d{4}-\d\d-\d\d$/.test(c.read_on||""))e(c,"read_on"); if(!Array.isArray(c.missing))e(c,"missing");
 const k=c.url||c.shopee_url; if(seen.has(k))e(c,"url twice "+k); seen.add(k);
}
console.log(a.coffees.length,"coffees,",bad,"problems,",(a.updates||[]).length,"updates,",(a.sites||[]).length,"sites");
