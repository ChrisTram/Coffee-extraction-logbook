/* THE BUYING LIST (v9.99): every coffee of the purchase research
 * (RECHERCHES-CAFES.md at the root of the Cafe folder, pages read on
 * 6 December 2026, Shopee in Chrome), as data. The Guide draws it twice
 * (js/ui-guide.js): whole, by type, in « Boutiques et achats », and on
 * each recipe card, the coffees that suit that recipe.
 *
 * No DOM here. The text is French, like the research it comes from.
 *
 * One entry:
 *   id        stable, the anchor « buy-<id> » of the buying guide
 *   kind      the group of BUY_KINDS it is listed under
 *   name, roaster
 *   species   arabica, robusta, liberica, excelsa or blend: a robusta goes
 *             to the robusta row of COFFEE_RECIPE_MATRIX and of RECIPE_MAP
 *   process   as the sheet says it
 *   roast     index in ROAST_LEVELS (0 Claire to 4 Foncée), null when the
 *             sheet does not say
 *   notes, price
 *   links     [label, url] pairs, the roaster's site first
 *   beans     yes (whole beans read on the sheet), seen (seen on other
 *             sheets of the same shop), likely, ask (nothing written, ask
 *             the seller), no (sold as « rang xay »), choose (grind picked
 *             on the sheet)
 *   recipes   ids of STARTER_RECIPES the research advised, in order
 *   verdict   pick (my choice in its type), ok, risky, avoid (never shown
 *             on a recipe)
 *   why       what the research says for Chris
 *   top       rank in the top 10 of 6 December, top5 in the first five
 *   state     ordered or tried
 *   logbook   a piece of the name it has in the logbook, to say « au
 *             carnet » and the grams left
 */
"use strict";

const BUY_KINDS = [
  { id: "ordered", name: "Commandé" },
  { id: "honey", name: "Arabica honey", note: "jamais essayé" },
  { id: "fine-robusta", name: "Fine robusta fermenté, anaerobic ou mosto", note: "jamais essayé" },
  { id: "robusta-honey", name: "Robusta honey pur", note: "jamais essayé" },
  { id: "wet-hulled", name: "Wet hulled de Sumatra", note: "jamais essayé" },
  { id: "washed-latam", name: "Lavé d'Amérique latine ou de Papouasie, medium", note: "jamais essayé" },
  { id: "ethiopia", name: "Éthiopie pure", note: "jamais essayée seule" },
  { id: "acidity", name: "Piste acidité : clairs, vifs et fins", note: "One and Done, 94 à 96 °C, un cran plus fin, jamais en Brikka" },
  { id: "anaerobic", name: "Arabica anaerobic", note: "jamais essayé" },
  { id: "yeast", name: "Fermentation à la levure ou à l'alcool de riz", note: "jamais essayé" },
  { id: "excelsa", name: "Excelsa et liberica", note: "ton liberica a fait 6,8" },
  { id: "natural", name: "Arabica natural", note: "Vietnam et Brésil" },
  { id: "supernatural", name: "Supernatural, co-ferments et fûts", note: "curiosités" },
  { id: "tha1", name: "Variété THA1", note: "jamais goûtée" },
  { id: "rebuy", name: "Déjà essayé : rachats sûrs" },
  { id: "blends", name: "Assemblages pour la Brikka", note: "comme ton Lacàph" },
  { id: "washed-vn", name: "Arabica lavé vietnamien", note: "comme ton Balanced" },
];

const BUY_LIST = [
  // ---- Commandé ----
  { id: "dongphe-gesha-jibabu", kind: "ordered", name: "Ethiopia Gesha Jibabu Gori", roaster: "Đồng Phê Roastery", species: "arabica",
    process: "Lavé, variété Gesha", roast: 1, notes: "Floral, fraise, mangue, litchi, bergamote, juteux, finale miel",
    price: "225 000 ₫ payés les 250 g (256 680 ₫ affichés)", links: [["Shopee", "https://shopee.vn/product/12016190/28289522518"]], beans: "yes",
    recipes: ["one-and-done", "boen-switch"], verdict: "pick", state: "ordered", logbook: "Jibabu",
    why: "Commandé le 6 décembre, au carnet depuis le 8. One and Done à 93 à 94 °C, un cran plus fin que 1.5.0, puis Bøen." },

  // ---- A. Arabica honey ----
  { id: "laviet-datanla", kind: "honey", name: "Đà Lạt Serie 2 Datanla", roaster: "Là Việt", species: "arabica",
    process: "Honey", roast: 1, notes: "Nougat, chocolat noir", price: "165 000 ₫ / 250 g",
    links: [["Site", "https://laviet.coffee/san-pham/da-lat-serie-2-datanla/"], ["Shopee", "https://shopee.vn/product/254908605/18981959949"]], beans: "yes",
    recipes: ["tetsu-devil", "brikka-classique"], verdict: "pick", top: 1, top5: 1,
    why: "Même terroir que ton Balanced, seul le procédé change. Grains entiers en stock sur le site, en rupture sur Shopee : confirme par Zalo avant de payer." },
  { id: "gioviet-honey", kind: "honey", name: "Arabica Honey Cầu Đất", roaster: "Gió Việt", species: "arabica",
    process: "Honey", roast: 2, notes: "Sucre brun, noix de coco séchée, biscuit au beurre, huile d'orange", price: "285 000 ₫ / 250 g",
    links: [["Shopee", "https://shopee.vn/product/688003329/15691576244"]], beans: "yes",
    recipes: ["tetsu-devil", "brikka-classique"], verdict: "pick",
    why: "La meilleure alternative au Datanla. Prends Medium. Plus de 3 000 vendus, noté 5,0." },
  { id: "zanya-black-honey", kind: "honey", name: "Black Honey", roaster: "Zanya", species: "arabica",
    process: "Black honey", roast: 2, notes: "Orange, sucre brun, chocolat", price: "290 000 ₫ / 250 g (313 500 ₫ sur Shopee)",
    links: [["Site", "https://zanyacoffee.com/black-honey"], ["Shopee", "https://shopee.vn/product/1829399538/46066483328"]], beans: "likely",
    recipes: ["tetsu-devil", "brikka-classique"], verdict: "pick", top: 10,
    why: "Le plus sucré des honeys, coopérative de Lạc Dương. Prends Medium." },
  { id: "vietbeans-typica-black-honey", kind: "honey", name: "Typica Black Honey Cầu Đất", roaster: "Viet Beans", species: "arabica",
    process: "Black honey, variété Typica", roast: null, notes: "Myrtille, orange, mangue, cerise, pomme", price: "200 000 ₫ / 250 g",
    links: [["Shopee", "https://shopee.vn/product/113883943/56269597789"]], beans: "yes",
    recipes: ["one-and-done"], verdict: "ok", why: "Le moins cher. Plus fruité, donc sans doute plus vif." },
  { id: "homeroast-pink-honey", kind: "honey", name: "Pink Honey LangBiang", roaster: "Home Roast Coffee VN", species: "arabica",
    process: "Pink honey", roast: 0, notes: "Non lues", price: "265 000 ₫ / 250 g",
    links: [["Shopee", "https://shopee.vn/product/1041830370/24668056167"]], beans: "yes",
    recipes: ["one-and-done"], verdict: "risky", why: "Torréfié clair (light+) : pas en premier." },
  { id: "zanya-pink-honey", kind: "honey", name: "Pink Honey", roaster: "Zanya", species: "arabica",
    process: "Pink honey", roast: 1, notes: "Pêche, caramel, thé vert", price: "320 000 ₫ / 250 g (342 000 ₫ sur Shopee)",
    links: [["Site", "https://zanyacoffee.com/pink-honey"], ["Shopee", "https://shopee.vn/product/1829399538/41833768198"]], beans: "likely",
    recipes: ["one-and-done"], verdict: "ok", why: "Plus délicat que le Black Honey." },
  { id: "vietbeans-red-bourbon-honey", kind: "honey", name: "Red Bourbon Đạ Sar Honey", roaster: "Viet Beans", species: "arabica",
    process: "Honey, Red Bourbon", roast: null, notes: "Non lues", price: "200 000 ₫ (250 g probable)",
    links: [["Shopee", "https://shopee.vn/product/113883943/5745259231"]], beans: "seen",
    recipes: ["tetsu-devil"], verdict: "ok", why: "Vu en liste, 70 vendus. Chez eux aussi : Khe Sanh Honey et Cầu Đất Organic Honey à 180 000 ₫." },
  { id: "father-quangtri-honey", kind: "honey", name: "Arabica Quảng Trị Honey", roaster: "Father Coffee", species: "arabica",
    process: "Honey", roast: null, notes: "Non lues", price: "198 360 ₫ / 250 g",
    links: [["Shopee", "https://shopee.vn/product/546821996/13656183142"]], beans: "ask",
    recipes: ["tetsu-devil"], verdict: "ok", why: "Vu en liste, 702 vendus. Un autre terroir, Quảng Trị." },
  { id: "soul-ngot-yellow-bourbon", kind: "honey", name: "Ngọt Brewing Yellow Bourbon Honey", roaster: "Soul Specialty Coffee", species: "arabica",
    process: "Honey", roast: null, notes: "Abricot, jasmin, tamarin, thé au chrysanthème", price: "240 000 ₫ / 200 g",
    links: [["Site", "https://soulcoffee.vn/products/soulful2026-ngot-brewing-yellow-bourbon-natural-specialty-arabica"]], beans: "yes",
    recipes: ["one-and-done"], verdict: "risky", why: "Floral, pas ton registre." },
  { id: "flusso-honey", kind: "honey", name: "Arabica Honey", roaster: "Flusso", species: "arabica",
    process: "Honey, Catimor", roast: null, notes: "Corps « comme du thé », acidité qui monte en refroidissant", price: "220 000 ₫ / 250 g",
    links: [["Shopee", "https://shopee.vn/product/299299939/7048539002"]], beans: "yes",
    recipes: [], verdict: "avoid", why: "Léger et acide, l'inverse de tes notes." },

  // ---- B. Fine robusta fermenté ----
  { id: "everyhalf-cumgar", kind: "fine-robusta", name: "Fine Robusta Cư M'gar", roaster: "Every Half", species: "robusta",
    process: "Mosto natural", roast: 0, notes: "Fruits tropicaux, fraise, goyave rose, cannelle", price: "200 000 ₫ / 200 g (310 000 ₫ sur Shopee)",
    links: [["Site", "https://everyhalf.vn/crafted-in-vietnam/cpg-fine-robusta-cu-m-gar-200gr"]], beans: "yes",
    recipes: ["one-and-done"], verdict: "pick", top: 2, top5: 2,
    why: "Premier fine robusta et premier light roast, le registre de tes deux 9/10. Bouton « Nguyên hạt » sur le site. 91 °C au minimum, un cran plus fin si la tasse est aqueuse." },
  { id: "homeroast-whisky", kind: "fine-robusta", name: "Fine Robusta « Whisky » Gia Lai", roaster: "Home Roast Coffee VN", species: "robusta",
    process: "Anaerobic natural, 10 jours", roast: 2, notes: "Cannelle, whisky, chocolat noir", price: "190 000 ₫ / 250 g, 370 000 ₫ en combo avec le Prune",
    links: [["Shopee", "https://shopee.vn/product/1041830370/28002003796"], ["Combo", "https://shopee.vn/product/1041830370/26817068020"]], beans: "yes",
    recipes: ["brikka-classique", "tetsu-devil"], verdict: "pick", top: 3, top5: 3,
    why: "Premier anaerobic, en medium donc sans acidité. Brikka au ratio 1:7 conseillé par le vendeur ; si elle sort amère, la 4:6." },
  { id: "homeroast-se-melinh", kind: "fine-robusta", name: "Fine Robusta Sẻ Mê Linh", roaster: "Home Roast Coffee VN", species: "robusta",
    process: "Double fermentation", roast: null, notes: "Non lues", price: "205 000 ₫",
    links: [["Shopee", "https://shopee.vn/shop/1041830370"]], beans: "seen",
    recipes: ["brikka-classique", "tetsu-devil"], verdict: "ok", why: "Vu en liste seulement." },
  { id: "ritachi-anaerobic", kind: "fine-robusta", name: "Fine Robusta Anaerobic Natural", roaster: "Ritachi", species: "robusta",
    process: "Anaerobic natural", roast: 2, notes: "Jacquier mûr, banane séchée, mangue, fruit de la passion, chocolat, caramel", price: "170 000 ₫ / 250 g",
    links: [["Site", "https://ritachi.com/ca-phe-len-men-yem-khi-fine-robusta-anaerobic-natural-ritachi-at-home/"]], beans: "no",
    recipes: ["brikka-classique", "tetsu-devil"], verdict: "ok",
    why: "Les notes sont les tiennes mot pour mot, mais la gamme s'appelle « rang xay » : n'achète qu'après avoir demandé « nguyên hạt »." },
  { id: "everyhalf-champion", kind: "fine-robusta", name: "Fine Robusta The Champion", roaster: "Every Half", species: "robusta",
    process: "Mosto natural", roast: 0, notes: "Goyave rose, fruits tropicaux, sucre brun, cannelle", price: "150 000 ₫, très probablement pour 100 g",
    links: [["Site", "https://everyhalf.vn/crafted-in-vietnam/fine-robusta-the-champion"]], beans: "yes",
    recipes: ["one-and-done"], verdict: "ok", why: "Cher au gramme et très clair. Le Cư M'gar donne le même profil." },

  // ---- C. Robusta honey ----
  { id: "homeroast-prune", kind: "robusta-honey", name: "Fine Robusta « Prune » Gia Lai", roaster: "Home Roast Coffee VN", species: "robusta",
    process: "Black honey", roast: 2, notes: "Pruneau, miel, jasmin", price: "190 000 ₫ / 250 g, ou dans le combo avec le Whisky",
    links: [["Shopee", "https://shopee.vn/product/1041830370/28702240680"], ["Combo", "https://shopee.vn/product/1041830370/26817068020"]], beans: "yes",
    recipes: ["brikka-classique", "tetsu-devil"], verdict: "pick", top: 4, top5: 4,
    why: "Même ferme que le Whisky : tu compares deux procédés sur le même grain." },
  { id: "marriedbeans-robusta-honey", kind: "robusta-honey", name: "Vietnam Robusta", roaster: "The Married Beans", species: "robusta",
    process: "Honey", roast: 2, notes: "Chocolat noir, sucré, gras et lisse, « pas d'acidité »", price: "150 000 ₫ / 250 g",
    links: [["Site", "https://www.themarriedbeans.com/products/ca-phe-robusta-honey"]], beans: "yes",
    recipes: ["brikka-classique"], verdict: "pick", why: "Le moins risqué et le moins cher. Le meilleur corps sur prix." },
  { id: "soul-cay-red-honey", kind: "robusta-honey", name: "Soulful Cày Fine Robusta Red Honey", roaster: "Soul Specialty Coffee", species: "robusta",
    process: "Red honey", roast: null, notes: "Fruit mûr, raisin sec, noisette, liqueur Baileys", price: "200 000 ₫ / 200 g",
    links: [["Site", "https://soulcoffee.vn/products/soulful2026-cay-phin-fine-ro"]], beans: "yes",
    recipes: ["brikka-classique"], verdict: "ok", why: "Fait pour le phin : demande la torréfaction." },
  { id: "everyhalf-robusta-honey", kind: "robusta-honey", name: "Fine Robusta Honey", roaster: "Every Half", species: "robusta",
    process: "Honey", roast: 3, notes: "Fruits secs, thé, chocolat, miel, noisette", price: "150 000 ₫ / 200 g (133 858 ₫ sur Shopee)",
    links: [["Site", "https://everyhalf.vn/crafted-in-vietnam/cpg-fine-robusta-honey-200gr"], ["Shopee", "https://shopee.vn/product/1259293184/26882883164"]], beans: "yes",
    recipes: ["brikka-classique"], verdict: "risky", why: "Medium dark : risque d'amertume. Moins cher sur Shopee que sur le site." },
  { id: "blagu-robusta-honey", kind: "robusta-honey", name: "Robusta Honey", roaster: "Blagu", species: "robusta",
    process: "Honey", roast: 3, notes: "Fort, amer, chocolat", price: "135 000 ₫ / 250 g (151 200 ₫ sur Shopee)",
    links: [["Site", "https://blagucoffee.com/san-pham/BLROASTEDROBUSTA250G/blagu-roasted-bean-robusta-honey-250g"], ["Shopee", "https://shopee.vn/product/102123320/8754233329"]], beans: "seen",
    recipes: [], verdict: "avoid", why: "« Amer » est écrit sur la fiche." },
  { id: "stupiducks-robusta-honey", kind: "robusta-honey", name: "Robusta Honey Lâm Đồng", roaster: "Stupiducks", species: "robusta",
    process: "Honey", roast: 4, notes: "Cacao, chocolat amer, bois, caramel léger, corps épais", price: "170 000 ₫ / 250 g",
    links: [["Shopee", "https://shopee.vn/product/544717147/50307094426"]], beans: "yes",
    recipes: [], verdict: "avoid", why: "Foncé, comme le Bana et le Là Việt Strong." },

  // ---- D. Wet hulled ----
  { id: "blagu-sumatra", kind: "wet-hulled", name: "Indonesia Sumatra", roaster: "Blagu", species: "arabica",
    process: "Wet hulled, Lasuna et Ateng", roast: 2, notes: "Chocolat noir, sirupeux, complexe, herbacé", price: "274 400 ₫ / 250 g sur Shopee, 245 000 ₫ sur le site",
    links: [["Shopee", "https://shopee.vn/product/102123320/3470035577"], ["Site", "https://blagucoffee.com/san-pham/BRBISLAN-E-201/blagu-roasted-bean-indonesia-sumatra-espresso-250g"]], beans: "yes",
    recipes: ["brikka-classique"], verdict: "pick", top: 5, top5: 5,
    why: "Medium, et tes deux mots du Brazil. Grains entiers garantis sur Shopee (option « Nguyên Hạt »), à demander sur le site." },
  { id: "dongphe-mandheling", kind: "wet-hulled", name: "Indonesia Mandheling G2", roaster: "Đồng Phê Roastery", species: "arabica",
    process: "Wet hulled (en général pour un Mandheling)", roast: null, notes: "Chocolat noir, baies, agrume, herbacé et épicé, finale longue et ronde", price: "174 000 ₫ / 250 g",
    links: [["Shopee", "https://shopee.vn/product/12016190/50001418501"]], beans: "yes",
    recipes: ["brikka-classique", "tetsu-devil"], verdict: "pick",
    why: "Le moins cher, noté 5,0, et il existe une mouture « Moka/Brikka ». Demande la torréfaction." },
  { id: "9min-aceh", kind: "wet-hulled", name: "Aceh Mandheling", roaster: "9 Minutes to Miracle", species: "arabica",
    process: "Wet hulled, Typica", roast: 2, notes: "Caramel, citron jaune, jasmin, thé noir", price: "225 000 ₫ / 250 g",
    links: [["Shopee", "https://shopee.vn/product/975949949/23570239982"]], beans: "yes",
    recipes: ["tetsu-devil"], verdict: "risky", why: "Un avis parle d'acidité en attaque : moins sûr pour toi." },
  { id: "alamain-sumatra", kind: "wet-hulled", name: "Indonesia Sumatra Wet Hulled", roaster: "À La Main", species: "arabica",
    process: "Wet hulled", roast: 0, notes: "Non lues", price: "250 000 ₫",
    links: [["Shopee", "https://shopee.vn/product/1016778803/24216638715"]], beans: "ask",
    recipes: ["one-and-done"], verdict: "ok", why: "Vu en liste seulement, clair d'après l'image." },
  { id: "jstudio-gayo", kind: "wet-hulled", name: "Sumatra Aceh Gayo Mountain", roaster: "J Studio Coffee", species: "arabica",
    process: "Wet hulled", roast: 0, notes: "Non lues", price: "208 000 ₫ / 100 g",
    links: [["Shopee", "https://shopee.vn/product/934705325/47119830341"]], beans: "yes",
    recipes: [], verdict: "avoid", why: "Clair, cher, et torréfié le 15 octobre." },

  // ---- E. Lavé d'Amérique latine ou de Papouasie ----
  { id: "blagu-png", kind: "washed-latam", name: "Papua New Guinea PNG Y1", roaster: "Blagu", species: "arabica",
    process: "Lavé, Typica", roast: 2, notes: "Chocolat, épicé, noisette, corps lisse, acidité douce", price: "245 000 ₫ / 250 g sur le site, 274 400 ₫ sur Shopee",
    links: [["Shopee", "https://shopee.vn/product/102123320/3633217892"], ["Site", "https://blagucoffee.com/san-pham/BRBPNGPNGY1/blagu-roasted-bean-papua-new-guinea-png-y1-250g"]], beans: "seen",
    recipes: ["brikka-classique", "tetsu-devil"], verdict: "pick", top: 7, why: "Le registre de ton Brazil, en lavé." },
  { id: "blagu-guatemala", kind: "washed-latam", name: "Guatemala Huehuetenango", roaster: "Blagu", species: "arabica",
    process: "Lavé, Caturra et Bourbon", roast: 2, notes: "Érable, orange, chocolat au lait", price: "245 000 ₫ / 250 g (274 400 ₫ sur Shopee)",
    links: [["Shopee", "https://shopee.vn/product/102123320/14203445814"], ["Site", "https://blagucoffee.com/san-pham/BCRGH-G01/blagu-roasted-bean-guatemala-huehuetenango-250g"]], beans: "seen",
    recipes: ["brikka-classique", "tetsu-devil"], verdict: "pick", why: "Doux et sucré." },
  { id: "blagu-colombia", kind: "washed-latam", name: "Colombia", roaster: "Blagu", species: "arabica",
    process: "Lavé", roast: 2, notes: "Chocolat, fruits rouges, orange, thé noir", price: "225 000 ₫ / 250 g (252 000 ₫ sur Shopee)",
    links: [["Shopee", "https://shopee.vn/product/102123320/2280576760"], ["Site", "https://blagucoffee.com/san-pham/BLCOLOMBIA250G/blagu-roasted-bean-colombia-250g"]], beans: "seen",
    recipes: ["tetsu-devil"], verdict: "ok", why: "Un peu plus vif." },
  { id: "blagu-peru", kind: "washed-latam", name: "Peru Junin Chanchamayo", roaster: "Blagu", species: "arabica",
    process: "Lavé", roast: null, notes: "Non lues", price: "225 000 ₫ (252 000 ₫ sur Shopee)",
    links: [["Shopee", "https://shopee.vn/product/102123320/7286668099"]], beans: "seen",
    recipes: ["tetsu-devil"], verdict: "ok", why: "Vu en liste." },
  { id: "homeroast-peru", kind: "washed-latam", name: "Peru Cajamarca", roaster: "Home Roast Coffee VN", species: "arabica",
    process: "Non lu", roast: null, notes: "Non lues", price: "320 000 ₫",
    links: [["Shopee", "https://shopee.vn/shop/1041830370"]], beans: "seen",
    recipes: ["tetsu-devil"], verdict: "ok", why: "Vu en liste." },

  // ---- F. Éthiopie pure ----
  { id: "everyhalf-bright-day", kind: "ethiopia", name: "The Bright Day", roaster: "Every Half", species: "arabica",
    process: "50 % natural, 50 % lavé", roast: 2, notes: "Floral, chocolat, agrume, myrtille", price: "290 000 ₫ / 200 g (374 400 ₫ sur Shopee)",
    links: [["Site", "https://everyhalf.vn/curated-worldwide/the-bright-day"]], beans: "seen",
    recipes: ["one-and-done"], verdict: "pick", top: 9, why: "La suite logique de l'Orange Juice, qui est à moitié éthiopien." },
  { id: "dongphe-bukuabel", kind: "ethiopia", name: "Buku'abel Hambela", roaster: "Đồng Phê Roastery", species: "arabica",
    process: "Anaerobic natural, Guji", roast: 1, notes: "Floral, fruits secs, fruits tropicaux, vineux, fruits à noyau, épices, finale sucre d'érable", price: "178 480 ₫ / 250 g",
    links: [["Shopee", "https://shopee.vn/product/12016190/26930394242"]], beans: "yes",
    recipes: ["one-and-done"], verdict: "pick", why: "Le plus sucré et le moins acide de leurs éthiopiens : tes goûts habituels." },
  { id: "dongphe-kochere", kind: "ethiopia", name: "G1 Kochere Beloya", roaster: "Đồng Phê Roastery", species: "arabica",
    process: "Lavé, G1 (Yirgacheffe)", roast: 1, notes: "Floral, fruits tropicaux, agrume, baies, corps de thé, finale miel", price: "224 480 ₫ / 250 g (195 200 ₫ sur l'appli en 12.12)",
    links: [["Shopee", "https://shopee.vn/product/12016190/42073228585"]], beans: "yes",
    recipes: ["one-and-done"], verdict: "ok", why: "Leur Yirgacheffe G1 : le plus fin et le plus typé." },
  { id: "dongphe-geisha-keffa", kind: "ethiopia", name: "Geisha Keffa", roaster: "Đồng Phê Roastery", species: "arabica",
    process: "Natural, variété Geisha", roast: 1, notes: "Floral, agrume, fruits secs, acidité de citron vert, pêche, sucre brun, thé noir", price: "256 680 ₫ / 250 g",
    links: [["Shopee", "https://shopee.vn/product/12016190/25934202186"]], beans: "yes",
    recipes: ["one-and-done"], verdict: "risky", why: "Plus vif que le Jibabu." },
  { id: "dongphe-kykebero", kind: "ethiopia", name: "Ky Kebero G1", roaster: "Đồng Phê Roastery", species: "arabica",
    process: "Lavé, G1", roast: 1, notes: "Floral, agrume, thé noir, confiture de framboise, biscuit", price: "224 480 ₫ / 250 g",
    links: [["Shopee", "https://shopee.vn/product/12016190/46160338666"]], beans: "yes",
    recipes: ["one-and-done"], verdict: "ok", why: "Proche du Kochere." },
  { id: "dongphe-sidamo", kind: "ethiopia", name: "Sidamo G2", roaster: "Đồng Phê Roastery", species: "arabica",
    process: "Procédé non lu", roast: 1, notes: "Baies, corps de thé, acidité vive, fruits secs, finale sucre brun", price: "178 480 ₫ / 250 g",
    links: [["Shopee", "https://shopee.vn/product/12016190/29681728305"]], beans: "yes",
    recipes: ["one-and-done"], verdict: "ok", why: "Le moins cher pour tester." },
  { id: "blagu-sidamo", kind: "ethiopia", name: "Ethiopia Sidamo G4", roaster: "Blagu", species: "arabica",
    process: "Natural", roast: 1, notes: "Bergamote, Earl Grey, mangoustan séché, cacao, acidité d'agrume", price: "245 000 ₫ / 250 g (274 400 ₫ sur Shopee)",
    links: [["Shopee", "https://shopee.vn/product/102123320/2039129488"], ["Site", "https://blagucoffee.com/san-pham/BRBESG-201/blagu-roasted-bean-ethiopia-sidamo-g4-250g"]], beans: "seen",
    recipes: ["one-and-done"], verdict: "risky", why: "Agrume et acidité : pour la piste acidité." },
  { id: "amigo-banko", kind: "ethiopia", name: "Ethiopia Banko Anaerobic", roaster: "Amigo Cafe", species: "arabica",
    process: "Anaerobic", roast: 0, notes: "Non lues", price: "118 900 ₫ / 100 g",
    links: [["Shopee", "https://shopee.vn/product/46832152/42801777001"]], beans: "ask",
    recipes: ["one-and-done"], verdict: "ok", why: "Petit format pour tester sans risque. 636 vendus, livré le lendemain." },
  { id: "shin-ethiopia", kind: "ethiopia", name: "Ethiopia G1", roaster: "Shin", species: "arabica",
    process: "Procédé non affiché", roast: 1, notes: "Floral, fruits légers, sucre brun", price: "350 000 ₫ / 250 g",
    links: [["Site", "https://shincaphe.com/product/ethiopia-g1-250g/"]], beans: "yes",
    recipes: ["one-and-done"], verdict: "ok", why: "Cher, procédé inconnu." },
  { id: "greenfields-guji", kind: "ethiopia", name: "Ethiopia Guji Uraga", roaster: "Greenfields (Đồng Xanh)", species: "arabica",
    process: "Lavé", roast: null, notes: "Floral", price: "125 000 ₫ / 100 g (août 2026)",
    links: [["Shopee", "https://shopee.vn/product/193614071/23835224148"]], beans: "ask",
    recipes: ["one-and-done"], verdict: "ok", why: "Petit format, prix d'août non revérifié." },
  { id: "stupiducks-white-floral", kind: "ethiopia", name: "Ethi White Floral, Gedeb G1", roaster: "Stupiducks", species: "arabica",
    process: "Lavé, Heirloom", roast: null, notes: "Citron, baies, fleurs blanches, citronnelle", price: "315 000 ₫ / 150 g",
    links: [["Shopee", "https://shopee.vn/product/544717147/25182783267"]], beans: "yes",
    recipes: ["one-and-done"], verdict: "risky", why: "Deux fois le prix du DzungCapu." },

  // ---- Piste acidité ----
  { id: "dzungcapu-yirgacheffe", kind: "acidity", name: "Ethiopia Yirgacheffe G1 Washed, New Crop", roaster: "DzungCapu", species: "arabica",
    process: "Lavé", roast: 0, notes: "Jasmin, miel, Earl Grey, orange, pêche", price: "250 000 ₫ / 200 g",
    links: [["Shopee", "https://shopee.vn/product/323056147/11754830873"]], beans: "yes",
    recipes: ["one-and-done"], verdict: "pick", why: "Premier de la piste acidité. Prends Light, emballé à la commande." },
  { id: "dongphe-yirgacheffe-g2", kind: "acidity", name: "Ethiopia Yirgacheffe G2", roaster: "Đồng Phê Roastery", species: "arabica",
    process: "Lavé", roast: 1, notes: "Floral, vineux, fruits mûrs, cacao, miel", price: "194 000 ₫ / 250 g",
    links: [["Shopee", "https://shopee.vn/product/12016190/24585510164"]], beans: "yes",
    recipes: ["one-and-done"], verdict: "pick", why: "Le plus rond des lavés éthiopiens, torréfié chaque jour." },
  { id: "laviet-prenn", kind: "acidity", name: "Đà Lạt Serie 3 Prenn", roaster: "Là Việt", species: "arabica",
    process: "Lavé", roast: 1, notes: "Melon, citron jaune, finale sucrée", price: "220 000 ₫ / 250 g",
    links: [["Site", "https://laviet.coffee/san-pham/da-lat-serie-3-prenn/"], ["Shopee", "https://shopee.vn/product/254908605/22148525364"]], beans: "ask",
    recipes: ["one-and-done"], verdict: "ok", why: "Même prix sur Shopee. Grains entiers à confirmer, même sélecteur que le Datanla." },
  { id: "zanya-double-washed", kind: "acidity", name: "Double Washed", roaster: "Zanya", species: "arabica",
    process: "Doublement lavé", roast: 0, notes: "Pomme, citron, thé noir", price: "290 000 ₫ / 250 g",
    links: [["Site", "https://zanyacoffee.com/double-washed"]], beans: "likely",
    recipes: ["one-and-done"], verdict: "ok", why: "Arabica de Lạc Dương, Light au choix." },
  { id: "zanya-carbonic", kind: "acidity", name: "Carbonic Washed", roaster: "Zanya", species: "arabica",
    process: "Lavé à macération carbonique", roast: 0, notes: "Mandarine, abricot, jasmin", price: "Dès 290 000 ₫",
    links: [["Site", "https://zanyacoffee.com/carbonic-washed"]], beans: "likely",
    recipes: ["one-and-done"], verdict: "ok", why: "Un procédé de plus à découvrir, côté fin." },
  { id: "everyhalf-ratnagiri", kind: "acidity", name: "India Ratnagiri Chandragiri", roaster: "Every Half", species: "arabica",
    process: "Anaerobic natural", roast: 0, notes: "Citron, jasmin, pomme, miel, acidité vive", price: "320 000 ₫ / 200 g (524 000 ₫ sur Shopee)",
    links: [["Site", "https://everyhalf.vn/curated-worldwide/india-ratnagiri-estate-chandragiri-irec"]], beans: "seen",
    recipes: ["one-and-done"], verdict: "risky", why: "Citron et acidité vive : seulement pour la piste acidité." },
  { id: "blagu-kenya", kind: "acidity", name: "Kenya Nyeri", roaster: "Blagu", species: "arabica",
    process: "Fiche non ouverte", roast: null, notes: "Non lues", price: "412 500 ₫ sur Shopee (375 000 ₫ sur le site)",
    links: [["Shopee", "https://shopee.vn/sieuthicafe.vn"]], beans: "seen",
    recipes: ["one-and-done"], verdict: "risky", why: "Le Kenya, l'origine la plus acide." },
  { id: "stupiducks-yellow-solis", kind: "acidity", name: "Yellow Solis, Mango & Lychee", roaster: "Stupiducks", species: "blend",
    process: "Assemblage", roast: 0, notes: "Litchi, mangue, ananas, aigre-doux", price: "200 000 ₫ / 100 g, 360 000 ₫ / 250 g",
    links: [["Shopee", "https://shopee.vn/product/544717147/43415630731"]], beans: "yes",
    recipes: ["one-and-done"], verdict: "ok", why: "Pour la piste acidité, en petit format." },

  // ---- G. Arabica anaerobic ----
  { id: "zanya-yellow-catuai", kind: "anaerobic", name: "Yellow Catuai", roaster: "Zanya", species: "arabica",
    process: "Anaerobic natural, 120 h", roast: 2, notes: "Jacquier, mangue, banane", price: "350 000 ₫ / 250 g",
    links: [["Site", "https://zanyacoffee.com/yellow-catuai"]], beans: "likely",
    recipes: ["tetsu-devil"], verdict: "pick", top: 8,
    why: "Jacquier et fruits tropicaux sont tes mots du Brazil à 9/10. Prends Medium (en Light, One and Done). Cher." },
  { id: "zanya-anaerobic-natural", kind: "anaerobic", name: "Anaerobic Natural", roaster: "Zanya", species: "arabica",
    process: "Anaerobic natural", roast: 2, notes: "Prune, baies, vin rouge", price: "320 000 ₫ / 250 g",
    links: [["Site", "https://zanyacoffee.com/anaerobic-natural"]], beans: "likely",
    recipes: ["tetsu-devil"], verdict: "pick", why: "Le côté vineux peut surprendre. Prends Medium." },
  { id: "everyhalf-gayo", kind: "anaerobic", name: "Indonesia Gayo", roaster: "Every Half", species: "arabica",
    process: "Anaerobic natural", roast: 0, notes: "Mangue, papaye, pruneau, bonbon tropical, cacao", price: "375 000 ₫ (617 500 ₫ sur Shopee)",
    links: [["Site", "https://everyhalf.vn/curated-worldwide/indonesia-gayo-r130100988"]], beans: "seen",
    recipes: ["one-and-done"], verdict: "risky", why: "Tes fruits mûrs en version intense. Cher et clair." },

  // ---- H. Levure, alcool de riz ----
  { id: "soul-ngot-yeast", kind: "yeast", name: "Ngọt Brewing Fine Robusta Soul Yeast", roaster: "Soul Specialty Coffee", species: "robusta",
    process: "Natural à la levure", roast: 0, notes: "Floral, alcool de riz, fruits à noyau, carambole, thé noir", price: "220 000 ₫ / 200 g",
    links: [["Site", "https://soulcoffee.vn/products/ngot-brewing-vietnam-fine-robusta-natural-soul-yeast-soulful-2026"]], beans: "yes",
    recipes: ["one-and-done"], verdict: "pick", why: "Curiosité, torréfié light+ : vif." },
  { id: "stupiducks-can-spirit", kind: "yeast", name: "Fine Robusta Can Spirit (Ủ Cần Tây Nguyên)", roaster: "Stupiducks", species: "robusta",
    process: "Natural fermenté au ferment d'alcool de riz", roast: 2, notes: "Rose, pomelo, tisane, miel, châtaigne", price: "195 000 ₫ / 150 g, 270 000 ₫ / 250 g",
    links: [["Shopee", "https://shopee.vn/product/544717147/24581758209"]], beans: "yes",
    recipes: ["tetsu-devil", "brikka-classique"], verdict: "pick", why: "Le plus original pour toi : un style unique, en medium. 498 vendus." },
  { id: "soul-nong-yeast", kind: "yeast", name: "Nồng Fine Robusta Soul Yeast", roaster: "Soul Specialty Coffee", species: "robusta",
    process: "Levure, version « pha máy »", roast: null, notes: "Non lues", price: "200 000 ₫",
    links: [["Site", "https://soulcoffee.vn"]], beans: "seen",
    recipes: ["brikka-classique"], verdict: "ok", why: "Vu en liste. Plus torréfié, plus adapté à la Brikka que le Ngọt." },
  { id: "soul-oro-yeast", kind: "yeast", name: "Ethiopia Oro Yeast Idido", roaster: "Soul Specialty Coffee", species: "arabica",
    process: "Levure", roast: null, notes: "Non lues", price: "170 000 ₫ (poids non lu)",
    links: [["Site", "https://soulcoffee.vn"]], beans: "seen",
    recipes: ["one-and-done"], verdict: "ok", why: "Vu en liste." },

  // ---- I. Excelsa et liberica ----
  { id: "96b-excelsa-anoxic", kind: "excelsa", name: "Excelsa Project '26 Anoxic Natural", roaster: "96B", species: "excelsa",
    process: "Fermentation sans oxygène, 120 h", roast: null, notes: "Compote de baies, fruits secs, anis étoilé, malt, sucre brun", price: "289 000 ₫ / 200 g",
    links: [["Site", "https://www.96b.co/product-page/96b-excelsa-project-26-anoxic-natural-drip-espresso-cold-brew"]], beans: "choose",
    recipes: ["tetsu-devil"], verdict: "ok", why: "Ton liberica n'a fait que 6,8 : à garder pour plus tard." },
  { id: "96b-excelsa-white-honey", kind: "excelsa", name: "Excelsa Project '26 Mosto White Honey", roaster: "96B", species: "excelsa",
    process: "White honey et mosto", roast: null, notes: "Sucre blanc, fruits secs, romarin, carambole, floral", price: "309 000 ₫ / 200 g",
    links: [["Site", "https://www.96b.co/product-page/96b-excelsa-project-26-mosto-white-honey-drip-espresso"]], beans: "choose",
    recipes: ["one-and-done"], verdict: "ok", why: "Plus vif et floral." },
  { id: "everyhalf-lien-khuong", kind: "excelsa", name: "Liberica Liên Khương", roaster: "Every Half", species: "liberica",
    process: "Mosto natural", roast: 0, notes: "Bonbon aux fruits, thé à la pêche, mangue", price: "250 000 ₫ (395 000 ₫ sur Shopee)",
    links: [["Site", "https://everyhalf.vn/crafted-in-vietnam/liberica-lien-khuong"]], beans: "seen",
    recipes: ["one-and-done"], verdict: "ok", why: "Liberica et excelsa : même réserve que ton Mít." },
  { id: "gaia-ao-lua", kind: "excelsa", name: "Liberica Áo Lụa Hà Đông", roaster: "Gaia Cafe", species: "liberica",
    process: "Non lu", roast: null, notes: "Non lues", price: "103 000 ₫ / 200 g (août 2026)",
    links: [["Shopee", "https://shopee.vn/product/863854030/27753477299"]], beans: "yes",
    recipes: ["tetsu-devil"], verdict: "risky", why: "Le liberica au bon prix de l'ancien Guide, « không xay ». Non revérifié." },
  { id: "father-khe-sanh", kind: "excelsa", name: "Mít Liberica Khe Sanh", roaster: "Father Coffee", species: "liberica",
    process: "Non lu", roast: null, notes: "Jacquier, fumé, acidité fraise vive", price: "212 850 ₫ (août 2026)",
    links: [], beans: "ask",
    recipes: ["tetsu-devil"], verdict: "risky", why: "Le seul score CQI vérifié du relevé, 85,21. Jamais en Brikka, l'acidité fraise deviendrait pointue." },

  // ---- J. Arabica natural ----
  { id: "homeroast-natural-langbiang", kind: "natural", name: "Natural Arabica LangBiang", roaster: "Home Roast Coffee VN", species: "arabica",
    process: "Natural", roast: 2, notes: "Baies, fruits tropicaux, chocolat, corps moyen à plein, finale vineuse", price: "280 000 ₫ / 250 g",
    links: [["Shopee", "https://shopee.vn/product/1041830370/24218040805"]], beans: "yes",
    recipes: ["tetsu-devil", "brikka-classique"], verdict: "pick", top: 6,
    why: "Le natural du terroir de ton Balanced. Remplace le Là Việt D'ran disparu." },
  { id: "zanya-natural", kind: "natural", name: "Natural", roaster: "Zanya", species: "arabica",
    process: "Natural", roast: 2, notes: "Ananas, papaye, melon, baies, chocolat", price: "290 000 ₫ / 250 g",
    links: [["Site", "https://zanyacoffee.com/natural"]], beans: "likely",
    recipes: ["tetsu-devil"], verdict: "pick", why: "Même plateau de Lạc Dương, vendu par la coopérative. Prends Medium." },
  { id: "marriedbeans-typica", kind: "natural", name: "Typica", roaster: "The Married Beans", species: "arabica",
    process: "Natural, Cầu Đất", roast: 2, notes: "Baies, herbes", price: "275 000 ₫ / 250 g",
    links: [["Site", "https://www.themarriedbeans.com/products/ca-phe-typica-100-arabica-250gr"]], beans: "yes",
    recipes: ["tetsu-devil"], verdict: "ok", why: "Variété Typica, jamais goûtée. Grains en medium." },
  { id: "stupiducks-lotus", kind: "natural", name: "Arabica Đà Lạt SHG Lotus Natural", roaster: "Stupiducks", species: "arabica",
    process: "Natural", roast: 2, notes: "Chocolat, fruits mûrs, acidité vive, finale sucrée", price: "295 000 ₫ / 250 g",
    links: [["Shopee", "https://shopee.vn/product/544717147/52569534267"]], beans: "yes",
    recipes: ["tetsu-devil"], verdict: "ok", why: "Bon profil, mais le Home Roast fait 280 000 ₫ les 250 g." },
  { id: "stupiducks-santo-antonio", kind: "natural", name: "Brazil Santo Antonio Chocola", roaster: "Stupiducks", species: "arabica",
    process: "Natural, Yellow Catuai", roast: 2, notes: "Chocolat noir, pruneau, acidité légère", price: "Dès 275 000 ₫ / 150 g",
    links: [["Shopee", "https://shopee.vn/product/544717147/15859640820"]], beans: "yes",
    recipes: ["brikka-classique", "tetsu-devil"], verdict: "ok", why: "Leur meilleure vente. Ton Brazil de Blagu coûte 225 000 ₫ les 250 g." },

  // ---- K. Supernatural, co-ferments, fûts ----
  { id: "zanya-supernatural", kind: "supernatural", name: "Supernatural", roaster: "Zanya", species: "arabica",
    process: "Natural à fermentation prolongée", roast: 2, notes: "Fruits tropicaux, confiture de fraise, prune", price: "320 000 ₫ / 250 g",
    links: [["Site", "https://zanyacoffee.com/supernatural"]], beans: "likely",
    recipes: ["tetsu-devil"], verdict: "ok", why: "Un natural poussé plus loin : très sucré, très fruité. Prends Medium." },
  { id: "zanya-lavender", kind: "supernatural", name: "Lavender Co-ferment", roaster: "Zanya", species: "arabica",
    process: "Co-fermenté à la lavande", roast: null, notes: "Lavande, agrumes, cannelle", price: "Dès 350 000 ₫",
    links: [["Site", "https://zanyacoffee.com/lavender-coferment"]], beans: "likely",
    recipes: ["one-and-done"], verdict: "risky", why: "Pure curiosité." },
  { id: "stupiducks-barrel", kind: "supernatural", name: "Cầu Đất Barrel Aged, Whiskey Malt", roaster: "Stupiducks", species: "arabica",
    process: "Lavé, vieilli en fût de single malt", roast: 2, notes: "Whisky léger, bon corps, acidité moyenne, épices", price: "370 000 ₫ / 150 g",
    links: [["Shopee", "https://shopee.vn/product/544717147/15693755539"]], beans: "yes",
    recipes: ["tetsu-devil"], verdict: "ok", why: "Curiosité chère, 952 vendus." },

  // ---- L. THA1 ----
  { id: "laviet-the1", kind: "tha1", name: "THE 1", roaster: "Là Việt", species: "arabica",
    process: "Lavé, variété THA1", roast: 0, notes: "Tasse pleine et dense d'après la fiche", price: "145 000 ₫ / 100 g",
    links: [["Site", "https://laviet.coffee/san-pham/the-1/"], ["Shopee", "https://shopee.vn/product/254908605/51451933548"]], beans: "ask",
    recipes: ["one-and-done"], verdict: "ok", why: "Petit format pour goûter une variété vietnamienne récente." },
  { id: "homeroast-tha1", kind: "tha1", name: "THA1 Lạc Dương", roaster: "Home Roast Coffee VN", species: "arabica",
    process: "Non lu", roast: null, notes: "Non lues", price: "280 000 ₫",
    links: [["Shopee", "https://shopee.vn/shop/1041830370"]], beans: "seen",
    recipes: ["one-and-done"], verdict: "ok", why: "Vu en liste." },

  // ---- M. Rachats sûrs ----
  { id: "everyhalf-orange-juice", kind: "rebuy", name: "Orange Juice", roaster: "Every Half", species: "arabica",
    process: "Lavé et natural", roast: 2, notes: "Fruits tropicaux, sucre brun, chocolat noir", price: "235 000 ₫ / 200 g (259 600 ₫ sur Shopee)",
    links: [["Site", "https://everyhalf.vn/curated-worldwide/orange-juice"]], beans: "seen",
    recipes: ["one-and-done", "tetsu-devil"], verdict: "pick", state: "tried", logbook: "Orange Juice",
    why: "Ta meilleure moyenne (7,6) : 9/10 en One and Done, 8,5 en 4:6. À regrouper avec le Cư M'gar sur everyhalf.vn." },
  { id: "blagu-brazil", kind: "rebuy", name: "Brazil Yellow Bourbon", roaster: "Blagu", species: "arabica",
    process: "Natural", roast: 2, notes: "Noisette, sucre brun, pomme rouge, abricot", price: "225 000 ₫ / 250 g (252 000 ₫ sur Shopee)",
    links: [["Site", "https://blagucoffee.com/san-pham/BLGROASTEDBRAZIL250G/blagu-roasted-bean-brazil-250g"], ["Shopee", "https://shopee.vn/product/102123320/2038983760"]], beans: "seen",
    recipes: ["brikka-classique", "tetsu-devil"], verdict: "pick", state: "tried", logbook: "Brazil Yellow Bourbon",
    why: "Ton 9/10 en Brikka (rond, sirupeux, chocolat noir, fruits tropicaux), 8,5 en 4:6." },
  { id: "lacaph-traditional", kind: "rebuy", name: "Traditional Espresso Blend", roaster: "Lacàph", species: "blend",
    process: "70 % arabica natural, 30 % robusta lavé", roast: 2, notes: "Sucre brun, raisins secs, crémeux", price: "120 000 ₫",
    links: [["Site", "https://lacaph.com/all-products/our-other-brands/traditional-espresso-blend"]], beans: "ask",
    recipes: ["brikka-classique", "tetsu-devil"], verdict: "pick", state: "tried", logbook: "Lacàph Traditional",
    why: "8/10 répétés en Brikka, 8,5 en 4:6." },
  { id: "laviet-balanced", kind: "rebuy", name: "Balanced", roaster: "Là Việt", species: "arabica",
    process: "Lavé", roast: 2, notes: "Équilibre acidité et amertume", price: "125 000 ₫ / 250 g",
    links: [["Site", "https://laviet.coffee/san-pham/balanced/"], ["Shopee", "https://shopee.vn/product/254908605/18380543598"]], beans: "yes",
    recipes: ["chronicler", "one-and-done", "tetsu-devil"], verdict: "ok", state: "tried", logbook: "Balanced",
    why: "Ton étalon, 51 tasses. 8 à 8,5 quand l'eau est bien chaude." },
  { id: "everyhalf-midnight", kind: "rebuy", name: "Midnight Chocolate", roaster: "Every Half", species: "robusta",
    process: "Natural et mosto natural (robusta × liberica)", roast: 2, notes: "Chocolat noir, caramel", price: "170 000 ₫ / 200 g (151 201 ₫ sur Shopee)",
    links: [["Site", "https://everyhalf.vn/crafted-in-vietnam/midnight-chocolate"]], beans: "seen",
    recipes: ["tetsu-devil"], verdict: "ok", state: "tried", logbook: "Midnight",
    why: "Bon seulement en 4:6 (8/10, « enfin du corps »), trop amer en Brikka." },

  // ---- N. Assemblages pour la Brikka ----
  { id: "96b-weekend", kind: "blends", name: "Weekend", roaster: "96B", species: "blend",
    process: "Natural : catimor 60 %, liberica 20 %, robusta 20 %", roast: 2, notes: "Ananas caramélisé, noisette grillée, chocolat fumé, corps sirupeux", price: "199 000 ₫ / 200 g",
    links: [["Site", "https://www.96b.co/product-page/weekend"]], beans: "choose",
    recipes: ["brikka-classique", "tetsu-devil"], verdict: "pick", why: "« Sirupeux » et noisette : très proche de ce que tu notes haut." },
  { id: "marriedbeans-ngon", kind: "blends", name: "Cà Phê Ngon", roaster: "The Married Beans", species: "blend",
    process: "70 % arabica lavé, 30 % robusta honey", roast: 2, notes: "Chocolat, sucré, acidité légère", price: "220 000 ₫ / 250 g",
    links: [["Site", "https://www.themarriedbeans.com/products/ca-phe-special-blend-arabica-va-robusta-500gr"]], beans: "yes",
    recipes: ["brikka-classique"], verdict: "ok", why: "Même architecture que ton Lacàph." },
  { id: "lacaph-espresso", kind: "blends", name: "Lacàph Espresso Blend", roaster: "Lacàph", species: "blend",
    process: "80 % arabica, 20 % robusta honey", roast: 2, notes: "Tarte aux noix de pécan, canneberge, chocolat noir", price: "210 000 ₫ (250 g probable)",
    links: [["Site", "https://lacaph.com/all-products/signature-blends/lacaph-espresso-blend"]], beans: "ask",
    recipes: ["brikka-classique"], verdict: "ok", why: "La montée en gamme du Traditional." },
  { id: "blagu-sweet-espresso", kind: "blends", name: "Sweet Espresso", roaster: "Blagu", species: "blend",
    process: "100 % arabica (Vietnam, Inde, Pérou, Éthiopie)", roast: 2, notes: "Fruits secs, baies, crémeux, sucre brun", price: "245 000 ₫ / 250 g",
    links: [["Site", "https://blagucoffee.com/san-pham/BLRTESPRESSOSWEET250G/blagu-roasted-bean-espresso-sweet-espresso-250g"]], beans: "ask",
    recipes: ["brikka-classique"], verdict: "ok", why: "Sans robusta, donc moins de corps." },
  { id: "everyhalf-little-prince", kind: "blends", name: "The Little Prince's Love", roaster: "Every Half", species: "blend",
    process: "Lavé et natural, pour espresso", roast: 2, notes: "Orange, amande, chocolat noir", price: "290 000 ₫ (334 400 ₫ sur Shopee)",
    links: [["Site", "https://everyhalf.vn/curated-worldwide/the-little-prince-s-love-r130100577"]], beans: "seen",
    recipes: ["brikka-classique"], verdict: "ok", why: "Plus cher que les autres." },
  { id: "ritachi-signature", kind: "blends", name: "Signature Blend", roaster: "Ritachi", species: "blend",
    process: "Arabica et robusta, natural et honey", roast: null, notes: "Jacquier, mangue, fruit de la passion, caramel, chocolat, noisette", price: "150 000 ₫ / 250 g",
    links: [["Site", "https://ritachi.com/ca-phe-pha-phin-ngon-tai-nha-signature-blend-ritachi-at-home/"]], beans: "no",
    recipes: ["brikka-classique"], verdict: "ok", why: "Le Sáng Tạo 4 haut de gamme. Grains à demander ; avec l'Anaerobic, le port devient gratuit." },
  { id: "96b-nectar", kind: "blends", name: "Nectar", roaster: "96B", species: "blend",
    process: "Yellow cherry et liberica, natural et lavé", roast: null, notes: "Pruneau, citron, sucre brun, écorce d'orange", price: "239 000 ₫ / 200 g",
    links: [["Site", "https://www.96b.co/product-page/nectar"]], beans: "choose",
    recipes: ["brikka-classique"], verdict: "ok", why: "Vu sur leur site." },
  { id: "everyhalf-proud-vn", kind: "blends", name: "Proud of Vietnam Blend", roaster: "Every Half", species: "blend",
    process: "Liberica, robusta, arabica", roast: 2, notes: "Non listées", price: "185 000 ₫ (184 233 ₫ sur Shopee)",
    links: [["Site", "https://everyhalf.vn/crafted-in-vietnam/proud-of-vietnam-blend"]], beans: "seen",
    recipes: ["brikka-classique"], verdict: "ok", why: "Même prix sur Shopee." },
  { id: "everyhalf-daklak", kind: "blends", name: "100% Fine Robusta Đắk Lắk", roaster: "Every Half", species: "robusta",
    process: "Natural et honey", roast: 3, notes: "Fruits tropicaux mûrs, sucre brun, chocolat noir", price: "180 000 ₫ (246 000 ₫ sur Shopee)",
    links: [["Site", "https://everyhalf.vn/crafted-in-vietnam/100-fine-robusta-dak-lak"]], beans: "seen",
    recipes: ["brikka-classique"], verdict: "risky", why: "Medium dark : retire tôt du feu." },
  { id: "stupiducks-you-rock", kind: "blends", name: "Chocolate Rumy Espresso « You Rock »", roaster: "Stupiducks", species: "blend",
    process: "Assemblage arabica et robusta", roast: 3, notes: "Rhum, fumé, chocolat, peu d'acidité", price: "280 000 ₫ / 250 g",
    links: [["Shopee", "https://shopee.vn/product/544717147/25605242452"]], beans: "yes",
    recipes: ["brikka-classique"], verdict: "risky", why: "Medium dark et fumé : risque d'amertume." },
  { id: "96b-retro", kind: "blends", name: "Retro", roaster: "96B", species: "blend",
    process: "Robusta 70 %, liberica 30 %, natural", roast: 4, notes: "Sucre brun, fumé, corps lourd", price: "189 000 ₫ / 250 g",
    links: [["Site", "https://www.96b.co/product-page/retro"]], beans: "choose",
    recipes: [], verdict: "avoid", why: "Fumé, fait pour le phin et le lait concentré." },
  { id: "laviet-rich", kind: "blends", name: "Rich", roaster: "Là Việt", species: "blend",
    process: "Non précisé", roast: 3, notes: "Chocolat amer, fort", price: "125 000 ₫ / 250 g",
    links: [["Site", "https://laviet.coffee/san-pham/rich/"]], beans: "yes",
    recipes: [], verdict: "avoid", why: "Amertume." },

  // ---- O. Arabica lavé vietnamien ----
  { id: "marriedbeans-kho", kind: "washed-vn", name: "Làng K'ho", roaster: "The Married Beans", species: "arabica",
    process: "Lavé", roast: 2, notes: "Caramel, amande, agrume", price: "250 000 ₫ / 250 g",
    links: [["Site", "https://www.themarriedbeans.com/products/ca-phe-kho"]], beans: "yes",
    recipes: ["tetsu-devil"], verdict: "ok", why: "Un cran au-dessus du Balanced." },
  { id: "marriedbeans-arabica", kind: "washed-vn", name: "Vietnam Arabica", roaster: "The Married Beans", species: "arabica",
    process: "Fully washed, Cầu Đất", roast: 2, notes: "Noix grillée, canne à sucre", price: "200 000 ₫ / 250 g",
    links: [["Site", "https://www.themarriedbeans.com/products/viet-nam-arabica-coffee"]], beans: "yes",
    recipes: ["brikka-classique", "tetsu-devil"], verdict: "ok", why: "Très proche du Balanced : l'étalon lavé de l'ancien Guide." },
  { id: "ritachi-caudat", kind: "washed-vn", name: "Specialty Arabica Cầu Đất", roaster: "Ritachi", species: "arabica",
    process: "Fiche non ouverte", roast: null, notes: "Finale sucrée, acidité fine", price: "200 000 ₫ / 250 g",
    links: [["Site", "https://ritachi.com/ca-phe-arabica-cau-dat-da-lat-ritachi-at-home/"]], beans: "no",
    recipes: ["tetsu-devil"], verdict: "ok", why: "Leur meilleur choix filtre. Grains à demander." },
  { id: "laviet-light", kind: "washed-vn", name: "Light", roaster: "Là Việt", species: "arabica",
    process: "Non précisé", roast: 0, notes: "Amertume légère, acidité fruitée", price: "125 000 ₫ / 250 g",
    links: [["Site", "https://laviet.coffee/san-pham/light/"]], beans: "yes",
    recipes: ["one-and-done"], verdict: "ok", why: "Le Balanced en plus clair, chez le même torréfacteur." },
  { id: "lacaph-filter", kind: "washed-vn", name: "Lacàph Filter Blend", roaster: "Lacàph", species: "arabica",
    process: "100 % arabica lavé", roast: 2, notes: "Zeste de citron confit, chocolat noir", price: "230 000 ₫",
    links: [["Site", "https://lacaph.com/all-products/signature-blends/lacaph-filter-blend"]], beans: "ask",
    recipes: ["tetsu-devil"], verdict: "ok", why: "Le filtre du torréfacteur de ton Traditional." },
  { id: "lacaph-traditional-filter", kind: "washed-vn", name: "Traditional Filter Blend", roaster: "Lacàph", species: "arabica",
    process: "100 % arabica lavé", roast: 1, notes: "Herbes de montagne, agrume, juteux", price: "190 000 ₫",
    links: [["Site", "https://lacaph.com/all-products/our-other-brands/traditional-filter-blend"]], beans: "ask",
    recipes: ["one-and-done"], verdict: "ok", why: "Plus clair et plus vif que le Filter Blend." },
  { id: "blagu-caudat", kind: "washed-vn", name: "Arabica Cầu Đất", roaster: "Blagu", species: "arabica",
    process: "Non lu", roast: null, notes: "Non lues", price: "170 000 ₫ (190 400 ₫ sur Shopee)",
    links: [["Shopee", "https://shopee.vn/product/102123320/2039025740"]], beans: "seen",
    recipes: ["tetsu-devil"], verdict: "ok", why: "Vu en liste, le moins cher de Blagu." },
];

/* The tags RECIPE_MAP speaks in (washed, natural, honey, fermented, robusta),
   read from the process as written and the species. */
function buyProcessTags(c) {
  const p = String(c.process || "").toLowerCase();
  const tags = [];
  if (/lav|wash/.test(p)) tags.push("washed");
  if (/natur/.test(p)) tags.push("natural");
  if (/honey/.test(p)) tags.push("honey");
  if (/ana[eé]ro|anoxi|mosto|ferment|levure|alcool|carboni|fût/.test(p)) tags.push("fermented");
  if (c.species === "robusta") tags.push("robusta");
  return tags;
}

/* The coffees of the list for ONE recipe, in two groups:
   - advised: the research named this recipe for it, or the coffee and recipe
     table (COFFEE_RECIPE_MATRIX) gives it for the coffee's profile;
   - suits: neither, but the recipe brews its roast and its process
     (RECIPE_MAP), so it fits.
   `mapId` is the id whose RECIPE_MAP row speaks for the recipe (a family's
   head for its variants). Coffees to avoid are never listed. Picks first,
   then the top 10 order, then the risky ones last. */
const BUY_VERDICT_RANK = { pick: 0, ok: 1, risky: 2 };
function buyForRecipe(recipeIds, mapId) {
  const ids = new Set(recipeIds);
  const m = typeof RECIPE_MAP !== "undefined" ? RECIPE_MAP[mapId] : null;
  const matrix = typeof COFFEE_RECIPE_MATRIX !== "undefined" ? COFFEE_RECIPE_MATRIX : null;
  const advised = [], suits = [];
  BUY_LIST.forEach(c => {
    if (c.verdict === "avoid") return;
    let fromMatrix = false;
    if (matrix && typeof coffeeProfile === "function" && c.roast !== null) {
      const p = coffeeProfile({ process: c.process, species: c.species, roast: ROAST_LEVELS[c.roast] });
      const cell = p.row && p.column ? matrix.cells[p.row + "|" + p.column] : null;
      fromMatrix = !!cell && (ids.has(cell.recipe) || ids.has(cell.alternative));
    }
    if (c.recipes.some(id => ids.has(id)) || fromMatrix) { advised.push(c); return; }
    if (!m || c.roast === null || c.roast < m.roast[0] || c.roast > m.roast[1]) return;
    if (buyProcessTags(c).some(t => m.process.includes(t))) suits.push(c);
  });
  // The coffee already ordered leads its verdict: it is on the shelf.
  const order = (a, b) => (BUY_VERDICT_RANK[a.verdict] - BUY_VERDICT_RANK[b.verdict]) ||
    (Number(b.state === "ordered") - Number(a.state === "ordered")) || ((a.top || 99) - (b.top || 99));
  return { advised: advised.sort(order), suits: suits.sort(order) };
}
