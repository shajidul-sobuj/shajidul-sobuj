// Building blocks shared by every card: squares, text, logos, looped animation and the embedded font.
import { readFile } from 'node:fs/promises';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const fontFile = (weight) =>
  readFile(new URL(`../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${weight}-normal.woff2`, import.meta.url));
const fonts = { 400: await fontFile(400), 700: await fontFile(700) };

export const CHAR = 0.6; // JetBrains Mono: every letter is 0.6em wide

export const escape = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const n = (v) => String(+v.toFixed(2));

export const clip = (s, max) => ([...s].length > max ? `${[...s].slice(0, Math.max(1, max - 1)).join('').trimEnd()}…` : s);

export function wrap(s, max, lines) {
  const out = [''];
  for (const word of s.split(/\s+/)) {
    const line = out.at(-1);
    if (line && line.length + 1 + word.length > max) out.push(word);
    else out[out.length - 1] = line ? `${line} ${word}` : word;
  }
  if (out.length > lines) out.splice(lines - 1, Infinity, out.slice(lines - 1).join(' '));
  return out.map((l) => clip(l, max));
}

/** Path data for one rounded square. Many squares can share a single <path>. */
export function square(x, y, size, r = size * 0.18) {
  const s = n(size - 2 * r);
  const a = `a${n(r)} ${n(r)} 0 0 1 `;
  const k = n(r);
  return `M${n(x + r)} ${n(y)}h${s}${a}${k} ${k}v${s}${a}-${k} ${k}h-${s}${a}-${k} -${k}v-${s}${a}${k} -${k}z`;
}

/** Repeatable random numbers, so an unchanged card renders to an identical file. */
export function random(seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
export const visible = (color, background, fallback) => (contrast(color, background) >= 2 ? color : fallback);

export const mix = (a, b, t) =>
  `#${[1, 3, 5]
    .map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0'))
    .join('')}`;

// Line icons for logos that simple-icons doesn't have, on the same 24x24 grid.
const lineIcons = {
  linkedin: '<rect x="2" y="2" width="20" height="20" rx="3"/><path d="M7 10.5V17M7 7v.01M11.5 17v-6.500M11.500 13.500c0-4 5.500-4 5.500 0V17"/>',
  mail: '<rect x="2" y="4.500" width="20" height="15" rx="2"/><path d="m3 6.500 9 7 9-7"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2c-7 6-7 14 0 20M12 2c7 6 7 14 0 20"/>',
  code: '<path d="m8 6-6 6 6 6M16 6l6 6-6 6"/>',
};

export function icon(slug, x, y, size, { background, fallback }) {
  const place = `transform="translate(${n(x)} ${n(y)}) scale(${n(size / 24)})"`;
  const brand = simpleIcons[`si${slug.charAt(0).toUpperCase()}${slug.slice(1)}`];
  if (brand) return `<path ${place} fill="${visible(`#${brand.hex}`, background, fallback)}" d="${brand.path}"/>`;
  if (!lineIcons[slug]) console.warn(`No logo called "${slug}": using a simple line icon.`);
  return `<g ${place} fill="none" stroke="${fallback}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${lineIcons[slug] ?? lineIcons.code}</g>`;
}

const SHOWN = 'opacity:1;transform:none';
const moves = {
  fade: { from: 'opacity:0', over: 'opacity:1', out: 'opacity:0' },
  pop: { from: 'opacity:0;transform:scale(.2)', over: 'opacity:1;transform:scale(1.15)', out: 'opacity:0;transform:scale(.2)' },
  drop: { from: 'opacity:0;transform:translateY(-70px)', over: 'opacity:1;transform:translateY(3px)', out: 'opacity:0;transform:none' },
  flip: { from: 'opacity:0;transform:scaleX(0)', over: 'opacity:1;transform:scaleX(1.06)', out: 'opacity:0;transform:scaleX(0)' },
  slide: { from: 'opacity:0;transform:translateX(-14px)', over: 'opacity:1;transform:translateX(2px)', out: 'opacity:0;transform:none' },
};

/**
 * One SVG card. Everything is drawn in its finished state; animation is added on top by class,
 * and only for people who haven't asked for reduced motion.
 * `build` is when the last piece starts to appear, `loop` is the whole cycle, both in seconds.
 */
export class Card {
  constructor({ width, height, theme, label, build = 2, loop = 12 }) {
    Object.assign(this, { width, height, theme, label, build, loop });
    this.clear = loop - 1.2;
    this.body = [];
    this.defs = [];
    this.rules = new Map();
    this.letters = { 400: new Set(), 700: new Set() };
  }

  at(seconds) {
    return `${n((Math.min(seconds, this.loop) / this.loop) * 100)}%`;
  }

  add(...parts) {
    this.body.push(...parts);
    return this;
  }

  /** Class for something that appears `start` seconds in, holds, then clears. */
  enter(move, start) {
    const t = Math.round(Math.min(start, this.build) * 20) / 20;
    const { from, over, out } = moves[move];
    const end = this.clear + 0.5 * (t / this.build);
    return this.animate(
      `${move}${Math.round(t * 100)}`,
      `0%,${this.at(t)}{${from}}${this.at(t + 0.2)}{${over}}${this.at(t + 0.34)},${this.at(end)}{${SHOWN}}${this.at(end + 0.25)},99.99%{${out}}100%{${from}}`,
    );
  }

  animate(name, keyframes) {
    this.rules.set(name, keyframes);
    return `a ${name}`;
  }

  text(x, y, string, { size = 18, weight = 400, fill = this.theme.text, anchor, max = Infinity, className } = {}) {
    const shown = clip(String(string), Math.floor(max / (size * CHAR)));
    for (const c of shown) this.letters[weight].add(c);
    return `<text x="${n(x)}" y="${n(y)}" font-size="${n(size)}" fill="${fill}"${weight === 700 ? ' font-weight="700"' : ''}${anchor ? ` text-anchor="${anchor}"` : ''}${className ? ` class="${className}"` : ''} xml:space="preserve">${escape(shown)}</text>`;
  }

  /** Small square, bold title and a muted command, as on every panel. */
  heading(title, command, sample) {
    this.add(
      `<path fill="${this.theme.accent}" d="${square(38, 28, 13, 2)}"/>`,
      this.text(62, 41, title, { size: 19, weight: 700 }),
      this.text(62 + (title.length + 1) * 19 * CHAR, 41, command, { size: 16, fill: this.theme.muted }),
    );
    if (sample) this.add(this.text(this.width - 38, 41, 'Sample data', { size: 16, fill: this.theme.muted, anchor: 'end' }));
    return this;
  }

  async render() {
    const faces = await Promise.all(
      [400, 700]
        .filter((w) => this.letters[w].size)
        .map(async (w) => {
          const font = await subsetFont(fonts[w], [...this.letters[w]].sort().join(''), { targetFormat: 'woff2' });
          return `@font-face{font-family:"JetBrains Mono";font-weight:${w};src:url(data:font/woff2;base64,${font.toString('base64')}) format("woff2")}`;
        }),
    );
    const rules = [...this.rules];
    const motion = rules.length
      ? `@media (prefers-reduced-motion:no-preference){.a{transform-box:fill-box;transform-origin:center;animation:${this.loop}s linear infinite}${rules.map(([name]) => `.${name}{animation-name:${name}}`).join('')}}${rules.map(([name, frames]) => `@keyframes ${name}{${frames}}`).join('')}`
      : '';
    const { width: w, height: h, theme } = this;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escape(this.label)}">
<style>${faces.join('')}text{font-family:"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace}${motion}</style>
${this.defs.length ? `<defs>${this.defs.join('')}</defs>\n` : ''}<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="16" fill="${theme.card}" stroke="${theme.border}" stroke-width="2"/>
${this.body.join('\n')}
</svg>
`;
  }
}
