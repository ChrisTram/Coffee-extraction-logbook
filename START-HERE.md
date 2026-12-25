# START HERE : reprise du projet Carnet d'extraction

Tu reprends un projet existant et fonctionnel. Lis ce fichier en entier, puis,
dans `DOCUMENTATION.md` (ce qui existe et comment ça tient, environ 2 700 lignes),
les sections 1, 2, 11 et 12 et celles de la zone que tu touches. Pour les données,
ajoute les sections 3, 4 et 9. `DECISIONS.md` est le raisonnement derrière chaque
choix, classé par thème : ouvre seulement le thème de ta zone.
`CHANGELOG.md` est l'historique des versions. Le backlog est dans `AUDIT.md`.

## Le projet en trois phrases

Un site web 100 pour cent local (HTML, CSS, JS purs, zéro build, zéro serveur)
que Chris ouvre dans Chrome en double-cliquant `index.html`, et qui tourne aussi
en PWA privée sur Cloudflare Workers avec synchronisation entre appareils. Il y
suit ses extractions de café sur deux machines, une Bialetti Brikka 2 tasses et un
Hario Switch 02, avec un moulin Timemore C5 ESP. Les écrans : Accueil (tes cafés
ouverts d'abord, puis des graphiques, v9.41 à v9.46), la saisie (« Nouvelle tasse »), Journal, Analyses, Mes
cafés, Réglages gagnants, Guide (recettes, moulin, diagnostic, boutiques),
Paramètres.

## Qui est l'utilisateur

Chris, français, vit au Vietnam. Café noir sans sucre. Aime : chocolat noir,
caramel, corps rond, faible acidité, profils tropicaux fermentés. Déteste :
l'amertume brûlée et l'acidité citron. Il a une balance (son bocal pèse 322,2 g à vide), un thermomètre, et brasse à
l'eau en bouteille.
Il tutoie et veut qu'on le tutoie. Il édite ses données via l'interface,
jamais à la main dans les CSV.

## Les règles du projet

1. Pas de tiret cadratin ni de tiret demi-cadratin, nulle part : ni dans le
   code, ni dans les commentaires, ni dans l'interface, ni dans les docs, ni
   dans les textes anglais. Utiliser virgules, parenthèses, deux points.
   Vérifier avant chaque livraison (commande dans DOCUMENTATION.md, section
   Tests).
2. Interface entièrement en français par défaut, avec bascule anglaise
   complète. Toute nouvelle chaîne visible, texte ou attribut (`title`,
   `aria-label`, `placeholder`), doit exister dans les deux langues (voir
   DOCUMENTATION.md, section i18n, le mécanisme est particulier). Des tests le
   refusent sinon.
3. Couleurs de données figées, validées daltonisme : Brikka `#2a78d6`,
   Switch `#eb6834`, les deux machines `#cc79a7`.
4. Les données de l'utilisateur vivent dans des CSV locaux lisibles au
   tableur. Ne jamais casser la compatibilité : tout renommage de colonne ou
   de recette passe par une migration automatique et idempotente (voir
   DOCUMENTATION.md, section Migrations).
5. Base de conversion du moulin : 8,32 microns par cran (diagramme officiel
   Timemore), 50 crans par rotation, butée à 3.0.0 soit 150 crans. Les
   réglages se lisent sur le cadran imprimé ; les microns partent du contact
   des meules, 0.0.2 chez Chris, donc environ 1231 microns en butée (1248 avec
   un contact à zéro). Le contenu factuel des recettes et du diagramme a été
   vérifié par Chris : ne pas l'altérer sans instruction explicite.

## Comment travailler

- Ouvre `index.html` dans un Chrome ou Chromium pour voir le site. Tout
  marche en `file://`, y compris la liaison de dossier (API File System
  Access, Chrome et Edge seulement).
- Après chaque modification : lance toutes les suites de tests
  (`tools/*.test.mjs` et `worker/*.test.mjs`, liste dans
  DOCUMENTATION.md, section Tests, quelques secondes en tout), le scan
  anti-tirets, et vérifie la bascule EN si tu as ajouté du texte.
- Monter de version : `node tools/bump_version.mjs 7.90`, puis une ligne en
  tête de `CHANGELOG.md`. Jamais de version à la main : elle vit à trois
  endroits et un test refuse qu'ils divergent.
- Mets à jour `DOCUMENTATION.md` si ce qui existe a changé (un fichier, une
  colonne, une règle). Ajoute une section à `DECISIONS.md`, dans le bon thème,
  si tu as pris une décision ou trouvé un bug qui mérite d'être compris plus
  tard. Ne mets pas de raisonnement dans DOCUMENTATION.md : elle dit
  seulement ce qui existe.
- La démo : `tools/gen_demo.py` écrit dans ce dépôt, mais sa sortie ne redonne pas
  la démo publiée (46 tasses sur 62 diffèrent). Lance-le dans une copie et compare
  à `demo/*.csv` avant de remplacer quoi que ce soit.
- `README.md` est en anglais, et doit le rester : le depot est public. C’est la
  seule exception, `DOCUMENTATION.md`, `DECISIONS.md`, `CHANGELOG.md`,
  `AUDIT.md` et l’interface restent en francais.
- Commits en anglais, clairs, un sujet par commit, une version par commit.
  Tout le code est en anglais depuis la v9.06 : noms de variables, de
  fonctions et de fichiers, commentaires, ids, classes CSS, clés i18n, tables
  et colonnes des données. Les anciens noms français ne sont lus que par
  `js/legacy-names.js` (et sa copie du Worker) : ne jamais en réintroduire
  ailleurs. La doc et l'interface restent en français.
- Le site se déploie sur Cloudflare Workers (fichiers statiques, aucun
  build), derrière une porte d'entrée à mot de passe unique. Procédure
  complète, secrets à définir et pièges dans DOCUMENTATION.md, section "Git et
  déploiement Cloudflare".

## Où est quoi

| Fichier | Rôle |
|---|---|
| `DOCUMENTATION.md` | Ce qui existe et comment ça tient. À lire par section, à maintenir. |
| `DECISIONS.md` | Le pourquoi, par thème. À lire par zone, à enrichir. |
| `CHANGELOG.md` | Une ligne par version, la plus récente en premier. |
| `AUDIT.md` | L'audit courant du projet et son backlog chiffré. |
| `README.md` | La présentation pour Chris, côté usage. |
| `index.html` | La page unique, tout le HTML statique, et la version du site (`<meta name="app-version">`) |
| `css/*.css` | Styles, une feuille par zone, chargées dans l'ordre d'`index.html` : jetons et thèmes dans `base.css`. Le rôle de chacune est dans DOCUMENTATION.md, section 2 |
| `js/tools.js` | Fonctions pures partagées par toutes les couches |
| `js/i18n.fr.js`, `js/i18n.fr2.js`, `js/i18n.js`, `js/i18n.en.js` | Traduction FR/EN (gabarits français dans i18n.fr.js et i18n.fr2.js), à toucher dès qu'un texte change |
| `js/grind.js` | Moteur du moulin : conversions, plages, validation |
| `js/recipes.js` | Recettes d'origine, cafés de départ, tasses, règles |
| `js/data*.js` | Couche de données en six fichiers, façade `DATA` dans `data.js` |
| `js/tuning.js` | Meilleurs réglages par café, calcul pur |
| `js/charts.js` | Graphiques Chart.js, heatmap SVG, diagramme officiel SVG |
| `js/buy-*.js` | Les cafés du guide d'achat. Pour en ajouter : `tools/buying-guide/README.md` |
| `js/ui-*.js` | L’interface : un fichier par écran, plus le noyau et le chrono |
| `js/app.js` | Démarrage, navigation, câblage global |
| `js/demo-data.js` | Démo embarquée (générée, ne pas éditer à la main) |
| `demo/` | La même démo en CSV |
| `tools/` | Tests, `bump_version.mjs`, générateurs |
| `worker/index.js`, `worker/sync.js` | Porte d'entrée et synchro Cloudflare, n'existent qu'en ligne |
| `wrangler.jsonc` | Config du déploiement Workers, aucun secret dedans |
| `sw.js`, `manifest.json`, `icons/` | PWA installable, hors ligne |

Le dossier parent contient aussi le prompt d'origine
(`../Prompt-Fable-Tracker-Cafe.md`), le guide d'achat source
(`../Guide-cafe-Brikka-Switch.html`), le diagramme officiel du moulin
(`../Microns.png`) et une copie PÉRIMÉE des données
(`../Data-archive-2026-08-15/`, six extractions d'août : les vraies données
vivent dans le dossier lié de Chris et dans D1). Ce sont des sources de
contexte, pas des livrables. Le prompt d'origine date d'août 2026 : là où il
contredit ce fichier (couleur des deux machines, microns par cran, noms des
colonnes, balance), c'est ce fichier et le code qui font foi.
