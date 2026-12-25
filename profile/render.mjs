// Draws every card in light and dark into profile/cards/ and writes README.md.
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { GRID, portrait } from './portrait.mjs';
import { CHAR, Card, escape, icon, mix, random, square, visible, wrap } from './svg.mjs';

const config = JSON.parse(await readFile(new URL('config.json', import.meta.url), 'utf8'));
const data = await loadData();
const face = await portrait(config.avatar);

const FULL = 1280;
const HALF = 630;
const plural = (count, word) => `${count.toLocaleString('en-US')} ${word}${count === 1 ? '' : 's'}`;

async function loadData() {
  try {
    return JSON.parse(await readFile(new URL('data/github.json', import.meta.url), 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    console.log('No fetched data: using sample data.');
    return sampleData();
  }
}

function sampleData() {
  const rand = random('sample');
  const today = new Date();
  const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 364 - today.getUTCDay()));
  const days = [];
  for (let d = start; d <= today; d = new Date(+d + 864e5)) {
    const i = days.length;
    const level = (i > 200 && i < 224) || rand() > 0.45 ? 1 + Math.floor(rand() * 4) : 0;
    days.push({ date: d.toISOString().slice(0, 10), count: level * 2, level });
  }
  return {
    sample: true,
    stats: { commits: 420, pullRequests: 36, issues: 14, stars: 8, repos: 20 },
    languages: [
      { name: 'TypeScript', color: '#3178c6', size: 46 },
      { name: 'C++', color: '#f34b7d', size: 24 },
      { name: 'Python', color: '#3572A5', size: 18 },
      { name: 'Java', color: '#b07219', size: 12 },
    ],
    calendar: { total: days.reduce((sum, d) => sum + d.count, 0), days },
  };
}

// 5x7 pixel letters, one string per row.
const LETTERS = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01111 10000 10000 10000 10000 10000 01111', D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01111 10000 10000 10011 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001',
  I: '11111 00100 00100 00100 00100 00100 11111', J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10011 10001 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 11011 10001', X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
  0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110',
  2: '01110 10001 00001 00110 01000 10000 11111', 3: '11110 00001 00001 01110 00001 00001 11110',
  4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
  6: '01110 10000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000',
  8: '01110 10001 10001 01110 10001 10001 01110', 9: '01110 10001 10001 01111 00001 00001 01110',
};

function header(theme) {
  const card = new Card({
    width: FULL, height: 420, theme, build: 3.4, loop: 13,
    label: `${config.name}. ${config.role}. ${config.location}.`,
  });
  const rand = random(config.username);

  // Portrait. Shades run dark to bright in both themes, so it reads as a face on either background.
  const [empty, ...ramp] = theme.squares;
  // On dark, the darkest shade sits just above the empty squares, so hair stays dark instead of turning red.
  const tones = theme.dark ? [mix(empty, ramp[0], 0.6), ...ramp] : [...ramp].reverse();
  const shades = Array.from({ length: 7 }, (_, i) => {
    const p = (i / 6) * (tones.length - 1);
    const j = Math.min(Math.floor(p), tones.length - 2);
    return mix(tones[j], tones[j + 1], p - j);
  });
  const pitch = 9.2;
  let blank = '';
  const groups = new Map();
  face.forEach((value, i) => {
    const x = i % GRID;
    const y = Math.floor(i / GRID);
    const d = square(48 + x * pitch, 26 + y * pitch, 7.8, 1.6);
    blank += d;
    if (value === null) return;
    const start = Math.round((((x + GRID - y) / (2 * GRID)) * 1.7 + rand() * 0.5) * 20) / 20;
    const shade = shades[Math.min(6, Math.floor(value * 7))];
    const group = groups.get(start) ?? new Map();
    group.set(shade, (group.get(shade) ?? '') + d);
    groups.set(start, group);
  });
  card.add(`<path fill="${empty}" d="${blank}"/>`);
  for (const [start, group] of [...groups].sort((a, b) => a[0] - b[0])) {
    card.add(`<g class="${card.enter('fade', start)}">${[...group].map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`).join('')}</g>`);
  }

  // Name.
  const name = [...config.name.toUpperCase()];
  const unknown = name.filter((c) => !LETTERS[c] && c !== ' ');
  if (!name.length || name.length > 8 || unknown.length) throw new Error('config.json: "name" must be 1 to 8 letters A-Z or digits.');
  const lit = new Set();
  name.forEach((letter, l) =>
    LETTERS[letter]?.split(' ').forEach((row, y) => [...row].forEach((bit, x) => bit === '1' && lit.add(`${1 + l * 6 + x},${1 + y}`))),
  );
  const columns = name.length * 6 + 1;
  const left = 474;
  const space = 758;
  const cell = Math.min(27, space / columns);
  const size = cell * 0.88;
  const top = (420 - 9 * cell - 88) / 2;
  let grid = '';
  let letters = '';
  const noise = [];
  const squares = [];
  for (let x = 0; x < columns; x++) {
    const byShade = new Map();
    for (let y = 0; y < 9; y++) {
      const d = square(left + x * cell, top + y * cell, size);
      grid += d;
      const level = rand() < 0.45 ? 0 : 1 + Math.floor(rand() * 4);
      if (level) byShade.set(level, (byShade.get(level) ?? '') + d);
      if (lit.has(`${x},${y}`)) {
        letters += d;
        squares.push(`<path class="${card.enter('pop', 1.7 + (x / columns) * 1.5 + y * 0.02)}" fill="${theme.accent}" d="${d}"/>`);
      }
    }
    const on = (x / columns) * 0.5;
    const off = 1.6 + (x / columns) * 1.5;
    const className = card.animate(
      `noise${x}`,
      `0%,${card.at(on)}{opacity:0}${card.at(on + 0.2)},${card.at(off)}{opacity:1}${card.at(off + 0.3)},100%{opacity:0}`,
    );
    noise.push(`<g opacity="0" class="${className}">${[...byShade].map(([level, d]) => `<path fill="${theme.squares[level]}" d="${d}"/>`).join('')}</g>`);
  }
  const right = columns * cell;
  card.defs.push(
    `<clipPath id="name"><path d="${letters}"/></clipPath>`,
    `<linearGradient id="light"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`,
  );
  const sweep = card.animate(
    'sweep',
    `0%,${card.at(4)}{opacity:1;transform:translateX(0)}${card.at(5.6)},100%{opacity:1;transform:translateX(${Math.round(right + 180)}px)}`,
  );
  card.add(
    `<path fill="${empty}" d="${grid}"/>`,
    ...noise,
    ...squares,
    `<g clip-path="url(#name)"><rect class="${sweep}" opacity="0" x="${left - 180}" y="${top}" width="180" height="${9 * cell}" fill="url(#light)"/></g>`,
  );
  const base = top + 9 * cell;
  const roleSize = Math.min(23, space / (config.role.length * CHAR));
  card.add(
    card.text(left, base + 48, config.role, { size: Math.max(16, roleSize), weight: 700, max: space, className: card.enter('slide', 3) }),
    `<g class="${card.enter('slide', 3.2)}"><path fill="${theme.accent}" d="${square(left, base + 70, 11, 2)}"/>${card.text(left + 21, base + 82, config.location, { size: 18, fill: theme.muted })}</g>`,
  );
  return card;
}

function about(theme) {
  const step = 46;
  const lines = config.about;
  const card = new Card({
    width: FULL, height: 94 + lines.length * step, theme, build: 2.8,
    label: `About: ${lines.map((l) => `${l.message} (${l.date})`).join('; ')}.`,
  });
  card.heading('about', 'git log --graph');
  const y = (i) => 96 + i * step;
  const spacing = 2.4 / Math.max(1, lines.length - 1);
  const line = card.animate(
    'branch',
    `0%,${card.at(0.2)}{stroke-dashoffset:1}${card.at(2.7)},${card.at(card.clear)}{stroke-dashoffset:0}${card.at(card.clear + 0.6)},99.99%{stroke-dashoffset:-1}100%{stroke-dashoffset:1}`,
  );
  card.add(`<path class="${line}" d="M56 ${y(0)}V${y(lines.length - 1)}" pathLength="1" stroke-dasharray="1" stroke="${theme.accent}" stroke-width="3" fill="none"/>`);
  lines.forEach(({ message, date }, i) => {
    const hash = createHash('sha1').update(message).digest('hex').slice(0, 7);
    const start = 0.2 + i * spacing;
    const node = square(48, y(i) - 8, 16, 4);
    const head = i === 0 ? '(HEAD -> main) ' : '';
    const x = 92 + 8 * 18 * CHAR;
    const textX = x + head.length * 18 * CHAR;
    const dateWidth = date.length * 16 * CHAR;
    card.add(
      `<path class="${card.enter('pop', start)}" d="${node}" ${i === 0 ? `fill="${theme.card}" stroke="${theme.accent}" stroke-width="3"` : `fill="${theme.accent}"`}/>`,
      `<g class="${card.enter('slide', start + 0.1)}">${card.text(92, y(i) + 6, hash, { fill: theme.muted })}${head ? card.text(x, y(i) + 6, head.trim(), { weight: 700, fill: theme.highlight }) : ''}${card.text(textX, y(i) + 6, message, { max: FULL - 38 - dateWidth - 24 - textX })}${card.text(FULL - 38, y(i) + 6, date, { size: 16, fill: theme.muted, anchor: 'end' })}</g>`,
    );
  });
  return card;
}

function stack(theme) {
  const tools = config.stack;
  const rows = Math.ceil(tools.length / 8);
  const columns = Math.ceil(tools.length / rows); // even rows: 16 is 8 + 8, 21 is 7 + 7 + 7
  const gap = 12;
  const width = Math.min(160, (FULL - 76 + gap) / columns - gap);
  const height = 118;
  const card = new Card({
    width: FULL, height: 72 + rows * (height + gap) + 26, theme, build: 2,
    label: `Stack: ${tools.map((t) => t.name).join(', ')}.`,
  });
  card.heading('stack', `ls ~/stack | wc -l  ${tools.length}`);
  const fill = theme.squares[0];
  tools.forEach(({ name, icon: slug }, i) => {
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, tools.length - row * columns);
    const x = (FULL - (inRow * (width + gap) - gap)) / 2 + (i % columns) * (width + gap);
    const y = 72 + row * (height + gap);
    const size = Math.min(16, (width - 10) / (name.length * CHAR));
    card.add(
      `<g class="${card.enter('flip', (i / tools.length) * 2)}"><rect x="${x}" y="${y}" width="${width}" height="${height}" rx="14" fill="${fill}" stroke="${theme.border}" stroke-width="1.5"/>${icon(slug, x + width / 2 - 21, y + 22, 42, { background: fill, fallback: theme.text })}${card.text(x + width / 2, y + 95, name, { size, weight: 700, anchor: 'middle' })}</g>`,
    );
  });
  return card;
}

function stats(theme) {
  const { commits, pullRequests, issues, stars, repos } = data.stats;
  const towers = [['Commits', commits], ['PRs', pullRequests], ['Issues', issues], ['Stars', stars], ['Repos', repos]];
  const card = new Card({
    width: HALF, height: 420, theme, build: 2.4,
    label: `${data.sample ? 'Sample data. ' : ''}GitHub stats: ${towers.map(([l, v]) => `${l} ${v.toLocaleString('en-US')}`).join(', ')}.`,
  });
  card.heading('stats', 'log scale', data.sample);
  const most = Math.log10(Math.max(...towers.map(([, v]) => v), 9) + 1);
  const floor = 366;
  towers.forEach(([label, value], i) => {
    const x = 40 + i * 114;
    const rows = value > 0 ? Math.max(1, Math.round((Math.log10(value + 1) / most) * 10)) : 0;
    const row = (r) => [0, 1, 2].map((c) => square(x + c * 25, floor - (r + 1) * 25, 22, 4)).join('');
    card.add(`<path fill="${theme.squares[0]}" d="${row(0)}"/>`);
    for (let r = 0; r < rows; r++) {
      const shade = theme.squares[Math.min(4, 2 + Math.floor((r / 10) * 3))];
      card.add(`<path class="${card.enter('drop', i * 0.16 + r * 0.14)}" fill="${shade}" d="${row(r)}"/>`);
    }
    card.add(
      card.text(x + 36, floor - Math.max(1, rows) * 25 - 12, value.toLocaleString('en-US'), { size: 21, weight: 700, anchor: 'middle', max: 112, className: card.enter('fade', i * 0.16 + rows * 0.14 + 0.2) }),
      card.text(x + 36, floor + 26, label, { size: 16, fill: theme.muted, anchor: 'middle' }),
    );
  });
  return card;
}

/** Whole percentages that always add up to 100, with small languages grouped as Other. */
function languageShares() {
  const total = data.languages.reduce((sum, l) => sum + l.size, 0);
  if (!total) return [];
  const listed = data.languages.length > 7 ? data.languages.slice(0, 6) : data.languages;
  const rest = total - listed.reduce((sum, l) => sum + l.size, 0);
  const shares = [...listed, ...(rest ? [{ name: 'Other', color: null, size: rest }] : [])].map((l) => {
    const exact = (l.size / total) * 100;
    return { ...l, percent: Math.floor(exact), remainder: exact % 1 };
  });
  const missing = 100 - shares.reduce((sum, l) => sum + l.percent, 0);
  [...shares].sort((a, b) => b.remainder - a.remainder).slice(0, missing).forEach((l) => l.percent++);
  return shares;
}

function languages(theme) {
  const shares = languageShares();
  const card = new Card({
    width: HALF, height: 420, theme, build: 2.6,
    label: `${data.sample ? 'Sample data. ' : ''}Languages: ${shares.map((l) => `${l.name} ${l.percent || 'under 1'}%`).join(', ') || 'none yet'}.`,
  });
  card.heading('languages', '1 square = 1%', data.sample);
  const spot = (i) => square(38 + (i % 10) * 31, 74 + Math.floor(i / 10) * 31, 27, 5);
  card.add(`<path fill="${theme.squares[0]}" d="${Array.from({ length: 100 }, (_, i) => spot(i)).join('')}"/>`);
  let filled = 0;
  shares.forEach(({ name, color, percent }, i) => {
    const fill = color ? visible(color, theme.card, theme.muted) : theme.muted;
    const y = 98 + i * 41;
    card.add(
      `<g class="${card.enter('slide', (filled / 100) * 2.4)}"><path fill="${fill}" d="${square(376, y - 13, 15, 3)}"/>${card.text(402, y, name, { size: Math.max(13, Math.min(18, 136 / (name.length * CHAR))), max: 136 })}${card.text(HALF - 38, y, percent ? `${percent}%` : '<1%', { weight: 700, anchor: 'end' })}</g>`,
    );
    for (let k = 0; k < percent; k++, filled++) {
      card.add(`<path class="${card.enter('pop', (filled / 100) * 2.4)}" fill="${fill}" d="${spot(filled)}"/>`);
    }
  });
  return card;
}

function streaks(days) {
  let longest = { start: 0, length: 0 };
  let run = 0;
  days.forEach((d, i) => {
    run = d.count > 0 ? run + 1 : 0;
    if (run > longest.length) longest = { start: i - run + 1, length: run };
  });
  // A quiet day today doesn't end the streak until the day is over.
  let end = days.length - 1;
  if (days[end]?.count === 0) end--;
  let start = end;
  while (days[start]?.count > 0) start--;
  return { longest, current: { start: start + 1, length: end - start } };
}

const formatDate = (iso, options) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...options });

function streak(theme) {
  const { days, total } = data.calendar;
  const { longest, current } = streaks(days);
  const range = ({ start, length }) => {
    if (!length) return 'no active streak';
    const day = (i) => formatDate(days[i].date, { month: 'short', day: 'numeric' });
    return length === 1 ? day(start) : `${day(start)} - ${day(start + length - 1)}`;
  };
  const card = new Card({
    width: FULL, height: 290, theme, build: 4, loop: 14,
    label: `${data.sample ? 'Sample data. ' : ''}${plural(total, 'contribution')} in the last year. Current streak: ${plural(current.length, 'day')}. Longest streak in that time: ${plural(longest.length, 'day')} (${range(longest)}).`,
  });
  card.heading('streak', 'git shortlog --since="1 year ago"', data.sample);

  const pitch = 17.4;
  const size = 14.6;
  const left = 38;
  const top = 116;
  const offset = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();
  const spot = (i) => {
    const slot = i + offset;
    return { week: Math.floor(slot / 7), x: left + Math.floor(slot / 7) * pitch, y: top + (slot % 7) * pitch };
  };
  const weeks = new Map();
  let blank = '';
  let labelled = -4;
  days.forEach((day, i) => {
    const { week, x, y } = spot(i);
    const d = square(x, y, size, 3);
    blank += d;
    if (day.level) {
      const shades = weeks.get(week) ?? new Map();
      shades.set(day.level, (shades.get(day.level) ?? '') + d);
      weeks.set(week, shades);
    }
    if (day.date.endsWith('-01') && week - labelled >= 4 && week < 51) {
      labelled = week;
      card.add(card.text(x, top - 13, formatDate(day.date, { month: 'short' }), { size: 15, fill: theme.muted }));
    }
  });
  card.add(`<path fill="${theme.squares[0]}" d="${blank}"/>`);
  for (const [week, shades] of weeks) {
    card.add(`<g class="${card.enter('fade', (week / 53) * 1.4)}">${[...shades].map(([level, d]) => `<path fill="${theme.squares[level]}" d="${d}"/>`).join('')}</g>`);
  }
  for (let k = 0; k < longest.length; k++) {
    const { x, y } = spot(longest.start + k);
    card.add(`<path class="${card.enter('pop', 1.7 + k * Math.min(0.1, 2.2 / longest.length))}" fill="${theme.accent}" stroke="${theme.text}" stroke-width="2" d="${square(x, y, size, 3)}"/>`);
  }
  [
    [plural(total, 'contribution'), 'in the last year', 0.6, theme.text],
    [plural(current.length, 'day'), `current: ${range(current)}`, 1.1, theme.text],
    [plural(longest.length, 'day'), `longest: ${range(longest)}`, 1.7, theme.highlight],
  ].forEach(([value, note, start, fill], i) => {
    const y = 108 + i * 62;
    card.add(`<g class="${card.enter('slide', start)}">${card.text(990, y, value, { size: Math.min(22, 252 / (value.length * CHAR)), weight: 700, fill })}${card.text(990, y + 23, note, { size: 15, fill: theme.muted, max: 256 })}</g>`);
  });
  return card;
}

function projectsHeading(theme) {
  const card = new Card({ width: FULL, height: 68, theme, label: 'Projects' });
  return card.heading('projects', `ls ~/projects | wc -l  ${config.projects.length}`);
}

function project({ name, description, language, languageColor, tags }) {
  return (theme) => {
    const card = new Card({ width: HALF, height: 226, theme, build: 1.6, loop: 11, label: `${name}: ${description} ${language}.` });
    const rand = random(name);
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 3; y++) {
        const d = square(HALF - 36 - (5 - x) * 17, 28 + y * 17, 14, 3);
        const level = Math.floor(rand() * 5);
        card.add(`<path fill="${theme.squares[0]}" d="${d}"/>`);
        if (level) card.add(`<path class="${card.enter('pop', (x + y) * 0.12)}" fill="${theme.squares[level]}" d="${d}"/>`);
      }
    }
    card.add(
      `<g class="${card.enter('slide', 0.2)}"><path fill="${theme.accent}" d="${square(36, 38, 14, 3)}"/>${card.text(62, 52, name, { size: 22, weight: 700, max: 430 })}</g>`,
      ...wrap(description, 50, 2).map((line, i) => card.text(36, 104 + i * 28, line, { className: card.enter('slide', 0.5 + i * 0.2) })),
      `<g class="${card.enter('slide', 1)}"><circle cx="43" cy="186" r="7" fill="${visible(languageColor, theme.card, theme.muted)}"/>${card.text(60, 192, language, { size: 16 })}</g>`,
    );
    let x = 60 + language.length * 16 * CHAR + 22;
    tags.forEach((tag, i) => {
      const width = tag.length * 15 * CHAR + 22;
      if (x + width > HALF - 30) return;
      card.add(`<g class="${card.enter('pop', 1.1 + i * 0.15)}"><rect x="${x}" y="171" width="${width}" height="30" rx="6" fill="${theme.squares[0]}"/>${card.text(x + 11, 191, tag, { size: 15, fill: theme.muted })}</g>`);
      x += width + 10;
    });
    return card;
  };
}

function link({ name, icon: slug }) {
  return (theme) => {
    const card = new Card({ width: 296, height: 76, theme, build: 1, loop: 10, label: name });
    const size = 21;
    const left = (296 - (28 + 14 + name.length * size * CHAR)) / 2;
    card.add(
      `<g class="${card.enter('pop', 0.2)}">${icon(slug, left, 24, 28, { background: theme.card, fallback: theme.text })}</g>`,
      card.text(left + 42, 45, name, { size, weight: 700, className: card.enter('slide', 0.5) }),
    );
    return card;
  };
}

function footer(theme) {
  const command = '$ git push origin main';
  const card = new Card({ width: FULL, height: 164, theme, build: 3.6, label: 'git push origin main. Everything up-to-date.' });
  const width = command.length * 20 * CHAR;
  card.defs.push(`<clipPath id="typed"><rect class="${card.animate('typed', `0%{transform:translateX(-${width}px);animation-timing-function:steps(${command.length})}${card.at(1)},${card.at(card.clear)}{transform:none}${card.at(card.clear + 0.3)},100%{transform:translateX(-${width}px)}`)}" x="38" y="24" width="${width}" height="34"/></clipPath>`);
  card.add(`<g clip-path="url(#typed)">${card.text(38, 48, command, { size: 20, weight: 700 })}</g>`);
  const count = 50;
  const pitch = (FULL - 76) / count;
  for (let i = 0; i < count; i++) {
    const d = square(38 + i * pitch, 72, pitch - 4, 4);
    card.add(
      `<path fill="${theme.squares[0]}" d="${d}"/>`,
      `<path class="${card.enter('pop', 1.1 + (i / count) * 2)}" fill="${theme.squares[Math.min(4, 1 + Math.floor((i / count) * 4))]}" d="${d}"/>`,
    );
  }
  card.add(card.text(38, 132, 'Everything up-to-date', { fill: theme.muted, className: card.enter('slide', 3.4) }));
  return card;
}

// Every section config.json can list, as [card name, draw function, width in the README, link].
const available = {
  header: [['header', header, '100%']],
  about: [['about', about, '100%']],
  stack: [['stack', stack, '100%']],
  stats: [['stats', stats, '49%']],
  languages: [['languages', languages, '49%']],
  streak: [['streak', streak, '100%']],
  projects: [
    ['projects', projectsHeading, '100%'],
    ...config.projects.map((p, i) => [`project-${i + 1}`, project(p), '49%', p.url]),
  ],
  links: config.links.map((l, i) => [`link-${i + 1}`, link(l), '23%', l.url]),
  footer: [['footer', footer, '100%']],
};
const cards = config.sections.flatMap((section) => {
  if (!available[section]) throw new Error(`config.json: unknown section "${section}". Use: ${Object.keys(available).join(', ')}.`);
  return available[section];
});

const folder = new URL('cards/', import.meta.url);
await rm(folder, { recursive: true, force: true }); // sections that were switched off leave no files behind
await mkdir(folder, { recursive: true });
const alt = {};
for (const [name, draw] of cards) {
  for (const mode of ['light', 'dark']) {
    const colors = config.theme[mode];
    const dark = mode === 'dark';
    const card = draw({ ...colors, dark, accent: colors.squares[3], highlight: colors.squares[dark ? 4 : 3] });
    alt[name] = card.label;
    await writeFile(new URL(`${name}-${mode}.svg`, folder), await card.render());
  }
}

const picture = (name, width, url) => {
  const image = `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" width="${width}" alt="${escape(alt[name])}"></picture>`;
  return url ? `<a href="${escape(url)}">${image}</a>` : image;
};
await writeFile(
  new URL('../README.md', import.meta.url),
  `<!-- Written by profile/render.mjs. Edit profile/config.json instead. -->
<p align="center">
${cards.map(([name, , width, url]) => picture(name, width, url)).join('\n')}
</p>
`,
);
console.log(`Drew ${cards.length} cards in light and dark${data.sample ? ' with sample data' : ''}.`);
