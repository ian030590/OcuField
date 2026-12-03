import { AXES, CANDIDATE_HZ, CENTER_CHOICES, DIRECTIONS } from './constants.js';
export const roundMs = (milliseconds) => Number(milliseconds.toFixed(2));
export const percent = (correct, total) => (total ? Math.round((correct / total) * 100) : 0);
export const msToFrames = (ms, gap) =>
  Math.max(1, Math.round(ms / (Number.isFinite(gap) && gap > 0 ? gap : 1000 / 60)));
export const framesToMs = (frames, gap) => roundMs(frames * (gap > 0 ? gap : 16.67));
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export function centerTarget(mode, choose = pick) {
  const answer = choose(CENTER_CHOICES[mode]);
  if (mode === 'identify') return [answer, [answer]];
  if (answer === 'absent') return [answer, []];
  const first = choose(CENTER_CHOICES.identify);
  return [
    answer,
    mode === 'present_absent'
      ? [first]
      : [first, answer === 'same' ? first : first === 'car' ? 'truck' : 'car'],
  ];
}
export const slots = [1, 2, 3].flatMap((spacing, ring) =>
  Array.from(
    {
      length: 8 * spacing,
    },
    (_, i) => ({
      ring,
      axis: i % spacing === 0 ? i / spacing : null,
      angleDeg: -90 + (i * 45) / spacing,
    }),
  ),
);
export function geometry(config, [screenWidthPx, screenHeightPx]) {
  const ppcm =
    (screenWidthPx / Math.max(1, config.screenWidthCm) +
      screenHeightPx / Math.max(1, config.screenHeightCm)) /
    2;
  const extent = Math.min(config.screenWidthCm, config.screenHeightCm) / 2;
  const distance = config.viewingDistanceCm;
  const rad = Math.PI / 180;
  const maxVisualAngleDeg = Math.atan(extent / Math.max(1, distance)) / rad;
  const isOverLimit = config.targetVisualAngleDeg > maxVisualAngleDeg;
  const tangent = Math.tan(config.targetVisualAngleDeg * rad);
  const vehicleWidthPx = Math.max(
    20,
    2 * distance * Math.tan((config.vehicleVisualAngleDeg * rad) / 2) * ppcm,
  );
  return {
    screenWidthPx,
    screenHeightPx,
    ppcm,
    maxVisualAngleDeg,
    isOverLimit,
    suggestedDistanceCm: isOverLimit ? extent / tangent : null,
    radiusPx: distance * tangent * ppcm,
    vehicleWidthPx,
    vehicleScale: vehicleWidthPx / 72,
  };
}
export function metrics(screenGeometry) {
  const base = Math.min(screenGeometry.screenWidthPx, screenGeometry.screenHeightPx);
  const standard = base / 1080;
  const scale = screenGeometry.vehicleScale;
  const radius = Math.min(base * 0.44, screenGeometry.radiusPx);
  return {
    centerBoxSize: Math.max(48, 72 * scale * 1.5),
    centerBoxBorder: Math.max(2, 3 * standard),
    distractorWidth: 92 * standard * (scale / 0.88),
    distractorHeight: 90 * standard * (scale / 0.88),
    distractorStroke: Math.max(2, 3.5 * standard),
    radii: [radius * 0.333, radius * 0.666, radius],
  };
}
export function eccentricity(
  config,
  screenGeometry,
  ring = config.selectedMode === 'training' && config.selectedSubtest >= 2
    ? config.trainingSettings[config.selectedSubtest].ring
    : 2,
) {
  const limit =
    (Math.min(screenGeometry.screenWidthPx, screenGeometry.screenHeightPx) * 0.44) /
    screenGeometry.ppcm;
  const angle = (px) =>
    (Math.atan(px / screenGeometry.ppcm / config.viewingDistanceCm) * 180) / Math.PI;
  const { radii } = metrics(screenGeometry);
  return {
    actual_deg: angle(radii[ring]),
    clamped: config.targetVisualAngleDeg > angle(radii[2]) + 0.005,
    render_limit_deg: angle(limit * screenGeometry.ppcm),
    fit_distance_cm: limit / Math.tan((config.targetVisualAngleDeg * Math.PI) / 180),
  };
}
export function measureRefresh(intervals, discard = 0) {
  const gaps = intervals.filter((gap) => gap >= 1 && gap <= 100);
  const sorted = (gaps.length > discard ? gaps.slice(discard) : gaps).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 1000 / 60;
  const hz = CANDIDATE_HZ.find((h) => Math.abs(median - 1000 / h) <= 0.85);
  return [roundMs(hz ? 1000 / hz : median), hz ?? Math.max(1, Math.round(1000 / median))];
}
export class Staircase {
  constructor(refreshMs) {
    Object.assign(this, {
      refreshMs,
      testTrial: 0,
      reversals: [],
      lastDirection: null,
      limitStreak: 0,
      failAtMaxStreak: 0,
      maxDurationFrames: msToFrames(500, refreshMs),
      durationFrames: msToFrames(500, refreshMs),
      stepFrames: msToFrames(50, refreshMs),
    });
  }
  update({ correct, durationMs, durationFrames }) {
    this.testTrial++;
    const direction = correct ? 'down' : 'up';
    if (this.lastDirection && this.lastDirection !== direction) {
      this.reversals.push(durationMs);
      this.stepFrames = Math.max(1, Math.round(this.stepFrames * 0.75));
    }
    this.lastDirection = direction;
    this.durationFrames = Math.min(
      this.maxDurationFrames,
      Math.max(1, durationFrames + this.stepFrames * (correct ? -1 : 3)),
    );
    this.limitStreak =
      this.durationFrames === durationFrames && [1, this.maxDurationFrames].includes(durationFrames)
        ? this.limitStreak + 1
        : 0;
    this.failAtMaxStreak =
      !correct && durationFrames >= this.maxDurationFrames ? this.failAtMaxStreak + 1 : 0;
  }
  decision(rule, limit) {
    const recent = this.reversals.slice(-6);
    const aborted = this.failAtMaxStreak >= 2;
    const stable =
      this.testTrial >= 12 &&
      (this.limitStreak >= 3 ||
        (recent.length === 6 &&
          Math.max(...recent) - Math.min(...recent) <= Math.max(this.refreshMs * 3, 25)));
    return [
      rule === 'fixed_trials'
        ? this.testTrial >= limit
        : aborted || stable || this.testTrial >= Math.max(1, Math.round(limit)),
      aborted,
    ];
  }
  threshold(trials, aborted) {
    const fallback = fastest(trials) ?? framesToMs(this.durationFrames, this.refreshMs);
    const recent = this.reversals.slice(-6);
    return aborted || this.limitStreak >= 3 || recent.length < 4
      ? fallback
      : roundMs(recent.reduce((sum, duration) => sum + duration, 0) / recent.length);
  }
}
export function fastest(trials) {
  const durations = trials
    .filter((trial) => !trial.practice && trial.correct)
    .map((trial) => trial.actualDurationMs || trial.durationMs)
    .filter((duration) => Number.isFinite(duration) && duration > 0);
  return durations.length ? roundMs(Math.min(...durations)) : null;
}
export function directionStats(formal) {
  return AXES.map((axis) => {
    const axisTrials = formal.filter((trial) => trial.peripheralAxis === axis);
    const count = axisTrials.length;
    const correct = axisTrials.filter((trial) => trial.correct).length;
    const mean = (key) =>
      count ? axisTrials.reduce((sum, trial) => sum + trial[key], 0) / count : 0;
    return [
      axis,
      DIRECTIONS[axis],
      count,
      correct,
      count ? percent(correct, count) : null,
      Math.round(mean('responseTimeMs')),
      roundMs(mean('actualDurationMs')),
    ];
  });
}
