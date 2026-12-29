/* THE TAGS OF THE COFFEES TO BUY (v10.17): what « Cafés à acheter »
 * (js/ui-market.js) filters on, read in the entries of js/buy-*.js.
 *
 * No DOM here. Nothing is guessed: a tag comes from what the entry says (its
 * species, origin, process, notes, or a country written in its name), and
 * what the page did not say goes under « none », « Non écrit ».
 *
 * A coffee may carry several tags of one group (a blend of two origins, a
 * honey and a washed). Within a group the chosen tags add up, between groups
 * they all have to hold. */
"use strict";

const buyPlain = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/đ/g, "d").replace(/[’`]/g, "'");

// The countries, by their name or by a region written alone on the sheets.
const BUY_COUNTRIES = [
  ["vietnam", "Vietnam", /viet ?nam|tay nguyen|\bvn\b/],
  ["ethiopia", "Éthiopie", /ethiopi|yirg|\bguji\b|sidam|bench ?maji|jimma|djimmah|\blimu\b|harr?ar|\bgedeb\b|kochere|\barsi\b|bensa|\bgera\b|\bkaffa\b|hambell?a/],
  ["kenya", "Kenya", /kenya|nyeri|kiambu|kirinyaga|murang|embu\b/],
  ["colombia", "Colombie", /colombi|huila|\bcauca\b|tolima|narino|quindio|antioquia|risaralda|pitalito/],
  ["brazil", "Brésil", /bresil|brazil|cerrado|\bminas\b|mogiana|\bsantos\b|alta mogiana/],
  ["guatemala", "Guatemala", /guatemala|huehue|\bantigua\b/],
  ["costa-rica", "Costa Rica", /costa rica|tarrazu/],
  ["panama", "Panama", /panama|boquete|chiriqui/],
  ["honduras", "Honduras", /honduras|marcala/],
  ["peru", "Pérou", /\bperou\b|\bperu\b|cajamarca/],
  ["salvador", "Salvador", /salvador\b/],
  ["nicaragua", "Nicaragua", /nicaragua|matagalpa/],
  ["mexico", "Mexique", /mexi(que|co)|chiapas/],
  ["ecuador", "Équateur", /equateur|ecuador/],
  ["bolivia", "Bolivie", /bolivi/],
  ["jamaica", "Jamaïque", /jamai/],
  ["rwanda", "Rwanda", /rwanda/],
  ["burundi", "Burundi", /burundi|kayanza/],
  ["tanzania", "Tanzanie", /tanzani|kilimanjaro/],
  ["uganda", "Ouganda", /ouganda|uganda/],
  ["congo", "Congo", /congo\b|\bkivu\b/],
  ["yemen", "Yémen", /yemen/],
  ["indonesia", "Indonésie", /indonesi|sumatra|\bgayo\b|mandheling|\bjava\b|\bbali\b|sulawesi|toraja|\baceh\b/],
  ["india", "Inde", /\binde\b|\bindia\b|malabar|monsoon|moussonn|karnataka|ratnagiri/],
  ["png", "Papouasie", /papouasie|papua|\bpng\b/],
  ["laos", "Laos", /\blaos?\b|bolaven/],
  ["thailand", "Thaïlande", /thailand/],
  ["china", "Chine", /\bchine\b|\bchina\b|yunnan|\bvan nam\b/],
  ["philippines", "Philippines", /philippin/],
  ["malaysia", "Malaisie", /malais|malaysia/],
  ["timor", "Timor", /(?<!ca)timor/],
  ["south-africa", "Afrique du Sud", /afrique du sud|south africa/],
  ["hawaii", "Hawaï", /hawai|\bkona\b/],
];
// The regions of Vietnam, shown once Vietnam is chosen.
const BUY_REGIONS = [
  ["lam-dong", "Lâm Đồng, Cầu Đất, Đà Lạt", /cau dat|da ?lat|dalat|lam dong|lam ha|bao loc|di linh|lac duong|lang ?biang|nui min|nam ban|don duong|dam rong|duc trong|b'?lao\b|bao lam|xuan tho|tram hanh|\bta nung|dung k|\bda sar\b/],
  ["dak-lak", "Đắk Lắk, Buôn Ma Thuột", /da[kc]c? ?la[kc]|buon ma|buon me|\bbmt\b|krong ?nang|krong pac|cu m.?gar|ea tan|ea h.?leo|ea kiet|cu kuin/],
  ["gia-lai", "Gia Lai, Pleiku", /gia lai|pleiku|chu prong|da[kc] doa|chu se|ia grai|mang yang/],
  ["kon-tum", "Kon Tum, Măng Đen", /kon ?tum|mang den|da[kc] ha\b|ngoc linh/],
  ["dak-nong", "Đắk Nông", /da[kc] nong|tuy duc|da[kc] ?mil|gia nghia|da[kc] song|da[kc] r.?lap/],
  ["quang-tri", "Quảng Trị, Khe Sanh", /quang tri|khe sanh|huong phung|huong hoa/],
  ["son-la", "Sơn La", /son la|chieng|moc chau|mai son/],
  ["north", "Điện Biên, Nghệ An, Nord", /dien bien|muong ang|nghe an|lao cai|sa ?pa\b|bac kan/],
];
const BUY_TASTES = [
  ["chocolate", "Chocolat", /chocolat|cacao/],
  ["caramel", "Caramel, miel", /caramel|miel|melasse|toffee|sirop|vanille|sucre (brun|roux|noir|de canne)|cassonade|praline/],
  ["nuts", "Noix, grillé", /\bnoix|noisette|amande|cacahuete|cajou|macadamia|pecan|grille|cereale|malt|pain/],
  ["red", "Fruits rouges", /fraise|framboise|cerise|myrtille|\bbaies?\b|\bmures?\b|groseille|raisin|cassis|fruits? rouge|grenade|cranberr|canneberge/],
  ["stone", "Pêche, pomme, prune", /\bpeches?\b|abricot|pomme|poire|nectarine|\bprunes?\b|pruneau/],
  ["citrus", "Agrumes", /agrume|citron|\boranges?\b|pamplemousse|mandarine|bergamote|kumquat|\blime\b|yuzu/],
  ["tropical", "Fruits tropicaux", /mangue|ananas|passion|tropica|litchi|jacquier|papaye|goyave|banane|durian|longane|\bcoco\b|melon|corossol|tamarin/],
  ["floral", "Floral, thé", /fleur|floral|jasmin|\brose\b|\bthe\b|hibiscus|lavande|camomille/],
  ["wine", "Vin, alcool", /\bvin\b|\bvins\b|rhum|whisky|alcool|liqueur|cognac|vineux|winey|brandy|ferment/],
  ["spice", "Épices, bois", /epice|cannelle|poivre|tabac|\bbois\b|terreux|\bterre\b|herbe|cedre|girofle|fume/],
];
const BUY_NONE = ["none", "Non écrit"];
const BUY_PRICES = [["60", "Moins de 60 000 ₫", 0, 60000], ["100", "60 000 à 100 000 ₫", 60000, 100000], ["150", "100 000 à 150 000 ₫", 100000, 150000],
  ["250", "150 000 à 250 000 ₫", 150000, 250000], ["more", "250 000 ₫ et plus", 250000, Infinity]];

/* The groups, in the order of the screen, a menu each. `needs`: shown once
   that tag is chosen. `all`: always in sight, and each chosen tag must hold. */
const BUY_FACETS = [
  { id: "type", label: "Type", options: [["arabica", "Arabica"], ["robusta", "Robusta"], ["blend", "Assemblage"], ["liberica", "Liberica, excelsa"], BUY_NONE] },
  { id: "caffeine", label: "Caféine", options: [["decaf", "Décaféiné"], ["half", "À moitié décaféiné"], ["full", "Avec caféine"]] },
  { id: "process", label: "Procédé", options: [["washed", "Lavé"], ["natural", "Natural"], ["honey", "Honey"], ["fermented", "Anaerobic, fermenté"],
    ["semi", "Semi-lavé"], ["wet-hulled", "Wet hulled, moussonné"], BUY_NONE] },
  { id: "origin", label: "Origine", options: BUY_COUNTRIES.map(x => x.slice(0, 2)).concat([["none", "Non écrite"]]) },
  { id: "region", label: "Région", needs: ["origin", "vietnam"], options: BUY_REGIONS.map(x => x.slice(0, 2)) },
  { id: "taste", label: "Goût", options: BUY_TASTES.map(x => x.slice(0, 2)) },
  { id: "roast", label: "Torréfaction", options: ROAST_LEVELS.map((x, i) => [String(i), x]).concat([["none", "Non écrite"]]) },
  { id: "price", label: "Prix aux 100 g", options: BUY_PRICES.map(x => x.slice(0, 2)) },
  { id: "extra", label: "Pratique", options: [["pick", "Mon choix"], ["award", "Café primé"], ["laureate", "Maison primée"], ["stock", "En stock"], ["beans", "Grains confirmés"], ["shopee", "Sur Shopee"], ["site", "Sur un site"], ["small", "100 g ou moins"], ["gesha", "Gesha"]], all: true },
];

const matches = (table, text) => table.filter(x => x[2].test(text)).map(x => x[0]);
const buyHasLink = (c, shopee) => c.links.some(l => /(^|\.)shopee\.vn$/.test(l[1].split("/")[2] || "") === shopee);

const buyFacetMemo = new Map();
// { type: [...], caffeine: [...], ... }: the tags of one coffee, worked out once.
function buyFacets(c) {
  if (buyFacetMemo.has(c)) return buyFacetMemo.get(c);
  const process = buyPlain(c.process), origin = buyPlain(c.origin);
  const f = {};
  const species = { arabica: "arabica", robusta: "robusta", blend: "blend", liberica: "liberica", excelsa: "liberica" }[c.species];
  f.type = [species || "none"];
  f.caffeine = [c.kind !== "decaf" ? "full" : /moitie|half|partie/.test(process + " " + buyPlain(c.name)) ? "half" : "decaf"];
  // « Semi-lavé » is not washed.
  const semi = /semi.?(lave|wash)/.test(process), rest = process.replace(/semi.?(lave|wash)\S*/g, "");
  f.process = [[/\blav|wash/, "washed"], [/natur/, "natural"], [/honey/, "honey"],
    [/anaero|anoxi|mosto|ferment|levure|alcool|carboni|fut\b|futs\b|winey|supernatural|infus|co-?ferment/, "fermented"], [/wet.?hull|giling|moussonn|monsoon/, "wet-hulled"]]
    .filter(([re]) => re.test(rest)).map(x => x[1]);
  if (semi) f.process.push("semi");
  if (!f.process.length) f.process = ["none"];
  const where = origin + " | " + buyPlain(c.name);
  f.region = matches(BUY_REGIONS, where);
  f.origin = matches(BUY_COUNTRIES, where);
  if (f.region.length && !f.origin.includes("vietnam")) f.origin.unshift("vietnam");
  if (!f.origin.length && (c.kind === "washed-vn" || c.kind === "arabica-vn")) f.origin = ["vietnam"];
  if (!f.origin.length) f.origin = ["none"];
  f.taste = matches(BUY_TASTES, buyPlain(c.notes));
  f.roast = [c.roast === null || c.roast === undefined ? "none" : String(c.roast)];
  const per100 = buyPer100(c);
  f.price = per100 ? [BUY_PRICES.find(p => per100 < p[3])[0]] : [];
  f.extra = [c.verdict === "pick" && "pick", buyAwards(c).length && "award", buyHouseAwards(c.roaster).length && "laureate", c.stock === "in" && !c.out && "stock", (c.beans === "yes" || c.beans === "choose") && "beans",
    buyHasLink(c, true) && "shopee", buyHasLink(c, false) && "site", (c.sizes || []).some(s => s[0] <= 100) && "small",
    (c.kind === "gesha" || /gei?sha/.test(process + " " + buyPlain(c.name))) && "gesha"].filter(Boolean);
  buyFacetMemo.set(c, f);
  return f;
}

/* Does a coffee hold every chosen group? `chosen`: { groupId: Set of tags }.
   `skip` leaves one group out, to count its own tags. The group « Pratique »
   (`all`) asks for each of its tags, the others for one of them. */
function buyFacetsHold(c, chosen, skip) {
  const f = buyFacets(c);
  return BUY_FACETS.every(g => {
    const want = chosen[g.id];
    if (!want || !want.size || g.id === skip) return true;
    return g.all ? [...want].every(t => f[g.id].includes(t)) : f[g.id].some(t => want.has(t));
  });
}

/* The houses of a list: { name, coffees, from }, in the order of the
   alphabet, `from` being the lowest price per 100 g. */
function buyHouses(list) {
  const map = new Map();
  list.forEach(c => { if (!map.has(c.roaster)) map.set(c.roaster, []); map.get(c.roaster).push(c); });
  return [...map].map(([name, coffees]) => {
    const prices = coffees.map(buyPer100).filter(Boolean);
    return { name, coffees, from: prices.length ? Math.min(...prices) : 0 };
  }).sort((a, b) => a.name.localeCompare(b.name, "vi", { sensitivity: "base" }));
}
// The letter a house is filed under: « 0-9 » for 9Rô, 1864...
function buyLetter(name) {
  const l = buyPlain(name).replace(/[^a-z0-9]/g, "")[0] || "#";
  return /[a-z]/.test(l) ? l.toUpperCase() : "0-9";
}

/* THE WAYS IN (v10.23), on top of the screen: one tap for a set of tags and a
   sort, instead of eight menus to open. What each one asks for is written in
   the tags themselves, so a tap away from the mood goes on from there. */
const BUY_MOODS = [
  { id: "award", label: "Primés", tags: { extra: ["award"] }, sort: "award" },
  { id: "fruity", label: "Fruités", tags: { process: ["natural", "fermented"], taste: ["red", "stone", "tropical"] }, sort: "best" },
  { id: "round", label: "Chocolat et noisette", tags: { taste: ["chocolate", "nuts"], roast: ["1", "2"] }, sort: "best" },
  { id: "floral", label: "Floral et thé", tags: { taste: ["floral"], roast: ["0", "1"] }, sort: "best" },
  { id: "decaf", label: "Décaféinés", tags: { caffeine: ["decaf", "half"] }, sort: "best" },
  { id: "odd", label: "Dépaysants", tags: { type: ["liberica"] }, sort: "best" },
  { id: "small", label: "Petits sachets", tags: { extra: ["stock", "small"] }, sort: "best" },
  { id: "cheap", label: "Petits prix", tags: { price: ["60"], extra: ["stock"] }, sort: "best" },
  { id: "crowd", label: "Les plus vendus", tags: { extra: ["shopee"] }, sort: "crowd" },
  { id: "new", label: "Derniers ajoutés", tags: {}, sort: "new" },
];
// Is the screen exactly on this mood? `chosen` as in buyFacetsHold.
function buyMoodOn(mood, chosen, sort) {
  return sort === mood.sort && BUY_FACETS.every(g => {
    const want = mood.tags[g.id] || [], have = chosen[g.id] || new Set();
    return want.length === have.size && want.every(t => have.has(t));
  });
}
