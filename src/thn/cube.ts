// @ts-nocheck
// THN Copilot mark: an isometric 3×3×3 block of blue cubes with two teal pieces lifted out, floating.
// Drawn as inline SVG (painter's order: back to front, bottom to top) so it keeps depth at any size.
let n = 0
const S = 10, W = S * Math.cos(Math.PI / 6), H = S / 2
const pt = (x, y, z) => [(x - y) * W, (x + y) * H - z * S]
const poly = (ps, fill, extra = '') => `<polygon points="${ps.map(p => p.map(v => v.toFixed(2)).join(',')).join(' ')}" fill="${fill}" ${extra}/>`
function cube(x, y, z, g) {
  const p = (dx, dy, dz) => pt(x + dx, y + dy, z + dz)
  const edge = 'stroke="rgba(255,255,255,.28)" stroke-width=".55" stroke-linejoin="round"'
  return poly([p(0, 1, 0), p(1, 1, 0), p(1, 1, 1), p(0, 1, 1)], `url(#${g}l)`, edge) +
    poly([p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(1, 0, 1)], `url(#${g}r)`, edge) +
    poly([p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)], `url(#${g}t)`, edge)
}
const grad = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`

export function cubeSvg(size = 34) {
  const id = 'cb' + (++n), b = id + 'b', t = id + 'g'
  const holes = new Set(['2,0,2', '0,2,2'])
  const blocks = []
  const list = []
  for (let z = 0; z < 3; z++) for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) if (!holes.has(`${x},${y},${z}`)) list.push([x, y, z])
  list.sort((a, c) => a[0] + a[1] + a[2] - (c[0] + c[1] + c[2]) || a[2] - c[2]).forEach(([x, y, z]) => blocks.push(cube(x, y, z, b)))
  const view = `${(-3 * W - 3).toFixed(1)} ${(-5.4 * S).toFixed(1)} ${(7.2 * W + 6).toFixed(1)} ${(8.5 * S).toFixed(1)}`
  return `<svg class="cube3d" width="${size}" height="${size}" viewBox="${view}" aria-hidden="true"><defs>
    ${grad(b + 't', '#8FDBFF', '#4F8DFF')}${grad(b + 'l', '#3C6BF0', '#2445C8')}${grad(b + 'r', '#22318F', '#151F66')}
    ${grad(t + 't', '#B4FFE8', '#5BEBC4')}${grad(t + 'l', '#35D6AE', '#1BAA8A')}${grad(t + 'r', '#138C73', '#0B6455')}
    <radialGradient id="${id}s"><stop offset="0" stop-color="#0B1440" stop-opacity=".55"/><stop offset="1" stop-color="#0B1440" stop-opacity="0"/></radialGradient>
    <filter id="${id}f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <ellipse class="cube-shadow" cx="0" cy="${(2.9 * S).toFixed(1)}" rx="${(2.6 * W).toFixed(1)}" ry="${(0.55 * S).toFixed(1)}" fill="url(#${id}s)"/>
    <g class="cube-body">${blocks.join('')}</g>
    <g class="cube-bit a" filter="url(#${id}f)">${cube(2.1, -0.15, 3.05, t)}</g>
    <g class="cube-bit b" filter="url(#${id}f)">${cube(2.7, -1.05, 4.6, t)}</g>
  </svg>`
}

export const CUBE_CSS = `
.cube3d { overflow: visible; display: block; }
.cube3d .cube-body, .cube3d .cube-bit { transform-box: view-box; animation: cube-float 3.4s ease-in-out infinite alternate; }
.cube3d .cube-bit.a { animation: cube-bit 2.6s ease-in-out infinite alternate; }
.cube3d .cube-bit.b { animation: cube-bit 3.1s ease-in-out -1.2s infinite alternate; }
.cube3d .cube-shadow { transform-box: fill-box; transform-origin: center; animation: cube-shadow 3.4s ease-in-out infinite alternate; }
@keyframes cube-float { from { transform: translateY(1.5px); } to { transform: translateY(-2.5px); } }
@keyframes cube-bit { from { transform: translate(0, 0); } to { transform: translate(1.6px, -4px); } }
@keyframes cube-shadow { from { transform: scale(1); opacity: 1; } to { transform: scale(.82); opacity: .6; } }
@media (prefers-reduced-motion: reduce) { .cube3d * { animation: none !important; } }
`
