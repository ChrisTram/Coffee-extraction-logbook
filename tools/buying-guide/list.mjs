// The buying list as the site serves it now, read from js/buy-*.js.
import {readFileSync,existsSync} from "node:fs";
import {dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
export const SITE=join(dirname(fileURLToPath(import.meta.url)),"../..");
// file -> [title, types]; a type too long for one file is split: [type, from, to]. 1200 lines at most per file (tested).
export const FILES={
 "buy-robusta":["fine robusta, classic robusta first part",["fine-robusta",["robusta-classic",0,150]]],
 "buy-robusta-classic":["classic robusta, second part",[["robusta-classic",150,1e9]]],
 "buy-robusta-more":["honey robusta",["robusta-honey"]],
 "buy-africa":["Ethiopia",["ordered","ethiopia"]],
 "buy-africa-more":["Kenya and neighbours, decaf, coffees to buy again",["africa","decaf","rebuy"]],
 "buy-bright":["Gesha, the bright ones, the THA1 variety",["gesha","acidity","tha1"]],
 "buy-arabica-vn":["Vietnamese arabicas with no process said",["arabica-vn"]],
 "buy-world":["Latin America, Asia",["washed-latam","wet-hulled"]],
 "buy-natural":["naturals, excelsa and liberica",["natural","excelsa"]],
 "buy-process":["honey, anaerobic, yeast, barrels",["honey","anaerobic","yeast","supernatural"]],
 "buy-house":["washed Vietnamese arabicas",["washed-vn"]],
 "buy-blends-robusta":["blends with a robusta base, first part",[["blends-robusta",0,170]]],
 "buy-blends":["blends, first part",[["blends",0,190]]],
 "buy-blends-more":["blends, second part",[["blends",190,380]]],
 "buy-blends-last":["blends, the end of both",[["blends-robusta",170,1e9],["blends",380,1e9]]],
};
// a file just added to FILES does not exist until the first build
const code=["buy-list",...Object.keys(FILES)].filter(f=>existsSync(join(SITE,"js",f+".js"))).map(f=>readFileSync(join(SITE,"js",f+".js"),"utf8").replace('"use strict";',"")).join("\n");
export const {KINDS,SHOPS,LIST}=new Function(code+"\nreturn {KINDS:BUY_KINDS,SHOPS:BUY_SHOPS,LIST:BUY_LIST}")();
