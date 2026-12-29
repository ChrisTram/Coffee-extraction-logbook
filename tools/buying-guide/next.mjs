// node next.mjs   what to look at next, in the order that pays: contests to read, winners nobody was seen selling,
// good coffees whose price is getting old, shops found and never opened, shops worth another try.
import {readFileSync as R} from "node:fs";
import {dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
import {LIST,SITE} from "./list.mjs";
const here=dirname(fileURLToPath(import.meta.url)),J=f=>JSON.parse(R(join(here,f),"utf8"));
const {contests,untraced}=J("contests.json"),sites=Object.entries(J("sites.json")),now=Date.now(),year=new Date().getFullYear();
const {buyAwards}=new Function(R(join(SITE,"js/buy-awards.js"),"utf8")+"\nreturn {buyAwards}")();
const days=d=>Math.floor((now-new Date(d+"T00:00:00Z"))/864e5),say=(t,l,n=15)=>{console.log("\n"+t+" ("+l.length+")");l.slice(0,n).forEach(x=>console.log("  "+x));if(l.length>n)console.log("  ... "+(l.length-n)+" more")};
say("1. Contests with no result read for "+year,contests.filter(c=>c.last<year).map(c=>c.name+", "+c.when+" | search: "+c.search.replace("{YEAR}",year)));
say("2. Winners whose lot was not found on sale",untraced.map(w=>w.who+" | "+w.prize+(w.sold?" | "+w.sold:"")));
// a price older than a month is no longer a price
say("3. Picks and prized coffees not read for 30 days",LIST.filter(c=>(c.verdict==="pick"||buyAwards(c).length)&&!c.out).map(c=>[days(c.read||"2026-12-06"),c]).filter(x=>x[0]>=30).sort((a,b)=>b[0]-a[0]).map(([d,c])=>d+" days | "+c.id+" | "+c.links[0][1]));
const own=([k])=>!/shopee|lazada|tiki/.test(k);
say("4. Shops found, never opened",sites.filter(s=>s[1].result==="todo"&&own(s)).map(([k,v])=>k+(v.note?" | "+v.note:"")));
say("5. Shops that need a browser",sites.filter(s=>s[1].result==="empty"&&/navigateur|browser|script/i.test(s[1].note+s[1].how)&&own(s)).map(([k,v])=>k+" | "+v.note));
say("6. Silent shops, a week later",sites.filter(s=>s[1].result==="silent"&&own(s)&&days(s[1].day)>=7).map(([k,v])=>k+" | "+v.day));
console.log("\nShopee, on Chris's word only: "+sites.filter(s=>s[1].result==="todo"&&!own(s)).length+" shops left.");
