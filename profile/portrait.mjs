// Turns the photo into a 40x40 grid: null for the plain background, else a brightness from 0 to 1.
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

export const GRID = 40;
const CELL = 15;
const SIZE = GRID * CELL;

export async function portrait({ file, crop, holes = [], backgroundTolerance }) {
  const path = fileURLToPath(new URL(file, import.meta.url));
  const upright = await sharp(path).rotate().toBuffer({ resolveWithObject: true });
  const { width, height } = upright.info;
  const side = Math.min(Math.round(crop.size * width), width, height);
  const { data } = await sharp(upright.data)
    .extract({
      left: Math.min(Math.round(crop.x * width), width - side),
      top: Math.min(Math.round(crop.y * height), height - side),
      width: side,
      height: side,
    })
    .resize(SIZE, SIZE)
    .flatten({ background: '#fff' })
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });

  // The background is whatever touches the edge and has the colour of the photo's top corners.
  const patch = Math.max(1, Math.round(width * 0.02));
  const corners = await Promise.all(
    [0, width - patch].map(async (left) => {
      const { channels } = await sharp(
        await sharp(upright.data).extract({ left, top: 0, width: patch, height: patch }).flatten({ background: '#fff' }).toBuffer(),
      ).stats();
      return [0, 1, 2].map((c) => (channels[c] ?? channels[0]).mean);
    }),
  );
  const isBackground = (i) =>
    corners.some((c) => Math.hypot(data[i * 3] - c[0], data[i * 3 + 1] - c[1], data[i * 3 + 2] - c[2]) < backgroundTolerance);
  const background = new Uint8Array(SIZE * SIZE);
  const queue = [];
  const visit = (i) => {
    if (!background[i] && isBackground(i)) {
      background[i] = 1;
      queue.push(i);
    }
  };
  for (let i = 0; i < SIZE; i++) [i, i * SIZE, i * SIZE + SIZE - 1].forEach(visit);
  // Background showing through a gap, such as a loop of hair: points in the photo, as fractions like the crop.
  for (const hole of holes) {
    const x = Math.floor(((hole.x * width - crop.x * width) / side) * SIZE);
    const y = Math.floor(((hole.y * height - crop.y * height) / side) * SIZE);
    if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) visit(y * SIZE + x);
  }
  while (queue.length) {
    const i = queue.pop();
    const x = i % SIZE;
    if (x > 0) visit(i - 1);
    if (x < SIZE - 1) visit(i + 1);
    if (i >= SIZE) visit(i - SIZE);
    if (i < SIZE * (SIZE - 1)) visit(i + SIZE);
  }

  const cells = Array.from({ length: GRID * GRID }, (_, cell) => {
    const left = (cell % GRID) * CELL;
    const top = Math.floor(cell / GRID) * CELL;
    const values = [];
    for (let y = top; y < top + CELL; y++) {
      for (let x = left; x < left + CELL; x++) {
        const i = y * SIZE + x;
        if (background[i]) continue;
        values.push(0.2126 * data[i * 3] + 0.7152 * data[i * 3 + 1] + 0.0722 * data[i * 3 + 2]);
      }
    }
    if (values.length <= (CELL * CELL) / 2) return null;
    // Lean towards the darker pixels, so thin lines such as glasses and eyes survive the shrink.
    values.sort((a, b) => a - b);
    const average = values.reduce((sum, v) => sum + v, 0) / values.length;
    return (average + values[Math.floor(values.length * 0.2)]) / 2;
  });

  // Stretch the brightness so every photo uses the full range of shades.
  const sorted = cells.filter((v) => v !== null).sort((a, b) => a - b);
  if (!sorted.length) throw new Error(`No subject found in ${file}: lower avatar.backgroundTolerance in config.json.`);
  const low = sorted[Math.floor(sorted.length * 0.02)];
  const high = sorted[Math.floor(sorted.length * 0.98)];
  const levels = cells.map((v) => (v === null ? null : Math.min(1, Math.max(0, (v - low) / (high - low || 1)))));

  // Blend each square with its surroundings, so flat areas get soft shading instead of one solid colour.
  const reach = 4;
  return levels.map((v, cell) => {
    if (v === null) return null;
    let sum = 0;
    let weight = 0;
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const x = (cell % GRID) + dx;
        const y = Math.floor(cell / GRID) + dy;
        const near = x < 0 || y < 0 || x >= GRID || y >= GRID ? null : levels[y * GRID + x];
        if (near === null) continue;
        const w = Math.exp(-(dx * dx + dy * dy) / 10);
        sum += near * w;
        weight += w;
      }
    }
    return 0.5 * v + 0.5 * (sum / weight);
  });
}
