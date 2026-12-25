// How a fighter looks on the mat, in the colors fighter.js draws with: what you can pick for yourself, and the plain
// gi you wear in the small pictures of positions.
import { S } from './store.js'
import { currentRank } from './model.js'
import { BELT_LOOK } from './vocab.js'

export const SKINS = ['#F3D3B3', '#E8B48A', '#C68E5E', '#A9714B', '#7A4A2E', '#4E2F1F'], HAIRS = ['#17100C', '#2A1D15', '#6B4226', '#C9A24B', '#B5532A', '#C9CCD3'], GIS = ['#F4F3EE', '#2F5FC4', '#33343D']
export const CUTS = { Short: {}, Strip: { stripe: true }, Bun: { bun: true }, Shaved: { hair: '' } }
export const KITS = ['Match my theme', 'Just my look']
export const STARTER = { skin: SKINS[2], hair: HAIRS[1], gi: GIS[0], cut: 'Short', beard: 'No beard', kit: KITS[0] }

// The part of a look you pick that shows on the body.
export const features = f => ({ skin: f.skin, hair: f.hair, ...CUTS[f.cut], beard: f.beard === 'Beard' ? f.hair : '' })

// You in your gi and nothing else, for the small pictures of positions, and whoever you're with, in another color.
export function plainLook() {
  const f = { ...STARTER, ...S.settings.fighter }
  return { ...features(f), gi: f.gi, trim: f.gi === GIS[0] ? '#CFCBBE' : '#C9D6F2', belt: (BELT_LOOK[currentRank().belt] || BELT_LOOK.White).belt, bulk: 1 }
}
export const rival = you => ({ skin: SKINS[1], hair: HAIRS[2], belt: '#23252B', bulk: 1, ...(you.gi === GIS[0] ? { gi: '#3D6FE0', trim: '#A9C4FF' } : { gi: GIS[0], trim: '#CFCBBE' }) })
