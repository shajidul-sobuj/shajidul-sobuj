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

// Logos that newer simple-icons releases dropped, taken from version 11.0.0 (CC0).
const olderLogos = {
  windowsterminal: { hex: '4D4D4D', path: 'M8.165 6V3h7.665v3H8.165zm-.5-3H1c-.55 0-1 .45-1 1v2h7.665V3zM23 3h-6.67v3H24V4c0-.55-.45-1-1-1zM0 6.5h24V20c0 .55-.45 1-1 1H1c-.55 0-1-.45-1-1V6.5zM11.5 18c0 .3.2.5.5.5h8c.3 0 .5-.2.5-.5v-1.5c0-.3-.2-.5-.5-.5h-8c-.3 0-.5.2-.5.5V18zm-5.2-4.55l-3.1 3.1c-.25.25-.25.6 0 .8l.9.9c.25.25.6.25.8 0l4.4-4.4a.52.52 0 0 0 0-.8l-4.4-4.4c-.2-.2-.6-.2-.8 0l-.9.9c-.25.2-.25.55 0 .8l3.1 3.1z' },
  microsoftazure: { hex: '0078D4', path: 'M22.379 23.343a1.62 1.62 0 0 0 1.536-2.14v.002L17.35 1.76A1.62 1.62 0 0 0 15.816.657H8.184A1.62 1.62 0 0 0 6.65 1.76L.086 21.204a1.62 1.62 0 0 0 1.536 2.139h4.741a1.62 1.62 0 0 0 1.535-1.103l.977-2.892 4.947 3.675c.28.208.618.32.966.32m-3.084-12.531 3.624 10.739a.54.54 0 0 1-.51.713v-.001h-.03a.54.54 0 0 1-.322-.106l-9.287-6.9h4.853m6.313 7.006c.116-.326.13-.694.007-1.058L9.79 1.76a1.722 1.722 0 0 0-.007-.02h6.034a.54.54 0 0 1 .512.366l6.562 19.445a.54.54 0 0 1-.338.684' },
  canva: { hex: '00C4CC', path: 'M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zM6.962 7.68c.754 0 1.337.549 1.405 1.2.069.583-.171 1.097-.822 1.406-.343.171-.48.172-.549.069-.034-.069 0-.137.069-.206.617-.514.617-.926.548-1.508-.034-.378-.308-.618-.583-.618-1.2 0-2.914 2.674-2.674 4.629.103.754.549 1.646 1.509 1.646.308 0 .65-.103.96-.24.5-.264.799-.47 1.097-.8-.073-.885.704-2.046 1.851-2.046.515 0 .926.205.96.583.068.514-.377.582-.514.582s-.378-.034-.378-.17c-.034-.138.309-.07.275-.378-.035-.206-.24-.274-.446-.274-.72 0-1.131.994-1.029 1.611.035.275.172.549.447.549.205 0 .514-.31.617-.755.068-.308.343-.514.583-.514.102 0 .17.034.205.171v.138c-.034.137-.137.548-.102.651 0 .069.034.171.17.171.092 0 .436-.18.777-.459.117-.59.253-1.298.253-1.357.034-.24.137-.48.617-.48.103 0 .171.034.205.171v.138l-.136.617c.445-.583 1.097-.994 1.508-.994.172 0 .309.102.309.274 0 .103 0 .274-.069.446-.137.377-.309.96-.412 1.474 0 .137.035.274.207.274.171 0 .685-.206 1.096-.754l.007-.004c-.002-.068-.007-.134-.007-.202 0-.411.035-.754.104-.994.068-.274.411-.514.617-.514.103 0 .205.069.205.171 0 .035 0 .103-.034.137-.137.446-.24.857-.24 1.269 0 .24.034.582.102.788 0 .034.035.069.07.069.068 0 .548-.445.89-1.028-.308-.206-.48-.549-.48-.96 0-.72.446-1.097.858-1.097.343 0 .617.24.617.72 0 .308-.103.65-.274.96h.102a.77.77 0 0 0 .584-.24.293.293 0 0 1 .134-.117c.335-.425.83-.74 1.41-.74.48 0 .924.205.959.582.068.515-.378.618-.515.618l-.002-.002c-.138 0-.377-.035-.377-.172 0-.137.309-.068.274-.376-.034-.206-.24-.275-.446-.275-.686 0-1.13.891-1.028 1.611.034.275.171.583.445.583.206 0 .515-.308.652-.754.068-.274.343-.514.583-.514.103 0 .17.034.205.171 0 .069 0 .206-.137.652-.17.308-.171.48-.137.617.034.274.171.48.309.583.034.034.068.102.068.102 0 .069-.034.138-.137.138-.034 0-.068 0-.103-.035-.514-.205-.72-.548-.789-.891-.205.24-.445.377-.72.377-.445 0-.89-.411-.96-.926a1.609 1.609 0 0 1 .075-.649c-.203.13-.422.203-.623.203h-.17c-.447.652-.927 1.098-1.27 1.303a.896.896 0 0 1-.377.104c-.068 0-.171-.035-.205-.104-.095-.152-.156-.392-.193-.667-.481.527-1.145.805-1.453.805-.343 0-.548-.206-.582-.55v-.376c.102-.754.377-1.2.377-1.337a.074.074 0 0 0-.069-.07c-.24 0-1.028.824-1.166 1.373l-.103.445c-.068.309-.377.515-.582.515-.103 0-.172-.035-.206-.172v-.137l.046-.233c-.435.31-.87.508-1.075.508-.308 0-.48-.172-.514-.412-.206.274-.445.412-.754.412-.352 0-.696-.24-.862-.593-.244.275-.523.553-.852.764-.48.309-1.028.549-1.68.549-.582 0-1.097-.309-1.371-.583-.412-.377-.651-.96-.686-1.509-.205-1.68.823-3.84 2.4-4.8.378-.205.755-.343 1.132-.343zm9.77 3.291c-.104 0-.172.172-.172.343 0 .274.137.583.309.755a1.74 1.74 0 0 0 .102-.583c0-.343-.137-.515-.24-.515z' },
};

// Line icons for logos that simple-icons doesn't have, on the same 24x24 grid.
const lineIcons = {
  linkedin: '<rect x="2" y="2" width="20" height="20" rx="3"/><path d="M7 10.5V17M7 7v.01M11.5 17v-6.500M11.500 13.500c0-4 5.500-4 5.500 0V17"/>',
  mail: '<rect x="2" y="4.500" width="20" height="15" rx="2"/><path d="m3 6.500 9 7 9-7"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2c-7 6-7 14 0 20M12 2c7 6 7 14 0 20"/>',
  code: '<path d="m8 6-6 6 6 6M16 6l6 6-6 6"/>',
};

export function icon(slug, x, y, size, { background, fallback }) {
  const place = `transform="translate(${n(x)} ${n(y)}) scale(${n(size / 24)})"`;
  const brand = simpleIcons[`si${slug.charAt(0).toUpperCase()}${slug.slice(1)}`] ?? olderLogos[slug];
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
