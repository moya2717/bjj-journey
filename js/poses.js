// How each position looks on the mat, seen from the side. A pose is two bodies: the first is whoever is
// on top (on the feet, you), the second is whoever is underneath. A body is eleven points, in this order:
//   head, shoulders, hips · near elbow, hand · far elbow, hand · near knee, foot · far knee, foot
// and the side the face is on: 1 looks right when upright, -1 looks left (or up, lying with the head to
// the right). The mat is at y = 200 on a 360 by 230 stage.

const body = (points, side) => ({ p: points.trim().split(/[\s,]+/).map(Number), side })
const pose = (top, topSide, under, underSide, extra) => ({ bodies: [body(top, topSide), body(under, underSide)], ...extra })

const DLR_TOP = '148,72 137,91 120,130  160,106 181,124  156,98 176,112  146,157 138,194  104,162 88,194'

// Who is drawn over whom, back to front, unless a pose says otherwise.
export const ORDER = 'under far, top far, under body, top body, under near, top near'

export const POSES = {
  'Standing': pose(
    '142,78 133,98 112,136  150,116 172,108  154,102 178,92  130,164 118,195  96,166 78,195', 1,
    '218,78 227,98 248,136  210,116 188,108  206,102 182,92  230,164 242,195  264,166 282,195', -1),
  'Front headlock': pose(
    '182,126 163,137 123,150  184,158 168,176  180,152 158,168  98,172 70,194  104,178 78,196', 1,
    '172,160 192,157 236,152  186,179 172,195  196,180 186,196  234,188 266,195  242,188 274,196', -1),
  'Closed guard': pose(
    '146,103 138,123 126,166  160,140 182,154  156,134 178,148  156,186 122,195  150,190 116,196', 1,
    '236,180 213,186 169,184  198,166 176,152  202,162 182,148  144,158 110,152  148,152 112,144', -1),
  'Half guard': pose(
    '206,138 186,146 144,158  192,172 212,190  208,164 230,186  158,188 124,193  118,178 92,195', 1,
    '240,176 218,184 176,186  202,166 184,152  208,164 190,150  146,170 122,186  150,190 118,197', -1),
  'Butterfly guard': pose(
    '148,108 134,126 112,164  154,146 178,152  158,138 182,142  142,184 108,195  136,188 102,196', 1,
    '196,122 206,141 200,184  186,156 160,146  182,146 156,134  174,160 142,176  178,154 148,170', -1),
  'De La Riva': pose(DLR_TOP, 1,
    '250,176 229,183 187,187  210,166 188,144  214,162 192,138  164,162 131,168  170,156 138,138', -1, { order: 'under far, top far, under body, top body, top near, under near' }),
  'Reverse De La Riva': pose(DLR_TOP, 1,
    '244,190 224,181 186,175  212,164 190,146  216,168 164,184  162,152 132,166  164,164 148,186', -1),
  'X-guard': pose(
    '204,68 192,87 172,126  212,104 226,124  208,98 222,116  196,152 204,190  142,146 124,190', 1,
    '252,182 230,186 188,184  218,168 206,158  214,164 200,168  170,154 194,138  164,160 142,134', -1),
  'Spider / lasso': pose(
    '140,76 128,95 104,133  146,118 172,130  152,106 176,120  128,162 116,195  90,164 72,195', 1,
    '256,180 234,186 191,185  214,164 184,140  218,160 188,132  176,150 156,116  172,144 162,104', -1),
  'Lapel guards': pose(DLR_TOP, 1,
    '250,174 229,182 187,187  208,170 178,170  212,164 190,140  164,164 131,172  170,158 140,146', -1,
    { order: 'under far, top far, under body, top body, top near, under near', lapel: [24, 26] }),
  'Open guard': pose(
    '142,76 131,95 110,133  154,112 178,128  156,102 180,118  134,163 124,195  96,166 80,195', 1,
    '248,174 228,183 186,187  208,162 184,146  212,158 188,140  168,158 134,146  172,150 138,134', -1),
  'Leg entanglement': pose(
    '92,128 100,149 126,184  90,172 78,194  84,168 70,192  158,164 194,170  148,170 172,194', 1,
    '252,150 235,164 200,187  226,186 202,176  222,178 198,168  172,164 138,172  166,192 132,196', -1),
  'Side control': pose(
    '210,141 194,154 166,170  212,170 224,194  220,160 240,172  184,199 154,206  148,195 120,206', 1,
    `236,182 210,187 164,189  188,170 204,160  192,168 210,158  130,168 112,195  138,162 122,194`, -1),
  'Mount': pose(
    '184,95 176,116 160,157  198,136 206,164  194,130 200,158  188,182 154,196  182,186 150,198', 1,
    `212,184 189,188 145,189  178,168 188,148  182,166 194,146  116,168 98,195  124,164 108,194`, -1,
    { order: 'under far, top far, under body, under near, top body, top near' }),
  'Back': pose(
    '144,122 139,144 142,187  154,164 176,158  162,140 184,136  174,164 206,178  168,160 202,172', 1,
    '174,118 168,140 178,185  190,158 182,140  194,154 178,138  206,162 236,192  200,166 230,196', 1,
    { order: 'top far, top body, under far, under body, under near, top near' }),
  'Knee on belly': pose(
    '184,78 175,99 157,138  192,122 200,162  160,122 146,160  180,168 146,176  196,152 224,195', 1,
    `216,184 193,188 149,189  184,170 196,152  188,168 202,150  120,168 102,195  128,164 112,194`, -1,
    { order: 'under far, top far, under body, under near, top body, top near' }),
  'North-south': pose(
    '138,162 160,162 204,158  148,182 126,192  152,180 132,190  206,190 240,195  214,188 248,196', -1,
    '196,188 172,188 128,189  162,170 178,156  166,168 184,154  100,168 82,195  108,164 92,194', -1),
  'Turtle': pose(
    '198,120 180,134 140,144  200,154 188,176  204,148 194,170  132,177 100,195  122,174 92,195', 1,
    '218,180 201,168 159,162  206,190 226,196  210,190 232,197  176,190 142,195  182,190 148,196', 1),
}

// Some positions only read as a small picture from closer in, or from another angle: which leg is hooked, who is
// lying across whom. Those have a pose of their own here. The rest stand still as they are above.
export const STILLS = {
  ...POSES,
  'Half guard': { ...POSES['Half guard'], order: 'top far, under far, under body, top body, top leg, under near, top arm' },
  // One foot hooked around the near leg from outside, the other pushing on the far hip.
  'De La Riva': pose(
    '152,68 140,88 122,124  166,104 186,118  158,98 178,110  150,154 142,194  102,160 82,194', 1,
    '252,174 230,182 188,184  204,192 160,192  214,154 188,122  176,142 130,166  166,142 128,122', -1,
    { order: 'top far, under far, under body, top body, top near, under near' }),
  // On their side, hooked from the inside, with the other shin across the thigh. The one on top sits low.
  'Reverse De La Riva': pose(
    '180,104 162,115 128,140  188,134 210,148  180,130 202,142  164,154 154,194  104,164 74,194', 1,
    '248,166 226,176 188,184  206,190 168,190  212,156 196,146  196,148 158,152  160,176 128,160', -1,
    { order: 'top far, under far, under body, top body, top near, under near' }),
  'X-guard': pose(
    '186,84 171,100 158,136  194,118 214,130  186,112 206,120  200,158 216,195  122,160 98,194', 1,
    '248,178 228,184 188,184  228,162 206,170  218,170 210,184  166,146 114,166  146,182 130,136', -1,
    { order: 'top far, under far, under body, top body, under leg, top near, under arm' }),
  'Spider / lasso': pose(
    '138,88 127,105 104,139  156,120 184,130  162,104 192,112  132,166 124,195  92,168 74,195', 1,
    '250,178 228,184 188,184  212,164 186,136  220,152 194,116  182,150 154,124  194,138 162,106', -1,
    { order: 'top far, under far, under body, top body, top near, under near' }),
  // Their own lapel, around their leg and in your hand.
  'Lapel guards': pose(
    '172,96 154,109 126,140  182,126 202,142  174,120 196,134  162,158 158,194  108,166 86,194', 1,
    '250,166 230,177 192,184  214,186 190,178  216,158 198,142  184,144 146,146  172,158 136,140', -1,
    { order: 'top far, under far, under body, top body, top near, under near', lapel: [-34, 70] }),
  // Both feet on the hips, and room between you.
  'Open guard': pose(
    '118,64 110,86 102,126  134,106 158,116  128,100 154,108  120,160 116,195  88,162 78,195', 1,
    '256,176 234,182 192,180  212,158 178,130  216,152 176,122  162,148 118,132  168,140 116,124', -1,
    { order: 'top far, under far, under body, top body, top near, under near' }),
  // Across the chest from the near side: both knees tucked in against the ribs, past two long, free legs.
  'Side control': pose(
    '224,142 208,155 172,164  228,166 230,184  238,160 257,171  184,188 154,197  212,184 192,197', 1,
    '268,178 242,184 192,188  222,168 204,158  226,164 208,152  142,184 92,190  144,176 96,184', -1,
    { order: 'under far, under body, under near, top far, top body, top near' }),
  // One shin across the belly, the other leg posted wide.
  'Knee on belly': pose(
    '202,76 194,97 176,137  212,120 208,152  180,122 168,154  222,142 252,196  190,164 150,174', 1,
    '216,184 193,188 149,189  180,172 192,158  186,170 198,156  120,168 102,195  128,164 112,194', -1,
    { order: 'under far, under body, under near, top far, top body, top near' }),
  'North-south': pose(
    '144,154 168,150 214,150  154,178 130,190  158,176 136,188  226,186 256,196  236,184 266,196', -1,
    '196,186 172,188 128,189  160,172 172,156  166,170 178,154  100,168 82,195  108,164 92,194', -1),
}

// The finishes that change the picture. Here the first body is whoever is attacking. Everything else
// finishes from the position it started in.
export const FINISHES = [
  [/armbar|wristlock/i, pose(
    '92,178 114,185 158,187  142,166 166,148  138,162 162,142  190,160 226,170  184,154 218,162', 1,
    '206,186 228,187 272,190  200,166 168,146  246,170 226,160  298,168 316,194  304,172 326,195', 1,
    { order: 'under far, top far, under body, under leg, under arm, top body, top near' })],
  [/^(?!arm triangle).*triangle|gogoplata|omoplata/i, pose(
    '242,178 219,185 176,180  202,164 180,146  206,160 176,140  160,146 134,120  156,150 122,134', -1,
    '154,122 137,134 112,168  158,150 184,164  150,146 172,150  142,188 108,195  136,190 102,196', 1,
    { order: 'under far, top far, under body, top body, under near, top near' })],
  [/heel hook|ankle|toe hold|kneebar|estima|aoki/i, 'Leg entanglement'],
]

export const REST = { // after the bell: one with a hand raised, one catching their breath
  win: body('150,62 150,84 150,128  166,66 174,44  134,102 128,124  160,162 162,195  140,162 136,195', 1),
  lose: body('232,140 238,160 246,189  226,176 214,192  230,176 220,194  218,166 200,194  224,164 208,195', -1),
}
