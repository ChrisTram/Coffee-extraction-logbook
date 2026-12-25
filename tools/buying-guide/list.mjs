// The buying list as the site serves it now, read from js/buy-*.js.
import {readFileSync} from "node:fs";
import {dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
export const SITE=join(dirname(fileURLToPath(import.meta.url)),"../..");
// file -> [title, types]; a type too long for one file is split: [type, from, to]. 1200 lines at most per file (tested).
export const FILES={
 "buy-robusta":["robusta, excelsa and liberica",["fine-robusta","robusta-honey","robusta-classic","excelsa"]],
 "buy-africa":["Ethiopia, Kenya and neighbours, Gesha, the bright ones",["ordered","ethiopia","africa","gesha","acidity"]],
 "buy-world":["Latin America, Asia, naturals",["washed-latam","wet-hulled","natural"]],
 "buy-process":["honey, anaerobic, yeast, barrels, rare varieties",["honey","anaerobic","yeast","supernatural","tha1"]],
 "buy-house":["Vietnamese arabicas, robusta blends, decaf, coffees to buy again",["washed-vn","arabica-vn","blends-robusta","decaf","rebuy"]],
 "buy-blends":["blends, first part",[["blends",0,150]]],
 "buy-blends-more":["blends, second part",[["blends",150,1e9]]],
};
const code=["buy-list",...Object.keys(FILES)].map(f=>readFileSync(join(SITE,"js",f+".js"),"utf8").replace('"use strict";',"")).join("\n");
export const {KINDS,SHOPS,LIST}=new Function(code+"\nreturn {KINDS:BUY_KINDS,SHOPS:BUY_SHOPS,LIST:BUY_LIST}")();
