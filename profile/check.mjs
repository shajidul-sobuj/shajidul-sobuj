// Fails if any card is broken or uses something GitHub won't show, or if README.md points at a missing card.
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const folder = new URL('cards/', import.meta.url);
const files = (await readdir(folder)).filter((f) => f.endsWith('.svg'));
const problems = [];
let bytes = 0;

for (const file of files) {
  const svg = await readFile(new URL(file, folder), 'utf8');
  bytes += svg.length;
  try {
    await sharp(fileURLToPath(new URL(file, folder))).png().toBuffer(); // strict XML parse and a real render
  } catch (error) {
    problems.push(`${file}: ${error.message}`);
  }
  if (/<script|\son\w+=|<foreignObject/i.test(svg)) problems.push(`${file}: contains a script`);
  if (/(?:href|src)\s*=|@import|url\((?!data:|#)/i.test(svg)) problems.push(`${file}: loads an outside file`);
  if (/NaN|undefined|Infinity/.test(svg.replace(/base64,[^)]*/g, ''))) problems.push(`${file}: contains a broken value`);
  if (!svg.includes('prefers-reduced-motion') && svg.includes('@keyframes')) problems.push(`${file}: ignores reduced motion`);
}

const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
for (const [, file] of readme.matchAll(/profile\/cards\/([\w-]+\.svg)/g)) {
  if (!files.includes(file)) problems.push(`README.md: ${file} is missing`);
}

if (problems.length || !files.length) {
  console.error(problems.join('\n') || 'No cards found.');
  process.exit(1);
}
console.log(`${files.length} cards are valid (${Math.round(bytes / 1024)} KB in total).`);
