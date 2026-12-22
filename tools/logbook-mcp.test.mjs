/* Tests of the catalog MCP server, no network, no file written.
 *
 *   node tools/logbook-mcp.test.mjs
 *
 * The server runs in-process against the REAL Worker (worker/index.js, so
 * the bearer check and handleSync) backed by a fake one-row D1. The token is
 * a fake value passed in memory. What is checked: the protocol, every tool,
 * that a write sends only its own rows and leaves the others and the
 * tombstones alone, that the one deletion (delete_bag, v9.47) lays one
 * tombstone for one bag and nothing else, and that the token never shows in
 * any output. */

import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import worker from "../worker/index.js";
import { createLogbookServer, loadApp, readToken, checkedBaseUrl, DEFAULT_PROTOCOL, TOOLS } from "./logbook-mcp.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

let failures = 0;
function check(label, condition, detail) {
  if (!condition) failures += 1;
  console.log(`${condition ? "OK  " : "FAIL"} ${label}${!condition && detail ? ` -> ${detail}` : ""}`);
}

const TOKEN = "fake-test-token-0123456789abcdefghijklmnopqrstuv";
const T = Date.now() - 3600000;
const seed = {
  schema: 23,
  tables: {
    coffees: [
      { id: "c1", updated_at: T, name: "Ethiopia Guji", roaster: "Shin", roast: "Claire", process: "Nature", bag_size_g: 200, price_vnd: 150000, active: 1, added_date: "2026-09-01" },
      { id: "c2", updated_at: T, name: "Ethiopia Sidamo", roaster: "Shin", roast: "Claire", process: "Lavé", bag_size_g: 200, active: 1, added_date: "2026-09-01" },
      { id: "c3", updated_at: T, name: "Kenya AA", roaster: "Là Việt", active: 0, added_date: "2026-08-01" },
    ],
    extractions: [
      { id: "e1", updated_at: T, date_time: "2026-09-20T08:15", coffee_id: "c1", method: "Switch", recipe: "Switch 1:15",
        dose_g: 15, water_g: 225, grind_dial: "1.5.0", temperature_c: 92, total_time_s: 190, score_10: 8,
        descriptors: "fruité, sucré", comment: "très bon" },
      { id: "e2", updated_at: T, date_time: "2026-09-21T08:15", coffee_id: "c2", method: "Brikka", recipe: "Brikka classique",
        dose_g: 16, water_g: 150, score_10: 6 },
    ],
    recipes: [
      { id: "r1", updated_at: T, name: "Switch 1:15", method: "Switch", dose: 15, water: 225, active: 1 },
      { id: "r2", updated_at: T, name: "Brikka classique", method: "Brikka", dose: 16, water: 150, active: 1 },
      { id: "r3", updated_at: T, name: "Recette cachée", method: "Switch", dose: 15, water: 225, active: 0 },
    ],
    cups: [],
    purchases: [],
    settings: [{ id: "moi", updated_at: T, dose_g: 15, schema_version: 25 }],
  },
  tombstones: { coffees: { gone: T - 1000 }, extractions: { e0: T - 2000 }, recipes: {}, cups: {}, purchases: {}, settings: {} },
};

function makeDb(doc) {
  const docs = new Map([["state", JSON.stringify(doc)]]);
  return {
    docs,
    exec: async () => {},
    prepare: sql => ({
      bind: (...args) => ({
        first: async () => {
          // The document's write is an upsert that returns its row (v10.00).
          if (/^INSERT/.test(sql)) { docs.set(args[0], args[1]); return { updated_at: args[2] }; }
          return docs.has(args[0]) ? { payload: docs.get(args[0]) } : null;
        },
        run: async () => { if (/^INSERT/.test(sql)) docs.set(args[0], args[1]); },
      }),
    }),
  };
}

const app = loadApp();
const outputs = [];
const logs = [];
const requests = [];

function makeServer({ db, token, envToken, fetchOverride }) {
  const env = {
    AUTH_USERNAME: "Chris", AUTH_PASSWORD: "correct-horse", AUTH_SECRET: "signing-key-for-tests",
    ASSETS: { fetch: async () => new Response("site") },
    DB: db, TOOLS_TOKEN: envToken === undefined ? TOKEN : envToken,
  };
  const fetch = fetchOverride || (async (url, init) => {
    requests.push({ url, method: init.method, body: JSON.parse(init.body) });
    return worker.fetch(new Request(url, init), env);
  });
  return createLogbookServer({
    app, fetch, getToken: () => token, baseUrl: "https://site.test", version: "test",
    log: line => logs.push(line),
  });
}

const stored = db => JSON.parse(db.docs.get("state"));
const rowOf = (db, table, id) => stored(db).tables[table].find(r => r.id === id);
async function call(server, name, args) {
  const res = await server.handleMessage({ jsonrpc: "2.0", id: outputs.length + 1, method: "tools/call", params: { name, arguments: args } });
  outputs.push(JSON.stringify(res));
  const result = res.result || {};
  return { text: (result.content && result.content[0] && result.content[0].text) || "", isError: !!result.isError, raw: res };
}

const db = makeDb(seed);
const server = makeServer({ db, token: TOKEN });

// 1. Protocol
{
  const init = await server.handleMessage({ jsonrpc: "2.0", id: 1, method: "initialize",
    params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "1" } } });
  outputs.push(JSON.stringify(init));
  check("initialize echoes the client's protocol version", init.result.protocolVersion === "2025-03-26");
  check("initialize names the server coffee-logbook", init.result.serverInfo.name === "coffee-logbook");
  check("initialize announces the tools capability", !!init.result.capabilities.tools);
  const bare = await server.handleMessage({ jsonrpc: "2.0", id: 2, method: "initialize", params: {} });
  check("without a client version, 2025-06-18", bare.result.protocolVersion === DEFAULT_PROTOCOL && DEFAULT_PROTOCOL === "2025-06-18");
  check("notifications/initialized gets no answer",
    (await server.handleMessage({ jsonrpc: "2.0", method: "notifications/initialized" })) === null);
  const ping = await server.handleMessage({ jsonrpc: "2.0", id: 3, method: "ping" });
  check("ping answers an empty result", ping.id === 3 && JSON.stringify(ping.result) === "{}");
  const unknown = await server.handleMessage({ jsonrpc: "2.0", id: 4, method: "resources/list" });
  check("an unknown method gets -32601", unknown.error && unknown.error.code === -32601);
  const parse = JSON.parse(await server.handleLine("{not json"));
  check("unreadable JSON gets -32700", parse.error && parse.error.code === -32700 && parse.id === null);
  const badTool = await server.handleMessage({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "delete_coffee", arguments: {} } });
  check("an unknown tool gets -32602", badTool.error && badTool.error.code === -32602);

  const list = await server.handleMessage({ jsonrpc: "2.0", id: 6, method: "tools/list" });
  const names = list.result.tools.map(t => t.name);
  check("tools/list gives the ten tools",
    JSON.stringify(names) === JSON.stringify(["list_coffees", "get_coffee", "add_coffee", "edit_coffee", "archive_coffee", "add_bag", "delete_bag", "correct_stock", "add_cup", "recent_cups"]),
    names.join());
  check("one tool deletes, and only a bag: none deletes a coffee or a cup", JSON.stringify(names.filter(n => /delete|remove/.test(n))) === '["delete_bag"]');
  check("delete_bag requires the coffee and the bag", JSON.stringify(TOOLS.find(t => t.name === "delete_bag").inputSchema.required) === '["coffee","bag"]');
  check("every tool has a description and an object schema",
    list.result.tools.every(t => t.description && t.inputSchema && t.inputSchema.type === "object"));
  check("add_coffee requires the name", JSON.stringify(TOOLS.find(t => t.name === "add_coffee").inputSchema.required) === '["name"]');
  check("the server sends the app's schema", server.schema === 30);
}

// 2. Reading
{
  requests.length = 0;
  const r = await call(server, "list_coffees", {});
  check("list_coffees lists the active coffees", !r.isError && r.text.includes("Ethiopia Guji") && r.text.includes("Ethiopia Sidamo"), r.text);
  check("but not the archived one by default", !r.text.includes("Kenya AA"));
  check("a read is one POST with an empty payload at the app schema",
    requests.length === 1 && requests[0].method === "POST" && requests[0].body.schema === 30 &&
    Object.keys(requests[0].body.tables).length === 0 && Object.keys(requests[0].body.tombstones).length === 0);
  check("the call goes to the tools endpoint", requests[0].url === "https://site.test/api/tools/sync");
  const all = await call(server, "list_coffees", { include_archived: true });
  check("include_archived shows the archived coffee", all.text.includes("Kenya AA") && all.text.includes("archivé"));
  check("the document is untouched by reads", JSON.stringify(stored(db).tables) === JSON.stringify(seed.tables) &&
    JSON.stringify(stored(db).tombstones) === JSON.stringify(seed.tombstones));

  const one = await call(server, "get_coffee", { coffee: "ethiopia GUJI" });
  check("get_coffee by name, case-insensitive", !one.isError && one.text.includes("[id c1]") && one.text.includes("Tasses : 1"), one.text);
  const accent = await call(server, "get_coffee", { coffee: "la viet" });
  check("get_coffee ignores accents", accent.text.includes("[id c3]"), accent.text);
  const byId = await call(server, "get_coffee", { coffee: "c2" });
  check("get_coffee by id", byId.text.includes("Ethiopia Sidamo"));
  const amb = await call(server, "get_coffee", { coffee: "ethiopia" });
  check("an ambiguous name returns the candidates", !amb.isError && amb.text.includes("Plusieurs cafés") &&
    amb.text.includes("[id c1]") && amb.text.includes("[id c2]"), amb.text);
  const none = await call(server, "get_coffee", { coffee: "Panama" });
  check("an unknown name is a clear error", none.isError && none.text.includes("Aucun café"));

  const cups = await call(server, "recent_cups", {});
  check("recent_cups lists the last cups, newest first, without the estimated temperatures of before 12 Oct (v9.81)", cups.text.indexOf("Ethiopia Sidamo") < cups.text.indexOf("Ethiopia Guji") &&
    cups.text.includes("note 8/10") && cups.text.includes("mouture 1.5.0") && !cups.text.includes("92 °C") &&
    cups.text.includes("temps 3:10") && cups.text.includes("fruité, sucré") && cups.text.includes("très bon"), cups.text);
  const cupsOne = await call(server, "recent_cups", { coffee: "guji", limit: 5 });
  check("recent_cups for one coffee", cupsOne.text.includes("Ethiopia Guji") && !cupsOne.text.includes("Brikka classique"), cupsOne.text);
}

// 3. Ambiguity and refusals write nothing
{
  const before = JSON.stringify(stored(db).tables);
  requests.length = 0;
  const amb = await call(server, "edit_coffee", { coffee: "ethiopia", process: "Honey" });
  check("an ambiguous edit does nothing", amb.text.includes("rien n'a été modifié") && JSON.stringify(stored(db).tables) === before);
  check("and sends no row", requests.every(r => Object.keys(r.body.tables).length === 0));
  const recipe = await call(server, "add_coffee", { name: "Brésil Cerrado", recommended_recipe: "Inexistante" });
  check("an unknown recipe is refused", recipe.isError && recipe.text.includes("Recette inconnue"), recipe.text);
  check("listing the recipe names", recipe.text.includes("Switch 1:15") && recipe.text.includes("Brikka classique"));
  check("only the live ones", !recipe.text.includes("Recette cachée"));
  const dup = await call(server, "add_coffee", { name: "ethiopia guji", roaster: "SHIN" });
  check("a duplicate active coffee is refused", dup.isError && dup.text.includes("existe déjà"), dup.text);
  const badDate = await call(server, "add_coffee", { name: "Brésil", roast_date: "2026-02-31" });
  check("an impossible date is refused", badDate.isError && badDate.text.includes("Date invalide"));
  const badRoast = await call(server, "add_coffee", { name: "Brésil", roast: "Blonde" });
  check("an unknown roast is refused", badRoast.isError && badRoast.text.includes("Claire, Medium claire, Medium, Medium foncée, Foncée"));
  const appRoasts = readFileSync(join(ROOT, "js/recipes.js"), "utf8").match(/const ROAST_LEVELS = (\[[^\]]*\])/);
  const mcpRoasts = readFileSync(join(ROOT, "tools/logbook-mcp.mjs"), "utf8").match(/const ROASTS = (\[[^\]]*\])/);
  check("the connector takes the app's five roast levels", !!appRoasts && !!mcpRoasts && appRoasts[1] === mcpRoasts[1]);
  check("none of the refusals wrote anything", JSON.stringify(stored(db).tables) === before);
}

// 4. add_coffee, add_bag, list_coffees: 250 g remaining
let newId = "";
{
  requests.length = 0;
  const today = app.DATA_SCHEMA.localDateToday();
  const add = await call(server, "add_coffee", { name: "Colombia Huila", roaster: "Shin", roast: "medium", process: "Lavé",
    bag_size_g: 250, price_vnd: 180000, recommended_method: "Switch", recommended_recipe: "switch 1:15", pre_ground: false });
  check("add_coffee succeeds", !add.isError && add.text.includes("Café ajouté"), add.text);
  newId = (/\[id (c[^\]]+)\]/.exec(add.text) || [])[1] || "";
  const row = rowOf(db, "coffees", newId);
  check("the coffee is stored with an app id", !!row && /^c[a-z0-9]{6,}$/.test(newId), newId);
  check("normalised like the app (roast and recipe canonical, added today, active)",
    row && row.roast === "Medium" && row.recommended_recipe === "Switch 1:15" && row.added_date === today && row.active === 1 &&
    row.pre_ground === 0 && row.real_coffee_pct === 100, JSON.stringify(row));
  check("stamped now", row && row.updated_at > T && Math.abs(row.updated_at - Date.now()) < 60000);
  const write = requests.filter(r => Object.keys(r.body.tables).length)[0];
  check("the write sends only the new row", write && write.body.tables.coffees.length === 1 &&
    Object.keys(write.body.tables).join() === "coffees" && Object.keys(write.body.tombstones).length === 0, JSON.stringify(write && write.body));
  check("the other rows are untouched", JSON.stringify(stored(db).tables.coffees.filter(c => c.id !== newId)) === JSON.stringify(seed.tables.coffees) &&
    JSON.stringify(stored(db).tables.extractions) === JSON.stringify(seed.tables.extractions));
  check("the tombstones are untouched", JSON.stringify(stored(db).tombstones) === JSON.stringify(seed.tombstones));
  check("a read and a write, nothing else", requests.length === 2 && requests.every(r => r.method === "POST"));

  const bag = await call(server, "add_bag", { coffee: "colombia", bag_size_g: 250 });
  check("add_bag succeeds", !bag.isError && bag.text.includes("Sachet ajouté") && bag.text.includes("ouvert le " + today), bag.text);
  const bags = stored(db).tables.purchases;
  check("one bag stored, opened today, bought today", bags.length === 1 && bags[0].coffee_id === newId &&
    bags[0].opened_date === today && bags[0].purchase_date === today && /^a/.test(bags[0].id), JSON.stringify(bags));
  check("the coffee follows its bag like addPurchase (size, price, roast date)", rowOf(db, "coffees", newId).bag_size_g === 250 &&
    rowOf(db, "coffees", newId).price_vnd === 180000 && rowOf(db, "coffees", newId).roast_date === "");

  const list = await call(server, "list_coffees", {});
  const line = list.text.split("\n").find(l => l.includes("Colombia Huila")) || "";
  check("list_coffees shows 250 g remaining", line.includes("reste 250 g sur 250 g"), line);
  check("and the opening date", line.includes("ouvert le " + today), line);
  check("and the recommended method and recipe", line.includes("méthode Switch") && line.includes("Switch 1:15"), line);

  const withBag = await call(server, "add_coffee", { name: "Guatemala", roaster: "Shin", bag_size_g: 340, opened_today: true });
  const gid = (/\[id (c[^\]]+)\]/.exec(withBag.text) || [])[1];
  check("add_coffee with opened_today also creates the first bag",
    stored(db).tables.purchases.some(p => p.coffee_id === gid && p.opened_date === today && p.bag_size_g === 340) &&
    withBag.text.includes("reste 340 g"), withBag.text);
}

// 5. edit_coffee touches one field
{
  const before = rowOf(db, "coffees", newId);
  const others = JSON.stringify(stored(db).tables.coffees.filter(c => c.id !== newId));
  const edit = await call(server, "edit_coffee", { coffee: newId, process: "Honey" });
  const after = rowOf(db, "coffees", newId);
  const changed = Object.keys(after).filter(k => JSON.stringify(after[k]) !== JSON.stringify(before[k])).sort();
  check("edit_coffee changes only the field asked and the stamp", !edit.isError && changed.join() === "process,updated_at", changed.join());
  check("the new value is stored", after.process === "Honey" && after.updated_at > before.updated_at);
  check("the summary shows the change", edit.text.includes("Lavé → Honey"), edit.text);
  check("the other coffees did not move", JSON.stringify(stored(db).tables.coffees.filter(c => c.id !== newId)) === others);
  const same = await call(server, "edit_coffee", { coffee: newId, process: "honey".replace("h", "H") });
  check("an edit with nothing new writes nothing", same.text.includes("Aucun changement") && rowOf(db, "coffees", newId).updated_at === after.updated_at);
  const clash = await call(server, "edit_coffee", { coffee: newId, name: "Ethiopia Guji" });
  check("renaming onto another active coffee is refused", clash.isError && rowOf(db, "coffees", newId).name === "Colombia Huila");
}

// 6. correct_stock
{
  const fix = await call(server, "correct_stock", { coffee: "Colombia Huila", grams: 120 });
  check("correct_stock succeeds", !fix.isError && fix.text.includes("Stock corrigé"), fix.text);
  const bag = stored(db).tables.purchases.find(p => p.coffee_id === newId);
  check("the count lands on the current bag, at the minute", bag.remaining_g === 120 && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(bag.remaining_at), JSON.stringify(bag));
  check("no new bag when one exists", stored(db).tables.purchases.filter(p => p.coffee_id === newId).length === 1);
  const list = await call(server, "list_coffees", {});
  const line = list.text.split("\n").find(l => l.includes("Colombia Huila")) || "";
  check("list_coffees then shows 120 g", line.includes("reste 120 g sur 250 g"), line);
  const noBag = await call(server, "correct_stock", { coffee: "c2", grams: 80 });
  const created = stored(db).tables.purchases.find(p => p.coffee_id === "c2");
  check("without a bag, one is created to hold the count, like the app", !noBag.isError && created && created.remaining_g === 80 &&
    created.bag_size_g === 200, JSON.stringify(created));
  const negative = await call(server, "correct_stock", { coffee: "c2", grams: -5 });
  check("a negative count is refused", negative.isError);
}

// 7. archive_coffee
{
  const arch = await call(server, "archive_coffee", { coffee: "Colombia Huila" });
  check("archive_coffee succeeds", !arch.isError && arch.text.includes("Café archivé"), arch.text);
  check("the coffee is kept, inactive", rowOf(db, "coffees", newId).active === 0);
  const list = await call(server, "list_coffees", {});
  check("an archived coffee leaves the default list", !list.text.includes("Colombia Huila"));
  const again = await call(server, "archive_coffee", { coffee: newId });
  check("archiving twice writes nothing", again.text.includes("déjà archivé"));
  const back = await call(server, "edit_coffee", { coffee: newId, active: true });
  check("edit_coffee active true brings it back", !back.isError && rowOf(db, "coffees", newId).active === 1);
}

// 7 bis. delete_bag (v9.47): one bag entered by mistake, never the last one
{
  const before = stored(db);
  const mine = () => stored(db).tables.purchases.filter(p => p.coffee_id === newId);
  const only = mine()[0];
  const last = await call(server, "delete_bag", { coffee: newId, bag: only.id });
  check("the last bag of a coffee is never deleted", last.isError && last.text.includes("seul sachet") && mine().length === 1, last.text);
  const second = await call(server, "add_bag", { coffee: newId, bag_size_g: 200 });
  check("a second bag is added", !second.isError && mine().length === 2, second.text);
  const added = mine().find(p => p.id !== only.id);
  const unknown = await call(server, "delete_bag", { coffee: newId, bag: "nope" });
  check("an unknown bag is refused, nothing deleted", unknown.isError && unknown.text.includes("Aucun sachet") && mine().length === 2);
  const foreign = await call(server, "delete_bag", { coffee: "c2", bag: only.id });
  check("a bag of another coffee is refused", foreign.isError && mine().length === 2, foreign.text);
  const empty = await call(server, "delete_bag", { coffee: newId, bag: "" });
  check("no bag given: a clear message", empty.isError && empty.text.includes("identifiant du sachet"));
  const start = requests.length;
  const del = await call(server, "delete_bag", { coffee: newId, bag: only.id });
  check("delete_bag succeeds and says what went", !del.isError && del.text.includes("Sachet supprimé") && del.text.includes(only.id) && del.text.includes("250 g"), del.text);
  check("the bag is gone, the other one stays", mine().length === 1 && mine()[0].id === added.id);
  const sent = requests.slice(start).filter(r => Object.keys(r.body.tombstones || {}).length)[0];
  check("it sends one tombstone, for that bag, and no row", sent && Object.keys(sent.body.tables).length === 0 &&
    JSON.stringify(Object.keys(sent.body.tombstones)) === '["purchases"]' && JSON.stringify(Object.keys(sent.body.tombstones.purchases)) === JSON.stringify([only.id]),
    JSON.stringify(sent && sent.body));
  const after = stored(db);
  check("the tombstone is stored, stamped after the bag", after.tombstones.purchases[only.id] > only.updated_at);
  check("no coffee and no cup is touched, their tombstones neither", JSON.stringify(after.tables.coffees) === JSON.stringify(before.tables.coffees.map(c =>
    after.tables.coffees.find(x => x.id === c.id))) && after.tables.coffees.length === stored(db).tables.coffees.length &&
    JSON.stringify(after.tables.extractions) === JSON.stringify(before.tables.extractions) &&
    JSON.stringify(after.tombstones.coffees) === JSON.stringify(before.tombstones.coffees) &&
    JSON.stringify(after.tombstones.extractions) === JSON.stringify(before.tombstones.extractions));
  const list = await call(server, "list_coffees", {});
  const line = list.text.split("\n").find(l => l.includes("Colombia Huila")) || "";
  check("the stock now reads from the bag that is left", line.includes("sur 200 g"), line);
}

// 7 bis. add_cup (v9.61): one cup, the app's own row, a blend included
{
  const cupDb = makeDb({
    ...seed,
    tables: {
      ...seed.tables,
      extractions: seed.tables.extractions.concat([
        { id: "e3", updated_at: T, date_time: "2026-09-22T08:15", coffee_id: "c1", method: "Brikka", recipe: "Brikka classique",
          dose_g: 14.5, water_g: 150, grind_dial: "1.5.0", heat_level: 6, cup: "Tasse œuf", score_10: 7, water_name: "LaVie" },
        { id: "e4", updated_at: T, date_time: "2026-09-23T08:15", coffee_id: "c1", method: "Brikka", recipe: "Brikka classique",
          dose_g: 14, water_g: 999, grind_dial: "2.0.0", score_10: 3, failed: 1 },
      ]),
      purchases: [
        { id: "p1", updated_at: T, coffee_id: "c1", purchase_date: "2026-09-01", opened_date: "2026-09-01", bag_size_g: 200 },
        { id: "p2", updated_at: T, coffee_id: "c2", purchase_date: "2026-09-01", opened_date: "2026-09-01", bag_size_g: 200 },
      ],
    },
  });
  const s = makeServer({ db: cupDb, token: TOKEN });
  const cupsOf = () => stored(cupDb).tables.extractions;
  const before = stored(cupDb);
  const start = requests.length;
  const r = await call(s, "add_cup", { coffee: "guji", dose_g: 14, method: "Brikka", second_coffee: "sidamo", second_g: 7, date_time: "2026-09-24T09:00" });
  const row = cupsOf().find(e => !["e1", "e2", "e3", "e4"].includes(e.id));
  check("add_cup saves one cup", !r.isError && r.text.includes("Tasse enregistrée") && cupsOf().length === 5 && !!row, r.text);
  check("the row is the app's: its coffee, its machine, its total dose, its minute",
    row.coffee_id === "c1" && row.method === "Brikka" && row.dose_g === 14 && row.date_time === "2026-09-24T09:00" && /^e/.test(row.id) && Number(row.updated_at) > T);
  check("the blend goes in its two columns, the third pair empty",
    row.blend_coffee_id === "c2" && row.blend_g === 7 && row.blend2_coffee_id === "" && row.blend2_g === "");
  check("the settings not given come from the last plain cup on this machine, never from a botched one",
    row.recipe === "Brikka classique" && row.water_g === 150 && row.grind_dial === "1.5.0" && row.heat_level === 6 && row.cup === "Tasse œuf",
    JSON.stringify([row.recipe, row.water_g, row.grind_dial, row.heat_level, row.cup]));
  check("and the answer says which cup they come from", r.text.includes("Repris de la tasse du 2026-09-22 à 08:15") && r.text.includes("recette, mouture, eau, feu"), r.text);
  check("no score given: the cup stays to rate, and the answer says so", row.score_10 === "" && r.text.includes("reste à noter"));
  check("each bag gives its own grams", r.text.includes("Ethiopia Guji, reste") && r.text.includes("Ethiopia Sidamo, reste") &&
    /Ethiopia Sidamo, reste 177 g sur 200 g/.test(r.text), r.text);
  const sent = requests.slice(start);
  check("a read, then a write of that one row and nothing else", sent.length === 2 && Object.keys(sent[1].body.tables).join() === "extractions" &&
    sent[1].body.tables.extractions.length === 1 && JSON.stringify(sent[1].body.tombstones) === "{}");
  check("the other rows and the tombstones did not move",
    JSON.stringify(stored(cupDb).tables.coffees) === JSON.stringify(before.tables.coffees) &&
    ["e1", "e2", "e3", "e4"].every(id => JSON.stringify(rowOf(cupDb, "extractions", id)) === JSON.stringify(before.tables.extractions.find(e => e.id === id))) &&
    JSON.stringify(stored(cupDb).tombstones) === JSON.stringify(before.tombstones));
  const listed = await call(s, "recent_cups", { limit: 1 });
  check("recent_cups reads it back as a blend", listed.text.includes("mélange, dont 7 g de Ethiopia Sidamo (hors moyennes)"), listed.text);

  // v9.63: the water's name, the logbook's latest when none is given.
  check("a cup takes the water of the latest cup that names one, and says it after its grams",
    row.water_name === "LaVie" && listed.text.includes("eau 150 g, LaVie"), listed.text);

  const again = await call(s, "add_cup", { coffee: "guji", dose_g: 14, method: "Brikka", second_coffee: "sidamo", second_g: 7, date_time: "2026-09-24T09:00" });
  check("the same call sent twice does not write two cups", again.isError && again.text.includes("déjà dans le carnet") && cupsOf().length === 5, again.text);

  const n = () => cupsOf().length;
  const refused = async (label, args, word) => {
    const count = n();
    const out = await call(s, "add_cup", args);
    check(label, out.isError && out.text.includes(word) && n() === count, out.text);
  };
  await refused("a blend heavier than the dose is refused", { coffee: "guji", dose_g: 14, method: "Brikka", second_coffee: "sidamo", second_g: 14 }, "moins que dose_g");
  await refused("a second coffee without its grams is refused", { coffee: "guji", dose_g: 14, method: "Brikka", second_coffee: "sidamo" }, "vont ensemble");
  await refused("the cup's own coffee as its second is refused", { coffee: "guji", dose_g: 14, method: "Brikka", second_coffee: "c1", second_g: 3 }, "déjà dans la tasse");
  await refused("a third coffee without a second is refused", { coffee: "guji", dose_g: 14, method: "Brikka", third_coffee: "sidamo", third_g: 3 }, "demande un deuxième");
  await refused("an unknown recipe is refused, the recipes listed", { coffee: "guji", dose_g: 14, method: "Brikka", recipe: "Espresso" }, "Recette inconnue");
  await refused("a recipe of the other machine is refused", { coffee: "guji", dose_g: 14, method: "Brikka", recipe: "Switch 1:15" }, "recette Switch");
  await refused("a temperature on the Brikka is refused", { coffee: "guji", dose_g: 14, method: "Brikka", temperature_c: 92 }, "ne vaut que pour Switch");
  await refused("an unreadable time is refused", { coffee: "guji", dose_g: 14, method: "Brikka", total_time: "trois" }, "Temps illisible");
  await refused("an unreadable grind is refused", { coffee: "guji", dose_g: 14, method: "Brikka", grind_dial: "fin" }, "Mouture illisible");
  await refused("a wrong date is refused", { coffee: "guji", dose_g: 14, method: "Brikka", date_time: "2026-13-40T09:00" }, "Date invalide");
  await refused("no dose: refused", { coffee: "guji", method: "Brikka" }, "dose_g");

  const full = await call(s, "add_cup", { coffee: "guji", dose_g: 15, method: "Switch", recipe: "switch 1:15", water_g: 230, grind_dial: "1,4,0",
    temperature_c: 91, total_time: "3 50", score_10: 7.7, comment: "  bien  ", date_time: "2026-09-25T10:00", copy_last: false });
  const fullRow = cupsOf().find(e => e.date_time === "2026-09-25T10:00");
  check("everything given is written as given", !full.isError && fullRow.recipe === "Switch 1:15" && fullRow.water_g === 230 && fullRow.grind_dial === "1.4.0" &&
    fullRow.temperature_c === 91 && fullRow.total_time_s === 230 && fullRow.score_10 === 7.5 && fullRow.comment === "bien" && fullRow.blend_coffee_id === "",
    full.text + " / " + JSON.stringify(fullRow));
  const bare = await call(s, "add_cup", { coffee: "sidamo", dose_g: 30, date_time: "2026-09-25T11:00" });
  const bareRow = cupsOf().find(e => e.date_time === "2026-09-25T11:00");
  check("no machine given: the last cup's; a dose far from it leaves the water empty",
    !bare.isError && bareRow.method === "Brikka" && bareRow.recipe === "Brikka classique" && bareRow.water_g === "", bare.text);
  const three = await call(s, "add_cup", { coffee: "guji", dose_g: 17, method: "Brikka", second_coffee: "sidamo", second_g: 4, third_coffee: "c3", third_g: 3, date_time: "2026-09-26T09:00" });
  const threeRow = cupsOf().find(e => e.date_time === "2026-09-26T09:00");
  check("a blend of three fills the two pairs", !three.isError && threeRow.blend_coffee_id === "c2" && threeRow.blend_g === 4 &&
    threeRow.blend2_coffee_id === "c3" && threeRow.blend2_g === 3 && three.text.includes("4 g de Ethiopia Sidamo et 3 g de Kenya AA"), three.text);
  const aq = await call(s, "add_cup", { coffee: "guji", dose_g: 14, method: "Brikka", water_name: "aquafina", date_time: "2026-09-27T09:00" });
  check("a water given by its name, whatever the case", !aq.isError && cupsOf().some(e => e.date_time === "2026-09-27T09:00" && e.water_name === "Aquafina"), aq.text);
  await refused("an unknown water is refused, the choices named", { coffee: "guji", dose_g: 14, method: "Brikka", water_name: "Evian" }, "Aquafina, LaVie");
  const dry = await call(s, "add_cup", { coffee: "guji", dose_g: 14, method: "Brikka", copy_last: false, date_time: "2026-09-28T09:00" });
  check("copy_last false leaves the water unnamed too", !dry.isError && cupsOf().find(e => e.date_time === "2026-09-28T09:00").water_name === "", dry.text);
  check("no tool edits or deletes a cup", !TOOLS.some(t => /edit_cup|delete_cup|remove_cup|update_cup/.test(t.name)) &&
    TOOLS.find(t => t.name === "add_cup").inputSchema.required.join() === "coffee,dose_g");
}

// 8. No token: a clear message, no call
{
  let calls = 0;
  const bare = makeServer({ db, token: "", fetchOverride: async () => { calls++; throw new Error("no"); } });
  const r = await call(bare, "list_coffees", {});
  check("without a token, a French message pointing to the documentation",
    r.isError && r.text.includes("pas encore configuré") && r.text.includes("DOCUMENTATION.md"), r.text);
  const w = await call(bare, "add_coffee", { name: "X" });
  check("for every tool, writes included", w.isError && w.text.includes("pas encore configuré"));
  check("and no network call at all", calls === 0);
  const list = await bare.handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/list" });
  check("tools/list still works without a token", list.result.tools.length === 10);
}

// 9. Server side refusals
{
  const off = makeServer({ db, token: TOKEN, envToken: "" });
  const r = await call(off, "list_coffees", {});
  check("feature off on the site: a clear message", r.isError && r.text.includes("TOOLS_TOKEN"), r.text);
  const OTHER = "another-fake-token-9876543210zyxwvutsrqponmlk";
  const wrong = makeServer({ db, token: OTHER });
  const w = await call(wrong, "list_coffees", {});
  check("a wrong token: the site refuses, said plainly", w.isError && w.text.includes("refuse le jeton"), w.text);
  check("without ever repeating that token", !w.text.includes(OTHER) && !outputs.join("").includes(OTHER));
  const newer = makeDb({ ...seed, schema: 31 });
  const ahead = makeServer({ db: newer, token: TOKEN });
  const a = await call(ahead, "add_coffee", { name: "Y" });
  check("a document newer than the tool: refused, nothing written", a.isError && a.text.includes("plus récente") &&
    !stored(newer).tables.coffees.some(c => c.name === "Y"), a.text);
  const short = makeServer({ db, token: "short-token" });
  const s = await call(short, "list_coffees", {});
  check("a token under 32 characters is caught before any call", s.isError && s.text.includes("32 caractères"));
}

// 10. The token never shows
{
  const leaky = makeServer({ db, token: TOKEN, fetchOverride: async () =>
    new Response(JSON.stringify({ error: "echo " + TOKEN }), { status: 500, headers: { "Content-Type": "application/json" } }) });
  const r = await call(leaky, "list_coffees", {});
  check("an error that would carry the token is masked", r.isError && !r.text.includes(TOKEN) && r.text.includes("jeton masqué"), r.text);
  const line = await server.handleLine(JSON.stringify({ jsonrpc: "2.0", id: 99, method: "tools/call", params: { name: "get_coffee", arguments: { coffee: TOKEN } } }));
  outputs.push(line);
  check("even when the token is typed as an argument", !line.includes(TOKEN));
  check("the token never appears in any output", !outputs.join("\n").includes(TOKEN));
  check("nor in any log line", !logs.join("\n").includes(TOKEN));
  check("the token travels only in the Authorization header, never in a body",
    requests.every(r => !JSON.stringify(r.body).includes(TOKEN)));
}

// 11. Configuration helpers (no file is read or written here)
{
  check("the token comes from LOGBOOK_TOKEN first", readToken({ LOGBOOK_TOKEN: "  \uFEFFabc  " }, join(ROOT, "no-such-home")) === "abc");
  check("no variable and no file: no token", readToken({}, join(ROOT, "no-such-home")) === "");
  check("https is accepted", checkedBaseUrl("https://example.test/") === "https://example.test");
  check("plain http to a remote host is refused", checkedBaseUrl("http://example.test") === null);
  check("plain http to localhost is accepted", checkedBaseUrl("http://127.0.0.1:8787") === "http://127.0.0.1:8787");
  check("the default address is the site's", checkedBaseUrl(undefined) === "https://coffee-extraction-logbook.lysstudio-contact.workers.dev");
}

// 12. Registration files: the server, never a secret
{
  for (const file of [join(ROOT, ".mcp.json"), join(ROOT, "..", ".mcp.json")]) {
    const ok = existsSync(file);
    const text = ok ? readFileSync(file, "utf8") : "";
    let entry = null;
    try { entry = JSON.parse(text).mcpServers["coffee-logbook"]; } catch (error) { entry = null; }
    const script = entry && entry.args && entry.args[0];
    check(file.replace(ROOT, "tracker") + " declares the stdio server",
      !!entry && entry.command === "node" && /tools\/logbook-mcp\.mjs$/.test(String(script).replace(/\\/g, "/")) && existsSync(script), text);
    check(file.replace(ROOT, "tracker") + " carries no token and no env", !/token|secret|"env"/i.test(text));
  }
}

// 13. v10.00: what an answer says must be true
{
  const own = makeDb(seed);
  let cut = false;
  const flaky = makeServer({ db: own, token: TOKEN, fetchOverride: async (url, init) => {
    const writing = Object.keys(JSON.parse(init.body).tables).length > 0;
    const res = await worker.fetch(new Request(url, init), { AUTH_USERNAME: "Chris", AUTH_PASSWORD: "correct-horse", AUTH_SECRET: "signing-key-for-tests",
      ASSETS: { fetch: async () => new Response("site") }, DB: own, TOOLS_TOKEN: TOKEN });
    if (cut && writing) throw new Error("socket closed");
    return res;
  } });
  const target = seed.tables.coffees.find(c => c.active !== 0);
  const bagsNow = () => stored(own).tables.purchases.filter(p => p.coffee_id === target.id);
  cut = true;
  const lost = await call(flaky, "add_bag", { coffee: target.id, bag_size_g: 250 });
  check("a write whose answer is lost says it may have gone through", lost.isError && bagsNow().length === 1 && /peut-être passée/.test(lost.text) && !/Réessaie/.test(lost.text), lost.text);
  cut = false;
  await call(flaky, "add_bag", { coffee: target.id, bag_size_g: 250, opened_date: "2026-01-05" });
  check("a bag opened in the past is not bought after its opening", bagsNow().some(p => p.opened_date === "2026-01-05" && p.purchase_date === "2026-01-05"));
  for (let i = 0; i < 5; i++) await call(flaky, "add_bag", { coffee: target.id, bag_size_g: 250 });
  const sheet = await call(flaky, "get_coffee", { coffee: target.id });
  check("get_coffee lists every bag, not five", bagsNow().length === 7 && bagsNow().every(p => sheet.text.includes("[id " + p.id + "]")), String(bagsNow().length));
  const average = async () => ((await call(flaky, "get_coffee", { coffee: target.id })).text.match(/note moyenne ([\d.,]+)/) || [])[1];
  await call(flaky, "add_cup", { coffee: target.id, dose_g: 15, method: "Brikka", heat_level: 3, score_10: 8, date_time: "2026-12-01T08:00" });
  const before = await average();
  await call(flaky, "add_cup", { coffee: target.id, dose_g: 15, method: "Brikka", score_10: 0, failed: true, date_time: "2026-12-01T09:00" });
  check("a botched cup does not move the average", before !== undefined && await average() === before, before);
  const last = await call(flaky, "recent_cups", { coffee: target.id, limit: 2 });
  check("recent_cups gives the Brikka's heat", last.text.includes("feu 3/10"), last.text);
}

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
