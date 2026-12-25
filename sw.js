// Offline support: the app's own files are cached on install, so it opens with no signal.
// Bump VERSION whenever you change a file, so phones pick up the new version.
const VERSION = 'bjj-journey-v122'

const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css', 'fonts/archivo.woff2', 'fonts/saira-stencil.woff2', 'fonts/pixelify.woff2', 'fonts/new-rocker.woff2', 'fonts/bangers.woff2', 'fonts/dela-gothic.woff2', 'fonts/cinzel-decorative.woff2', 'fonts/alfa-slab.woff2', 'fonts/knewave.woff2', 'img/worn.png', 'img/grain.png', 'img/brush.png', 'img/drips.svg', 'img/torn.svg', 'img/surge.svg', 'img/rune.svg', 'img/mist.svg', 'img/tread.svg', 'img/bubbles.svg',
  'icons/samurai-180.png', 'icons/samurai-192.png', 'icons/samurai-512.png', 'icons/samurai-maskable-512.png',
  'js/app.js', 'js/store.js', 'js/ui.js', 'js/util.js', 'js/vocab.js', 'js/catalog.js', 'js/model.js',
  'js/analysis.js', 'js/goals.js', 'js/charts.js', 'js/sheet.js', 'js/photos.js', 'js/backup.js', 'js/examples.js',
  'js/views/overview.js', 'js/views/journal.js', 'js/views/rolls.js', 'js/views/matchups.js',
  'js/views/sequences.js', 'js/views/library.js', 'js/views/resources.js', 'js/studynext.js', 'js/find.js', 'js/views/goals.js', 'js/views/stats.js',
  'js/maps.js', 'js/resources.js', 'js/importer.js', 'js/quiz.js', 'js/views/quiz.js', 'js/zip.js', 'js/views/importing.js', 'js/fixes.js', 'js/views/study.js', 'js/views/compete.js', 'js/sim.js', 'js/views/sim.js', 'js/ladder.js', 'js/sparring.js', 'js/lines.js', 'js/poses.js', 'js/still.js', 'js/look.js', 'js/fighter.js', 'js/stage.js', 'js/tap.js', 'js/body.js', 'js/views/injuries.js', 'js/load.js', 'js/views/athlete.js', 'js/loop.js', 'js/bring.js', 'js/where.js', 'js/recall.js', 'js/views/recall.js', 'js/ideas.js', 'js/views/review.js', 'js/picker.js', 'js/scenarios.js', 'js/views/hub.js', 'js/parse.js', 'js/describe.js', 'js/lessons.js', 'js/classnotes.js', 'js/views/classnotes.js', 'js/flowchart.js', 'js/views/flowchart.js', 'js/tell.js', 'js/board.js', 'js/why.js', 'js/coach.js', 'js/views/coach.js', 'js/gameplan.js', 'js/views/gameplan.js', 'js/known.js', 'js/views/known.js', 'js/fits.js', 'js/baseline.js', 'js/views/baseline.js', 'js/flow.js', 'js/rounds.js', 'js/rules.js', 'js/views/rounds.js', 'js/notemoves.js', 'js/rivals.js', 'js/views/opponents.js', 'js/gear.js', 'js/views/fighter.js', 'js/views/growth.js', 'js/skills.js', 'js/views/skills.js', 'js/partners.js', 'js/videos.js', 'js/views/videos.js', 'js/objectives.js', 'js/views/posmap.js', 'js/garmin.js', 'js/garminzip.js', 'js/views/garmin.js', 'js/booklet.js', 'js/views/thoughts.js', 'js/focus.js', 'js/views/focus.js', 'js/today.js', 'js/ask.js', 'js/views/questions.js', 'js/views/today.js', 'js/loadplan.js', 'js/views/loadplan.js', 'js/views/lifts.js', 'js/samurai.js', 'js/arenas.js', 'js/views/samurai.js', 'js/views/masks.js', 'js/fightcard.js', 'js/views/fightcard.js', 'js/power.js', 'js/aura.js', 'js/views/power.js', 'js/recap.js', 'js/views/recap.js',
]

// Each version is installed as a whole, straight from the server (skipping the browser's own
// 10-minute cache), so a phone never runs a mix of old and new files.
self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION)
    .then(cache => cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()))
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()))
})

// The app's own files come from this version's cache; only a new version changes them.
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return
  event.respondWith(caches.open(VERSION)
    .then(cache => cache.match(event.request, { ignoreSearch: true }))
    .then(cached => cached || fetch(event.request)))
})
