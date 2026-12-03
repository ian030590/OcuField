import paths from './vehicles.js';
import { ANSWERS, CENTER_CHOICES } from './constants.js';
import { metrics, slots } from './logic.js';
const gray = (level) => 'rgb(' + [level, level, level].join(',') + ')';
export function surface(width, height, background = 'black') {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', {
    alpha: false,
  });
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  return ctx;
}
function polygon(ctx, points, color) {
  ctx.beginPath();
  for (const [i, [x, y]] of points.entries()) i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}
function vehicle(ctx, x, y, target, scale, background, color = 'white', choice = false) {
  const prefix = choice ? 'CHOICE_' : '';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.translate(-36, -28);
  polygon(ctx, paths[choice ? 'CHOICE_BODY' : 'VEHICLE_BODY'][target], color);
  polygon(ctx, paths[prefix + 'RIGHT_WINDOW'], background);
  if (target === 'car') polygon(ctx, paths[prefix + 'LEFT_WINDOW'], background);
  for (const points of paths.WHEELS) polygon(ctx, points, color);
  ctx.restore();
}
function box(ctx, x, y, size, border, background) {
  ctx.fillStyle = 'white';
  ctx.fillRect(x - size / 2, y - size / 2, size, size);
  ctx.fillStyle = background;
  ctx.fillRect(x - size / 2 + border, y - size / 2 + border, size - border * 2, size - border * 2);
}
export function trialFrames(
  screenGeometry,
  level,
  vehicles,
  slot,
  distractors,
  peripheral,
  color,
  intensity,
) {
  const width = screenGeometry.screenWidthPx;
  const height = screenGeometry.screenHeightPx;
  const x = width / 2;
  const y = height / 2;
  const background = gray(level);
  const dimensions = metrics(screenGeometry);
  const scale = screenGeometry.vehicleScale;
  const blank = surface(width, height, background);
  const fix = surface(width, height, background);
  box(
    fix,
    x,
    y,
    Math.max(
      dimensions.centerBoxSize,
      vehicles.length === 2 ? 122 * scale + 2 * dimensions.centerBoxBorder : 0,
    ),
    dimensions.centerBoxBorder,
    background,
  );
  const stim = surface(width, height, background);
  stim.drawImage(fix.canvas, 0, 0);
  vehicles.forEach((vehicleType, i) =>
    vehicle(
      stim,
      x,
      y + (i - (vehicles.length - 1) / 2) * 60 * scale,
      vehicleType,
      scale,
      background,
    ),
  );
  if (slot)
    for (const candidate of slots) {
      const angle = (candidate.angleDeg * Math.PI) / 180;
      const px = x + Math.cos(angle) * dimensions.radii[candidate.ring];
      const py = y + Math.sin(angle) * dimensions.radii[candidate.ring];
      if (candidate === slot)
        vehicle(stim, px, py, peripheral, scale, background, 'rgb(' + color.join(',') + ')');
      else if (distractors) {
        const half = dimensions.distractorWidth / 2;
        const height = dimensions.distractorHeight;
        const slope = Math.hypot(half, height);
        const outline = (offset) => {
          const edge = half + (offset * (slope + half)) / height;
          const top = py - height / 2 - offset;
          return [
            [px - edge, top],
            [px + edge, top],
            [px, py + height / 2 + (offset * slope) / half],
          ];
        };
        polygon(stim, outline(dimensions.distractorStroke / 2), gray(intensity));
        const inner = outline(-dimensions.distractorStroke / 2);
        if (inner[0][0] < inner[1][0] && inner[0][1] < inner[2][1])
          polygon(stim, inner, background);
      }
    }
  return {
    blank,
    fix,
    stim,
  };
}
export function noise(width, height) {
  const ctx = surface(width, height);
  const image = ctx.createImageData(width, height);
  const words = new Uint32Array(image.data.buffer);
  for (let i = 0; i < words.length; i++) words[i] = Math.random() < 0.5 ? 0xff000000 : 0xffffffff;
  ctx.putImageData(image, 0, 0);
  return ctx;
}
function lines(ctx, text, x, y, color = 'white', align = 'center') {
  const base = Math.min(ctx.canvas.width, ctx.canvas.height);
  ctx.font = 'bold ' + Math.max(10, Math.round(base * 0.035)) + 'px system-ui';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  text.forEach((line, i) => ctx.fillText(line, x, y + i * base * 0.055));
}
function button(ctx, x, y, width, height, label) {
  const left = x - width / 2;
  const top = y - height / 2;
  ctx.fillStyle = 'silver';
  ctx.fillRect(left, top, width, height);
  ctx.strokeStyle = 'white';
  ctx.strokeRect(left, top, width, height);
  lines(ctx, [label], x, y, 'black');
  return [left, top, left + width, top + height];
}
export function message(width, height, captions, choices = ['繼續'], background = 'blue') {
  const ctx = surface(width, height, background);
  const base = Math.min(width, height);
  const offset = (captions.length + 1) * base * 0.0275;
  lines(ctx, captions, width / 2, height / 2 - offset);
  return [
    ctx,
    choices.map((caption, i) =>
      button(
        ctx,
        width / 2 + (i - (choices.length - 1) / 2) * base * 0.28,
        height / 2 + offset + base * 0.065,
        base * 0.22,
        base * 0.09,
        caption,
      ),
    ),
  ];
}
export function example(ctx, target, peripheral) {
  const { width: width, height: height } = ctx.canvas;
  const base = Math.min(width, height);
  const text = ['這是「' + ANSWERS[target] + '」的範例。', '請仔細看這個物體。'];
  if (peripheral) text.push('請注意方框外的物體。');
  lines(ctx, text, width / 2, height * 0.69, 'yellow');
  return [
    ctx,
    [button(ctx, width - base * 0.14, height - base * 0.065, base * 0.23, base * 0.09, '繼續')],
  ];
}
export function answers(width, height, mode, review) {
  const central = surface(width, height);
  const axis = surface(width, height);
  const base = Math.min(width, height);
  const cx = width / 2;
  const cy = height / 2;
  if (review)
    lines(central, ['每次呈現後，', '您將會被問到下列問題。'], cx, cy - base * 0.34, 'yellow');
  lines(
    central,
    [
      {
        identify: '白色方框內出現的是哪一個物體？',
        present_absent: '方框內有出現物體嗎？',
        same_different: '兩個物體相同還是不同？',
      }[mode],
    ],
    cx,
    cy - base * 0.13,
  );
  const centralHits = CENTER_CHOICES[mode].map((key, i) => {
    const x = cx + (i - 0.5) * base * 0.33;
    if (mode !== 'identify') return button(central, x, cy, base * 0.3, base * 0.12, ANSWERS[key]);
    central.beginPath();
    central.roundRect(x - base * 0.15, cy - base * 0.06, base * 0.3, base * 0.12, 8);
    central.strokeStyle = 'white';
    central.lineWidth = 2;
    central.stroke();
    vehicle(central, x, cy, key, (base * 0.11) / 72, 'black', 'white', true);
    return [x - base * 0.15, cy - base * 0.06, x + base * 0.15, cy + base * 0.06];
  });
  const axisHits = Array.from(
    {
      length: 8,
    },
    (_, i) => {
      const angle = ((i * 45 - 90) * Math.PI) / 180;
      const x = cx + Math.cos(angle) * base * 0.44;
      const y = cy + Math.sin(angle) * base * 0.44;
      axis.beginPath();
      axis.moveTo(cx, cy);
      axis.lineTo(x, y);
      axis.strokeStyle = 'white';
      axis.stroke();
      return button(axis, x, y, base * 0.09, base * 0.09, String(i + 1));
    },
  );
  box(axis, cx, cy, base * 0.1, 2, 'black');
  lines(axis, ['周邊物體出現在', '哪一條輻射線上？'], base * 0.02, base * 0.04, 'white', 'left');
  return [
    [central, review ? [[0, 0, width, height]] : centralHits],
    [axis, review ? [[0, 0, width, height]] : axisHits],
  ];
}
