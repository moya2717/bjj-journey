# ElMoyaFitnessApp

A private jiu-jitsu training journal that installs on your iPhone like an app, works offline, and needs no account.

Your entries and photos are stored **only on your phone**. Nobody else can see them, including whoever hosts the app. Each friend who installs it gets their own empty journal.

## Put it on your iPhone

The app has to live at a web address once, so your phone can download it. After that it runs from your phone, even in airplane mode.

### 1. Host it for free on GitHub Pages (one time, about 10 minutes)

1. Create a free account at [github.com](https://github.com).
2. Click **New repository**. Name it `bjj-journey`, choose **Public**, and click **Create repository**.
3. On the new repository page, click **uploading an existing file**.
4. Drag in everything in this folder **except** the `archive` folder: `index.html`, `manifest.webmanifest`, `sw.js`, `README.md`, and the `css`, `js`, `img`, `fonts` and `icons` folders. Click **Commit changes**.
5. Open **Settings → Pages**. Under **Branch**, pick `main` and `/ (root)`, then **Save**.
6. After a minute your app is live at `https://YOUR-USERNAME.github.io/bjj-journey/`.

Public here only means people can download the app's code. Your journal never leaves your phone.

### 2. Install it

1. On your iPhone, open that address in **Safari**.
2. Tap the **Share** button, then **Add to Home Screen**, then **Add**.
3. Open **ElMoyaFit** (the short name that fits under an icon) from your Home Screen. It opens full screen like any app.

Always open it from the Home Screen icon. On iPhone, the Home Screen app keeps its own storage, separate from Safari tabs.

### 3. Share with friends

Send them the same address and these install steps. Everyone's journal is separate and private to their own phone.

## Finding your way around

The bar at the bottom has four sections around one **+** button, which logs anything: a class, round, run, lift, ski day or thought. A section has at most three tabs, and the other screens open from inside them:

| Section | Tabs | Opens from inside |
|---|---|---|
| **Home** | | One question, your week, and what to bring to your next class |
| **Journal** | Calendar · Rolls · Thoughts | Week in review (Calendar) · Opponents and Matchups (Rolls) |
| **Learn** | Focus · My game · Library | Live roll, Study and the quiz (Focus) · Sequences and Skill tree (My game) · Resources (Library) |
| **You** | Fighter · Stats | Power level and achievements, Everything you can earn, Skill tree, Belt history, Compete, Challenges, Injuries, About you and Settings (Fighter) · Training load, Running and races, and More stats (Stats) |

Tap a section twice to go back to its first screen. On the calendar, **+** logs to the day you're on.

## Home

Home has three parts.

**One question** at the top, picked from what your log leaves open: how you slept and your energy in the morning, what you drilled in your last class, whether you trained, how a class went when it has nothing written about it (like one Garmin brought in), then a backup that's due, the weekly review, or an idea from a roll you wanted to try. Answering opens the right log or saves with that tap, and the next question takes its place. **Not today** puts it away. The order lives in `js/ask.js`.

**Your week**: everything you trained, by kind, with hours, load, calories and average heart rate. Only what has data shows. **Details** has the whole table.

**Bring to your next class**: the one thing to work on, and how hard to go. That advice is only ever about BJJ, but it counts everything you did. Class goes lighter after a big day or a heavy week, when you check in tired, and in the last days before a race (7 for a half marathon, 4 for a 10K). The day before a race is rest. It looks at your last 28 days, so a heavy week that's normal for you counts as normal. The rules live in `js/today.js`. Add a race there or in **You → Stats → Running**.

**How it went.** After a class, the log asks how that one thing went, by name, on a screen that was already there: it worked, partly, not this time, or didn't get to try it. One tap, or skip it. It asks about what Home really showed before that class, even if your log has changed since, and asks nothing when Home had nothing. An objective from your focus is answered by how much resistance you did it against, which rates it with the same tap, so a class never asks about both. The answer changes what comes next, and Home says why:

- **Worked once**, or partly: it stays, so you do it again.
- **Worked twice in a row**: the next idea leads for two weeks.
- **Didn't work**: it stays. Three times in a row, and something else gets a turn.
- **Didn't get to try it**: counts neither way.

Close to a competition your A-game still leads, and working one piece brings the next. The week in review lists your answers. A move you got to work this way counts as drilled, never as landed. This replaced “Did you stick to your plan?”, and answers you gave to that stay on their entries. The rules live in `js/bring.js`, and `node tests/run-bring.js` checks them.

There's no running advice here on purpose: Garmin does that. Runs are kept, counted and shown.

## Shogun, Hex, Titan and Regen Mode

The last six weeks before a competition. Add one in **You → Fighter → Competitions**, and the mode turns itself on 42 days out and off the day after. A race never starts it. Shogun Mode is the default. Pick Hex, Titan or Regen Mode instead on the way in, in Compete, or in **Settings and backups**, and switch whenever you like: the six weeks are the same, with another theme, face and set of names.

- **Four stretches:** Forge (two weeks: settle your A-game, hard rounds), Sharpen (two weeks: take it live), Test (one week: match-length rounds from standing) and Sheathe (the last week: short, clean and light).
- **Home** opens on the countdown and one piece of your A-game to bring to class, whichever you've worked on least. It takes the place of the usual class card. What Compete already had (the checklist and the A-game plan) is still there, with what each week is for.
- **Live roll** starts from your A-game.
- **The names:** Hex Mode calls the four stretches Gather, Bind, Trial and Still. Titan Mode calls them Chalk, Load, Test and Rack, and Regen Mode Scrap, Regrow, Test and Rest.
- **Easing off:** in the week of the competition the load range drops to 50 to 70% of your usual, and class goes light for the last seven days.
- **The look:** the app wears the mode's theme (Grime, Hex, Titan or Regen) and your fighter its headgear, which comes off to roll. Your own theme isn't touched and comes back at the end. Pick another one during the mode to wear that instead, or wear any of the four any time.

Leave it from Compete whenever you like; that counts for that competition only. The weeks are general competition habits, not checked by a coach. While an injury isn't marked healed, it says to leave the hard rounds instead. The rules live in `js/samurai.js`, and `node tests/run-samurai.js` checks them.

## Ashigaru Mode

The rest of the year. Named for the foot soldiers who did the daily work: Home opens on your classes this week and what to bring to the next one, the app wears the Ashigaru theme, and your fighter wears the wide hat. It asks once whether you want it; change that under **You → Fighter → Settings and backups**, "Regular training". The mode you picked for competitions takes over six weeks before one and hands back the day after. The theme and the mode are separate, so you can wear any theme in either one.

## Themes

**You → Fighter → Settings and backups** has nine themes, each in neon and matte, light and dark. A theme is more than colors: it has its own lettering, background, titles and buttons, its own arena in Live roll, and gear for your fighter, and a face of its own on Home and in the picker. Ashigaru is the default. Ki took the place of an earlier theme, Grand Prix, and a journal that wore it wears Ki now.

| Theme | Feel |
|---|---|
| **Ashigaru** | Dark greys with worn red and yellow |
| **Grime** | Black and yellow, stencils and dripping paint |
| **Arcade** | A coin-op cabinet: pixel type, scanlines, and your week's load as a health bar |
| **Inferno** | A pit under the arena: embers, molten titles, cut corners |
| **Ki** | Energy over open desert: orange and deep blue, focus lines, a header that burns off at the edge |
| **Contender** | Fight night at a boxing gym: canvas, a blue corner, red gloves and four ropes |
| **Hex** | A library after midnight: glowing green spells with a little violet, a turning circle, mist and owls |
| **Titan** | An iron yard in red rock: bolted plates, raw steel, a bar that bends and chalk in the air |
| **Regen** | A tide pool where everything grows back: bubblegum pink and aqua, titles on torn tape, bubbles and a crowd with gills |

Colors and what each adds are in `css/app.css` under "Palettes" and "Themes"; the names are in `js/vocab.js`, a face for each in `js/views/masks.js`, the arenas in `js/arenas.js`, and the gear in `KIT` in `js/views/fighter.js`. Your fighter's skin, hair, beard and gi color are always yours, and **Change look → Theme gear** takes the gear off. The textures in `img/` are alpha masks made from noise, so they take the theme's colors. All the art is original, and the lettering is open fonts (licenses in `fonts/OFL.txt`).

## Your fighter

**You → Fighter** opens on your fighter in their room. Both grow from your log and nothing else: patches on the gi for each side of your game, furniture for class days, pennants for full weeks, books for new moves, shoes, a kettlebell and skis for the days you ran, lifted and skied, and a place on the wall for every competition and race. Tap a piece to see how you earned it. After you log something, a card shows what it added.

The rules live in `js/gear.js`. Nothing is bought or random, and nothing is ever taken back: pennants count full weeks in total, so a week off doesn't reset them. Days count once and a week counts once it reaches your target, so training more than that earns nothing extra. It's worked out from your entries every time, so there is nothing new to back up except the look you pick.

**Your game** is the map of the six sides of your jiu-jitsu. Tap a side for the moves behind it, what landing or drilling the next one would add, and what partners catch you with. In **Stats**, tap a week to see what was in it, or a move to see what it takes to reach its next color.

The same drawing, `js/fighter.js`, is your fighter here and in Live roll.

## Power level

The big number on your fighter's card, and the page behind it: ten forms from First Spark to Boundless, each with more energy around your fighter, and 49 achievements in seven arcs. Three of those wear a theme's colors: resting and coming back (Regen), studying off the mat (Hex) and lifting (Titan). Lifting ones count turning up, variety, easy days and the day off after, never the weight on the bar. Being injured earns nothing, and neither does coming back fast. The names and the art are original. Everything comes from your log, so entries from before it was here count, a restored backup gives the same number, and there's nothing to fill in.

| Where it comes from | What it pays |
|---|---|
| **Training days** | 100 each, up to five a week, however long or hard |
| **Real rest** | 100 for a finished week you trained in and still took a day off. Yoga, mobility and recovery count as rest |
| **Learning moves** | A new move 50, trying one live 25, landing it the first time 100, then 150, 300, 600 and 1,000 as it climbs the belt colors |
| **Getting back up** | A better round after a rough one 50, an escape 30, writing down what went wrong 20 (each once a day), and 150 for coming back after two weeks away |
| **Big days** | A competition 500 and 50 a match, a race 300, a half marathon or longer 500, a stripe 250, a belt 1,000. The result never matters |

A seventh day in a row earns less than resting does, the week before a race or a competition counts in full whether you train or not, and nothing runs down while you're away. When you reach a new form it fills the screen once; the first time, it counts up everything you'd already logged. In Live roll the energy stands around you on your feet, spreads low on the ground and flares when you score, and your power stands next to your partner's. Theirs is how hard they are for you, put as a number, and neither changes the odds.

Power isn't your BJJ level. The level says how much jiu-jitsu you know, and lives on the Skill tree. The rules are in `js/power.js`, the screens in `js/views/power.js`, the energy in `js/aura.js`, and `node tests/run-power.js` checks them. The only thing saved is the last form you were shown (`settings.risen`).

## Year in the dojo

Your year as a few full pages you tap through: time on the mat, the moves you landed most, miles, your biggest week, and the competitions, races and belts. The last page is a picture you can save, and it shows exactly what you'd be sharing, with no names on it. The card is on **Home** from December 15 to January 15, and the recap is under **You → Fighter → Records** all year. This year's keeps counting until December 31, and every year in your log has its own.

It counts each session once and says so when your log, or your classes or runs, start partway through the year. Months before that are blank, not zero, and it never compares one stretch of time with another. Injuries, how you felt, your thoughts and your partners are left out. The rules live in `js/recap.js`, and `node tests/run-recap.js` checks them.

## Logging

A new entry asks one question at a time: what it was, how hard, then what worked and what you want to fix. **Save** works at any point, and **Show the whole form** opens everything at once. It's the same form either way, and editing always shows all of it. To always start with the whole form, change **When you log something** in **You → Fighter → Settings**.

**A round, by its moves.** Tap **+ → Round**, or a round's number in the class form. One screen has two sides, your moves and theirs, and each move has two buttons: **Landed** and **Stopped**. A tap is one attempt, so nothing goes in two lists and what you tried is simply the two together. The moves on show are the ones you and that partner use most; **Another move** finds the rest. When a move lands, on either side, it asks what made it work, or what let it through: one tap, your own words, or nothing. How the round went follows the moves until you tap an answer yourself.

That's all it needs. The next screen has the rest, folded: who it was, where it happened and in what order, what went wrong, what you'll try next time. A move counted without an order never gets one: the app doesn't say what followed what unless you did. If you remember it, **Where it happened** offers your own list to tap in order.

**Rather say it?** Type what happened, or use the mic on your keyboard, run-on sentences and all, and it fills in the same lists, with why something landed and what you'll try next time when you say so. Your words are kept as the note. The reading happens on the phone, by matching words, so it can mishear: a move it isn't sure of asks “Did you mean…” and remembers your answer. A move in “next time I'll try…” isn't logged as one you did, and one they went for that you stopped is counted as stopped.

The board is `js/board.js`, the form around it `js/tell.js`, the answers to why `js/why.js`, and the reading `js/parse.js` (moves) and `js/lessons.js` (why and what's next). `node tests/run-moves.js`, `node tests/run-parse.js --talked` and `node tests/run-tell.js` check them on made-up rounds. In a roll, `moves` holds every attempt (`landed`, `tried`, `caughtBy` or `stopped`), `chain` the ones you put in order, and `because` why one landed.

## Your moves

**Journal → Rolls** opens on what your logged moves say, for the last 60 days or all of them:

| List | What's in it |
|---|---|
| **Using** | Moves you tried, landed or not |
| **Working** | Moves you landed |
| **Exposed to** | Moves partners tried on you, whether they landed or you stopped them |
| **Beating you** | Moves partners landed on you |

Above them is one thing to work on at a time, on arrows, each with its counts:

- **Stop** the move that beats you most (3 times or more, in 2 rounds or more), with your instructor's cue for it, or the app's own answers. Home brings it to your next class and Study next opens where it comes from.
- **What lets them through**, when one reason is behind much of it (5 reasons given or more).
- **Check one detail** on a move you go for a lot that rarely lands (5 tries or more, a quarter or less).
- **Build your game** around the one that lands most (3 or more, at least 6 in 10), with ways into it and where to go when they stop it.
- **Try it yourself**: a move they keep using on you that you've never tried.
- **Getting better**: what beat you no more than half as often a round this month as the month before, with 5 rounds or more in both.

Below those numbers it only shows the counts. They're what you logged, so they depend on who you roll with and what you remember. The rules live in `js/coach.js`.

## Where it happened

Logging a round is only moves and how it went, so where it happened is often blank. The app works it out when it can, and asks once when it can't:

- **What got you says it**, when it only starts from one place: a rear naked choke puts that round on your back being taken. Your entry stays as you logged it.
- **One question, one tap**, under "How did it go?", when it doesn't. In a round you lost: where a move that starts from several places got you, where it turned when there were a few, or where it went wrong when you named none. In a round that worked: where you landed a move that starts from more than one place.
- **Not asked** when you've said where it was, when the moves already say it, or before you say how it went. Skip it and nothing changes.

The answer places every move of that round that starts from there, so your trouble spots, your game plan and Study next can use quick rounds too. The rules live in `js/where.js`.

## Bring back your last class

A day or more after a class, Home asks what you drilled in it, before you see what you logged. Trying to remember first is what makes it stick. You tap through it: where it started, the kind of move, the move, where you landed, then what came next.

- **What you can tap** is only what starts from there: your own moves first, then the ones in your lessons, then the rest. Moves that aren't legal at your belt yet come last and say so, since a class can teach one; saving it never makes the app suggest it. Search finds anything else, and a move the app doesn't know from there still counts.
- **Back** takes the last tap off, and you can stop after any step, start on something else from that class, or say you don't remember.
- **Then you see what you logged** next to what you tapped, what you wrote that day, and the lessons to go over.
- **Nothing is saved unless you say so.** If you do, the moves and the order go on that class as what you drilled, next to what was there. They never count as tried or landed.

It asks about your last class only, from the week before, once: not after open mats or competitions, not on the day you wrote about it, and not once you've trained again. A class still waiting for "How was class?" gets that question instead. From 4 PM, whether you trained today comes first. In the calendar, a class with no moves on it has **Tap what you drilled**. The rules live in `js/recall.js`.

## One thing to work on

There's one thing you're working on, and every screen that gives advice follows it:

| Screen | What it does with it |
|---|---|
| **Home** | Says to bring it to your next class |
| **Learn → Focus** | Shows it with what could take its place, one tap away |
| **Journal → Rolls** | The counts behind it come first, then what else your moves say |
| **Library → Resources** | Study next opens on how to learn it |
| **Learn → My game** | Gaps that could come next, each with **Work on this** |
| **Week in review** | Where you keep it or change it |

What leads, in order:

1. What you picked last, on any of those screens or in your own words. It stays until it worked twice in a row, didn't three times, or you let it go. Then the pick before it leads.
2. In the six weeks before a competition, a piece of your A-game. It goes before the position you're staying with, because those weeks are for the match; your position waits and is back the day after. A pick you make during those weeks still goes first.
3. The next objective of the position you're staying with, if you chose one in **Learn → Focus**. You stay for a few weeks: the drills, the situations under Study and where Live roll starts follow it, and when you can do an objective against a resisting partner, the next takes its place. The move that keeps beating you is offered right behind it.
4. What your log says: the move that beats you most, then your weakest spots.

This took the place of four separate settings (a position, a weekly pick, a gap and a plan) and a list in Stats. What you had set in them carries over the first time the app opens, and from older backups too (`upgrade` in `js/store.js`). The order lives in `js/bring.js`, the ideas from your log in `js/ideas.js`, and `node tests/run-bring.js` checks both.

**Simple or Detailed.** The whole form comes in two sizes. New to jiu-jitsu? Simple asks for the basics, a note about class, and one thing that worked and one to fix. Everything else (energy and sleep, drills, reflection, where a roll happened) waits behind **Add more detail**. Detailed shows it all. Switch at the top of the log form or in **You → Fighter**, under Settings.

## Resources

**Learn → Library → Resources** is everything to learn from, on one screen:

- **Search** goes through lessons and their tips, moves, positions, game maps, videos, the glossary and your links at once.
- **Study next** takes what you're working on, then your position, then the positions where your rounds went wrong most in the last 60 days, up to three, on arrows. Each says how many rounds it goes by, and opens your instructor's lesson on it, the fix for the usual cause, a game map and a video. A lesson you haven't gone through goes before one you have. Before you've logged a round that went wrong, it shows the next moves on your belt checklist and says why.
- **Your instructor**, and each other list you brought in, has the next lesson and all the rest.
- **By position** puts the lessons, maps, belt moves and videos for one position together, with how your rounds there went.
- Below that is everything to look up, watch and visit.

Every position has a small picture, here, in the Library, on its own page and in **Moves you know**: you in your gi with the arrow pointing at you, and whoever you're with in another color. It's drawn from the Live roll poses by the same code (`js/still.js`), with a few poses of their own for the stills in `js/poses.js`, where a hook or a leg has to show. How each one looks was drawn for this app and hasn't been checked by a coach.

What it picks is in `js/studynext.js`, the search in `js/find.js`, and `node tests/run-resources.js` checks both.

## Lessons and class notes

**Learn → Library → Lessons and class notes** (also in Resources) keeps the lessons from the people who teach you, one list for each, in their sections and order. A lesson from a site opens the original page. Class notes with no page open here: what to think about, short cues, videos, and arrows to the week before and after. The app comes with none: you bring in a small list file once, it stays on your phone with your entries, and it's in your backups. Nothing from it is in this code.

The lessons turn up where they're useful: on the pages of the moves and positions they're about, under a class that covered those moves, and as cues next to the app's own, marked with whose they are. Where two teachers have equally good cues, you see one from each. After a round that went wrong they lead the ideas for what to try next time, on the roll's card, in Study and under what to bring to your next class. A cue is picked by the move you tried or got caught with, then what went wrong, then the position. Where the lessons say nothing, you see only the app's own.

A lesson can hold a flow chart. You follow it a step at a time, tapping what they do to get your next move, and arrows can lead back to an earlier step. When a round stops one of its moves, the chart's answer is the cue. **Practice it** adds the chart to your sequences, for the quiz and the live roll.

A newer list updates its own lessons by their address, or by their title when they have none, so nothing doubles up, other lists stay as they are, and your notes and ticks stay. A list is JSON:

```json
{ "app": "elmoya-lessons", "name": "My class", "lessons": [
  { "section": "Half guard", "title": "A lesson on the knee shield", "url": "https://…", "about": "One line on what it covers", "parts": [
    { "title": "Knee shield", "video": "https://…", "at": ["Half guard|Bottom"], "moves": ["Knee shield"], "vs": ["Knee cut pass"],
      "cues": [{ "text": "Your own short version of the tip", "why": ["Frames"] }] } ] } ] }
```

Class notes say whose they are, and need no `url`:

```json
{ "app": "elmoya-lessons", "name": "My class notes", "by": "Your coach", "lessons": [
  { "section": "Mount", "title": "Week 1", "about": "One line on the week",
    "parts": [{ "title": "On top", "at": ["Mount|Top"], "about": "What to think about", "cues": ["A cue"], "videos": [{ "title": "A video", "url": "https://…" }] }],
    "chart": { "title": "A chart", "at": "Mount|Top", "steps": [
      { "title": "Climb", "move": "High mount", "tip": "One detail", "next": [{ "to": 2 }, { "they": "They turn", "to": 3 }] },
      { "title": "Choke", "move": "Cross collar choke from mount" }, { "title": "Take the back", "move": "Mount to back take" }] } }] }
```

`to` is the number of a step, the first being 1. `they` is what they do; without it the arrow is your own choice.

`at` is a position and your side, `moves` are Library names, `vs` is what the part defends against, and `why` names causes from the roll form. Write cues in your own words and link to the lesson for the rest. The rules live in `js/classnotes.js` and `js/flowchart.js`, and `node tests/run-lessons.js` checks them.

## Moving your entries over from the claude.ai version

1. Open the old journal on claude.ai, go to **Stats → Export as JSON**, and save the file.
2. In the new app, go to **Stats → Restore from a backup** and choose that file.

## Importing from other apps (myBJJ, spreadsheets)

**Stats → Import from another app** reads CSV or JSON exports. It finds the date, mat time, rolls, class type, notes and technique columns on its own and shows a preview first. Mat time can come from one duration column, separate hours/minutes columns, or start and end times. Rolls can be a count, a list inside each session, or a separate rolls file: choose both files together. Any other columns are kept in each session’s notes.

**Photos (myBJJ’s Media folder):** in the Files app, press and hold the **Media** folder and choose **Compress**. Then choose the resulting `.zip` together with the data export. Photos from **Journal** are matched to sessions by file name or date, **Techniques** photos to moves, and the **Profile** photo becomes your profile picture. The preview lists any photo it couldn’t place. Videos are skipped.

**Profile:** your name, academy, coach, start date, birthday, weight, current belt and promotion history are read from the export too. Only empty profile fields are filled, and promotions you already have aren’t added twice.

Importing the same file again fills in mat time and rolls that an earlier import missed, without duplicating sessions or overwriting your edits. If an app only exports a spreadsheet (.xlsx), save it as CSV first.

## Class notes, opponents and the Dojo

**Moves from your notes.** Write class notes the way you'd say them (“we drilled the scissor sweep, then armbar from guard”) and the moves and positions you name show up as ticked chips under the note. They save as what class covered, so they count toward each move's mastery, your game map and the Dojo, the same as picking them by hand. Untick anything that's wrong; a guess with a ? offers what else the words could mean. Moves that caught you aren't counted. The “What class covered” picker and drill reps are still there if you'd rather tap.

**Opponents** (Journal → Rolls → Opponents) gives every partner you've named a page: your record (won–even–lost), the latest results as dots, their go-to move and your best answer, and the story of every roll with them, oldest first. Turning points are called out as they happen: a first win, three in a row, the move that caught you a third time, the day you paid it back. Your **nemesis** is the partner you've rolled 3+ times and beaten least, or whoever you pick on their page.

**Your fighter’s level** is your BJJ level (see Skill tree below), and they wear your real belt and stripes, in a gi or a rash guard depending on which class you log most. A headband comes at level 10, and turns gold at 75. A black belt gets a red light in their room. Titles follow the belt bands. **Change your look** sets skin, hair, beard and gi color, all open from the start.

## Other training

The **+** button records running, strength training, yoga, mobility, recovery and other sports, with time, duration, distance and intensity. They appear on the calendar as hollow dots and in Stats, but never toward mat hours.

**Lifts** take sets, reps and weight, set with arrows. Hold an arrow to keep going, or tap the number to type it. Each exercise starts from the numbers you used last time, and **Same as** repeats your whole last lift.

**Effort.** Everything you log asks how hard it was, from 1 to 10. It's one tap and optional, and it makes the training load right. Without a tap, it comes from Garmin's heart rate against your own highest, and without that a session counts as a typical one for its kind. A lift never goes by heart rate, because a hard set barely shows in the average.

**Training load** (Home → This week, or You → Stats → Training load) is minutes × effort, once per session, added up over BJJ, runs, lifts, ski days and the rest. Calories and heart rate sit beside it and are never added in: they measure the same work, so that would count a session twice. From three full weeks on, it gives you a range to aim for each week, worked out from your own usual week (the average of your best three of the last four):

| Week | Aim for |
|---|---|
| Most weeks | 90 to 110% of usual |
| Every fourth, after steady ones | 60 to 85%, a lighter week (you can skip it) |
| After a week well under usual | 70 to 100% |
| With a moderate or severe injury active | 60 to 90% |

Past 130% it tells you to rest. What Home says about class follows the range. It never says to go hard while an injury isn't marked healed, or after more than six training days in a row without a rest day (`js/today.js`, checked by `node tests/run-today.js`). These are common coaching rules of thumb, not medical advice: no formula predicts an injury. They live in `js/loadplan.js`.

**Challenges** (You → Fighter → Challenges) are targets you set yourself, like 500 shrimps this month or 10 knee cuts that worked live. Progress fills in from what you log.

## Daily thoughts

**Journal → Thoughts** is a personal journal, separate from training. Write as often as you like, search it, and tap an entry to edit it. Entries live on your phone and in your backups. They aren't on the calendar and are never part of **Copy for Claude**.

**Make a booklet** turns a month or a year into a PDF with a cover, half-letter pages and every entry in order. Save it to Files or print it. For a folded booklet, print it from a computer and pick Booklet in the print options. It's made on the phone; nothing is uploaded.

## Garmin

Runs, classes, lifts, ski days and heart rate come in from one file. Either of these works, and in any order:

- **The CSV**, for keeping up. On a computer, open your list of activities on the Garmin Connect website and choose **Export CSV**. The phone's browser doesn't show that button, even as a desktop site.
- **The zip**, for your whole history. Ask Garmin for an export of your data, and it emails you a link. On iPhone, save the zip to Files and pick the zip itself, not the folder iPhone makes when you tap it.

1. Get the file onto your phone.
2. In the app, open **You → Fighter → Settings** (or the weekly review) and tap **Bring in Garmin**. Pick the file.
3. Check the preview, answer anything it isn't sure about, and tap **Import**.

- A class or run you already logged keeps your notes and numbers and gains Garmin's heart rate. Only blanks are filled in.
- Anything you hadn't logged becomes a new entry. Two different classes on one day stay two.
- The same file, or one that overlaps, adds nothing twice. That goes for the CSV and the zip together too.
- From the zip, only the lists of activities are opened (`summarizedActivities`). Everything else in it stays closed.
- Entries you delete stay deleted.
- Restoring a backup and importing Garmin work in either order.
- **Undo last Garmin import**, next to the import button, takes the newest import back out.

The file is read on your phone and goes nowhere else.

## Study

- **Scenario review:** up to 5 situations a week from your own rolls: rounds that broke down, experiments you planned, your weakest sequence step and moves you keep getting caught by. Picture your answer, then reveal your notes, the matching fix and what comes next. Answer Got it, Need to drill (makes it what you work on) or Ask coach (adds a coach question).
- **Mastery levels:** each move climbs from *seen it* → *drilled it* → *hit it in sparring* → *hit it on a higher belt*. Your logs fill these in (drilling, reps, rolls that worked, submission wins in competition); tap the level on any move to raise it yourself.
- **Video study:** log instructionals and match study with timestamped notes. YouTube timestamps link to that moment, and notes tied to a move are copied into its Library notes.
- **Mistakes and fixes:** every roll cause (grips, base, frames…) has the usual errors behind it, cues to fix it and a drill. Tap a cause on any roll note to open it.

## Compete

**You → Fighter → Competitions:** add your next tournament to get a countdown, a prep checklist, an A-game plan (one sequence each for standing, top and bottom, suggested from your best sequences), and the rules for your belt. After the event, log each match: result, how it ended, points and what happened. Your record comes from the matches.

Every event has a **fight card**: a poster in your theme with your fighter in the belt you had that day. Before the event it shows the name, date and division. Afterward the matches you log go on it, wins and losses alike. Tap it to see it big and save it as a picture. Who you faced stays off the picture unless you turn that on. `js/fightcard.js` decides what's on it and draws it, `js/views/fightcard.js` puts it on screen, and `node tests/run-fightcard.js` checks what it says.

## My game

**Learn → My game** is your whole game as one map: Standing → Guard or Passing → Control → Submissions, with Escapes from the bad spots. Logged rolls are the main source. Each roll's chain, in order, gives every move where it happened, how it went (landed, tried, or caught you) and where it led, with the rolls it came from. Older rolls with a single move or a list of moves are read in order from where the roll started. Sequences and Live roll chains add planned edges, marked as planned. Moves your partners caught you with sit on the problem side of each position. Nothing is guessed: where a move led is the next position you logged, else what the Live roll table lists from that exact spot. Anything else shows "Position after: unknown", with a quick way to set it. Moves logged with no position at all are listed apart.

**Your go-to moves** asks for your go-to move from each main spot: standing, your guard, passing, on top and stuck on the bottom. One tap each, any of them skipped, and “I don’t have one yet” is an answer too. Spots where a move has already landed twice in your rolls aren't asked. You end on your starting game in order and the first gap to work on. What you said is kept apart from what you logged: it fills the plan, but it never counts as landed, and it doesn't touch mastery, the skill tree, success rates or power. Once a move lands twice from a spot, it takes that spot. Change your answers under **Your go-tos**. The questions are in `js/known.js`, the screens in `js/views/known.js`, and `node tests/run-known.js` checks them.

**Moves you know** is the whole baseline: every position, with its moves to tap, 14 main positions first. Every tap saves, so you can stop anywhere and come back. Moves from your logged rolls, your go-tos and moves marked as drilled are ticked already. **Add another move** checks that it starts there: a kimura from half guard is saved under its own name, a rear naked choke from half guard isn't saved and you're told why (you need their back first), and a pairing the app simply doesn't have says so and leaves it to you with “My coach showed me this”. A move is only refused when the position rules it out. Ticked moves fill My game but, like go-tos, never count as landed. Setting up a new profile goes straight into it; a restored backup opens it with your rolls ticked. `js/fits.js` holds the reasons, `js/baseline.js` what counts as known, `js/views/baseline.js` the screens, and `node tests/run-baseline.js` checks them.

Gaps come first: key positions with no answer (“No escape logged from bottom side control”), only one (“Only one pass from half guard top”), or none that has landed in a roll yet. They're ranked by where you get caught and spend your rolls. Once you've said what you know, spots you said you have nothing for lead, and spots you never logged and weren't asked about wait at the end. Each gap suggests moves the Live roll table lists from that exact spot and side, and one tap adds one to your focus on Home, starts a sequence with it, or searches for an instructional.

## Skill tree

**Learn → My game → Skill tree** shows every move as a star, grouped by position. It starts dark. A move lights up (white) once you log it in any way: drilled, in a sequence, marked as seen, or used in a roll. Live successes raise it through the belt colors: blue at 3, purple at 10, brown at 25, black at 50. Live successes are moves landed in rolls and positional rounds, plus submission wins in competition. Being caught by a move never raises it; a move that keeps catching you gets a red marker. Drag or pinch the map, tap a position to open it, and zoom in to tap a single move. Each position shows how much of it you've explored and its best color, and **Blind spots** lists the kinds of moves you haven't touched, like “No escapes from bottom side control explored”. Advanced mode adds counts per color, live wins and catches. The thresholds live in `js/skills.js` (`THRESHOLDS`).

**BJJ level** is one number from 1 to 100, shown on the Skill tree. Each belt is a band (white 1–20, blue 21–40, purple 41–60, brown 61–80). Stripes raise where you start in the band, and your skill tree fills the rest. Mat time at your current belt helps a little: about 150 hours counts like a quarter of the band's moves. You can't pass the top of your band until you're promoted. Level 100 is your black belt. After that a new track starts: Black Belt Lv 1+, ten levels per degree.

## Live roll

**Learn → Focus → Live roll** is a turn-based roll against a simulated partner, played out by two figures on a mat. Choose one move per turn from options that fit your position. Each roll starts somewhere new and is built around a sequence: your moves, how they react, and why each move is the answer. Six partners, each with a game of their own, open in order as you beat them; where it starts, the practice partners and the rest are under Change the setup. Points follow IBJJF scoring (2 for a takedown, sweep or knee on belly, 3 for a pass, 4 for mount or the back) and only count once you stabilize; a near miss earns an advantage, and a submission ends it. Your partner counters with moves that fit the position, and when they attack a submission you can defend it. Finishing a submission takes two or three taps in time and escaping one takes one; turn that off, or tap Let the odds decide, to leave it to chance. How big the green is comes from your control: a sliver from a scramble, wide and slow from a settled mount or back. Moves you’ve mastered in your journal land more often and get a little more green, and moves from your sequences (or the game maps) draw the reactions you mapped, with your answer offered next. Some options are moves for the other person, like a sweep when you’re on top: spot them, or pay for it. After the game, chains of moves that worked back to back and scored (or ended in the tap) can be saved as a sequence, or added as a branch to one that already starts with the same move, so you can drill them before your next session.

**Your game.** Once you log rolls, Live roll learns from them. "Where you usually start" offers your three most-logged starting positions, and "Recreate my last roll" starts where your last logged roll did, against a partner as tough as that partner's belt and size were for you. With "Use the moves I log", each turn gives one of your logged moves for that spot a slot, marked "Your move". A logged move the game doesn't list yet joins in only if it fits that side of the position: either the game lists it from a sibling spot (another open guard, another pin), where it lands the same way, or the library files it under that position, where it keeps you in place. A move logged in the wrong spot, like a rear naked choke from closed guard, stays out. "Rehearse my problem spots" makes a made-up partner go for the moves that have caught you from each spot.

**Your training partners.** Everyone you've named on a roll or a round is a partner in Live roll, the latest first, so a new name shows up by itself. They play the way your log shows: they go for what has caught you, from the spots it happened, what you've landed on them lands more, what they've stopped lands less, and your results set how hard they are. Rolls start where yours with them do. Until there are five rolls it leans on the belt and size you noted, and the screen says so. They're drawn plain until you pick a look on their profile. Beating the game's version never counts in your real record. It's all worked out on the phone in `js/sparring.js`.

**What's legal at your belt.** Every move stays in the library, but one that's illegal for you under IBJJF rules is never suggested, planned for a competition or played in Live roll, by either side. It goes by the belt in your profile and the [IBJJF's 2027 table](https://ibjjf.com/rule-changes-2027). The list lives in `js/rules.js`.

Every position and role the game can reach has its own menu in `js/sim.js`. To check it after editing, run `import('./js/simcheck.js').then(m => m.checkSim())` in the browser console: it checks every move's landing, role and points, then plays a few thousand random games looking for dead ends and impossible scores.

**The sequences** are in `js/lines.js`: standard, widely taught ones, written from general knowledge and not checked by a coach. Tap Looks wrong on a step after a roll to take its sequence out. The sequences you build yourself come up as rolls too.

The partners are in `js/ladder.js`, the figures' poses in `js/poses.js`, how a figure is drawn in `js/fighter.js`, and how they move in `js/stage.js`. A new position needs a pose as well as a menu.

## Quiz

**Learn → Focus → Quiz** (or **My game → Sequences → Quiz me**) asks multiple-choice questions built from your sequences, the game maps and the move library: “Your partner sprawls. What’s your best answer?” Questions you miss come back more often.

## Backups

Because everything lives on your phone, a lost or wiped phone means a lost journal. The app reminds you every week. A backup is a `.zip` with your journal and every photo as a normal image file:

- **Back up now** (You → Fighter → Settings), then choose **Save to Files** and put it in iCloud Drive.
- To restore on a new phone, install the app, then use **Restore from a backup** in **You → Fighter → Settings**.
- Restoring adds what's missing and never replaces a newer entry with an older one.

Backups include your photos.

## Coaching review with Claude

On the Overview page, **Copy for Claude** packs your last 60 days of notes with a coaching prompt. Paste it into the Claude app to get patterns, blind spots and questions to test. Nothing is sent anywhere unless you paste it yourself.

## Updating the app

Change the files, then raise the version at the top of `sw.js` (for example `bjj-journey-v1` → `bjj-journey-v2`) and upload the changed files to GitHub. Phones pick up the new version the next time the app opens with a connection, and the change shows on the launch after that. Your journal data is never touched by an update.

## Running it on your computer

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

## How the code is organized

Plain HTML, CSS and JavaScript modules: no framework, no build step, no dependencies. Edit a file, reload, done.

```
index.html            the page shell
css/app.css           all styles; colors are tokens at the top, with light and dark themes
sw.js                 offline caching
js/app.js             boot, tabs, and the one click handler: buttons name an action with data-act
js/store.js           IndexedDB storage; the whole journal is loaded into memory at launch
js/model.js           lookups: moves, sequences, partners, rank
js/analysis.js        the numbers behind Overview, Matchups and Stats
js/ask.js             the question on Home
js/bring.js           the one thing you're working on, how it went, and what your answer changes
js/today.js           how hard to take class today, and your races
js/samurai.js         Ashigaru Mode, and Shogun, Hex or Titan Mode for the six weeks before a competition
js/focus.js           the position you're staying with
js/ideas.js           what your log says to work on
js/goals.js           challenges you set yourself and how their progress is counted
js/load.js            training load and run stats
js/power.js           your power level, its forms and your achievements
js/aura.js            the energy drawn around your fighter
js/loadplan.js        how much to train this week, from your own last weeks
js/catalog.js         the built-in library of about 350 moves
js/maps.js            ready-made game maps (decision trees) shown in Resources
js/resources.js       curated learning links shown in Resources
js/studynext.js       what to study next, from your own rounds
js/find.js            the search over everything in Resources
js/importer.js        reads CSV/JSON exports from other training apps
js/garminzip.js       reads Garmin's zip of all your data
js/zip.js             reads and writes .zip files (imports and backups)
js/scenarios.js       scenario review: weekly situations from your rolls
js/fixes.js           mistake and fix cards for each roll cause
js/views/*.js         one file per tab; each exports view(), an optional mount(), and its actions
```

To add a feature, find the tab it belongs to in `js/views/`, add its markup to `view()` and its buttons to `actions`.
