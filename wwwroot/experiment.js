import {
  CENTER_CHOICES,
  COLORS,
  FIELD_AXES,
  SUBTEST_TITLES,
  TRAINING_FIELDS,
} from './constants.js';
import {
  centerTarget,
  fastest,
  framesToMs,
  geometry,
  measureRefresh,
  msToFrames,
  pick,
  roundMs,
  slots,
  Staircase,
} from './logic.js';
import { answers, example, message, noise, trialFrames } from './stimuli.js';
import { cadence, CadenceError, duration, Overrun, verifyPixels } from './timing.js';
import { timestamp } from './export.js';
export class Aborted extends Error {}
export function blockResult(block, records, thresholdMs, dateTime) {
  const correct = records.filter((trial) => trial.correct).length;
  return {
    block,
    dateTime,
    correct,
    total: records.length,
    thresholdMs,
    resultText:
      thresholdMs === null
        ? '16 題中答對 ' + correct + ' 題'
        : (Number.isInteger(thresholdMs) ? thresholdMs.toFixed(1) : thresholdMs) + ' ms',
  };
}
export async function experiment(canvas, size, config, signal, audio, nominalHz, centerPointer) {
  const [width, height] = size;
  canvas.width = width;
  canvas.height = height;
  verifyPixels(canvas, size);
  const ctx = canvas.getContext('2d');
  const screenGeometry = geometry(config, size);
  const mode = config.selectedMode;
  const subtest = config.selectedSubtest;
  const training = mode === 'training' ? config.trainingSettings[subtest] : null;
  const centerMode = training?.centerMode ?? 'identify';
  const frame = (image) =>
    new Promise((resolve, reject) =>
      requestAnimationFrame((frameTime) => {
        if (signal.aborted) return reject(new Aborted());
        if (image) ctx.drawImage(image.canvas, 0, 0);
        resolve(frameTime);
      }),
    );
  const intervals = [];
  let prev;
  if (!nominalHz) {
    prev = await frame();
    for (let i = 0; i < 60; i++) {
      const frameTime = await frame();
      intervals.push(frameTime - prev);
      prev = frameTime;
    }
  }
  const hz = nominalHz ?? measureRefresh(intervals, 10)[1];
  const gap = roundMs(1000 / hz);
  let x = width / 2;
  let y = height / 2;
  const point = (event) => {
    const rect = canvas.getBoundingClientRect();
    x = Math.round(((event.clientX - rect.left) * width) / rect.width);
    y = Math.round(((event.clientY - rect.top) * height) / rect.height);
  };
  canvas.addEventListener('pointermove', point, {
    signal,
  });
  async function ask([image, boxes], samples = [], start = 0) {
    await centerPointer();
    x = width / 2;
    y = height / 2;
    const onset = await frame(image);
    let pressed = -1;
    let choice = -1;
    let end;
    const hit = (event) => {
      point(event);
      return boxes.findIndex(
        ([l, frameTime, r, completedBlock]) =>
          x >= l && x < r && y >= frameTime && y < completedBlock,
      );
    };
    const down = (event) => {
      if (event.button === 0) pressed = hit(event);
    };
    const up = (event) => {
      if (event.button === 0) {
        const i = hit(event);
        if (i === pressed && i >= 0) {
          choice = i;
          end = performance.now();
        }
        pressed = -1;
      }
    };
    canvas.style.cursor = 'default';
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointerup', up);
    try {
      let frameTime = onset;
      while (choice < 0) {
        samples.push({
          x,
          y,
          t: Math.round(frameTime - start),
        });
        frameTime = await frame();
      }
      return [choice, onset, end];
    } finally {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointerup', up);
      canvas.style.cursor = 'none';
    }
  }
  const say = (lines, choices, background) =>
    ask(message(width, height, lines, choices, background));
  const [central, axis] = answers(width, height, centerMode, mode === 'instruction');
  const targetSlot = (axes) =>
    subtest === 1
      ? null
      : pick(
          slots.filter(
            (candidate) =>
              candidate.ring === (training?.ring ?? 2) && axes.includes(candidate.axis),
          ),
        );
  const images = (vehicles, slot) =>
    trialFrames(
      screenGeometry,
      Math.round(255 * (1 - config.contrastPercent / 100)),
      vehicles,
      slot,
      subtest === 3,
      training?.vehicle ?? 'car',
      COLORS[training?.color ?? '白'],
      training?.intensity ?? 255,
    );
  async function trial(practice, run, trialNumber, block) {
    const [target, vehicles] = centerTarget(centerMode);
    const slot = targetSlot(training ? FIELD_AXES[training.field] : config.selectedAxes);
    const { blank, stim, fix } = images(vehicles, slot);
    const mask = noise(width, height);
    const frames = practice ? msToFrames(subtest === 3 ? 300 : 250, gap) : run.durationFrames;
    const samples = [];
    const startBlank = await frame(blank);
    while ((await frame()) - startBlank < 1500) {}
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    const now = audio.currentTime;
    tone.frequency.value = 880;
    gain.gain.setValueAtTime(14000 / 32768, now);
    gain.gain.exponentialRampToValueAtTime((14000 / 32768) * Math.exp(-5.6), now + 0.2);
    tone.connect(gain).connect(audio.destination);
    tone.start();
    tone.stop(now + 0.2);
    let first = true;
    const start = await cadence(
      () => {
        const nextFrame = frame(first ? fix : null);
        first = false;
        return nextFrame;
      },
      gap,
      1500,
    );
    const sample = (frameTime) =>
      samples.push({
        x,
        y,
        t: Math.round(frameTime - start),
      });
    const onset = await frame(stim);
    sample(onset);
    for (let i = 1; i < frames; i++) sample(await frame());
    const maskOn = await frame(mask);
    sample(maskOn);
    for (let i = 1; i < msToFrames(1000, gap); i++) sample(await frame());
    const actual = duration(onset, maskOn, frames, gap);
    const [choice, asked, end] = await ask(central, samples, start);
    const peripheral = slot ? await ask(axis, samples, start) : null;
    const answer = CENTER_CHOICES[centerMode][choice];
    const centralCorrect = answer === target;
    const peripheralCorrect = slot ? peripheral[0] === slot.axis : null;
    return {
      dateTime: timestamp(),
      subtestId: subtest,
      practice,
      centerMode,
      trialNumber,
      refreshHz: hz,
      refreshMs: gap,
      durationFrames: frames,
      plannedDurationMs: framesToMs(frames, gap),
      durationMs: actual,
      actualDurationMs: actual,
      actualFrameCount: frames,
      droppedFrameCount: 0,
      contrast: config.contrastPercent + '%',
      vehicleVisualAngle: config.vehicleVisualAngleDeg.toFixed(1) + '°',
      centralTarget: target,
      centralResponse: answer,
      centralCorrect,
      peripheralCorrect,
      correct: centralCorrect && (!slot || peripheralCorrect),
      responseTimeMs: (peripheral?.[2] ?? end) - asked,
      mouseTrajectory: samples,
      block,
      ...(slot
        ? {
            peripheralAxis: slot.axis,
            peripheralResponse: peripheral[0],
          }
        : {}),
    };
  }
  async function review() {
    await say(['歡迎進行 Subtest ' + subtest + ' 測驗', '按「繼續」開始測驗。']);
    for (const target of ['car', 'truck']) {
      const slot = targetSlot([0, 1, 2, 6, 7]);
      await ask(example(images([target], slot).stim, target, !!slot));
    }
    await ask(central);
    if (subtest >= 2) await ask(axis);
  }
  return runSession(
    config,
    screenGeometry,
    hz,
    () => cadence(frame, gap, 24 * gap),
    trial,
    say,
    review,
  );
}
export async function runSession(config, screenGeometry, hz, initial, trial, say, review) {
  const gap = roundMs(1000 / hz);
  const subtest = config.selectedSubtest;
  const mode = config.selectedMode;
  const training = mode === 'training' ? config.trainingSettings[subtest] : null;
  let run = new Staircase(gap);
  let trials = [];
  let blocks = [];
  let block = null;
  let aborted = false;
  let timingStopped = false;
  let timingInvalidRepeats = 0;
  async function record(practice) {
    for (let attempt = 0; ; attempt++) {
      try {
        const recordedTrial = await trial(practice, run, trials.length + 1, block);
        trials.push(recordedTrial);
        return recordedTrial;
      } catch (error) {
        if (!(error instanceof Overrun)) throw error;
        timingInvalidRepeats++;
        if (attempt === 2) throw new CadenceError();
      }
    }
  }
  async function formal() {
    await say(['按「繼續」開始作業。']);
    for (;;) {
      run.update(await record(false));
      const [done, stop] = run.decision(
        config.stopConditionType,
        config.stopConditionType === 'fixed_trials' ? config.selectedTrialCount : 60,
      );
      aborted = stop;
      if (done || stop) return;
    }
  }
  try {
    await initial();
    if (mode === 'instruction') {
      await review();
      return null;
    }
    if (mode === 'practice' || training?.warmup) {
      await say(['接下來四題是練習題。', '按「繼續」開始測驗。']);
      for (let group = 0; group < 4; group++) {
        for (let i = 0; i < 4; i++) await record(true);
        if (!(await say(['要重複練習嗎？'], ['否', '是']))[0]) break;
        if (group === 3)
          await say(['練習次數已用完。', '測驗即將開始。', '請按「繼續」開始測驗。']);
      }
    }
    if (mode === 'formal') await formal();
    if (training)
      for (block = 1; block <= training.blocks; block++) {
        run = new Staircase(gap);
        const start = trials.length;
        if (subtest === 1) await formal();
        else {
          run.durationFrames = msToFrames(training.speed, gap);
          for (let i = 0; i < 16; i++) await record(false);
        }
        const records = trials.slice(start);
        const completedBlock = blockResult(
          block,
          records,
          subtest === 1 ? run.threshold(records, aborted) : null,
          timestamp(),
        );
        blocks.push(completedBlock);
        const fields = Object.entries(TRAINING_FIELDS)
          .filter(([field]) => !['blocks', 'warmup'].includes(field))
          .map(
            ([field, [label, min, opts]]) =>
              label +
              '：' +
              (subtest < min
                ? '-'
                : opts.find(([optionValue]) => optionValue === training[field])[1]),
          );
        await say(
          [
            '第 ' + block + ' / ' + training.blocks + ' 區塊結果',
            '測驗日期：' + completedBlock.dateTime,
            '測驗類型：' + SUBTEST_TITLES[subtest - 1].split(' (')[0],
            '測驗結果：' + completedBlock.resultText,
            ...fields,
          ],
          undefined,
          'black',
        );
        if (aborted) break;
      }
  } catch (error) {
    if (error instanceof CadenceError && mode !== 'instruction') aborted = timingStopped = true;
    else if (error instanceof Aborted && training) aborted = true;
    else throw error;
  }
  if (training && block && blocks.length < block)
    trials = trials.filter((trial) => trial.block !== block);
  const fastestMs =
    fastest(trials) ?? (training || timingStopped ? null : framesToMs(run.durationFrames, gap));
  const thresholdMs = training
    ? (blocks.at(-1)?.thresholdMs ?? null)
    : timingStopped
      ? null
      : mode === 'practice'
        ? fastestMs
        : run.threshold(trials, aborted);
  return {
    blocks,
    trials,
    geometry: screenGeometry,
    refreshMs: gap,
    refreshHz: hz,
    thresholdMs,
    fastestMs,
    aborted,
    timingStopped,
    timingInvalidRepeats,
  };
}
