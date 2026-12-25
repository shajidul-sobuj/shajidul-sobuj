// Turns the photo into a 40x40 grid: null for the plain background, else a brightness from 0 to 1.
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

export const GRID = 40;
const CELL = 15;
const SIZE = GRID * CELL;

export async function portrait({ file, crop, backgroundTolerance }) {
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
  return cells.map((v) => (v === null ? null : Math.min(1, Math.max(0, (v - low) / (high - low || 1)))));
}
