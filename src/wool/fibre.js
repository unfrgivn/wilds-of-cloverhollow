import * as T from 'three';

// Tiling wool, drawn one staple at a time. Every fibre is a wandering stroke
// laid over the ones before it; the finished tangle becomes a slope (rg), a
// density (b) and a broad dye variation (a) for the felt shader.
const N = 512;
let seed = 60451;
const rnd = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
const gauss = () => (rnd() + rnd() + rnd() + rnd() + rnd() + rnd() - 3) * 1.4142;
const at = (x, y) => (x & (N - 1)) + (y & (N - 1)) * N;

// A cheap wrapped box blur, run three times, stands in for a Gaussian.
function blur(src, radius) {
  let from = src, to = new Float32Array(N * N);
  const span = radius * 2 + 1;
  for (let pass = 0; pass < 3; pass++) for (const across of [true, false]) {
    for (let line = 0; line < N; line++) {
      const cell = i => across ? at(i, line) : at(line, i);
      let sum = 0;
      for (let i = -radius; i <= radius; i++) sum += from[cell(i)];
      for (let i = 0; i < N; i++) { to[cell(i)] = sum / span; sum += from[cell(i + radius + 1)] - from[cell(i - radius)]; }
    }
    [from, to] = [to, from === src ? new Float32Array(N * N) : from];
  }
  return from;
}
function level(data) {
  let mean = 0, spread = 0;
  for (const v of data) mean += v;
  mean /= data.length;
  for (const v of data) spread += (v - mean) ** 2;
  spread = Math.sqrt(spread / data.length) || 1;
  return data.map(v => (v - mean) / spread);
}
const noise = radius => level(blur(Float32Array.from({length: N * N}, gauss), radius));

function tangle({layers, count, length, width, curl, along = false}) {
  const height = new Float32Array(N * N), density = new Float32Array(N * N), top = new Float32Array(N * N);
  for (let layer = 0; layer < layers; layer++) {
    top.fill(0);
    for (let f = 0; f < count * .7 ** layer; f++) {
      let x = rnd() * N, y = rnd() * N, turn = along ? Math.PI / 2 + gauss() * .14 : rnd() * 6.283, bend = gauss() * curl;
      const w = width * (.6 + .8 * rnd()), reach = Math.ceil(w * 2), steps = Math.floor(length * (.45 + .9 * rnd())), wave = rnd() * 6.283;
      const corkscrew = !along && rnd() < .2;
      if (corkscrew) bend = (curl * 1.4 + curl * 1.6 * rnd()) * (rnd() > .5 ? 1 : -1);
      for (let i = 0; i < steps; i++) {
        const u = i / steps, lift = Math.min(1, Math.min(u, 1 - u) * 7 + .15) * (.75 + .25 * Math.sin(wave + i * .06));
        const cx = Math.floor(x), cy = Math.floor(y);
        for (let j = cy - reach; j <= cy + reach; j++) for (let k = cx - reach; k <= cx + reach; k++) {
          const d = ((k - x) ** 2 + (j - y) ** 2) / (2 * w * w);
          if (d > 2.4) continue;
          const v = lift * Math.exp(-d), q = at(k, j);
          density[q] += v * .22;
          if (v > top[q]) top[q] = v;
        }
        if (!corkscrew) bend = bend * .97 + gauss() * curl * .13;
        turn += bend;
        if (along) turn = (turn - Math.PI / 2) * .97 + Math.PI / 2;
        x += Math.cos(turn); y += Math.sin(turn);
      }
    }
    for (let i = 0; i < height.length; i++) height[i] = height[i] * (1 - .62 * Math.min(1, top[i])) + top[i] * (.8 + layer * .15);
  }
  return {height: level(height), density: level(density)};
}

function pack(z, body, dye, slope, anisotropy) {
  const out = new Uint8Array(N * N * 4), byte = v => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const q = at(x, y);
    out[q * 4] = byte(.5 + slope * (z[at(x + 1, y)] - z[at(x - 1, y)]));
    out[q * 4 + 1] = byte(.5 + slope * (z[at(x, y + 1)] - z[at(x, y - 1)]));
    out[q * 4 + 2] = byte(.5 + .17 * body[q]);
    out[q * 4 + 3] = byte(.5 + .17 * dye[q]);
  }
  const map = new T.DataTexture(out, N, N, T.RGBAFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter; map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true; map.anisotropy = anisotropy; map.needsUpdate = true;
  return map;
}
const blend = (...parts) => level(parts[0][0].map((_, i) => parts.reduce((sum, [data, weight]) => sum + data[i] * weight, 0)));

// nap: compressed felt.  pile: long loose curls.  ply: fibres combed one way.
export function spinTextures(anisotropy) {
  seed = 60451;
  const broad = noise(26), middle = noise(8), fine = noise(1);
  const nap = tangle({layers: 4, count: 2300, length: 92, width: .8, curl: .05});
  const pile = tangle({layers: 3, count: 560, length: 230, width: 1.5, curl: .042});
  const ply = tangle({layers: 4, count: 1500, length: 180, width: .85, curl: .006, along: true});
  const dye = blend([broad, 1], [middle, .5], [fine, .15]);
  return {
    nap: pack(blend([nap.height, 1], [fine, .4], [middle, .9]), blend([nap.height, .6], [nap.density, .4], [middle, .25]), dye, .19, anisotropy),
    pile: pack(blend([pile.height, 1], [middle, .3]), blend([pile.height, .7], [pile.density, .5]), blend([pile.height, .8], [broad, .5]), .24, anisotropy),
    ply: pack(blend([ply.height, 1], [fine, .3]), blend([ply.height, .7], [ply.density, .4]), dye, .19, anisotropy),
  };
}
