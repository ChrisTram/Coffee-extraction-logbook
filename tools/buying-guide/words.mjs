// Vietnamese and English tasting words -> French, longest and most precise first.
// Only what is written on the sheet comes out: a word not found gives nothing.
const D=`không chua|hầu như không chua|no acidity=>sans acidité
rất ít chua|ít chua|độ chua thấp|chua thấp=>peu acide
rất ít đắng|ít đắng|đắng ít=>peu amer
không đắng gắt|không quá gắt|không gắt|không quá chua|không chát|không khét|không quá nổi bật=>
đắng gắt|đắng hơi gắt|vị đắng gắt|đắng rõ|đắng đậm|đắng đầm|đậm đắng|đắng mạnh|vị rất đậm|gu đắng đậm=>amertume franche
đắng nhẹ|đắng dịu|đắng êm|đắng thanh|hơi đắng|đắng vừa|slight bitter|bittersweet=>amertume douce
bitter|bitterness|đắng=>amer
chua thanh|chua nhẹ|hơi chua|chua dịu|chua vừa|chua rất nhẹ|soft acidity|mild acidity|delicate acidity=>acidité douce
chua sáng|bright acidity|bright citrus|vị chua nổi trội|citrus sáng|chua trái cây|complex acidity=>acidité vive
táo malic|acid malic=>acide malique
black currant leaf=>feuille de cassis
milk choco|milk chocolate|chocolate milk|chocolate sữa|socola sữa|sô cô la sữa|sôcôla sữa|sữa socola=>chocolat au lait
white chocolate|chocolate trắng|sô cô la trắng|so cô la trắng=>chocolat blanc
dark choco|dark chocolate|dark-chocolate|socola đen|sô cô la đen|sô-cô-la đen|sô-cô-la đậm|chocolate đen|sôcôla đen|dark cacao|chocolate đậm|chocolate đậm đà|đen chocolate=>chocolat noir
cacao nibs|cacao nib|cocoa nib|cocoa nibs=>éclats de cacao
cacao|ca cao|cocoa=>cacao
brownie=>brownie
chocolate|choco|socola|sô cô la|sô-cô-la|sôcôla|chocola=>chocolat
salted caramel|caramel salted=>caramel salé
butterscotch|butterscorch|kẹo bơ|kẹo bơ cứng|toffee=>caramel au beurre
caramel|caramen=>caramel
brown sugar|đường nâu=>sucre brun
đường đen|black sugar=>sucre noir
burn sugar=>sucre brûlé
molasses|mật mía|mật đường|đường mật|đường mật mía=>mélasse
sugar cane|mía lau|đường mía|cane sugar|mía=>canne à sucre
maple syrup|maple|siro lá phong|syrup lá phong|lá phong=>sirop d'érable
honeyed|honey sweet|mật ong|honey=>miel
vanilla|vani|vanila|va ni=>vanille
nougat=>nougat
marshmallow=>guimauve
malt|mạch nha|matl=>malt
biscuit|cracker|bánh quy|chocolate cookie|cookie=>biscuit
bánh mì=>pain
yến mạch=>avoine
yogurt|sữa chua=>yaourt
lactic=>lactique
sữa hạt|nut milky=>lait de noisette
milk tea=>thé au lait
earl grey=>Earl Grey
black tea|trà đen|hồng trà|red tea|trà đỏ=>thé noir
green tea|trà xanh=>thé vert
bạch trà|white tea=>thé blanc
trà bưởi=>thé au pamplemousse
trà hoa cúc|chrysanthemum tea|chamomile|hoa cúc la mã|hoa cúc=>camomille
trà hibiscus|hibiscus|hibicus|hoa bụp giấm|roselle|hoa atiso|artichokes=>hibiscus
tea-like|like-tea|like tea|tea like|hậu trà|the mát như trà|tea|trà=>thé
hoa nhài|jasmine|jasmin|jasmaine=>jasmin
hoa sứ=>frangipanier
dành dành|gardenia=>gardénia
lavender|oải hương=>lavande
hoa hồng|rose=>rose
hoa cam|orange blossom=>fleur d'oranger
coffee blossom|hoa cà phê=>fleur de caféier
elder flower|elderflower=>fleur de sureau
grapefruit flower=>fleur de pamplemousse
white floral|white florals|white flower|hoa trắng=>fleurs blanches
floral|flowery|hoa|florals|flower=>floral
passion fruit|chanh dây|chanh leo=>fruit de la passion
pineapple|pine apple|dứa=>ananas
dried mango=>mangue séchée
mango|xoài=>mangue
lychee|vải=>litchi
dried longan|nhãn khô=>longane séché
longan|nhãn=>longane
jackfruit|mít chín|mít=>jacquier
pink guava|ổi hồng|guava|ổi=>goyave
starfruit|star fruit|khế=>carambole
dried banana|chuối khô|chuối sấy=>banane séchée
banana|chuối=>banane
mangosteen|măng cụt=>mangoustan
papaya|đu đủ=>papaye
kiwi=>kiwi
sapodilla=>sapotille
coconut|sữa dừa|dừa=>coco
persimmon|perimmon|hồng giòn=>kaki
cantaloupe|rock melon|dưa lưới|green melon|honeydew|dưa vàng|melon|mướp mật=>melon
watermelon|dưa hấu|dưa hấu đỏ=>pastèque
tropical dried fruit|dried tropical fruit|trái cây khô nhiệt đới|trái cây nhiệt đới khô=>fruits tropicaux séchés
tropical fruit|tropical fruits|trái cây nhiệt đới|hoa quả nhiệt đới|tropical|nhiệt đới=>fruits tropicaux
stone fruit|stonefruit|trái cây họ hạch|trái cây hạch|quả hạch=>fruits à noyau
dried fruit|dry fruits|dry fruit|trái cây khô|trái cây sấy|hoa quả sấy khô|quả khô|hoa quả khô=>fruits secs
blackcurrant|black currant|black curant|lý chua đen=>cassis
lý chua đỏ|red currant=>groseille
blackberry|blacknerry|dâu đen=>mûre
blueberry|bluberry|việt quất=>myrtille
raspberry|raspberries|mâm xôi=>framboise
strawberry|strawwberry|dâu tây|dâu=>fraise
cranberry=>canneberge
dried cherry=>cerise séchée
cherry|sơ ri|sơ ri chín=>cerise
berries|berry|quả mọng|mixed berry=>baies
white peach|đào trắng=>pêche blanche
peach|đào=>pêche
apricot|apricots|quả mơ|mơ muối|mơ=>abricot
prune|mận khô=>pruneau
plum|mận=>prune
golden plum|mận vàng=>mirabelle
pear|lê=>poire
green apple|táo xanh=>pomme verte
red apple|táo đỏ=>pomme rouge
jujube|táo tàu|dried jujube date=>jujube
apple|táo=>pomme
raisin|nho khô=>raisin sec
green grape=>raisin blanc
purple grape|nho đen|nho tím=>raisin noir
grape|grapes|nho=>raisin
grapefruit|grape fruit|bưởi trắng|bưởi|pomelo=>pamplemousse
bergamot|cam bergamot|chanh bergamot=>bergamote
yuzu=>yuzu
kumquat=>kumquat
mandarin|quýt=>mandarine
blood orange|cam đỏ=>orange sanguine
orange peel|vỏ cam|candied organge|hương vỏ cam rừng=>écorce d'orange
lemon peel|lemon pee|vỏ chanh|citrus zest=>zeste de citron
lime=>citron vert
lemongrass|sả chanh|sả=>citronnelle
lemon|chanh vàng|chanh tươi|chanh=>citron
citrus fruit|citrus|cam chanh|cam quýt|họ cam=>agrumes
orange|cam ngọt|cam vàng|cam=>orange
fruity|trái cây|hoa quả|fruit|hoa trái|trái chín|quả chín=>fruité
roasted peanuts|peanut butter|đậu phộng|peanut=>cacahuète
hazelnut|hazelnuts|hạt phỉ|quả phỉ=>noisette
macadamia=>macadamia
almond|hạnh nhân=>amande
walnut|óc chó=>noix
hạt dẻ|chesnut|chestnut=>châtaigne
nutty|nuts|nut|hạt rang|hạt béo|hạt nướng|các loại hạt|vị hạt=>fruits à coque
cinnamon|quế=>cannelle
cardamom|bạch đậu khấu=>cardamome
ginger|gừng=>gingembre
black pepper|tiêu đen=>poivre noir
bellpepper|ớt xanh|bell pepper=>poivron
thì là=>aneth
coriander=>coriandre
gia vị|spice|spices|spicy|cay nồng|cay nhẹ|gia vị cay|cay=>épices
spearmint|mint|bạc hà=>menthe
húng quế|basil=>basilic
hương thảo|rosemary=>romarin
eucalyptus=>eucalyptus
stevia|cỏ ngọt=>stevia
licorice|liquorice|cam thảo|glycyrrhiza glabra=>réglisse
nhân sâm|ginseng|sâm dây|sâm đất=>ginseng
sarsi leaf|lá xá xị=>salsepareille
herbal|herbs|herb|thảo mộc|thảo dược|hoa cỏ=>herbes
gỗ tuyết tùng|cedar=>cèdre
gỗ đàn hương=>santal
gỗ sồi=>chêne
gỗ quý|wood=>bois
thuốc lá|tobacco=>tabac
da khô|leather=>cuir
shitake mushroom=>champignon
cà chua chín=>tomate mûre
sweet potato=>patate douce
glutinous rice|gạo nếp=>riz gluant
umami=>umami
smoky|smoke|khói=>fumé
earthy|vị đất|đất dễ chịu=>terreux
whisky|whiskey|wishky=>whisky
rượu bourbon=>bourbon
bailey=>Baileys
brandy|cognac=>cognac
champagne=>champagne
red wine|rượu vang đỏ|vang đỏ=>vin rouge
winey|wine|rượu vang|rượi vang|vang=>vineux
rượu cam=>liqueur d'orange
rượu=>alcool
cola=>cola
butter|bơ|béo bơ|bơ béo=>beurre
creamy|kem béo|béo mịn|béo ngậy|ngậy=>crémeux
syrupy|syrup body|syrup|si rô=>sirupeux
velvety|velvet|silky=>velouté
đậm vừa|vị đậm vừa phải|đậm vừa phải=>moyennement corsé
đậm|mạnh mẽ|mạnh|full body|body dày|thể chất dày|thân dày|body mạnh|vị dày|đậm đà|rich=>corsé
balanced|balance|cân bằng=>équilibré
smooth|êm dịu|mượt mà|êm mượt|êm ái=>doux
juicy|mọng nước=>juteux
hậu ngọt|hậu vị ngọt|ngọt hậu|sweet aftertaste|sweet ending|dư vị ngọt|ngọt dài|sweet finish=>finale sucrée`;
const esc=s=>s.replace(/[.*+?^$()[\]{}\\]/g,"\\$&");
const pairs=[];
for(const l of D.split("\n")){const [a,b]=l.split("=>");for(const t of a.split("|"))pairs.push([t.normalize("NFC"),b])}
pairs.sort((a,b)=>b[0].length-a[0].length);
const map=new Map(pairs);
const re=new RegExp("(?<!\\p{L})(?:"+pairs.map(p=>esc(p[0])).join("|")+")(?!\\p{L})","gu");
const general=new Set(["fruité","floral","équilibré","corsé","doux","finale sucrée","amer","acidité douce","amertume douce","thé","agrumes","baies"]);
const over={"chocolat":["chocolat noir","chocolat au lait","chocolat blanc"],"cacao":["éclats de cacao"],"caramel":["caramel salé","caramel au beurre"],"thé":["thé noir","thé vert","thé blanc","Earl Grey","camomille","thé au pamplemousse"],"floral":["jasmin","fleurs blanches","rose","gardénia","frangipanier","fleur d'oranger","lavande","fleur de caféier"],"citron":["zeste de citron"],"orange":["écorce d'orange","orange sanguine"],"pomme":["pomme rouge","pomme verte"],"pêche":["pêche blanche"],"raisin":["raisin sec","raisin noir","raisin blanc"],"amer":["amertume franche","amertume douce"],"fruits tropicaux":["fruits tropicaux séchés"],"fruité":["fruits secs","fruits tropicaux","baies","agrumes","fruits à noyau"],"alcool":["whisky","bourbon","cognac","vineux"]};
export function notes(txt,max=7){
 const t=(txt||"").normalize("NFC").toLowerCase().replace(/sô, cô, la/g,"sô cô la");
 let out=[];for(const m of t.matchAll(re)){const f=map.get(m[0]);if(f&&!out.includes(f))out.push(f)}
 out=out.filter(f=>!(over[f]||[]).some(x=>out.includes(x)));
 if(out.length>max){const g=out.filter(f=>!general.has(f));out=(g.length>=max?g:out.filter(f=>g.includes(f)||general.has(f))).slice(0,max)}
 return out;
}
export function roast(r){
 const t=(r||"").normalize("NFC").toLowerCase();if(!t.trim())return null;
 const dots=(t.match(/⚫/g)||[]).length;if(dots)return dots>=5?4:dots-1;
 if(/au choix|city|tùy|có nhiều mức|lựa chọn|deux |theo yêu cầu|pha phin rang|j style|specialty phin/.test(t))return null;
 const has=x=>x.test(t);
 const md=/medium[\s-]*(to )?dark|dark medium|medium-dark|vừa[\s-]*đậm|vừa - đậm|vừa tới đậm|vừa đến đậm|đậm vừa đủ|medium - dark|balanced dark/,ml=/light[\s-]*medium|medium[\s-]*light|mediumlight|light ?\+|light \+|nhạt[\s-]*vừa|nhạt - vừa|nhạt \u2013 vừa|omni|sáng vừa|short medium|medium - light|light & medium/;
 if(has(/không dite|non dite|espresso nhẹ|to full|mẻ đầu|và arabica rang|robusta rang/))return null;
 if(has(/^(rang )?(light|nhẹ|nhạt)( roast)? ?(to|tới|đến|\u2013|-) ?(rang )?(medium|vừa)( roast)?$/)&&!has(/light roast \u2013 medium roast/))return 1;
 if(has(/^medium light \(espresso\)$/))return 1;
 if(has(/^light ?[|/]/)||has(/hand brew\) \//))return null;
 if(has(/^nhẹ, hạt|^sáng màu,/))return 0;
 if(has(/^trung bình$/))return 2;
 const l=/light|nhạt|sáng|nhẹ/,m=/medium|vừa/,d=/dark|đậm/;
 if(has(md)&&!has(l))return 3;
 if(has(/medium roast/)&&has(/đậm vừa/))return 2;
 if(has(/đậm vừa/)&&!has(/medium/))return 3;
 if(has(/&|\/| và |hoặc|,/)&&has(l)&&(has(m)||has(d))&&!has(ml))return null;
 if(has(/light \(|light \u2013 medium roast|light roast \u2013 medium/)&&has(m))return null;
 if(has(l)&&has(d))return null;
 if(has(/extremely|super light/))return 0;
 if(has(ml))return 1;
 if(has(m)&&has(d))return has(/gu vừa/)?2:null;
 if(has(l))return 0; if(has(m))return 2; if(has(d))return 4;
 return null;
}
export function process(p){
 const t=(p||"").normalize("NFC").toLowerCase().replace("anaearobic natura","anaerobic natural").replace(/men tự nhiên|nắng tự nhiên|nhầy tự nhiên/g,"").replace(/không cần lên men/,"");if(!t.trim())return "";
 const h=x=>x.test(t),o=[];
 const an=h(/anaerobic|yếm khí|anoxic|anearobic|anaero/)&&!h(/aerobic(?<!anaerobic)$/);
 const dry=/natural|chế biến khô|sơ chế khô|chế biến chế khô|tự nhiên|phơi khô|\(khô\)|^khô|khô \(|\| ?khô|khô \+|nguyên quả|fruit dried/,wet=/wash|ướt|wet/,hon=/honey|mật ong/;
 if(h(/decaf|khử/))o.push(h(/sugarcane|sugar cane/)?"Décaféiné à la canne à sucre":h(/methylene/)?"Décaféiné au chlorure de méthylène":"Décaféiné");
 if(h(/^(multiple|blend)$/))return "";if(h(/monsoon/))return "Moussonné";if(h(/submerged/))return "Fermentation immergée";if(h(/semi/))return "Semi-lavé";if(/criolic|hybrid washed|wave washed|hydro honey|culture nat/.test(t))return p.replace(/™/g,"").trim();
 if(h(/giling|wet.?hull/))o.push("Wet hulled");
 if(h(/coferment|co-ferment|mosto co|infusion/)){const w=[["lavender","à la lavande"],["bay leaf","au laurier"],["lime","au citron vert"],["strawberry","à la fraise"]].find(x=>t.includes(x[0]));o.push((h(/infusion/)?"Infusé ":"Co-fermenté ")+(w?w[1]:""))}
 if(h(/thermal shock/))o.push("Choc thermique");
 if(h(/carbonic|ngâm carbon/))o.push("Macération carbonique");
 if(h(/salt ferment/))o.push("Fermenté au sel");
 if(h(/whisk/))o.push("Vieilli au whisky");
 if(h(/kefir/))o.push("Natural au kéfir");
 if(h(/rượu cần|cần.wine|can wine/))o.push("Natural fermenté à l'alcool de riz");
 else if(h(/yeast|men trái cây|men rượu|con men|chủng men chọn lọc/)&&!h(/không bổ sung/))o.push((an?"Anaerobic ":"")+(h(wet)?"lavé":h(dry)?"natural":"")+" à la levure");
 else if(h(/cold ferment/))o.push("Natural à fermentation froide");
 else if(h(/winey/))o.push(h(hon)?"Winey honey":"Winey natural");
 const col=(t.match(/(black|red|yellow|white|pink) honey/)||[])[1]||(h(/đỏ/)&&h(hon)?"red":"");
 const base=[];
 if(!o.some(x=>/natural|lavé|Winey|kéfir|Wet/i.test(x))){
  if(h(hon))base.push(col?col+" honey":"honey"); if(h(dry))base.push("natural"); if(h(wet))base.push(h(/double wash/)?"double lavé":"lavé");
 }
 let b=base.join(base.length===3?", ":" et ").replace(/, ([^,]*)$/," et $1");
 if(an&&!o.some(x=>/Anaerobic/.test(x)))b=("anaerobic "+b).trim();
 if(b)o.push(b); if(!o.length&&h(/lên men/))o.push("Fermenté");
 let s=o.map(x=>x.trim()).join(", ").replace(/  +/g," ").trim(); if(!s&&p.length<32&&/^[\x20-\x7e™]+$/.test(p))s=p;
 return s?s[0].toUpperCase()+s.slice(1):"";
}
