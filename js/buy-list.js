/* THE BUYING LIST (v9.99): the coffees of the purchase research
 * (RECHERCHES-CAFES.md at the root of the Cafe folder), as data, and what is
 * read in it. The Guide draws it twice (js/ui-buy.js): whole, by type, in
 * « Boutiques et achats », and on each recipe card, the coffees that suit it.
 *
 * Since v10.06 the coffees sit in their own files, js/buy-*.js, one per family
 * of types, loaded right after this one: each pushes its entries in BUY_LIST.
 *
 * No DOM here. The text is French, like the research it comes from. What a
 * page did not say is left empty, never guessed.
 *
 * One entry:
 *   id        stable, the anchor « buy-<id> » of the buying guide
 *   kind      the group of BUY_KINDS it is listed under
 *   name, roaster
 *   species   arabica, robusta, liberica, excelsa or blend, "" when not said:
 *             a robusta goes to the robusta row of COFFEE_RECIPE_MATRIX and
 *             of RECIPE_MAP
 *   origin    country, region or farm, optional
 *   process   as the sheet says it, "" when it does not
 *   roast     index in ROAST_LEVELS (0 Claire to 4 Foncée), null when the
 *             sheet does not say
 *   notes     as the sheet says them, optional
 *   sizes     [grams, VND] pairs, the prices the page sells at
 *   price     the price in words, when the pairs do not say it all (two
 *             shops, VAT excluded, a weight not read); else written from sizes
 *   read      the day the page was read, BUY_FIRST_READ when absent
 *   added     the day it came into the guide, from v10.24 on
 *   stock     "in" when the page proved it that day, absent when it said nothing
 *   out       true when the seller had none left at the last reading
 *   links     [label, url] pairs, the roaster's site first
 *   delivery  what the sheet says of the delay, when it is not the shop's
 *             (BUY_SHOPS)
 *   crowd     [mark out of 5, reviews, sold, sold a month] on Shopee. The
 *             month comes from the search page, the rest from the sheet; 0 is
 *             not read, 1 000 and more are Shopee's own rounding (« 3k+ »)
 *   beans     yes (whole beans read on the sheet), seen (seen on other
 *             sheets of the same shop), likely, ask (nothing written, ask
 *             the seller), no (sold as « rang xay »), choose (grind picked
 *             on the sheet)
 *   recipes   ids of STARTER_RECIPES the research advised, in order
 *   verdict   pick (my choice in its type), ok, risky, avoid (never shown
 *             on a recipe)
 *   why       what the research says for Chris, "" when it has nothing to add
 *   top       rank in the top 10 of 25 December
 *   state     ordered or tried
 *   logbook   a piece of the name it has in the logbook, to say « au
 *             carnet » and the grams left
 */
"use strict";

const BUY_KINDS = [
  { id: "ordered", name: "Dernière commande" },
  { id: "decaf", name: "Décaféinés", note: "pour le soir",
    intro: "En général, il reste moins de 5 % de la caféine. Attention aux « half » : ils en gardent une bonne partie. La caféine part à l'eau (Swiss Water), à la canne à sucre ou au chlorure de méthylène : le procédé est écrit quand la maison le donne. Un déca s'extrait souvent plus vite, prends une eau un peu moins chaude." },
  { id: "honey", name: "Arabica honey", note: "jamais essayé" },
  { id: "fine-robusta", name: "Fine robusta fermenté, anaerobic, winey ou mosto", note: "jamais essayé" },
  { id: "robusta-honey", name: "Robusta honey pur", note: "jamais essayé" },
  { id: "robusta-classic", name: "Robusta natural, lavé ou non précisé", note: "corps et caféine" },
  { id: "wet-hulled", name: "Wet hulled de Sumatra, moussonné d'Inde", note: "jamais essayé" },
  { id: "washed-latam", name: "Lavé d'ailleurs : Amérique latine, Asie, Océanie", note: "jamais essayé" },
  { id: "ethiopia", name: "Éthiopie pure", note: "ton Gesha a fait 7 à 8,5" },
  { id: "africa", name: "Kenya, Rwanda, Tanzanie" },
  { id: "gesha", name: "Gesha, toutes origines", note: "ton Jibabu a fait 7 à 8,5" },
  { id: "acidity", name: "Piste acidité : clairs, vifs et fins", note: "One and Done, 94 à 96 °C, un cran plus fin, jamais en Brikka" },
  { id: "anaerobic", name: "Arabica anaerobic", note: "jamais essayé" },
  { id: "yeast", name: "Fermentation à la levure ou à l'alcool de riz", note: "jamais essayé" },
  { id: "excelsa", name: "Excelsa et liberica", note: "ton liberica a fait 6,8" },
  { id: "natural", name: "Arabica natural", note: "hors Afrique" },
  { id: "supernatural", name: "Supernatural, co-ferments et fûts", note: "curiosités" },
  { id: "tha1", name: "Variété THA1", note: "jamais goûtée" },
  { id: "rebuy", name: "Déjà essayé : rachats sûrs" },
  { id: "blends", name: "Assemblages pour la Brikka", note: "comme ton Lacàph" },
  { id: "blends-robusta", name: "Assemblages à dominante robusta, pour le phin et la Brikka" },
  { id: "washed-vn", name: "Arabica lavé vietnamien", note: "comme ton Balanced" },
  { id: "arabica-vn", name: "Arabica du Vietnam, procédé non écrit" },
];

/* What each shop writes about its delivery, in its own words, shortened.
   `fast`: two days or less promised, at least in the big cities. */
const BUY_SHOPS = {
  "Happy Tree Coffee": { delivery: "retrait à Hồ Chí Minh, 49 street 66, An Khánh ; aucune livraison écrite" },
  "iO Coffee": { delivery: "port offert dès 498 000 ₫" },
  "Bach-ery": { delivery: "commande par leur appli ou Zalo, port dès 20 000 ₫" },
  "Bean Bus": { delivery: "commande par téléphone ou Facebook, depuis Hải Phòng" },
  "Xơ Đăng Farm": { delivery: "partout au Vietnam, délai non écrit" },
  "Fin Coffee": { delivery: "2 à 4 jours, depuis Huế" },
  "BMT Coffee": { delivery: "torréfié le mardi, expédié le jeudi, depuis Buôn Ma Thuột ; port offert dès 300 000 ₫ selon la zone" },
  "Mộc Miên Coffee": { delivery: "depuis Đà Nẵng, port offert dès 500 000 ₫" },
  "Stupiducks": { delivery: "3 à 5 jours ouvrés au moins" },
  "Purio": { delivery: "Hồ Chí Minh 1 à 2 jours ouvrés, ailleurs 2 à 4", fast: true },
  "KOKE Kaffe": { delivery: "3 à 5 jours ouvrés, depuis Hồ Chí Minh" },
  "Blagu": { delivery: "Hồ Chí Minh 1 à 2 jours ouvrés, ailleurs 2 à 3", fast: true },
  "illy": { delivery: "Hồ Chí Minh 1 à 2 jours ouvrés, ailleurs 2 à 3", fast: true },
  "Lavazza": { delivery: "Sur commande, environ 1 semaine" },
  "Là Việt": { delivery: "3 à 5 jours" },
  "Ritachi": { delivery: "Délai à convenir, port offert dès 1 kg" },
  "XLIII Coffee": { delivery: "3 à 15 jours ouvrés" },
  "Mee Fee": { delivery: "3 à 5 jours, port offert dès 250 000 ₫" },
  "Zanya": { delivery: "Envoi sous 72 h, puis 1 à 2 jours ouvrés, port offert" },
  "Aeroco Coffee": { delivery: "Hồ Chí Minh 1 à 3 jours, Centre et Sud 3 à 5, Nord 5 à 7" },
  "Bana Café": { delivery: "2 à 7 jours" },
  "Alambé": { delivery: "4 à 5 jours en province" },
  "Trung Nguyên Legend": { delivery: "1 à 3 jours ouvrés dans les zones proches, 3 à 5 ailleurs" },
  "1864 Café": { delivery: "4 h dans le centre de Hồ Chí Minh", fast: true },
  "Sơn Pacamara": { delivery: "Envoi le jour même depuis Đà Lạt, puis 2 à 4 jours" },
  "Le J' Café": { delivery: "Hanoï et Hồ Chí Minh 3 à 5 jours, ailleurs 4 à 6" },
  "Cao Nguyên B'Lao": { delivery: "Hồ Chí Minh 1 à 2 jours, ailleurs 3 à 4", fast: true },
  "Cao Nguyên Coffee": { delivery: "Torréfié à la commande, environ 7 jours" },
  "From Cầu Đất": { delivery: "Hồ Chí Minh 3 à 5 jours, ailleurs 4 à 7" },
  "Tám Trình Coffee": { delivery: "Lâm Đồng 1 à 2 jours, ailleurs 3 à 7" },
  "Langfarm": { delivery: "3 à 5 jours" },
  "Lâm Cà Phê": { delivery: "Le jour même à Hồ Chí Minh et autour", fast: true },
  "Phúc Long": { delivery: "En ligne à 2 km ou moins d'un magasin, sinon en boutique" },
  "Father Coffee": { delivery: "3 à 5 jours" },
  "Hello 5 Coffee": { delivery: "2 à 3 jours, 3 à 5 en province" },
  "Fine Coffee Agency": { delivery: "2 à 3 jours ouvrés" },
  "J Studio Coffee": { delivery: "Préparé en 1 à 2 jours ouvrés, puis 1 à 5" },
  "Thom Coffee": { delivery: "Port offert partout, délai non dit" },
  "Gió Việt": { delivery: "Hanoï le jour même, ailleurs selon le transporteur", fast: true },
  "Đồng Phê Roastery": { delivery: "Préparé en 1 à 2 jours, puis 2 à 3 jours" },
  "Nam Hải Coffee": { delivery: "En ville 1 à 3 jours ouvrés, ailleurs 3 à 7" },
  "Sài Gòn An Thái": { delivery: "3 à 7 jours ouvrés" },
  "K Coffee (Phúc Sinh)": { delivery: "Hanoï et Hồ Chí Minh 1 à 2 jours, ailleurs 2 à 5", fast: true },
  "Building Coffee": { delivery: "Hồ Chí Minh le jour même avant 13 h, ailleurs 3 à 5 jours", fast: true },
  "RAAW Coffee Roastery": { delivery: "Hanoï le jour même avant midi, ailleurs 5 jours au plus", fast: true },
  "Blue in Green": { delivery: "Hồ Chí Minh 3 à 48 h, ailleurs 2 à 5 jours ouvrés", fast: true },
  "Dehavi": { delivery: "Port offert dès 299 000 ₫ avec le code du site, délai non dit" },
  "Volcano Coffee": { delivery: "Hồ Chí Minh 1 à 2 jours ouvrés, ailleurs 2 à 4", fast: true },
  "Mountain Pearl Roastery": { delivery: "Port offert dès 1 000 000 ₫, délai non dit" },
  "iCup Roasters": { delivery: "Hanoï 1 à 2 jours ouvrés, ailleurs non dit", fast: true },
  "9 Minutes to Miracle": { delivery: "Port offert dès 500 000 ₫, délai non dit" },
  "Every Half": { delivery: "Conditions du site : 5 km autour d'une boutique, à vérifier pour un sachet" },
  "Bùi Coffee Supply": { delivery: "Hồ Chí Minh 1 à 2 jours ouvrés, ailleurs 3 à 5, port offert dès 300 000 ₫", fast: true },
  "Robanme": { delivery: "Centre et Sud 1 à 3 jours, ailleurs 3 à 7" },
  "Epic Coffee Roaster": { delivery: "Hồ Chí Minh sous 24 h, ailleurs 1 à 5 jours (prix affichés hors TVA)", fast: true },
  "Roastology Lab": { delivery: "Préparé en 1 à 2 jours ouvrés, puis Hanoï 1 à 2, ailleurs 2 à 5" },
  "Cà Kể Specialty": { delivery: "Préparé en 1 à 2 jours, puis 1 à 5" },
  "Visty": { delivery: "Hanoï le jour même ou le lendemain, ailleurs 2 à 5 jours ouvrés", fast: true },
  "Ant Bee Coffee": { delivery: "Sous 24 h, 3 à 5 jours loin de Lâm Đồng", fast: true },
  "Flusso": { delivery: "Hanoï 1 à 2 jours, ailleurs 2 à 4", fast: true },
  "Purus Roastery": { delivery: "Port offert dès 750 000 ₫, délai non dit" },
  "Lâm Đồng FarmGo": { delivery: "Port offert dès 500 000 ₫, délai non dit" },
  "Mộc Nguyên Coffee": { delivery: "2 à 5 jours ouvrés" },
  "A-kopi": { delivery: "Tout le pays, paiement à la livraison, délai non dit" },
  "Dimension Coffee": { delivery: "3 à 5 jours" },
  "The Espresso": { delivery: "3 à 5 jours, port 30 000 ₫" },
  "Maison Coffee": { delivery: "Port 30 000 ₫, offert dès 500 000 ₫" },
  "Huyền Thoại Núi": { delivery: "2 à 7 jours" },
  "Quốc Lộc Coffee": { delivery: "1 à 5 jours" },
  "Siori Coffee": { delivery: "2 à 5 jours depuis Đà Lạt, port 30 000 ₫" },
  "DELIGHT Coffee Roasters": { delivery: "Hồ Chí Minh en 2 à 6 heures", fast: true },
  "DalatFarm": { delivery: "2 à 4 jours, port offert dès 350 000 ₫" },
  "Dak Yang Coffee": { delivery: "2 à 5 jours ouvrés" },
  "Message Coffee": { delivery: "2 à 3 jours, port 22 000 à 35 000 ₫" },
  "9Rô": { delivery: "1 à 4 jours ouvrés, port offert dès 300 000 ₫" },
  "1300'S Coffee": { delivery: "2 à 5 jours ouvrés au Sud et au Centre, port offert dès 500 000 ₫" },
  "Yêu Hạt": { delivery: "Préparé sous 24 h, puis 3 à 5 jours" },
  "GraJo Roaster": { delivery: "Partout au Vietnam, port et délai selon le transporteur" },
  "Coffee Tea": { delivery: "Port offert à Hanoï, ailleurs par transporteur" },
  "MHcoffee": { delivery: "Port offert dès 350 000 ₫, délai non dit" },
  "Nguyễn CPR": { delivery: "Hồ Chí Minh sous 24 h, ailleurs 2 à 4 jours", fast: true },
  "Tây Nguyên Soul": { delivery: "Hồ Chí Minh 8 à 24 h, port offert dès 599 000 ₫ ou 1 kg", fast: true },
  "Doctor Chay": { delivery: "2 à 3 jours ouvrés" },
  "Mr.Ro Coffee": { delivery: "Đà Nẵng 1 à 3 jours, autres villes 2 à 4, campagne 3 à 7" },
  "Fox Coffee": { delivery: "Hồ Chí Minh 1 à 3 jours ouvrés, ailleurs 2 à 7" },
  "Mokazana": { delivery: "Envoi sous 2 à 3 jours ouvrés, port offert à Hồ Chí Minh dès 400 000 ₫" },
  "Phát Thành": { delivery: "Jusqu'à 5 jours, port offert dès 1 000 000 ₫" },
  "True Cafe": { delivery: "Hồ Chí Minh 1 à 2 jours ouvrés, ailleurs 3 à 5", fast: true },
  "Golden Ant": { delivery: "1 à 3 jours selon la distance" },
  "Motherland Coffee": { delivery: "Par transporteur, port à ta charge, délai non dit" },
  "Xưởng Cà Phê": { delivery: "Sous 48 h après torréfaction, port offert dès 300 000 ₫" },
  "Arocka Coffee": { delivery: "Transport en plus, délai non dit" },
  "Hoi An Roastery": { delivery: "Commande par message, délai non dit" },
  "Hyan Coffee Roasters": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "Àla Cafe Roaster": { delivery: "Envoi depuis Đà Nẵng, délai non dit" },
  "Hạt Rừng": { delivery: "Envoi depuis Lâm Đồng, délai non dit" },
  "ATA Coffee": { delivery: "Envoi depuis Lâm Đồng, délai non dit" },
  "Oriberry Coffee": { delivery: "Envoi depuis Hanoï, délai non dit" },
  "Arcady Coffee": { delivery: "Envoi depuis Lâm Đồng, délai non dit" },
  "Coffilia": { delivery: "Envoi depuis Hanoï, délai non dit" },
  "Origin Vietnam": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "Lavasia7": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "TBCafe": { delivery: "Envoi depuis Huế, délai non dit" },
  "Jring Café": { delivery: "Envoi depuis Lâm Đồng, délai non dit" },
  "Daktri": { delivery: "Envoi depuis Đắk Lắk, délai non dit" },
  "DEN Coffee": { delivery: "Envoi depuis Gia Lai, délai non dit" },
  "RiV Coffee": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "The Cafe Land": { delivery: "Envoi depuis Hanoï, délai non dit" },
  "6 Thọ Coffee": { delivery: "Envoi depuis Lâm Đồng, délai non dit" },
  "Foji Premium Coffee": { delivery: "Envoi depuis Đắk Lắk, délai non dit" },
  "Nguyễn Bá Coffee": { delivery: "Envoi depuis Hanoï, délai non dit" },
  "Mavia Coffee": { delivery: "Envoi depuis Lâm Đồng, délai non dit" },
  "Le Plateau Coffee": { delivery: "Envoi depuis Khánh Hòa, délai non dit" },
  "Voido Coffee Roaster": { delivery: "Envoi depuis Lâm Đồng, délai non dit" },
  "La Kaféine": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "Khe Sanh Coffee": { delivery: "Envoi depuis Quảng Trị, délai non dit" },
  "Ông Chú Tây Nguyên": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "Teemay": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "Baka Coffee": { delivery: "Envoi depuis Gia Lai, délai non dit" },
  "Full City Coffee Roaster": { delivery: "Envoi depuis Hanoï, offert en ville dès 500 000 ₫" },
  "Coffeecherry": { delivery: "Envoi depuis Hanoï, délai non dit" },
  "Dakao Square": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "Goldland Coffee": { delivery: "Envoi depuis Đà Nẵng, délai non dit" },
  "Đất Cà Phê": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "Dat Kafe": { delivery: "Envoi depuis Hanoï, délai non dit" },
  "3C Roastery": { delivery: "Envoi depuis Hanoï, délai non dit" },
  "Siêu Bình Thường": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "Lot 23 Coffee": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "Afterbeans": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "Anakin": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "Intenso Coffee Roasters": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "Phan Coffee": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "MeGarden Coffee": { delivery: "Envoi depuis Lâm Đồng, délai non dit" },
  "Simexco": { delivery: "Envoi depuis Đắk Lắk, délai non dit" },
  "Enjoy Coffee": { delivery: "Envoi depuis Lâm Đồng, délai non dit" },
  "Jard'In": { delivery: "1 à 2 jours à Hà Nội, 2 à 7 jours ailleurs, port offert dès 1 000 000 ₫" },
  "Tà Cơn Khe Sanh": { delivery: "Port offert, délai non dit" },
  "Hương Việt Coffee": { delivery: "2 à 3 jours en express, 5 à 10 jours en standard" },
  "Virota": { delivery: "2 à 4 jours ouvrés, port offert dès 200 000 ₫" },
  "ANDAO Coffee Roastery": { delivery: "Prêt en 1 jour ouvré, depuis Nha Trang, port à ta charge" },
  "Đất Ban Mê": { delivery: "3 à 5 jours, depuis Buôn Ma Thuột" },
  "Lê's Path Coffee": { delivery: "Le jour même à Hồ Chí Minh, 2 à 3 jours ouvrés ailleurs" },
  "Cafe Tây Nguyên LC": { delivery: "1 à 5 jours" },
  "Tycoffee": { delivery: "1 à 7 jours" },
  "1500m Coffee": { delivery: "2 à 5 jours" },
  "Khesaca Coffee": { delivery: "Port offert dès 200 000 ₫, délai non dit" },
  "Sáu Nhung": { delivery: "3 à 5 jours, port offert dès 500 000 ₫" },
  "Nam San Coffee": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "Amino Coffee": { delivery: "Envoi depuis Hà Nội, délai non dit" },
  "Huy Khánh Coffee": { delivery: "Envoi depuis Hà Nội, délai non dit" },
  "Tâm Châu": { delivery: "Envoi depuis Lâm Đồng, délai non dit" },
  "Tây Nguyên Coffee": { delivery: "Envoi depuis Gia Lai, délai non dit" },
  "Alluvia": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "Black Sheep Coffee Roastery": { delivery: "Envoi depuis Lâm Đồng, délai non dit" },
  "RUNY Specialty Coffee": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "fefecoffee": { delivery: "Envoi depuis Đà Nẵng, délai non dit" },
  "Laha Coffee": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "Ikigai Coffee": { delivery: "Envoi depuis Hà Nội, délai non dit" },
  "Uni Coffee Roastery": { delivery: "Envoi depuis Hồ Chí Minh, délai non dit" },
  "Như Hương Coffee": { delivery: "Envoi depuis Đắk Lắk, délai non dit" },
  "RAW Coffee Roasters": { delivery: "Port offert dès 500 000 ₫, torréfié à Hải Phòng" },
  "Shin": { delivery: "1 à 3 jours à Hồ Chí Minh, 3 à 4 à Hà Nội, 3 à 5 ailleurs" },
  "Monday Coffee Lab": { delivery: "2 à 5 jours à Hà Nội et Hồ Chí Minh, 4 à 6 ailleurs, port offert au-delà de 700 000 ₫" },
  "Ilota Coffee": { delivery: "1 à 2 jours ouvrés à Hà Nội, 3 à 5 ailleurs, port offert" },
  "Gaia Cafe": { delivery: "Sous 3 jours à moins de 5 km de la boutique, ailleurs selon le transporteur" },
  "Coffee Concept": { delivery: "2 à 7 jours ouvrés, port offert dès 350 000 ₫" },
  "TUHO": { delivery: "1 à 5 jours dans tout le pays" },
  "Classic Coffee": { delivery: "1 à 2 jours à Pleiku et Hồ Chí Minh, 3 à 5 ailleurs" },
  "Cà phê Hồng Bảo": { delivery: "1 à 2 jours à Hồ Chí Minh, 2 à 5 ailleurs, 30 000 ₫, port offert dès 5 kg" },
  "Copha Coffee": { delivery: "Le jour même à Cần Thơ (jour ouvré), 3 à 5 jours ouvrés ailleurs" },
  "Roplus": { delivery: "Port offert dès 199 000 ₫" },
  "Mr. Phin": { delivery: "1 à 2 jours à Hồ Chí Minh, 2 à 4 ailleurs, port offert dès 500 000 ₫" },
  "King Coffee": { delivery: "2 à 5 jours ouvrés dans tout le pays" },
  "Quiet Altitude": { delivery: "1 à 3 jours ouvrés à Hà Nội, 3 à 5 ailleurs" },
  "Mê Trang": { delivery: "Port offert dès 100 000 ₫" },
  "Bebari": { delivery: "1 à 2 jours à Hồ Chí Minh, 1 à 3 en province, port offert en ville dès 600 000 ₫" },
  "O'petit Coffee": { delivery: "3 à 5 jours, port offert dès 3 000 000 ₫, depuis Đà Lạt" },
  "Hồ Phượng Coffee": { delivery: "1 à 3 jours ouvrés en ville, 2 à 7 dans les autres provinces" },
  "DaLaTa Coffee": { delivery: "1 à 2 jours à Đà Lạt et Hà Nội, 3 à 7 ailleurs" },
  "Papa Cafe": { delivery: "Livraison en 30 minutes à 1 heure autour de Thủ Đức, rien d'écrit pour le reste du pays" },
  "Buôn Mê Coffee": { delivery: "Sous 3 jours à moins de 5 km, ailleurs selon le transporteur" },
  "Folliet": { delivery: "Hồ Chí Minh centre le jour même ou le lendemain, 1 à 2 jours ouvrés dans les villes de province, 3 à 4 en zone rurale" },
  "Lavie Plateau Coffee": { delivery: "3 à 5 jours, port offert" },
  "Kaffie": { delivery: "1 à 2 jours à Hà Nội, Hồ Chí Minh et Vinh, 3 à 5 en périphérie" },
  "Caffè Carraro": { delivery: "1 à 2 jours ouvrés à Hồ Chí Minh, 2 à 3 ailleurs, port offert en province dès 2 500 000 ₫" },
  "The Local Beans": { delivery: "Livraison à Đà Nẵng dans un rayon de 15 km, rien d'écrit pour le reste du pays" },
  "Cup'n'Care": { delivery: "1 à 2 jours à Hồ Chí Minh et environs, 3 à 5 au loin, port offert dès 4 articles" },
  "Hoàng Hiệp Coffee": { delivery: "3 à 24 h à Hà Nội et Hồ Chí Minh, 2 à 5 jours ouvrés ailleurs" },
  "E-Coffee": { delivery: "Le jour même pour une commande avant 14 h, 2 à 4 jours jusqu'à 300 km" },
  "Haka Factory": { delivery: "Coursier Lalamove à Hà Nội et Hồ Chí Minh, 5 000 ₫ le km, aucun délai écrit" },
  "Lyon Coffee": { delivery: "1 à 2 jours ouvrés à Hồ Chí Minh et dans le delta, 2 à 5 ailleurs, 20 000 ₫, offert dès 3 000 000 ₫" },
  "Amber Specialty Coffee": { delivery: "Le jour même en ville pour une commande avant 15 h, aucun délai écrit ailleurs" },
  "EaTu Cafe": { delivery: "J&T dans tout le pays, 18 000 ₫ au Đắk Lắk et 25 000 ₫ ailleurs jusqu'à 3 kg, délai non dit" },
  "DaLaVi": { delivery: "Port offert dès 1 000 000 ₫" },
  "Farmer Coffee": { delivery: "Port offert dès 1 000 000 ₫" },
  "B'rule Coffee": { delivery: "Port offert dès 300 000 ₫" },
  "Cà Phê Sạch Vũng Tàu": { delivery: "3 à 5 jours en province" },
  "Gia Nguyên Roastery": { delivery: "1 à 2 jours ouvrés à Đà Nẵng, 3 à 5 ailleurs, port offert dès 500 000 ₫" },
  "Phin Lady": { delivery: "Par Farmers Market : 2 h en ville, 24 h en périphérie" },
  "TheorganiKcoffee": { delivery: "Par Farmers Market : 2 h en ville, 24 h en périphérie" },
  "Cà phê Cao Lâm": { delivery: "2 à 5 jours ouvrés, 30 000 ₫, port offert dès 300 000 ₫" },
  "ĐÌNH Roastery": { delivery: "Le jour même à Đà Nẵng, 2 à 4 jours ailleurs" },
  "Eros": { delivery: "Par Epicure : 12 à 24 h au centre de Hồ Chí Minh, port offert dès 3 000 000 ₫" },
};

// The coffees: filled by js/buy-*.js, loaded after this file.
const BUY_LIST = [];
const BUY_FIRST_READ = "2026-12-06";

/* ---------- Read in an entry ---------- */

const buyReadOn = c => c.read || BUY_FIRST_READ;
/* The price of 100 g, on the bag closest to 250 g: a 40 g sample or a 1 kg bag
   would not compare. 0 when no price goes with a weight. */
function buyPer100(c) {
  let best = null;
  (c.sizes || []).forEach(s => { if (!best || Math.abs(s[0] - 250) < Math.abs(best[0] - 250)) best = s; });
  return best ? Math.round(best[1] / best[0] * 100) : 0;
}
const buyWeight = g => (g >= 1000 ? String(g / 1000).replace(".", ",") + " kg" : g + " g");
function buyPriceText(c) {
  if (c.price) return c.price;
  return (c.sizes || []).slice().sort((a, b) => Math.abs(a[0] - 250) - Math.abs(b[0] - 250))
    .map(([g, vnd]) => String(vnd).replace(/\B(?=(\d{3})+$)/g, " ") + " ₫ / " + buyWeight(g)).join(", ");
}
// What is written on delivery: the sheet's own word first, else the shop's.
function buyDelivery(c) {
  const shop = BUY_SHOPS[c.roaster] || {};
  return { text: c.delivery || shop.delivery || "", fast: !!(c.delivery ? c.fast : shop.fast) };
}

/* The tags RECIPE_MAP speaks in (washed, natural, honey, fermented, robusta),
   read from the process as written and the species. */
function buyProcessTags(c) {
  const p = String(c.process || "").toLowerCase();
  const tags = [];
  if (/lav|wash|ướt/.test(p)) tags.push("washed");
  if (/natur|tự nhiên/.test(p)) tags.push("natural");
  if (/honey|mật ong/.test(p)) tags.push("honey");
  if (/ana[eé]ro|anoxi|mosto|ferment|levure|alcool|carboni|fût|yếm khí|lên men/.test(p)) tags.push("fermented");
  if (c.species === "robusta") tags.push("robusta");
  return tags;
}

/* The order of every list: what can be bought before what is sold out, picks
   first and the risky ones last; the coffee already ordered leads its
   verdict (it is on the shelf), then the top 10, then the lots a contest
   rewarded (js/buy-awards.js), then the sheets that prove both the stock and
   the whole beans. */
const buyProven = c => Number(c.stock === "in" && (c.beans === "yes" || c.beans === "choose"));
const BUY_VERDICT_RANK = { pick: 0, ok: 1, risky: 2, avoid: 3 };
// What Shopee's buyers say of a coffee, -1 when nobody looked. `proven`: enough of them for the mark to mean something.
function buyCrowd(c) {
  const [mark, reviews, sold, month] = c.crowd || [-1, -1, -1, -1];
  return { mark, reviews, sold, month: month || 0, proven: Number(month >= 20 || reviews >= 50) - Number(!c.crowd) };
}
function buyOrder(a, b) {
  return (Number(!!a.out) - Number(!!b.out)) || (BUY_VERDICT_RANK[a.verdict] - BUY_VERDICT_RANK[b.verdict]) ||
    (Number(b.state === "ordered") - Number(a.state === "ordered")) ||
    ((a.top || 99) - (b.top || 99)) || (buyAwardOf(buyAwards(a)) - buyAwardOf(buyAwards(b))) || (buyProven(b) - buyProven(a));
}

/* The coffees of the list for ONE recipe, in two groups:
   - advised: the research named this recipe for it, or the coffee and recipe
     table (COFFEE_RECIPE_MATRIX) gives it for the coffee's profile;
   - suits: neither, but the recipe brews its roast and its process
     (RECIPE_MAP), so it fits.
   `mapId` is the id whose RECIPE_MAP row speaks for the recipe (a family's
   head for its variants). Coffees to avoid are never listed. Worked out once
   per recipe: neither the list nor the tables move while the page lives. */
const buyRecipeMemo = new Map();
function buyForRecipe(recipeIds, mapId) {
  const memo = recipeIds.join() + ">" + mapId + ">" + BUY_LIST.length;
  if (buyRecipeMemo.has(memo)) return buyRecipeMemo.get(memo);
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
  const lists = { advised: advised.sort(buyOrder), suits: suits.sort(buyOrder) };
  buyRecipeMemo.set(memo, lists);
  return lists;
}
