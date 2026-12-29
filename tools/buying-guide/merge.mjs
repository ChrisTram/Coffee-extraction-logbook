// node merge.mjs <collect folder>   reads <folder>/out/*.json, writes <folder>/new.json {add, patch, log}.
// It names, translates, sorts, dedupes against the site's list, advises recipes and gives a verdict.
// Read what it prints, then: node verify.mjs, node build.mjs. My own picks and top 10 go by hand in js/buy-*.js.
import {readFileSync as R,writeFileSync as W,readdirSync,existsSync} from "node:fs";
import {join} from "node:path";
import {LIST as OLD} from "./list.mjs";
import {notes,roast,process as proc} from "./words.mjs";
const DIR=process.argv[2];if(!DIR){console.log("node merge.mjs <collect folder>");process.exit(1)}
const OUT=join(DIR,"out"),TODAY=new Date().toISOString().slice(0,10);
const strip=s=>(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/Đ/g,"D").toLowerCase();
const slug=s=>strip(s).replace(/['’]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const CANON={"F-Roastery (The Forest Coffee)":"F-Roastery","Monstera Coffee":"Monstera Coffee Roastery","Carraro":"Caffè Carraro","B'rule Coffee (Brule)":"B'rule Coffee","Khe Sanh Farm (HTX Du lịch Nông nghiệp Việt Nam \u2013 Khe Sanh)":"Khe Sanh Farm","Tà Cơn Khe Sanh (Ta Kon, ex Ta Lư)":"Tà Cơn Khe Sanh","Betterday (Jard'In)":"Jard'In","Deva":"Hương Việt Coffee","iaden coffee":"DEN Coffee","Hồng Bảo":"Cà phê Hồng Bảo","43 Factory (XLIII Coffee)":"XLIII Coffee","Cao Nguyên B'Lao Coffee":"Cao Nguyên B'Lao","From Cầu Đất Coffee":"From Cầu Đất","DaLaVi (Đặc sản Đà Lạt)":"DaLaVi","King Coffee (TNI)":"King Coffee","Fruzii Coffee Roaster":"Fruzii Coffee","COTERO":"Cotero","Vero Coffee":"Vero","ILOTA Coffee":"Ilota Coffee"};
const PRE={"Cà phê Cao Lâm":"cao-lam","F-Roastery":"froastery","The Regal Coffee":"regal","The Moshav Farm":"moshav","Si Cafe":"sicafe","Gia Nguyên Roastery":"gia-nguyen","Cà Phê Sạch Vũng Tàu":"vung-tau","Khe Sanh Farm":"khesanhfarm","Phin Lady":"phinlady","Café Roma":"cafe-roma","TheorganiKcoffee":"theorganik","À La Main":"alamain","Cà Phê Hải An":"hai-an","Tà Cơn Khe Sanh":"ta-con","Viet Beans":"vietbeans","Cafe Tây Nguyên LC":"tay-nguyen-lc","Tây Nguyên Coffee":"tay-nguyen-coffee","Đất Ban Mê":"dat-ban-me","Black Sheep Coffee Roastery":"black-sheep","Sáu Nhung":"sau-nhung","Nhật Trường Kon Tum":"nhat-truong","Huy Khánh Coffee":"huy-khanh","LKT Coffee":"lkt","Twin Beans Farm":"twin-beans","Lighthouse Coffee Roasters":"lighthouse","Fin Coffee":"fin-coffee","30S Roastery":"30s","Konnai Coffee":"konnai","MaYaCa Coffee":"mayaca","tan.":"tan-hue","Copha Coffee":"copha","BMT Coffee":"bmt-coffee","DaLaTa Coffee":"dalata","Nam Nguyên Coffee":"nam-nguyen","Phê La":"phe-la","O'petit Coffee":"opetit","E-Coffee":"e-coffee","Mộc Miên Coffee":"moc-mien","Chạm SixSense":"sixsense","Mộc Phát Coffee":"moc-phat","Cà Nhà":"ca-nha","Cà phê Hồng Bảo":"hong-bao","Hausbrandt":"hausbrandt","DEN Coffee":"gialai-shopee","CHO.CHISA Coffee Roasters":"cho-chisa","Ngoại Thành Cà Phê":"ngoai-thanh","Caffe A Vàng":"a-vang","Simple Coffee":"simple","Laven Coffee":"laven","Haka Factory":"haka","Bản F&B":"ban-fb","Cà phê Blue":"caphe-blue","Kicking Horse":"kicking-horse","Starbucks":"starbucks","DON'N Coffee":"donn","JAVI Coffee":"javi","Con Chồn Vàng (Hucafood)":"con-chon-vang","Hạt A Roastery":"hat-a","All Beans Coffee Roasters":"all-beans","THAIYEN CAFE":"thaiyen","Cà Phê Mộc":"moc","Farmer Coffee":"farmer","Classic Coffee":"classic","Papa Cafe":"papa","Lavie Plateau Coffee":"lavie","Light Coffee":"light-coffee","TAM Roasted Coffee":"tam","RAW Coffee Roasters":"raw-roasters","1857 Coffee Roastery":"1857","Ori86 Coffee":"ori86","Saigon Coffee Roastery":"saigon-roastery","2 đứa bán Cà":"2-dua","Quiet Altitude":"quiet-altitude","Khởi Café":"khoi","Second Coffee Roaster":"second","Gió Xưa":"gio-xua","Gờ Cafe":"go-cafe","Folliet":"folliet","A4 Coffee":"a4","Cà Phê Bách":"bach","Tourane Roastery":"tourane","Dat Kafe":"datkafe","Siêu Bình Thường":"sbt","Lot 23 Coffee":"lot23","Afterbeans":"afterbeans","Anakin":"anakin","Intenso Coffee Roasters":"intenso","Happy Tree Coffee":"happy-tree","iO Coffee":"io-coffee","Bach-ery":"bachery","Bean Bus":"beanbus","G.O Cafe Roastery":"go-roastery","The Running Bean":"running-bean","Dat Specialty Coffee":"dat","Xơ Đăng Farm":"xo-dang","3C Roastery":"3c","Phan Coffee":"phan","Simexco":"simexco","Roplus":"roplus","Enjoy Coffee":"enjoy","MeGarden Coffee":"megarden","The House Roasters":"houseroasters","Monday Coffee Lab":"monday","Lyon Coffee":"lyon","Hồ Phượng Coffee":"ho-phuong","Quốc Lộc Coffee":"quoc-loc","HTX Ea Tân":"ea-tan","Dak Yang Coffee":"dak-yang","Huyền Thoại Núi":"huyen-thoai-nui","Rẩy Rừng":"ray-rung","The Local Beans":"local-beans","KOKE Kaffe":"koke","XLIII Coffee":"xliii","Soul Specialty Coffee":"soul","Greenfields (Đồng Xanh)":"greenfields","J Studio Coffee":"jstudio","Đồng Phê Roastery":"dongphe","Gió Việt":"gioviet","Father Coffee":"father","Gaia Cafe":"gaia","Mee Fee":"meefee","Là Việt":"laviet","K Coffee (Phúc Sinh)":"kcoffee","Le J' Café":"lej","RAAW Coffee Roastery":"raaw","Trung Nguyên Legend":"trungnguyen","Sài Gòn An Thái":"anthai","Fine Coffee Agency":"finecoffee","Cà Phê Robusta":"caphe-robusta","Tây Nguyên Soul":"tay-nguyen-soul","Mr.Ro Coffee":"mrro","True Cafe":"true-cafe","Phát Huy (OCOP Gia Lai)":"phat-huy","Quyến Gia (OCOP Gia Lai)":"quyen-gia","Hoi An Roastery":"hoi-an","Yêu Hạt":"yeu-hat","The Bloom":"the-bloom","Coffee Tea":"coffee-tea","Home Coffee & Tea":"home-coffee","Hyan Coffee Roasters":"hyan","Àla Cafe Roaster":"ala","Hạt Rừng":"hat-rung","ATA Coffee":"ata","Oriberry Coffee":"oriberry","Arcady Coffee":"arcady","Coffilia":"coffilia","Origin Vietnam":"origin-vietnam","Lavasia7":"lavasia7","TBCafe":"tbcafe","Jring Café":"jring","Daktri":"daktri","Boutique de Gia Lai (Shopee)":"gialai-shopee","RiV Coffee":"riv","The Cafe Land":"cafe-land","6 Thọ Coffee":"6-tho","Foji Premium Coffee":"foji","Nguyễn Bá Coffee":"nguyen-ba","Mavia Coffee":"mavia","Le Plateau Coffee":"le-plateau","Voido Coffee Roaster":"voido","La Kaféine":"la-kafeine","Khe Sanh Coffee":"khe-sanh","Ông Chú Tây Nguyên":"ong-chu","TUHO":"tuho","Teemay":"teemay","Kaffie":"kaffie","Aurora Roastery":"aurora","9 Minutes to Miracle":"9min","Cafemoc123":"cafemoc123","Casapassi":"casapassi","Typical Coffee":"typical","Mỹ Anh Coffee":"my-anh","Kala Coffee":"kala","Cà Phê Om":"ca-phe-om","CiCi Coffee":"cici","The Kaffeine Coffee":"kaffeine","Saco Coffee":"saco","Oriwell Coffee":"oriwell","Duc Anh Coffee":"duc-anh","Đồi Sim":"doi-sim","Buôn Mê Coffee":"buon-me","Baka Coffee":"baka","Rey Cafe":"rey-cafe","Ban Me Gold":"ban-me-gold","Copen Coffee":"copen","Mr. Phin":"mr-phin","Nhất Khu":"nhat-khu","Roka Coffee":"roka","Namca Coffee":"namca","BAZANorganic":"bazanorganic","Bazan Oganic":"bazan-oganic","Tamba Coffee":"tamba","The Organic Coffee":"the-organic","Full City Coffee Roaster":"full-city","Cup'n'Care":"cupncare","Kafela":"kafela","King Coffee":"king","Coffeecherry":"cherry","Pô Kô Farms":"po-ko-farms","Ea Kiết Coffee":"ea-kiet","Dakao Square":"dakao-square","UCC Coffee Roastery":"ucc","Azzan Coffee":"azzan","TCF The Coffee Factory":"tcf","Lion Cafe":"lion-cafe","Caphesach.org":"caphesach-org","Rain Coffee":"rain","SteppaCafe":"steppacafe","Hương Việt Coffee":"huong-viet","Hemera Coffee":"hemera","Rovina Coffee":"rovina","LeeLong Coffee":"leelong","Coffee Tree":"tree","Milano Coffee":"milano","Nọng Bio":"nong-bio","Goldland Coffee":"goldland","Đất Cà Phê":"dat-ca-phe","Perfetto (De'Longhi)":"perfetto","Highlands Coffee":"highlands","Procaffe":"procaffe","Mr Viet":"mr-viet","Mộc Nguyên Coffee":"moc-nguyen","Lâm Đồng FarmGo":"farmgo","A-kopi":"akopi","Xì Phố Cafe":"xi-pho"};
const FR=[["Việt Nam","Vietnam"],["Viet Nam","Vietnam"],["VietNam","Vietnam"],["Ethiopia","Éthiopie"],["Brazil","Brésil"],["Peru","Pérou"],["Colombia","Colombie"],["Indonesia","Indonésie"],["Panama","Panama"],["Papua New Guinea","Papouasie-Nouvelle-Guinée"],["Tanzania","Tanzanie"],["Bolivia","Bolivie"],["Ecuador","Équateur"],["El Salvador","Salvador"],["India","Inde"],["Malaysia","Malaisie"],["Thailand","Thaïlande"],["Lào","Laos"],["Guinea","Guinée"],["Đông Java","Java oriental"],["LamDong","Lâm Đồng"],["CauDAT","Cầu Đất"],["Dak Lak","Đắk Lắk"],["Lam Dong","Lâm Đồng"],["Cau Dat","Cầu Đất"]];
const nd=s=>(s||"").replace(/\s*[\u2012-\u2015]\s*/g,(m,i,t)=>/\d$/.test(t.slice(0,i))&&/^\d/.test(t.slice(i+m.length))?" à ":", ").replace(/\s+/g," ").trim();
function origin(o){ if(!o)return "";let s=o.split(/[;|·\n]/)[0].replace(/\([^)]*\)/g,"").replace(/Blend của.*|nằm trên.*|là một trong.*|cà phê .*|và được lên men.*|NGUYÊN LIỆU.*|phối.*|Farm (?=[A-Z][\w ]+$)/g,"");
 s=s.replace(/,?\s*(từ|trên|dès|độ cao|khoảng)?\s*[\d.,]+\s*(m|mét|masl|metres?)?\s*[-\u2013à]*\s*[\d.,]*\s*(m|mét|masl|MASL)\b.*/i,"");
 for(const [a,b] of FR)s=s.replaceAll(a,b); s=nd(s).replace(/^(Dưới tán rừng|Hương Rừng), /,"").replace(/[ ,.:+&-]+$/,"").trim();
 s=s.replace(/\p{Lu}{4,}/gu,w=>w[0]+w.slice(1).toLowerCase()).replace(/ and | & | và | \+ /g," et ").replace(/ [-\u2013] /g,", ");const p=s.split(/,\s*/);while(p.join(", ").length>64&&p.length>1)p.pop(); s=p.join(", "); return s.length>70||/^\d/.test(s)?"":s}
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
function title(n){let s=n.normalize("NFC").replace(/^Blend Series \| /,"").replace(/^Cà phê ([^|]+) \| .*/i,"$1").replace(/^Cà phê (Cotero|máy|Pha Máy, Pha Phin|\(machine\)|Đặc sản|Specialty)?\s*(?=\S{2})/iu,"").replace(/\s*sơ chế mật ong/i," Honey").replace(/\s*sơ chế ướt/i," Lavé").replace(/cà phê chồn( tự nhiên)?/i,(m,w)=>w?"civette sauvage":"civette").replace(/DE-Caffeine/i,"Decaf").replace(/^\[(House Blend|JackyLai Selection)\]\s*-?\s*/,"").replace(/\s*\|?\s*(250|500)\s?g(r)?\b/gi,"").replace(/\((rang bơ)\)/,"(torréfié au beurre)").replace(/\((\d[\d ]* ₫)\)/,"à $1").replace(/ sơ chế /," ").replace(/ pha máy\b/," (machine)").replace(/ pha phin\b/," (phin)").replace(/\s+/g," ").trim();
 s=s.replace(/(?<!['’\p{L}])\p{Lu}{4,}(?!['’])/gu,w=>/^(THA1|SHB|FAQ|GIALAI|THƠM|HAN|XLIII|DECAF)$/.test(w)&&w!=="DECAF"?w:w[0]+w.slice(1).toLowerCase());
 if(!/\p{Ll}/u.test(n.replace(/Blend|by|lot|G\d/gi,"")))s=s.replace(/\p{L}{3,}/gu,w=>/^(THA|SHB|FAQ|G\d|TOP)$/.test(w)?w:w[0].toUpperCase()+w.slice(1).toLowerCase());
 s=s.replace(/^(pha máy|đặc sản) /i,"").replace(/, Cà phê đặc sản$/i,"").replace(/ - Vị Dưa Lưới$/i,"");
 return cap(nd(s))}
const LIKED=["chocolat noir","chocolat","chocolat au lait","caramel","sucre brun","mélasse","miel","fruits tropicaux","mangue","ananas","fruit de la passion","caramel au beurre","caramel salé","canne à sucre","sirupeux","cacao","fruits tropicaux séchés"];
const SHARP=["acidité vive","citron","citron vert","zeste de citron","pamplemousse","agrumes","yuzu","pomme verte","groseille","canneberge","hibiscus","acide malique","mandarine"];
const DROP=/https?:|Port offert|port offert|Preuve grains|rang mộc|Rang mộc|Réf\.|sachet zip|Mouture Brikka|^Récolte 202|Date de torréfaction|^Conseillé en (Pour|Phin|Filter|Espresso)|a sa propre (page|fiche)|Port |Choisir l'option|Écrire « nguyên|Livraison en ligne|Grossiste|même au prix|TVA|Page jumelle|Prix affiché|option Hạt|Robusta : plus|Foncé : amert|torréfaction claire|Torréfaction claire|goût de jacquier|Goût de jacquier|fermentation poussée|Fermentation poussée|fermenté avec|Fermenté avec|Arôme d'alcool|Existe en boîte|Lien Shopee|Aussi sur Shopee|La fiche ne dit pas clairement|Pour machine\.|mouture non|Torréfaction au choix|Torréfaction choisie|Seul sachet|Catégorie|Seul le format|Vendu par le revendeur|Produit|Poids non écrit|Prix affiché sans|Fiche presque vide|Robusta de Buôn|attendre 4 semaines|^Assemblage|barrés|Conseillé avec|Vietnam Coffee Producer|Ni procédé|Goût de|Sac de 1 kg|Sachet de 100|Vendu seulement en|seulement en grains|1 kg seulement|dès 500 g|Dose unique|Annoncé amer|Torréfiée? à la commande|Torréfaction Light ou Medium|Serano|Stock : les données|La page écrit « Hết|masl|Altitude|\d m\b|Autre café que|^Sinon|^Choisir|Grains gras|Piège : torréfié|Forme, grains ou|^\d[\d .,%-]*$|không|được|trong |đơn hàng|adresse recopiée|attributs «|proportions non dites|^Phin, |^Volcan|^Finca|La fiche ne dit pas si|Assemblage pour phin|^Pour (phin|machine|espresso)$|^Écrire|^Précommande|^Notes communes|^Deux fiches de nom|^La fiche écrit aussi « Medium|conseille d'acheter en grains|^Vendu comme|^Café de civette|^10 % de café de civette|^Décaféiné\.?$/;
const TR=[["« Hầu hết là Arabica. »","surtout arabica"],["« Tỷ lệ Arabica nhiều. »","beaucoup d'arabica"],["« Chủ yếu là Arabica. »","surtout arabica"],["« Nhiều Arabica. »","beaucoup d'arabica"],["« Robusta và Arabica. »","robusta et arabica"]];
function facts(x){ x=x||"";for(const [a,b] of TR)x=x.replace(a,b); if(/Hết hàng » partout/.test(x))x="Stock à confirmer, le site se contredit. Torréfié après la commande."; return x.split(/(?<=[.;!?])\s+(?=\S)/).map(s=>nd(s.replace(/[;.]+$/,"").replace(/[«»]\s?/g,m=>m))).filter(s=>s.length>8&&!DROP.test(s)) }
const add=[],seen=new Map(),log={dup:[],drop:[]};
// never in the guide: Donkey writes no name nor weight, republic.coffee serves injected spam pages
const DEAD=/^(Donkey Coffee|Vietnam Coffee Republic)/;
const oldByKey=new Set(OLD.map(c=>strip(c.roaster).slice(0,8)+"|"+strip(c.name).replace(/[^a-z0-9]/g,"")));
const urls=new Map();OLD.forEach(c=>c.links.forEach(l=>urls.set(l[1].replace(/\/$/,""),c.id)));
const files=readdirSync(OUT).filter(f=>f.endsWith(".json")).sort();
const updates=[];
for(const f of files){const a=JSON.parse(R(join(OUT,f),"utf8"));updates.push(...(a.updates||[]));
 for(const c of a.coffees){
  const roaster=CANON[c.roaster]||c.roaster,say=(k)=>log.drop.push(k+" | "+roaster+" | "+c.name);
  if(c.stock==="out"){say("out");continue}
  if(DEAD.test(roaster)){say("excluded house");continue}
  if(/gros, 3 kg/.test(c.name)){say("wholesale");continue}
  const proof=c.whole_bean_proof||"",weak=/khuyến nghị|Khuyến nghị|Loại Hạt Xay|hạt xay|xay và đóng gói/.test(proof);
  let pr=(c.prices||[]).filter(p=>p.form!=="ground"&&p.vnd);
  if(pr.some(p=>p.form==="whole"))pr=pr.filter(p=>p.form==="whole");
  const m=new Map();pr.forEach(p=>{if(p.grams&&!m.has(p.grams))m.set(p.grams,Math.round(p.vnd))});
  let sizes=[...m].sort((a,b)=>a[0]-b[0]),price;
  if(sizes.length>2)sizes=sizes.filter(([g,v])=>{const o=sizes.filter(x=>x[0]!==g).map(x=>x[1]/x[0]);return v/g<5*Math.max(...o)});
  const flat=sizes.length>2&&new Set(sizes.map(s=>s[1])).size===1;
  const money=v=>String(v).replace(/\B(?=(\d{3})+$)/g," ")+" ₫";
  if(flat){price=money(sizes[0][1])+" affichés pour tous les poids, à vérifier";sizes=[]}
  else if(!sizes.length&&pr[0])price=money(pr[0].vnd)+", poids non écrit";
  if(!pr.length){say("no price");continue}
  const N=notes(c.notes_text),butter=/rang (có )?bơ|tẩm bơ|beurre, alcool|torréfié au beurre|margarine/i.test(c.name+(c.extra||""));
  if(!sizes.length&&!flat&&!N.length&&(!proof||weak)&&!c.process){say("no weight, no notes");continue}
  if(/From Cầu|Coffee Concept|^VNO/.test(roaster)&&/TVA/.test(c.extra||"")&&sizes.length){const b=sizes.slice().sort((a,b)=>Math.abs(a[0]-250)-Math.abs(b[0]-250));price=b.slice(0,3).map(([g,v])=>money(v)+" / "+(g>=1000?g/1000+" kg":g+" g")).join(", ")+", hors TVA"}
  if(/^(Blagu|illy|Lavazza|Caffè Carraro)$/.test(roaster)&&sizes.length&&/sieuthicafe/.test(c.url)){price=sizes.map(([g,v])=>money(v)+" / "+(g>=1000?g/1000+" kg":g+" g")).join(", ")+", hors TVA"}
  let name=title(c.name);for(const w of [roaster,roaster.replace(/ (Café|Coffee|Cafe|Legend|Roastery)$/,"")]){const q=name.toLowerCase().startsWith(w.toLowerCase()+" ")?name.slice(w.length+1):"";if(q.length>6||/^A\d$|^[AB]\d /.test(q)){name=cap(q);break}}
  const species=/\?/.test(c.species||"")?"":(c.species||""),url=(c.url||"").replace(/\/$/,"");
  const k=strip(roaster).slice(0,8)+"|"+strip(name).replace(/[^a-z0-9]/g,"");
  const lot=(c.name.match(/#0*(\d{3,5})/)||[])[1];
  const xk=roaster==="XLIII Coffee"?"x|"+(lot||strip(name).replace(/coffee|finca|farm|by .*|gesha|lot|100gr?|naturals?|washed|honey|anaerobic|[^a-z0-9]/g,"").slice(0,14))+(lot?"":"|"+(c.process||"").toLowerCase().replace(/[^a-z]/g,"").slice(0,6)):k;
  if(oldByKey.has(k)||urls.has(url)&&!/purio/i.test(roaster)&&!/soulcoffee|variant/.test(url)){log.dup.push("old: "+roaster+" | "+name+" ~ "+(urls.get(url)||k));continue}
  let was=seen.get(xk);if(was&&was.process!==proc(c.process)&&roaster==="Blue in Green")was=null;was=was||(!/soulcoffee|xliii/.test(url)&&seen.get(url));
  if(was){log.dup.push(roaster+" | "+name+" ~ "+was.name);if(url&&!was.links.some(l=>l[1]===c.url))was.links.push([/43factory/.test(url)?"43 Factory":"Site","" +c.url]);continue}
  // ---- roast, species, process, notes
  const ro=roast(c.roast_text),choice=/au choix|city \/|deux options|Light \(hand|light \(pour|và Medium|lựa chọn|deux torréf/i.test((c.roast_text||"")+(c.extra||"")),eq=t=>t.replace(/perou/g,"peru").replace(/colombie/g,"colombia").replace(/bresil/g,"brazil").replace(/indonesie/g,"indonesia").replace(/ethiopie/g,"ethiopia").replace(/equateur/g,"ecuador").replace(/\binde\b/g,"india").replace(/tanzanie/g,"tanzania").replace(/thailande/g,"thailand").replace(/malaisie/g,"malaysia").replace(/bolivie/g,"bolivia").replace(/papouasie/g,"papua").replace(/mexique/g,"mexico"),x=eq(strip([name,c.origin,c.variety,c.process].join(" "))),X=eq(strip(name+" "+(c.origin||"")));
  const mix=((c.extra||"").match(/\d+ % (?:de )?(?:arabica|robusta sẻ|robusta|liberica|excelsa|culi robusta|culi)(?: (?:Đà Lạt|Đắk Nông|Cầu Đất))?/g)||[]).slice(0,3);
  if(species==="blend"&&!mix.length)for(const q of name.matchAll(/(\d+) ?% (Arabica|Robusta|Liberica|Culi)/gi))mix.push(q[1]+" % "+q[2].toLowerCase());
  let P=proc(c.process);
  const vs=(c.variety||"").replace(/\(.*?\)/g,"").trim(),V=vs&&vs.length<26&&!/robusta|arabica|liberica|không|blend|và|:|\.\.|\d\/|ethiopia|kenya|vietnam/i.test(vs)&&!strip(name).includes(strip(vs))?nd(vs):"";
  if(species==="blend"&&mix.length>1)P=mix.join(", ")+(P?", "+P.toLowerCase():"");
  else if(V)P=P?P+", "+V:"Variété "+V;
  const africa=/kenya|rwanda|tanzan|uganda|burundi/.test(X),eth=/ethiopia|yirga|guji|sidam|hambel|shakis|gedeb|kochere|bench maji|limu/.test(X),
   abroad=/colombia|peru|panama|brazil|costa rica|guatemala|honduras|nicaragua|salvador|ecuador|mexico|bolivia|papua|indonesia|sumatra|java|india|ratnagiri|thailand|timor leste|laos|lao\b|malaysia|kinh|myanmar|cerro azul|jamaica|elida|kotowa|santuario|mama cata|finca|cauca|huila|cajamarca/.test(X)&&!/java lac duong/.test(X),
   gesha=/gesha|geisha|giesha/.test(x),co=/co-?ferment|infusion|infuse|whisk|barrel|brandy|chanh vang\)|pineapple honey|banana honey|honey banana|lychee|watermelon/.test(x),decaf=/decaf|de-caffeine/.test(x)||/Décaf/.test(P),
   ana=/anaerobic|macération|choc therm|froide|sel/i.test(P)||/cold ferment|triple ferment/.test(x),yeast=/levure|alcool de riz|kéfir/.test(P);
  const rob=species==="robusta",lib=species==="liberica"||species==="excelsa",bl=species==="blend"||(!species&&/blend|mix|thunder|no\.\d|success|s18|phoi tron/.test(strip(name))),mixRob=Math.max(0,...mix.filter(s=>/robusta|culi/.test(s)).map(s=>parseInt(s)))>=50||bl&&!mix.length&&/phin|robusta(?!.*arabica)(?<!arabica.*)|truyen thong|manh|strong/.test(strip(name));
  let kind=decaf?"decaf":co?"supernatural":lib?"excelsa":rob?(ana||yeast||/Winey/.test(P)?"fine-robusta":/oney/.test(P+name)?"robusta-honey":"robusta-classic"):bl?(mixRob?"blends-robusta":"blends")
   :gesha?"gesha":/tha-?1/.test(x)?"tha1":eth?"ethiopia":africa?"africa":ana?"anaerobic":yeast?"yeast":/Wet hulled|Mouss/.test(P)||/sumatra/.test(X)&&!P?"wet-hulled":/oney/.test(P)&&!/ et /.test(P)?"honey":/^Natural/i.test(P)&&!/ et /.test(P)?"natural":/lavé/i.test(P)?(abroad?"washed-latam":"washed-vn"):abroad?"washed-latam":species==="arabica"?"arabica-vn":"blends";
  // ---- taste, recipe, verdict, why
  const liked=N.filter(n=>LIKED.includes(n)),sharp=N.filter(n=>SHARP.includes(n)),harsh=N.includes("amertume franche")||N.includes("amer")&&!liked.length&&!N.includes("doux")&&!N.includes("finale sucrée");
  const per=sizes.length?sizes.slice().sort((a,b)=>Math.abs(a[0]-250)-Math.abs(b[0]-250))[0]:null,p100=per?per[1]/per[0]*100:0,min=sizes.length?sizes[0][0]:0;
  let rec,verdict="ok",why=[];
  if(butter){rec=[];verdict="avoid";why.push("Torréfié au beurre : tu ne l'aimes pas, et les grains gras encrassent le moulin")}
  else if(ro===4){rec=[];verdict="avoid";why.push("Torréfaction foncée, donc amère : l'inverse de ce que tu cherches")}
  else if(harsh&&(rob||bl||!species)){rec=[];verdict="avoid";why.push("La maison annonce elle-même une amertume franche")}
  else if(co){rec=ro!==null&&ro>=2?["tetsu-devil"]:["one-and-done"];verdict="risky";const w=[["lavender","la lavande"],["bay leaf","le laurier"],["lychee","le litchi"],["strawberry","la fraise"],["lime","le citron vert"],["chanh vang","le citron"],["whisk","le whisky"],["brandy","le brandy"],["banana","la banane"],["pineapple","l'ananas"]].find(q=>x.includes(q[0]));why.push("Arôme ajouté pendant la fermentation"+(w?", "+w[1]:"")+" : une curiosité qui peut sembler artificielle")}
  else if(lib){rec=ro===0||ro===1?["one-and-done"]:["brikka-classique","tetsu-devil"];verdict="risky";why.push("Goût de jacquier, à part : ton liberica a fait 6,8")}
  else if(decaf&&rob){rec=["brikka-classique"];why.push("Sans caféine, pour le soir")}
  else if(rob){rec=ro===0||ro===1&&!liked.length?["one-and-done"]:/fine-robusta/.test(kind)?["brikka-classique","tetsu-devil"]:["brikka-classique"];
   if(kind==="fine-robusta"){why.push(N.some(n=>/fruit|baies|fraise|passion|mangue|jacquier/.test(n))?"Un robusta fruité, loin de l'amertume habituelle":"Robusta fermenté, un style que tu n'as jamais goûté")}
   else if(liked.length)why.push(cap(liked.slice(0,2).join(" et "))+" en Brikka, avec du corps"); else why.push(kind==="robusta-honey"?"Robusta honey, plus doux qu'un robusta ordinaire":"Robusta simple : corps et caféine, peu de finesse")}
  else if(ro===0||(ro===null&&!choice&&(eth||africa||gesha))){rec=["one-and-done"];verdict=p100>250000||sharp.length>1?"risky":"ok";
   why.push(gesha?"Ton Gesha Jibabu a fait 7 à 8,5"+(p100>300000?", mais celui-ci coûte cher":""):sharp.length?cap(sharp.slice(0,2).join(" et "))+" : pour ta piste acidité, vif en bouche":liked.length?cap(liked.slice(0,2).join(" et "))+(ro===0?" malgré une torréfaction claire":" dans une origine plutôt vive"):ro===0?"Torréfaction claire : pour ta piste acidité":"")}
  else {rec=bl&&(ro===3||mixRob)?["brikka-classique"]:ro===1?(sharp.length&&!liked.length||eth||africa||gesha?["one-and-done","tetsu-devil"]:["tetsu-devil","one-and-done"]):ro===3?["brikka-classique"]:["tetsu-devil","brikka-classique"];
   if(gesha)why.push("Ton Gesha Jibabu a fait 7 à 8,5"+(p100>300000?", mais celui-ci coûte cher":""));
   else if(liked.length>1&&ro!==1)why.push(cap(liked.slice(0,2).join(" et "))+(ro===2?" en medium, comme tu aimes":", comme tu aimes"));
   else if(sharp.length)why.push(cap(sharp.slice(0,2).join(" et "))+" : plus vif que tes habitudes");
   else if(kind==="honey")why.push("Un honey, le style sucré que tu n'as pas encore goûté");
   else if(kind==="anaerobic")why.push("Fermentation sans oxygène : fruité, parfois vineux")}
  if(/cà phê chồn/i.test(c.name)&&verdict!=="avoid"){verdict="risky";rec=["tetsu-devil"];why=["Café de civette : cher pour la légende, et l'élevage en cage est fréquent"]}
  if(p100>400000&&verdict==="ok")verdict="risky";
  if(choice&&!butter)why.push("Torréfaction au choix, prends "+(eth||africa||gesha?"la plus claire":"Medium"));
  const fx=facts(c.extra).filter(s=>!mix.length||!/^\d+ % /.test(s));
  if(/Fiche presque vide/.test(c.extra||""))fx.push("Fiche presque vide, demande le détail avant");
  if(/attendre 4 semaines/.test(c.extra||""))fx.push("À boire au moins 4 semaines après torréfaction");
  if(weak)fx.unshift("Grains entiers à faire confirmer");
  let W1=why.filter(Boolean);let len=W1.join(". ").length;
  for(const s of fx){if(W1.length<3&&len+s.length<190){W1.push(cap(s));len+=s.length}}
  if(min>=1000)W1.push("Vendu par "+(min/1000)+" kg au minimum");else if(min>=454)W1.push("Vendu par "+min+" g au minimum");
  else if(min&&min<=100&&sizes.length>1&&verdict!=="avoid"&&(verdict==="risky"||p100>120000))W1.push(min+" g suffisent pour goûter");
  if(!sizes.length&&!flat)W1.push("Poids à demander");
  const beans=!proof||weak?"ask":/xay|option|Mức|Bột|chọn|\/|-/.test(proof)&&!/NGUYÊN HẠT\b.*SẢN PHẨM/.test(proof)?"choose":"yes";
  let id=(PRE[roaster]||slug(roaster).split("-").slice(0,/^(ca|cao|la|le|the|son|mountain|blue|fine|from|sai|nam|tam|hello|phuc|me|king|1864)-/.test(slug(roaster)+"-")?2:1).join("-"))+"-"+slug(name.replace(new RegExp("^"+roaster.split(" ")[0]+" ","i"),"")).slice(0,42).replace(/-$/,"");
  while(add.some(e=>e.id===id)||OLD.some(e=>e.id===id))id+="-b";
  const links=[[/shopee/.test(url)?"Shopee":/43factory/.test(url)?"43 Factory":"Site",c.url]];if(c.shopee_url)links.push(["Shopee",c.shopee_url]);
  const e={id,kind,name,roaster,species,origin:origin(c.origin),process:P,roast:ro,notes:cap(N.join(", ")),sizes,price,read:c.read_on||TODAY,added:TODAY,links,beans,recipes:rec,verdict,why:W1.map(s=>s.trim()).filter(Boolean).map(s=>/[.!?]$/.test(s)?s:s+".").join(" ")};
  if(c.stock==="in")e.stock="in"; if(c.roaster.startsWith("43 F"))Object.assign(e,{delivery:"2 à 3 jours ouvrés, depuis Đà Nẵng"});
  if(/7[\u2013-]15 ngày/.test(c.delivery_text||"")&&/Roastology/.test(roaster))e.delivery="Sur commande, 7 à 15 jours";
  e._p100=p100;e._src=f[0];
  add.push(e);seen.set(xk,e);if(url)seen.set(url,e);
 }}
// ---- the coffees already in the list that an agent read again
const patch={},known=new Map(OLD.map(c=>[c.id,c]));
for(const u of updates){const o=known.get(u.id);if(!o){log.drop.push("update of an unknown id | "+u.id);continue}
 const p=patch[u.id]={},m=new Map(),at=u.url||((u.note||"").match(/Lu sur (https:\/\/[^\s,;)]+)/)||[])[1];if(at&&!o.links.some(l=>l[1]===at))p.links=[["Site",at],...o.links].slice(0,3);
 ;(u.prices||[]).filter(q=>q.form!=="ground"&&q.grams).forEach(q=>{if(!m.has(q.grams))m.set(q.grams,Math.round(q.vnd))});
 const sizes=[...m].sort((a,b)=>a[0]-b[0]);if(sizes.length){p.sizes=sizes;p.price=null}
 if(u.page==="ok"||sizes.length)p.read=TODAY;
 if(u.stock==="in"){p.stock="in";p.out=null} if(u.stock==="out"||u.page==="gone"){p.out=true;p.stock=null}
 if(u.whole_bean_proof&&!["yes","choose"].includes(o.beans))p.beans="yes";
 const ro=roast(u.roast_text);if(o.roast===null&&ro!==null)p.roast=ro;
 if(!o.notes&&u.notes_text){const n=notes(u.notes_text).join(", ");if(n)p.notes=cap(n)}
 if(!Object.keys(p).length)delete patch[u.id]}
W(join(DIR,"new.json"),JSON.stringify({add,patch,log},null,1));
const cnt=k=>{const m={};add.forEach(e=>m[e[k]]=(m[e[k]]||0)+1);return Object.entries(m).sort((a,b)=>b[1]-a[1]).map(e=>e.join(":")).join(" | ")};
console.log(add.length,"new;",log.dup.length,"dup;",log.drop.length,"dropped");for(const k of ["kind","verdict","beans","roast","roaster"])console.log(k,"=>",cnt(k));
console.log(log.dup.join("\n"));console.log(log.drop.filter(s=>!/^out/.test(s)).join("\n"));
