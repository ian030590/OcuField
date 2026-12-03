import { roundMs } from './logic.js';
export const timingError = '螢幕更新時序不穩定，測驗已中止。';
export const graphicsError =
  'GRAPHICS_CHECK_FAILED 顯示卡驅動／繪圖環境無法正確呈現刺激，已停止施測，未產生資料。';
export class CadenceError extends Error {
  constructor() {
    super(timingError);
  }
}
export class Overrun extends Error {}
export async function cadence(frame, gap, min) {
  let previous = await frame();
  let start = previous;
  let stable = 0;
  for (;;) {
    const time = await frame();
    if (time - start >= 3000) throw new CadenceError();
    stable = Math.abs(time - previous - gap) <= gap * 0.125 ? stable + 1 : 0;
    if (time - start >= min && stable >= 10) return time;
    previous = time;
  }
}
export function duration(onset, mask, frames, gap) {
  const actual = roundMs(mask - onset);
  if (Math.round(actual / gap) > frames) throw new Overrun();
  return actual;
}
export function verifyPixels(canvas, size) {
  try {
    const ctx = canvas.getContext('2d');
    const [width, height] = size;
    const rect = canvas.getBoundingClientRect();
    if (
      !ctx ||
      canvas.width !== width ||
      canvas.height !== height ||
      Math.round(rect.width * devicePixelRatio) !== width ||
      Math.round(rect.height * devicePixelRatio) !== height
    )
      throw Error();
    const pattern = canvas.ownerDocument.createElement('canvas');
    pattern.width = width;
    pattern.height = height;
    const source = pattern.getContext('2d');
    source.fillStyle = 'black';
    source.fillRect(0, 0, width, height);
    source.fillStyle = 'white';
    const half = Math.floor(height / 2);
    for (let x = 0; x < width; x += 2) {
      source.fillRect(x + 1, 0, 1, half);
      source.fillRect(x, half, 1, height - half);
    }
    ctx.drawImage(pattern, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const value = x % 2 === Number(y < half) ? 255 : 0;
        const i = 4 * (y * width + x);
        if (
          pixels[i] !== value ||
          pixels[i + 1] !== value ||
          pixels[i + 2] !== value ||
          pixels[i + 3] !== 255
        )
          throw Error();
      }
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, width, height);
  } catch {
    throw new Error(graphicsError);
  }
}
