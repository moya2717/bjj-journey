// Where Live roll happens in each theme. An arena is the colors of the mat, the lettering of the words that pop up,
// and wall(c, now, cheer), which paints everything behind the fighters on a 360 × 230 frame. cheer goes from
// 1 to 0 after something good happens. The mat hides whatever is below its far edge.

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
  // A big show: stands full of camera flashes, spotlights, and the ring ropes behind you.
  prix: {
    mat: '#98A1B4', seam: '#7F899D', edge: '#C01521', font: '\'Dela Gothic\'',
    wall(c, now, cheer) {
      sky(c, '#05060A', '#111624', '#26304A')
      for (let row = 0; row < 7; row++) for (let i = 0; i < 40; i++) {
        const n = row * 40 + i, flash = (now / (cheer ? 90 : 260) + n * 7.3) % (cheer ? 23 : 97) < 1
        disc(c, flash ? '#FFFFFF' : 'rgba(190,205,240,.2)', i * 9.4 + row % 2 * 4.7, 36 + row * 9, flash ? 2.6 : 2.2)
      }
      ;[[70, 20], [180, 180], [290, 340]].forEach(([from, to], i) => { const x = to + Math.sin(now / 1900 + i * 2) * 26; shape(c, 'rgba(225,235,255,.13)', [[from - 4, 0], [from + 4, 0], [x + 44, 165], [x - 44, 165]]) })
      crowd(c, now, cheer, '#0A0C13')
      ;[['#D81E2A', 94], ['#F4F6F9', 110], ['#2F66D0', 126]].forEach(([color, y]) => { rect(c, 'rgba(0,0,0,.35)', 0, y + 3, W, 2); rect(c, color, 0, y, W, 4) })
      ;[[8, '#C01521'], [340, '#2456B8']].forEach(([x, color]) => { rect(c, '#0A0C13', x - 2, 80, 16, 90); rect(c, color, x, 84, 12, 80) })
    },
  },
}
