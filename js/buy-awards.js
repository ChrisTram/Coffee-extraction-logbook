/* THE PROOFS OF QUALITY (v10.32): the contests won by the coffees to buy and
 * by their houses. Among 2,300 coffees « ok », a jury's blind tasting is what
 * the shops cannot write themselves.
 *
 * One line of BUY_AWARDS:
 *   coffee    the id of the entry whose very lot won, or
 *   house     the name of a roaster that won with a lot it does not name on
 *             its sheets: said of the house, never of its coffees
 *   contest   a key of BUY_CONTESTS
 *   year      0 when the shop does not say it
 *   rank      1, 2, 3..., or `medal` (gold, silver, bronze), or `top` (among
 *             the first n), or `stars` (Great Taste, 1 to 3), or nothing when only the score is known
 *   on        what was judged: arabica, robusta, liberica
 *   score     out of 100
 *   url       where it was read
 *   said      true when only the shop says it: no published result was found
 *   note      in French like the entries, what changes the meaning of the prize
 *
 * Only juries that taste blind and publish a rank or a medal enter: no paid
 * label, no brand prize, no barista's title (the person won, not the bag).
 *
 * To complete after each contest: tools/buying-guide/README.md. No DOM here. */
"use strict";

const BUY_CONTESTS = {
  vac: "Vietnam Amazing Cup",
  vcpc: "Vietnam Coffee Producer Competition",
  gca: "Global Coffee Awards",
  seagcc: "SEA Green Coffee Competition",
  vgcc: "VGCC",
  coe: "Cup of Excellence",
  taste: "Great Taste Awards",
  bean: "Golden Bean Australasia",
  atoh: "Africa Taste of Harvest",
  shops: "Asia-Pacific 100 Best Coffee Shops",
};
// On a badge there is room for two words.
const BUY_CONTESTS_SHORT = { vac: "Amazing Cup", vcpc: "VCPC", gca: "Global Coffee Awards", seagcc: "SEA GCC", vgcc: "VGCC", coe: "Cup of Excellence", taste: "Great Taste", bean: "Golden Bean", atoh: "Taste of Harvest", shops: "100 Best Shops" };

const VAC_2026 = "https://nhandan.vn/cong-bo-ket-qua-va-trao-giai-cuoc-thi-ca-phe-dac-san-viet-nam-2026-post958599.html";
const VAC_2025 = "https://nhandan.vn/cong-bo-ket-qua-va-trao-giai-cuoc-thi-ca-phe-dac-san-viet-nam-2025-post875730.html";
const VAC_2024 = "https://baogialai.com.vn/cong-bo-ket-qua-cuoc-thi-ca-phe-dac-san-viet-nam-2024-post275591.html";
const VCPC_EVERY_HALF = "https://cafebiz.vn/every-half-coffee-cua-nguyen-hai-ninh-bao-tin-vui-176260621203438488.chn";
const VCPC_SOUL = "https://soulcoffee.vn/blogs/news/soul-fine-robusta-dat-top-1-va-top-3-robusta-tai-vietnam-coffee-producer-competition-2026";
const GCA_EVERY_HALF = "https://www.awardedcoffee.com/en/directory/every-half-coffee-roasters";
const GCA_VIETNAM = "https://www.awardedcoffee.com/en/directory/country/vietnam";
const BEST_SHOPS = "https://www.theatlasindex.com/awards/asia-pacifics-100-best-coffee-shops/";

const LACAPH_TASTE = "https://www.lacaph.com/local-stories/award-winning-vietnamese-coffee-lacaph-wins-great-taste-awards";
const LACAPH_BEAN = "https://cafebiz.vn/thuong-hieu-ca-phe-viet-nam-duoc-vinh-danh-the-gioi-176250126201503143.chn";

const BUY_AWARDS = [
  // ---------- The very lot ----------
  { coffee: "ant-fine-robusta-bup-tim-top-1-vietnam-amazing", contest: "vac", year: 2026, rank: 1, on: "robusta", score: 85.94, url: VAC_2026 },
  { coffee: "monstera-8ro-top-2-amazing-cup-2026", contest: "vac", year: 2026, rank: 2, on: "arabica", score: 85.25, url: VAC_2026 },
  { coffee: "pun-no1-arabica-natural-top-1-ca-phe-dac-san-v", contest: "vac", year: 2025, rank: 1, on: "arabica", score: 84.79, url: VAC_2025 },
  { coffee: "pun-no1-arabica-natural-top-1-ca-phe-dac-san-v", contest: "vac", year: 2024, rank: 1, on: "arabica", score: 85.29, url: VAC_2024 },
  { coffee: "pun-my-arabica-honey-top-3-ca-phe-dac-san-viet", contest: "vac", year: 2024, rank: 3, on: "arabica", score: 85.14, url: VAC_2024 },
  { coffee: "the-espresso-anchor-fine-robusta-lam-ha", contest: "vac", year: 2024, rank: 3, on: "robusta", score: 84.5, url: VAC_2024 },
  { coffee: "lavasia7-ray-rung", contest: "vac", year: 2024, rank: 2, on: "arabica", score: 85.18, url: VAC_2024 },
  { coffee: "everyhalf-cumgar", contest: "gca", year: 2026, medal: "silver", on: "robusta", url: GCA_EVERY_HALF },
  { coffee: "everyhalf-mdrak", contest: "gca", year: 2026, medal: "gold", on: "liberica", url: GCA_EVERY_HALF },
  { coffee: "everyhalf-midnight", contest: "gca", year: 2026, medal: "gold", url: GCA_EVERY_HALF, note: "jugé en flat white, avec un lait végétal" },
  { coffee: "everyhalf-ban-sac", contest: "gca", year: 2026, medal: "bronze", url: GCA_EVERY_HALF, note: "inscrit sous son nom anglais, Proud of Vietnam For Filter" },
  { coffee: "everyhalf-cumgar", contest: "vcpc", year: 2026, top: 3, on: "robusta", url: "https://www.everyhalf.vn/crafted-in-vietnam/cpg-fine-robusta-cu-m-gar-200gr", said: true },
  { coffee: "soul-soulful-ngot-brewing-fine-robusta-can-wine", contest: "vcpc", year: 2026, rank: 1, on: "robusta", score: 87.21, url: VCPC_SOUL, said: true },
  { coffee: "soul-ngot-yeast", contest: "vcpc", year: 2026, rank: 3, on: "robusta", score: 86.85, url: VCPC_SOUL, said: true },
  { coffee: "ray-rung-arabica-mang-den-specialty-top-2-vcpc-2025", contest: "vcpc", year: 2025, rank: 2, on: "arabica", url: "https://rayrung.com/san-pham/ca-phe-arabica/", said: true },
  { coffee: "full-city-forest-sweet", contest: "vcpc", year: 2026, rank: 2, on: "arabica", url: "https://fullcitycoffeeroaster.com/product.html?id=forest-sweet", said: true },
  { coffee: "1500m-s4-arabica-cau-dat", contest: "vcpc", year: 2025, top: 10, on: "arabica", score: 85.71, url: "https://1500mcoffee.com/1500m-coffee-vui-mung-lot-top-10-arabica-viet-nam-2025/", said: true },
  { coffee: "monstera-fine-ro-giai-3-sea-gcc-2026", contest: "seagcc", year: 2026, rank: 3, on: "robusta", url: "https://monstera.coffee/product/vietnam-fine-robusta-giai-3-sea-gcc-2026-8ro/", said: true },
  { coffee: "monstera-fine-ro-giai-3-sea-gcc-2026", contest: "vcpc", year: 2026, rank: 4, on: "robusta", url: "https://shopee.vn/product/1512683684/27745538982", said: true },
  { coffee: "monstera-fine-ro-giai-3-sea-gcc-2026", contest: "vac", year: 2026, rank: 9, on: "robusta", url: "https://shopee.vn/product/1512683684/27745538982", said: true },
  { coffee: "ala-purple-banana-robusta", contest: "vac", year: 2025, rank: 1, on: "robusta", url: "https://shopee.vn/product/209139970/26973197963", said: true },
  { coffee: "ala-quang-tri-natural", contest: "vac", year: 0, rank: 1, on: "arabica", url: "https://shopee.vn/product/209139970/16697407915", said: true },
  { coffee: "ala-quang-tri-honey", contest: "vac", year: 2025, rank: 5, on: "arabica", url: "https://shopee.vn/product/209139970/12623564170", said: true },
  { coffee: "the-espresso-sea-breeze-specialty-arabica-mang-den-natu", contest: "vac", year: 2024, rank: 8, on: "arabica", url: "https://shop.theespresso.vn/products/sea-breeze-arabica-mang-den-top-8-amazingcup", said: true },
  { coffee: "message-arabica-specialty-top-2-amazing-cup-2022", contest: "vac", year: 2022, rank: 2, on: "arabica", url: "https://messagecoffee.com/products/ca-phe-dac-san-arabica-top-2amazing-cup-2022-cafe-specialty-arabica-gu-tinh-te-tu-message-coffee-goi-200g", said: true },
  { coffee: "cherry-fine-robusta-honey", contest: "vac", year: 2024, on: "robusta", score: 83.89, url: "https://coffeecherry.vn/fine-robusta-honey-150.html", said: true },
  { coffee: "meefee-fine-robusta-thien-truong", contest: "vac", year: 2020, on: "robusta", score: 84.57, url: "https://www.meefee.vn/products/ca-phe-fine-robusta-thien-truong", said: true },
  { coffee: "9min-fine-robusta-natural-dak-lak-86-83", contest: "vgcc", year: 0, on: "robusta", score: 86.83, url: "https://shopee.vn/product/975949949/22446666570", said: true },
  { coffee: "1857-ethiopia-guji-hambella-wate", contest: "atoh", year: 2025, rank: 1, on: "arabica", url: "https://shopee.vn/product/92369536/42878603948", said: true },
  { coffee: "96b-ethiopias-cup-of-excellence-2021-champion", contest: "coe", year: 2021, rank: 1, on: "arabica", score: 90.6, url: "https://allianceforcoffeeexcellence.org/ethiopia-2021/", note: "premier d'Éthiopie" },
  // Two international juries that taste blind, for the house of the Traditional.
  { coffee: "lacaph-filter", contest: "taste", year: 2025, stars: 1, url: LACAPH_TASTE, said: true },
  { coffee: "lacaph-filter", contest: "bean", year: 2024, medal: "bronze", url: LACAPH_BEAN },
  { coffee: "lacaph-espresso", contest: "bean", year: 2024, medal: "bronze", url: LACAPH_BEAN },
  { coffee: "lacaph-luy-blend", contest: "taste", year: 2025, stars: 1, url: LACAPH_TASTE, said: true },
  { coffee: "lacaph-luy-blend", contest: "bean", year: 2024, medal: "silver", url: LACAPH_BEAN },
  { coffee: "lacaph-phin", contest: "taste", year: 2025, stars: 2, url: LACAPH_TASTE, said: true },
  { coffee: "lacaph-phin", contest: "bean", year: 2024, medal: "silver", url: LACAPH_BEAN, note: "jugé avec du lait" },
  { coffee: "everyhalf-champion", contest: "seagcc", year: 2026, rank: 1, on: "robusta", score: 86.68, url: "https://www.everyhalf.vn/en/news/origin-stories/dieu-gi-lam-nen-su-khac-biet-cua-fine-robusta-the-champion", said: true },
  { coffee: "everyhalf-cumgar", contest: "gca", year: 2025, medal: "gold", on: "robusta", url: GCA_VIETNAM },
  { coffee: "everyhalf-proud-vn", contest: "gca", year: 2025, medal: "bronze", url: GCA_VIETNAM, note: "jugé en flat white, avec un lait végétal" },
  { coffee: "dimension-honduras-finca-el-rubi-1-coe-2025", contest: "coe", year: 2025, rank: 1, on: "arabica", score: 89.65, url: "https://allianceforcoffeeexcellence.org/honduras-2025/", note: "premier des Parainema du Honduras" },
  { coffee: "alamain-liberica-hibiscus", contest: "seagcc", year: 2024, rank: 1, on: "liberica", url: "https://madamhuongcoffee.com/en", said: true },
  // ---------- The house, with another lot or one it does not name ----------
  { house: "Ant Bee Coffee", contest: "vac", year: 2026, rank: 1, on: "robusta", score: 85.94, url: VAC_2026 },
  { house: "Bùi Coffee Supply", contest: "vac", year: 2026, rank: 3, on: "robusta", score: 85.88, url: "https://en.vietnamplus.vn/vietnam-amazing-cup-2026-reinforces-quality-benchmark-for-specialty-coffee-sector-post341837.vnp" },
  { house: "Tamba Coffee", contest: "vac", year: 2026, rank: 1, on: "arabica", score: 85.3, url: VAC_2026 },
  { house: "Aeroco Coffee", contest: "vac", year: 2026, rank: 3, on: "arabica", score: 85.18, url: "https://vinanet.vn/tu-hao-hang-viet/vinh-danh-ca-phe-dac-san-viet-nam-xuat-sac-nhat-2026-811966.html" },
  { house: "Aeroco Coffee", contest: "vcpc", year: 2026, rank: 1, on: "arabica", score: 88, url: "https://tuoitre.vn/nld/thuong-thuc-ly-cafe-dat-8800-tai-vcpc-2026-top-1-aribica-coffee-producer-196260624170413425.htm" },
  { house: "Pun Coffee", contest: "vac", year: 2025, rank: 1, on: "arabica", score: 84.79, url: VAC_2025 },
  { house: "Quốc Lộc Coffee", contest: "vac", year: 2025, rank: 3, on: "arabica", score: 84.67, url: VAC_2025 },
  { house: "Rẩy Rừng", contest: "vac", year: 2024, rank: 2, on: "arabica", score: 85.18, url: VAC_2024 },
  { house: "The Espresso", contest: "vac", year: 2024, rank: 3, on: "robusta", score: 84.5, url: VAC_2024 },
  { house: "Every Half", contest: "gca", year: 2026, medal: "gold", on: "liberica", url: GCA_EVERY_HALF },
  { house: "Every Half", contest: "vcpc", year: 2026, rank: 2, on: "robusta", score: 87.08, url: VCPC_EVERY_HALF },
  { house: "Every Half", contest: "vcpc", year: 2026, rank: 3, on: "arabica", score: 87.42, url: VCPC_EVERY_HALF },
  { house: "Soul Specialty Coffee", contest: "seagcc", year: 2025, rank: 1, on: "liberica", url: "https://seagreen.coffee/sea-green-coffee-competition-2025" },
  { house: "Soul Specialty Coffee", contest: "vcpc", year: 2026, rank: 1, on: "robusta", score: 87.21, url: VCPC_SOUL, said: true },
  { house: "Soul Specialty Coffee", contest: "seagcc", year: 2024, rank: 5, on: "robusta", url: "https://soulcoffee.vn/blogs/soul-achievements/hang-5-trong-top-10-60-mau-tu-6-quoc-gia-tai-seagcc", said: true },
  { house: "Every Half", contest: "seagcc", year: 2026, rank: 1, on: "robusta", score: 86.68, url: "https://www.everyhalf.vn/en/news/origin-stories/dieu-gi-lam-nen-su-khac-biet-cua-fine-robusta-the-champion", said: true },
  { house: "Lacàph", contest: "taste", year: 2025, stars: 2, url: LACAPH_TASTE, said: true },
  { house: "Lacàph", contest: "bean", year: 2024, medal: "silver", url: LACAPH_BEAN },
  { house: "Intenso Coffee Roasters", contest: "seagcc", year: 2024, rank: 10, on: "arabica", url: "https://www.coffeeinstitute.org/post/southeast-asia-green-coffee-competition" },
  { house: "iO Coffee", contest: "gca", year: 2026, medal: "silver", url: GCA_VIETNAM, note: "pour son Iopresso, jugé en flat white, avec un lait végétal" },
  { house: "Happy Tree Coffee", contest: "seagcc", year: 2025, rank: 3, on: "liberica", url: "https://libericavietnam.vn/", said: true },
  { house: "Blue in Green", contest: "gca", year: 2026, medal: "bronze", url: GCA_VIETNAM },
  { house: "Lacàph", contest: "shops", year: 2026, rank: 29, url: BEST_SHOPS },
  { house: "Le J' Café", contest: "shops", year: 2026, rank: 54, url: BEST_SHOPS },
];

/* ---------- Read in it ---------- */

/* The weight of a prize, the smallest first: its rank, two places lost for
   each year behind the latest contest, four when only the shop says it or when
   it was judged with milk (Chris drinks it black). A score
   without a rank is a proof, a weak one. */
const BUY_AWARD_YEAR = Math.max(...BUY_AWARDS.map(a => a.year));
const BUY_MEDALS = { gold: 1, silver: 2, bronze: 3 };
const buyAwardWeight = a => (a.rank || BUY_MEDALS[a.medal] || (a.stars && 5 - a.stars) || a.top || 15) + (BUY_AWARD_YEAR - (a.year || 2022)) * 2 + (a.said ? 4 : 0) + (/lait/.test(a.note) ? 4 : 0);
const BUY_NO_AWARD = 999;

const buyAwardMaps = { coffee: new Map(), house: new Map() };
BUY_AWARDS.slice().sort((a, b) => buyAwardWeight(a) - buyAwardWeight(b)).forEach(a => {
  const key = a.coffee ? "coffee" : "house", m = buyAwardMaps[key];
  if (!m.has(a[key])) m.set(a[key], []);
  m.get(a[key]).push(a);
});
// The prizes of a coffee's own lot, and those of a house, the best first.
const buyAwards = c => buyAwardMaps.coffee.get(c.id) || [];
const buyHouseAwards = name => buyAwardMaps.house.get(name) || [];
const buyAwardOf = list => (list.length ? buyAwardWeight(list[0]) : BUY_NO_AWARD);
