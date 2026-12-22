// Tap in time: a marker sweeps across a bar, and you tap while it's in the green. The green is as wide as
// your odds make it. Used in Live roll for finishing a submission and for getting out of one.

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
const EDGE = 0.012 // a little grace, for the time between seeing it and touching glass
const CROSSINGS = 5 // then the moment has passed

// Fills el with the bar and the button, and resolves with 'hit', 'close' or 'miss', 'luck' when you'd
// rather let the odds decide, or undefined if you left the screen.
export function tapInTime(el, { zone, sweep, label, button }) {
  const middle = zone / 2 + 0.1 + Math.random() * (0.8 - zone)
  el.innerHTML = `<div class="tap-pad">
      <p class="tap-label">${label}</p>
      <div class="tap-bar" aria-hidden="true"><i class="tap-zone" style="left:${(middle - zone / 2) * 100}%;width:${zone * 100}%"></i><b class="tap-mark"></b></div>
      <button class="tap-go">${button}</button>
      <button class="link tap-luck">Let the odds decide</button>
    </div>`
  const bar = el.querySelector('.tap-bar'), mark = el.querySelector('.tap-mark'), go = el.querySelector('.tap-go')
  const width = bar.clientWidth
  return new Promise(resolve => {
    let gone = 0, last = 0, x = 0, done = false
    const finish = result => {
      if (done) return
      done = true
      bar.classList.add(result === 'hit' ? 'hit' : 'missed')
      resolve(result)
    }
    const judge = () => { const off = Math.abs(x - middle) - zone / 2 - EDGE; finish(off <= 0 ? 'hit' : off < zone * 0.4 + 0.03 ? 'close' : 'miss') }
    const tick = now => {
      if (done) return
      if (!el.isConnected || !bar.isConnected) return finish(undefined)
      if (last) gone += Math.min(50, now - last) / 1000
      last = now
      const lap = gone / sweep
      if (lap >= CROSSINGS) return finish('miss')
      x = Math.floor(lap) % 2 ? 1 - lap % 1 : lap % 1
      mark.style.transform = `translateX(${clamp(x, 0, 1) * width}px)`
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    // The touch counts the moment it lands, not when the finger lifts. The short wait keeps the tap that
    // opened this from counting. A keyboard or a screen reader arrives as a click with no pointer.
    const ready = () => gone > 0.25
    go.addEventListener('pointerdown', e => { e.preventDefault(); if (ready()) judge() })
    go.addEventListener('click', e => { if (!e.detail && ready()) judge() })
    el.querySelector('.tap-luck').addEventListener('click', () => finish('luck'))
    go.focus({ preventScroll: true })
  })
}
