// Where Live roll happens in each theme. An arena is the colors of the mat, the lettering of the words that pop up,
// and wall(c, now, cheer), which paints everything behind the fighters on a 360 × 230 frame. cheer goes from
// 1 to 0 after something good happens. The mat hides whatever is below its far edge. A sign(c, now) hangs in Live roll
// alone, since a fight card has words of its own up there.

const W = 360, H = 230
const rect = (c, color, x, y, w, h) => { c.fillStyle = color; c.fillRect(x, y, w, h) }
const disc = (c, color, x, y, r) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill() }
const shape = (c, color, points) => { c.fillStyle = color; c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.fill() }
function sky(c, ...colors) {
  const g = c.createLinearGradient(0, 0, 0, 165)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  rect(c, g, 0, 0, W, H)
}

// A row of people along the wall who jump when you score. `head` draws one, from the middle of the face.
function crowd(c, now, cheer, color, head = (x, y) => disc(c, color, x, y, 7.5)) {
  for (let i = 0; i < 13; i++) {
    const x = 14 + i * 28 + i * 37 % 11, y = 108 - Math.abs(Math.sin(now / 130 + i * 1.7)) * 9 * cheer - i * 53 % 7
    c.fillStyle = color; c.beginPath(); c.ellipse(x, y + 21, 13, 14, 0, Math.PI, 0); c.fill()
    head(x, y, i)
  }
}

export const ARENAS = {
  // Rooftops under a big worn sun.
  grime: {
    mat: '#6E5714', seam: '#51400D', edge: '#14100A', font: '\'Saira Stencil\'',
    wall(c, now, cheer) {
      sky(c, '#0B0A07', '#221C0B', '#3A2F0E')
      disc(c, '#C8990F', 180, 88, 60)
      ;[[142, 34], [158, 48], [176, 30], [193, 54], [214, 36]].forEach(([x, h], i) => { rect(c, '#C8990F', x, 120, 5, h - i % 2 * 8); disc(c, '#C8990F', x + 2.5, 120 + h - i % 2 * 8, 2.5) })
      ;[[-14, 96], [246, 104]].forEach(([x, y]) => [0, 24].forEach(up => shape(c, '#14100A', [[x + up / 2, y - up], [x + 20 + up / 2, y - 12 - up], [x + 104 - up / 2, y - 12 - up], [x + 124 - up / 2, y - up], [x + 104 - up / 2, y + 4 - up], [x + 98 - up / 2, y + 30 - up], [x + 26 + up / 2, y + 30 - up], [x + 20 + up / 2, y + 4 - up]])))
      crowd(c, now, cheer, '#0B0A07')
    },
  },
  // A training yard: a palisade, banners in the wind and a low red sun.
  ashigaru: {
    mat: '#6D635B', seam: '#564D46', edge: '#17181B', font: '\'Saira Stencil\'',
    wall(c, now, cheer) {
      sky(c, '#24262A', '#44474C', '#74706C')
      disc(c, '#D9685C', 232, 74, 27)
      for (let x = -4; x < W; x += 17) shape(c, '#26282C', [[x, 92], [x + 7, 80], [x + 14, 92], [x + 14, 170], [x, 170]])
      rect(c, '#1B1D20', 0, 100, W, 5)
      ;[[40, '#C9574B'], [104, '#D9B34E'], [286, '#D9B34E'], [330, '#C9574B']].forEach(([x, color], i) => {
        const sway = Math.sin(now / 700 + i * 1.4) * 3
        rect(c, '#141517', x - 2, 40, 3, 120)
        shape(c, color, [[x + 1, 44], [x + 22 + sway / 2, 44], [x + 22 + sway, 104], [x + 1, 104]])
        ;[56, 66].forEach(y => rect(c, 'rgba(20,21,23,.75)', x + 5, y, 13, 5))
      })
      crowd(c, now, cheer, '#141517', (x, y) => { disc(c, '#141517', x, y + 2, 6.5); shape(c, '#141517', [[x - 14, y + 1], [x, y - 13], [x + 14, y + 1]]) })
    },
  },
  // A street at sunset, in blocks: a striped sun, a skyline with its lights on and a square-headed crowd.
  arcade: {
    mat: '#8C5FA0', seam: '#724B85', edge: '#0E0D36', font: '\'Pixelify\'',
    wall(c, now, cheer) {
      sky(c, '#1A1458', '#6A2A8E', '#E8527C', '#FFAE4A')
      disc(c, '#FFDF62', 180, 88, 42)
      ;[84, 96, 107, 117].forEach((y, i) => rect(c, ['#C8497F', '#E2587A', '#F07A66', '#FA9A52'][i], 130, y, 100, 3 + i))
      ;[[0, 70, 34], [36, 92, 26], [64, 56, 30], [96, 98, 24], [122, 112, 20], [220, 108, 22], [244, 64, 30], [276, 90, 26], [304, 50, 30], [336, 84, 26]].forEach(([x, y, w], n) => {
        rect(c, '#1B1450', x, y, w, 120)
        for (let wx = x + 5; wx < x + w - 4; wx += 8) for (let wy = y + 6; wy < 118; wy += 10) if ((wx * 7 + wy * 13 + n * 5 + Math.floor(now / 2400)) % 5 < 2) rect(c, '#FFD45E', wx, wy, 4, 4)
      })
      crowd(c, now, cheer, '#0E0B33', (x, y) => rect(c, '#0E0B33', x - 7, y - 7, 14, 14))
    },
  },
  // A pit under the arena: chains, braziers, embers and people who only show their eyes.
  inferno: {
    mat: '#51261A', seam: '#36160E', edge: '#D24A14', font: '\'New Rocker\'',
    wall(c, now, cheer) {
      sky(c, '#0A0504', '#2A0C07', '#8C2409')
      for (let i = 0; i < 12; i++) shape(c, '#050202', [[i * 32 - 8, 0], [i * 32 + 26, 0], [i * 32 + 9 + i * 7 % 9, 18 + i * 29 % 26]])
      c.strokeStyle = '#3B1D14'; c.lineWidth = 2.4
      ;[92, 268].forEach(x => { for (let y = 4; y < 84; y += 10) { c.beginPath(); c.ellipse(x + Math.sin(now / 900 + x) * y / 40, y, y % 20 < 10 ? 3.4 : 1.6, 6, 0, 0, 7); c.stroke() } })
      crowd(c, now, cheer, '#100504', (x, y, i) => { disc(c, '#100504', x, y, 8); if ((now / 900 + i * 1.3) % 5 > 0.25) { rect(c, '#FF8A3D', x - 4, y - 1, 2.4, 1.8); rect(c, '#FF8A3D', x + 1.8, y - 1, 2.4, 1.8) } })
      ;[34, 326].forEach((x, n) => {
        const lick = i => Math.sin(now / 90 + n * 2 + i * 1.9) * 3
        ;[['#E8431A', 1], ['#FF8A2B', 0.7], ['#FFD873', 0.4]].forEach(([color, k], i) => { c.fillStyle = color; c.beginPath(); c.moveTo(x - 15 * k, 104); c.quadraticCurveTo(x - 17 * k, 84, x + lick(i), 104 - (46 + lick(i + 3)) * k); c.quadraticCurveTo(x + 17 * k, 84, x + 15 * k, 104); c.fill() })
        shape(c, '#1A0A07', [[x - 19, 102], [x + 19, 102], [x + 11, 114], [x + 3, 116], [x + 4, 165], [x - 4, 165], [x - 3, 116], [x - 11, 114]])
      })
      for (let i = 0; i < 20; i++) { const y = 165 - (now / (16 + i % 5 * 5) + i * 41) % 165; c.globalAlpha = y / 165; rect(c, i % 3 ? '#FF7A33' : '#FFD873', (i * 53 + Math.sin(now / 500 + i) * 6) % W, y, 2, 2) }
      c.globalAlpha = 1
    },
  },
  // Open desert under a huge sky: mesas, focus lines and rocks that lift off the ground when you score.
  ki: {
    mat: '#C08A4B', seam: '#A06F38', edge: '#5E3A1C', font: '\'Bangers\'',
    wall(c, now, cheer) {
      sky(c, '#0E2A78', '#2F6FD6', '#8FC6F2', '#FFD79A')
      c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 1.6
      for (let i = 0; i < 26; i++) { const a = Math.PI + (i + .5) * Math.PI / 26, r = 74 + i * 37 % 30 - Math.sin(now / 260 + i) * 5 * cheer; c.beginPath(); c.moveTo(180 + Math.cos(a) * r, 150 + Math.sin(a) * r); c.lineTo(180 + Math.cos(a) * 270, 150 + Math.sin(a) * 270); c.stroke() }
      ;[[40, 30, 1.1], [272, 22, .9]].forEach(([x, y, k], i) => { const at = x + Math.sin(now / 9000 + i) * 14; [[0, 0, 26, 7], [18, -5, 16, 8], [-14, 3, 18, 5]].forEach(([dx, dy, rx, ry]) => { c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.ellipse(at + dx * k, y + dy * k, rx * k, ry * k, 0, 0, 7); c.fill() }) })
      ;[['#8A5A5E', [[-10, 96], [18, 92], [26, 78], [66, 78], [72, 94], [110, 118], [-10, 170]]], ['#8A5A5E', [[250, 122], [268, 84], [276, 70], [318, 70], [324, 86], [370, 96], [370, 170]]], ['#6E3F2C', [[-10, 128], [30, 120], [58, 126], [96, 134], [130, 132], [180, 138], [240, 130], [286, 134], [322, 118], [370, 124], [370, 170], [-10, 170]]]].forEach(([color, points]) => shape(c, color, points))
      shape(c, '#B4796A', [[18, 92], [26, 78], [66, 78], [60, 84], [34, 85], [28, 98]]); shape(c, '#B4796A', [[268, 84], [276, 70], [318, 70], [310, 77], [284, 78], [276, 96]])
      for (let i = 0; i < 9; i++) {
        const x = 20 + i * 41 + i * 17 % 13, y = 138 - i * 29 % 12 - (30 + i * 23 % 34) * cheer - Math.abs(Math.sin(now / 900 + i * 1.7)) * (3 + 5 * cheer), r = 4 + i * 7 % 5
        shape(c, '#4F2C1C', [[x - r, y], [x - r * .4, y - r], [x + r * .7, y - r * .8], [x + r, y + r * .3], [x, y + r * .9]]); shape(c, '#A5694A', [[x - r * .4, y - r], [x + r * .7, y - r * .8], [x + r * .1, y - r * .2]])
      }
    },
  },
  // Fight night at a small gym: one hot lamp in the smoke, a packed crowd, the clock and four ropes.
  contender: {
    mat: '#B9B19C', seam: '#A0977F', edge: '#C01521', font: '\'Dela Gothic\'',
    wall(c, now, cheer) {
      sky(c, '#0A0C16', '#171C30', '#33384F')
      for (let i = 0; i < 9; i++) rect(c, 'rgba(255,255,255,.035)', i * 44 - (i % 2) * 10, 0, 3, 150)
      const glow = c.createRadialGradient(180, 6, 4, 180, 40, 150)
      glow.addColorStop(0, 'rgba(255,226,160,.85)'); glow.addColorStop(1, 'rgba(255,200,110,0)')
      rect(c, glow, 0, 0, W, 170)
      shape(c, 'rgba(255,224,160,.13)', [[150, 8], [210, 8], [318, 165], [42, 165]])
      ;[0, 1, 2].forEach(i => { c.fillStyle = 'rgba(235,235,245,.06)'; c.beginPath(); c.ellipse(60 + i * 120 + Math.sin(now / 3200 + i * 2) * 26, 46 + i * 8, 66, 9, 0, 0, 7); c.fill() })
      rect(c, '#05060B', 178, 0, 4, 8); shape(c, '#05060B', [[150, 16], [164, 6], [196, 6], [210, 16]]); rect(c, '#FFF1C9', 154, 15, 52, 3)
      disc(c, '#05060B', 62, 40, 17); disc(c, '#EDE6D2', 62, 40, 14) // the round clock
      c.strokeStyle = '#C01521'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(62, 40); c.lineTo(62 + Math.sin(now / 9500) * 10, 40 - Math.cos(now / 9500) * 10); c.stroke()
      for (let i = 0; i < 17; i++) { const x = i * 22 + 4, y = 84 - Math.abs(Math.sin(now / 150 + i * 2.1)) * 6 * cheer - i * 31 % 6; disc(c, '#1D2338', x, y, 6); rect(c, '#1D2338', x - 9, y + 6, 18, 20) }
      crowd(c, now, cheer, '#090B14', (x, y, i) => { disc(c, '#090B14', x, y, 7.5); if (cheer > .1 && i % 3 === 0) { c.strokeStyle = '#090B14'; c.lineWidth = 5; c.beginPath(); c.moveTo(x + 9, y + 12); c.lineTo(x + 13, y - 14); c.stroke() } })
      ;[['#C81F26', 90], ['#F4EFE0', 104], ['#F4EFE0', 118], ['#2A55C4', 132]].forEach(([color, y]) => { rect(c, 'rgba(0,0,0,.4)', 0, y + 3, W, 2); rect(c, color, 0, y, W, 3.6) })
      ;[[7, '#C01521'], [339, '#2456B8']].forEach(([x, color]) => { rect(c, '#090B14', x - 2, 76, 18, 90); rect(c, color, x, 80, 14, 80); rect(c, 'rgba(255,255,255,.25)', x + 2, 80, 3, 80) })
    },
  },
  // A library after midnight: tall shelves, a round window with a spell turning in it, books that rise when you score
  // and owls on the rail.
  hex: {
    mat: '#48655A', seam: '#33503F', edge: '#2FC777', font: '\'Cinzel Decorative\', \'Alfa Slab One\'',
    wall(c, now, cheer) {
      sky(c, '#030C08', '#08241A', '#0F4430')
      const glow = c.createRadialGradient(180, 66, 8, 180, 66, 128)
      glow.addColorStop(0, 'rgba(120,255,178,.75)'); glow.addColorStop(.5, 'rgba(40,200,120,.28)'); glow.addColorStop(1, 'rgba(20,120,80,0)')
      rect(c, glow, 0, 0, W, 170)
      disc(c, '#0A2F22', 180, 66, 55); disc(c, '#E4FFEF', 180, 66, 20); disc(c, '#0A2F22', 189, 61, 17) // the night outside
      c.strokeStyle = '#7DFFB4'; c.lineWidth = 2; c.beginPath(); c.arc(180, 66, 55, 0, 7); c.stroke()
      c.lineWidth = 1.2; c.globalAlpha = .75 + .25 * cheer
      const at = (i, n, r, turn) => [180 + Math.cos(i / n * Math.PI * 2 + turn) * r, 66 + Math.sin(i / n * Math.PI * 2 + turn) * r], slow = now / 7000 + cheer
      c.beginPath(); for (let i = 0; i <= 7; i++) c.lineTo(...at(i * 3, 7, 48, slow)); c.stroke()
      c.strokeStyle = '#C3A2FF'; c.beginPath(); c.arc(180, 66, 48, 0, 7); c.stroke()
      for (let i = 0; i < 28; i++) { c.beginPath(); c.moveTo(...at(i, 28, 49, -slow)); c.lineTo(...at(i, 28, i % 4 ? 51 : 54, -slow)); c.stroke() }
      c.globalAlpha = 1
      ;[0, 268].forEach((left, n) => { // the shelves
        rect(c, '#1A120E', left, 0, 92, 170)
        for (let row = 0; row < 5; row++) {
          rect(c, '#0B0806', left + 5, 2 + row * 32, 82, 27)
          for (let x = 7, i = row * 7 + n * 11; x < 82; i++) { const w = 5 + i * 7 % 4, h = 16 + i * 5 % 9; if (i % 6) rect(c, ['#1E6B4A', '#5A3E86', '#2B4A40', '#8A6B2E', '#33806A', '#46325F'][i * 5 % 6], left + x, 29 + row * 32 - h, w, h); if (i % 5 === 2) rect(c, 'rgba(255,230,160,.6)', left + x, 34 + row * 32 - h, w, 1.6); x += w + 1 }
          rect(c, '#3A281C', left, 29 + row * 32, 92, 4)
        }
      })
      ;[[116, 34, 0], [247, 46, 2], [108, 92, 4], [255, 100, 1]].forEach(([x, up, i]) => { // open books, reading themselves
        const y = up - 12 * cheer + Math.sin(now / 900 + i) * 4, flap = 3 + Math.sin(now / 420 + i * 2) * 2.4
        shape(c, '#5A3E86', [[x - 14, y - flap + 2], [x, y + 3], [x + 14, y - flap + 2], [x + 14, y + 5 - flap], [x, y + 7], [x - 14, y + 5 - flap]])
        shape(c, '#E9FFF1', [[x, y + 3], [x - 12, y - flap], [x - 12, y - 7 - flap], [x, y - 4]]); shape(c, '#BFF5D3', [[x, y + 3], [x + 12, y - flap], [x + 12, y - 7 - flap], [x, y - 4]])
      })
      crowd(c, now, cheer, '#04100B', (x, y, i) => {
        c.fillStyle = '#04100B'; c.beginPath(); c.ellipse(x, y, 10.5, 8.5, 0, 0, 7); c.fill(); shape(c, '#04100B', [[x - 10, y - 1], [x - 12, y - 10], [x - 3, y - 7], [x + 3, y - 7], [x + 12, y - 10], [x + 10, y - 1]])
        if ((now / 1100 + i * 1.7) % 6 > .25) [-4.2, 4.2].forEach(dx => { disc(c, i % 3 ? '#7DFFB4' : '#C3A2FF', x + dx, y - 1, 3.4); disc(c, '#04100B', x + dx, y - 1, 1.5) })
        shape(c, '#C9A24B', [[x - 1.8, y + 1.5], [x + 1.8, y + 1.5], [x, y + 6]])
      })
      for (let i = 0; i < 16; i++) { const y = 160 - (now / (28 + i % 5 * 6) + i * 47) % 160; c.globalAlpha = y / 160; disc(c, i % 3 ? '#8DFFBD' : '#C3A2FF', 96 + (i * 59 + Math.sin(now / 700 + i) * 8) % 168, y, 1.4) }
      c.globalAlpha = 1
    },
  },
  // An iron yard cut into red rock: a plate as big as the sun, a rack with a bar that bends, chalk in the air.
  titan: {
    mat: '#77706F', seam: '#5D5656', edge: '#C01E28', font: '\'Alfa Slab One\'',
    wall(c, now, cheer) {
      sky(c, '#14090A', '#4A1215', '#A32A24')
      const ring = (color, r, wide) => { c.strokeStyle = color; c.lineWidth = wide; c.beginPath(); c.arc(180, 70, r, 0, 7); c.stroke() }
      disc(c, '#D9382F', 180, 70, 62); ring('#8E1B1C', 57, 6); ring('#F0705F', 43, 2); ring('#8E1B1C', 24, 3); disc(c, '#4A1215', 180, 70, 9)
      ;[['#5E1A1B', [[-10, 20], [22, 34], [36, 66], [70, 78], [84, 120], [84, 170], [-10, 170]]], ['#5E1A1B', [[370, 10], [334, 30], [322, 70], [290, 84], [276, 124], [276, 170], [370, 170]]], ['#3A1012', [[-10, 70], [14, 78], [30, 108], [60, 118], [66, 170], [-10, 170]]], ['#3A1012', [[370, 62], [346, 80], [332, 112], [302, 122], [296, 170], [370, 170]]]].forEach(([color, points]) => shape(c, color, points))
      const lift = cheer * 14, bend = 5 + Math.sin(now / 260) * 1.5 * (.3 + cheer), y = 62 - lift
      ;[104, 250].forEach(x => { rect(c, '#1B1516', x, 30, 7, 140); for (let h = 40; h < 160; h += 13) disc(c, '#6B5A5B', x + 3.5, h, 1.3) })
      c.strokeStyle = '#C8D0DB'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(30, y + bend); c.quadraticCurveTo(180, y - bend * 1.6, 330, y + bend); c.stroke()
      ;[[36, '#1B1516', 30], [47, '#C01E28', 25], [57, '#8C95A3', 17]].forEach(([x, color, tall]) => [x, W - x - 9].forEach(left => { rect(c, color, left, y + bend - tall, 9, tall * 2); rect(c, 'rgba(255,255,255,.22)', left + 1, y + bend - tall, 2, tall * 2) }))
      ;[0, 1, 2, 3].forEach(i => { c.fillStyle = 'rgba(255,240,235,.09)'; c.beginPath(); c.ellipse(40 + i * 95 + Math.sin(now / 2600 + i * 2) * 22, 112 - i % 2 * 12 - lift, 54, 12, 0, 0, 7); c.fill() })
      crowd(c, now, cheer, '#120809', (x, y, i) => {
        disc(c, '#120809', x, y, 7)
        if (i % 3 === 1) { const up = y - 12 * cheer; rect(c, '#120809', x + 10, up - 2, 4, 20); rect(c, '#8C95A3', x + 4, up - 4, 16, 2.4); rect(c, '#C01E28', x + 3, up - 8, 4, 10); rect(c, '#C01E28', x + 17, up - 8, 4, 10) }
      })
      for (let i = 0; i < 14; i++) { const fall = (now / (22 + i % 4 * 7) + i * 37) % 165; c.globalAlpha = .55 * (1 - fall / 165); rect(c, '#FFF3F1', (i * 67 + Math.sin(now / 800 + i) * 9) % W, fall, 1.8, 1.8) }
      c.globalAlpha = 1
    },
  },
  // A tide pool under a gym. Light from the surface, coral, bubbles, a crowd with gills and a sign nobody can keep up.
  regen: {
    mat: '#6F9C99', seam: '#557F7C', edge: '#FF5FA2', font: '\'Knewave\'',
    wall(c, now, cheer) {
      sky(c, '#55CFC6', '#15808A', '#08343D')
      ;[[60, 26], [128, 18], [206, 30], [292, 20]].forEach(([x, wide], i) => { const lean = Math.sin(now / 3000 + i) * 10; shape(c, 'rgba(215,255,250,.13)', [[x, 0], [x + wide, 0], [x + wide * 2.4 - 40 + lean, 170], [x - 50 + lean, 170]]) })
      const branch = (color, x, y, tall, wide) => { c.strokeStyle = color; c.lineWidth = wide; c.lineCap = 'round'; c.beginPath(); [[0, 0, 0, 1], [0, .35, -.38, .72], [0, .5, .36, .9], [-.38, .72, -.38, .95], [.36, .9, .52, 1.08]].forEach(([a, b, d, e]) => { c.moveTo(x + a * tall, y - b * tall); c.lineTo(x + d * tall, y - e * tall) }); c.stroke() }
      ;[['#0E5A63', 40, 72, 9], ['#0E5A63', 318, 84, 10], ['#E0307C', 14, 84, 10], ['#FF85B8', 344, 72, 9], ['#F7B267', 74, 46, 7], ['#B06FD8', 288, 50, 7]].forEach(([color, x, tall, wide]) => branch(color, x, 162, tall, wide))
      ;[100, 262].forEach((x, n) => { c.strokeStyle = '#1F9A72'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, 170); for (let y = 160; y > 66; y -= 6) c.lineTo(x + Math.sin(y / 17 + now / 800 + n * 2) * (170 - y) / 14, y); c.stroke() })
      c.lineCap = 'butt'
      crowd(c, now, cheer, '#062A31', (x, y, i) => {
        const pink = ['#FF85B8', '#6FE6E0', '#FFC25A'][i % 3], flap = Math.sin(now / 300 + i) * 1.5
        c.strokeStyle = pink; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath()
        ;[-1, 1].forEach(side => [[-6, -13], [-1, -16], [4, -14]].forEach(([dy, far]) => { c.moveTo(x + side * 7, y + dy * .5); c.lineTo(x - side * far, y + dy + flap) })); c.stroke(); c.lineCap = 'butt'
        c.fillStyle = '#062A31'; c.beginPath(); c.ellipse(x, y, 11, 8.5, 0, 0, 7); c.fill()
        ;[-5, 5].forEach(dx => disc(c, '#EFFFFD', x + dx, y - 1.5, 1.6))
        c.strokeStyle = '#EFFFFD'; c.lineWidth = 1.3; c.beginPath(); c.arc(x, y + .5, 4, .3, 2.85); c.stroke()
      })
      for (let i = 0; i < 18 + 14 * cheer; i++) { const y = 165 - (now / (20 + i % 5 * 6) + i * 43) % 165; c.globalAlpha = .35 + y / 330; c.strokeStyle = '#D9FFFB'; c.lineWidth = 1.2; c.beginPath(); c.arc((i * 61 + Math.sin(now / 600 + i) * 7) % W, y, 1.6 + i % 4, 0, 7); c.stroke() }
      c.globalAlpha = 1
    },
    sign(c, now) {
      const swing = Math.sin(now / 1400) * .03
      c.save(); c.translate(84, 6); c.rotate(swing)
      rect(c, '#08343D', -46, -10, 2, 24); rect(c, '#08343D', 44, -10, 2, 24)
      rect(c, '#3A2418', -62, 12, 124, 46); rect(c, '#F6EFE2', -58, 16, 116, 38)
      c.fillStyle = '#A81457'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'
      c.font = '14px \'Knewave\', sans-serif'; c.fillText('Days since', -51, 32, 74); c.fillText('last tap', -51, 48, 74)
      c.font = '34px \'Knewave\', sans-serif'; c.fillText('0', 29, 48)
      c.restore()
    },
  },
}
