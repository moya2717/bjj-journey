// Fight cards on screen: a small one beside each tournament in Compete, and the big one you can save as a picture.
// What's on them and how they're drawn is in js/fightcard.js.
import { S } from '../store.js'
import { $, $$, esc, fmtDateLong, slug, toast } from '../util.js'
import { openSheet } from '../sheet.js'
import { wearing } from '../samurai.js'
import { shareFile } from '../backup.js'
import { CARD, bill, cardReady, drawCard } from '../fightcard.js'
import { myLook } from './fighter.js'

const find = id => S.profile.tournaments.find(t => t.id === id)
const canvas = (t, scale, more) => `<canvas data-card="${t.id}" width="${CARD.w * scale}" height="${CARD.h * scale}" ${more}></canvas>`

export const cardButton = (t, cls = '') => `<button class="fight-card ${cls}" data-act="fight-card" data-id="${t.id}" aria-label="Fight card for ${esc(t.name)}">${canvas(t, cls ? .5 : 1.1, 'aria-hidden="true"')}</button>`

async function paint(el, names) {
  const theme = wearing(), b = bill(find(el.dataset.card))
  await cardReady(theme)
  drawCard(el, b, theme, { name: S.profile.name, gym: S.profile.gym, look: myLook(undefined, true, b) }, names)
}
export const mountCards = root => $$('canvas[data-card]', root).forEach(el => paint(el))

function cardSheet(id) {
  const t = find(id), b = bill(t), named = b.matches.some(m => m.opponent)
  const says = [t.name, fmtDateLong(t.date), t.division, b.medal, b.record].filter(Boolean).join(', ')
  const file = ['fight-card', slug(t.name), t.date].filter(Boolean).join('-') + '.jpg'
  let picture
  openSheet('Fight card', `${canvas(t, 3, `class="fight-card-big" role="img" aria-label="${esc(says)}"`)}
    ${named ? '<label class="chip"><input type="checkbox" name="names"><span>Show who I faced</span></label>' : ''}
    <p class="hint">${b.done ? '' : 'Your matches go on it as you log them. '}It wears the theme you have on, and nobody sees it unless you save it and send it.</p>`, {
    submitLabel: 'Save picture',
    // The picture is made before you ask for it, because iPhones only open sharing right after a tap.
    onMount: form => {
      const el = $('canvas', form), draw = () => { picture = paint(el, !!form.elements.names?.checked).then(() => new Promise(done => el.toBlob(done, 'image/jpeg', .92))) }
      form.addEventListener('change', draw)
      draw()
    },
    onSubmit: async () => {
      try { if (!await shareFile(new File([await picture], file, { type: 'image/jpeg' }), `${t.name} fight card`)) return false }
      catch { toast('Couldn’t open sharing. Try again.'); return false }
    },
  })
}

export const actions = { 'fight-card': el => { cardSheet(el.dataset.id); return false } }
