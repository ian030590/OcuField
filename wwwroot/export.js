import {
  ANSWERS,
  CENTER_MODES,
  DIRECTIONS,
  FIELD_AXES,
  INSTRUCTIONS,
  RAW_HEADERS,
  STAT_HEADERS,
  SUBTEST_NAMES,
  SUBTEST_TITLES,
  TRAINING_FIELDS,
} from './constants.js';
import { directionStats, eccentricity as angles, percent, roundMs } from './logic.js';
const fixed = (value, precision) => Number(value || 0).toFixed(precision);
const truth = (value, missing = '') =>
  value === true ? 'TRUE' : value === false ? 'FALSE' : missing;
const directionName = (axis, missing) =>
  axis == null ? missing : (DIRECTIONS[axis] ?? String(axis));
const escape = (value) => '"' + String(value ?? '').replaceAll('"', '""') + '"';
const csv = (header, rows) => '\uFEFF' + [header, ...rows].map((row) => row.join(',')).join('\r\n');
export function timestamp(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  return (
    [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-') +
    ' ' +
    [date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join(':')
  );
}
export function exportsFor(config, result, when) {
  const [date, time] = when.split(' ');
  const subtest = config.selectedSubtest;
  const code = 'Subtest ' + subtest;
  const eccentricity = angles(config, result.geometry);
  const actual_angle = fixed(eccentricity.actual_deg, 2) + '°';
  const target_angle = fixed(config.targetVisualAngleDeg, 1) + '°';
  const rawRows = result.trials.map((trial, i) => {
    const index = i + 1;
    const axis = trial.peripheralAxis;
    const response = trial.peripheralResponse;
    const trajectory = trial.mouseTrajectory;
    return [
      escape(config.subjectId || '-'),
      escape(date),
      escape(time),
      escape(code),
      escape(SUBTEST_NAMES[subtest - 1]),
      String(trial.trialNumber || index),
      escape(trial.practice ? '練習題' : '正式題'),
      String(roundMs(trial.plannedDurationMs || trial.durationMs || 0)),
      String(roundMs(trial.actualDurationMs || trial.durationMs || 0)),
      String(trial.actualFrameCount || trial.durationFrames || 0),
      String(trial.droppedFrameCount || 0),
      String(trial.refreshHz || result.refreshHz),
      escape(trial.contrast),
      escape(trial.vehicleVisualAngle),
      escape(target_angle),
      escape(ANSWERS[trial.centralTarget] ?? trial.centralTarget),
      escape(ANSWERS[trial.centralResponse] ?? trial.centralResponse),
      escape(truth(trial.centralCorrect)),
      escape(axis == null ? 'N/A' : axis),
      escape(directionName(axis, '無周邊目標')),
      escape(response == null ? 'N/A' : response),
      escape(directionName(response, '無周邊作答')),
      escape(truth(trial.peripheralCorrect, 'N/A')),
      escape(truth(trial.correct, 'FALSE')),
      String(Math.round(trial.responseTimeMs)),
      String(trajectory.length),
      escape(JSON.stringify(trajectory)),
      escape(actual_angle),
      escape(trial.block),
      escape(CENTER_MODES[trial.centerMode ?? 'identify']),
    ];
  });
  const geometry = result.geometry;
  const formal = result.trials.filter((trial) => !trial.practice);
  const total = formal.length;
  const correct = formal.filter((trial) => trial.correct).length;
  const central = percent(formal.filter((trial) => trial.centralCorrect).length, total);
  const per = formal.filter((trial) => trial.peripheralAxis != null);
  const peripheral = per.length;
  const peri_accuracy = percent(per.filter((trial) => trial.peripheralCorrect).length, peripheral);
  const rt = total
    ? Math.round(formal.reduce((s, trial) => s + trial.responseTimeMs, 0) / total)
    : 0;
  const mode = config.selectedMode;
  const training = mode === 'training' ? config.trainingSettings[subtest] : null;
  const axes = training ? FIELD_AXES[training.field] : config.selectedAxes;
  const enabled = axes.map((axis) => DIRECTIONS[axis]).join('、');
  const axis_codes = axes.join(', ');
  const mode_label = {
    formal: '正式紀錄 (Formal)',
    practice: '練習模式 (Practice)',
    instruction: '說明模式 (Instruction)',
    training: '訓練模式 (Training)',
  }[mode];
  const stop = config.stopConditionType;
  const stop_label =
    stop === 'adaptive_80'
      ? '80%信度自適應階梯 (Adaptive 80%)'
      : '固定題數 (' + config.selectedTrialCount + ' 題)';
  const resolution = geometry.screenWidthPx + ' × ' + geometry.screenHeightPx;
  const aborted = result.aborted;
  const [ms, pct, cm, deg, px] = [
    'ms (毫秒)',
    '% (百分比)',
    'cm (公分)',
    'deg (度 / °)',
    'px (像素)',
  ];
  const rows = [
    ['測驗日期', 'test_date', date, 'YYYY-MM-DD', '測驗進行日期'],
    ['測驗時間', 'test_time', time, 'HH:mm:ss', '測驗完成時間'],
    ['受試者代號', 'subject_id', config.subjectId || '-', '-', '受試者識別碼'],
    ['測驗項目代碼', 'subtest_code', `Subtest ${subtest}`, '-', '周邊視野測驗核心項目'],
    ['測驗項目名稱', 'subtest_name', SUBTEST_TITLES[subtest - 1], '-', INSTRUCTIONS[subtest - 1]],
    ['測驗模式', 'test_mode', mode_label, '-', mode],
    ['終止條件設定', 'stop_condition', stop_label, '-', stop],
    [
      '處理速度反應門檻 (final_rt)',
      'final_threshold_rt_ms',
      result.thresholdMs,
      ms,
      '階梯法自動收斂出信度80%之處理速度門檻',
    ],
    [
      '最快正確呈現時間',
      'fastest_correct_duration_ms',
      result.fastestMs,
      ms,
      '測驗中正確辨識之最短刺激呈現時間',
    ],
    ['正式題總題數', 'formal_trials_total', total, '題', '正式測驗完成題數'],
    ['正式題正確題數', 'formal_trials_correct', correct, '題', '正式測驗答對題數'],
    ['正式題錯誤題數', 'formal_trials_incorrect', total - correct, '題', '正式測驗答錯題數'],
    [
      '整體正確率',
      'accuracy_rate_percent',
      `${percent(correct, total)}%`,
      pct,
      '正式測驗正確作答比例',
    ],
    ['中央目標正確率', 'central_accuracy_percent', `${central}%`, pct, '中央車輛辨識正確率'],
    [
      '周邊目標正確率',
      'peripheral_accuracy_percent',
      peripheral ? `${peri_accuracy}%` : 'N/A',
      peripheral ? pct : '-',
      subtest >= 2 ? '周邊方位搜尋正確率' : '此Subtest不包含周邊目標',
    ],
    [
      '平均作答反應時間',
      'mean_response_time_ms',
      rt,
      ms,
      '受試者自題目出現至點擊完成之平均作答反應時間',
    ],
    [
      '練習題完成題數',
      'practice_trials_count',
      result.trials.length - total,
      '題',
      '測驗前進行之練習題數',
    ],
    ['螢幕物理寬度', 'screen_width_cm', config.screenWidthCm, cm, '校準設定之螢幕物理寬度'],
    ['螢幕物理高度', 'screen_height_cm', config.screenHeightCm, cm, '校準設定之螢幕物理高度'],
    ['觀看距離', 'viewing_distance_cm', config.viewingDistanceCm, cm, '受試者與螢幕之設定距離'],
    ['螢幕像素解析度', 'screen_resolution_px', resolution, px, '螢幕水平與垂直像素解析度'],
    [
      '計算像素密度',
      'pixel_density_ppcm',
      Math.round(geometry.ppcm),
      'PPCM (像素/公分)',
      '螢幕每公分像素密度',
    ],
    [
      '螢幕支援極限視角',
      'max_visual_angle_deg',
      fixed(geometry.maxVisualAngleDeg, 2),
      deg,
      '依觀看距離與螢幕尺寸可測之最大極限半徑視角',
    ],
    [
      '周邊偏心視角設定',
      'target_visual_angle_deg',
      fixed(config.targetVisualAngleDeg, 1),
      deg,
      '周邊目標刺激物偏心視角',
    ],
    [
      '車輛大小視角設定',
      'vehicle_visual_angle_deg',
      fixed(config.vehicleVisualAngleDeg, 1),
      deg,
      '車輛刺激物大小視角',
    ],
    [
      '車輛像素渲染大小',
      'vehicle_size_px',
      `${Math.round(geometry.vehicleWidthPx)} px`,
      px,
      '車輛刺激物螢幕像素尺寸',
    ],
    [
      '刺激對比度設定',
      'contrast_percent',
      String(config.contrastPercent) + '%',
      pct,
      '刺激物與背景之對比強度 (目標物為白，調整底色階度)',
    ],
    [
      '啟用刺激方向數量',
      'enabled_direction_count',
      axes.length,
      '個',
      `已啟用 ${axes.length} / 8 個方位`,
    ],
    ['啟用刺激方向列表', 'enabled_direction_list', enabled, '-', axis_codes],
    [
      '螢幕即時更新率',
      'refresh_rate_hz',
      result.refreshHz,
      'Hz (赫茲)',
      'rAF 實測畫面更新頻率 (FPS)',
    ],
    ['影格刷新間隔', 'frame_interval_ms', result.refreshMs, ms, '單一影格持續時間'],
    [
      '測驗結束狀態',
      'test_aborted',
      aborted ? '中斷 (Aborted)' : '正常完成 (Completed)',
      '-',
      aborted ? '因達到連續失敗上限或中斷' : '正常完成設定題數或收斂門檻',
    ],
  ];
  for (const [axis, name, count, correct, accuracy, rt] of directionStats(formal))
    rows.push([
      `8方向空間搜尋-${name} (${axis})`,
      `spatial_dir_${axis}_${name}`,
      accuracy != null ? `${accuracy}%` : '未測試',
      accuracy != null ? pct : '-',
      `呈現 ${count} 次, 答對 ${correct} 次, 平均作答耗時 ${rt > 0 ? `${rt} ms` : 'N/A'}`,
    ]);
  rows.push([
    '實際周邊偏心視角',
    'actual_target_visual_angle_deg',
    fixed(eccentricity.actual_deg, 2),
    deg,
    '依測驗畫面像素尺寸換算的周邊目標刺激物偏心視角',
  ]);
  rows.push([
    '周邊偏心視角受限',
    'eccentricity_clamped',
    truth(eccentricity.clamped),
    '-',
    '設定視角與實際視角相差超過 0.005 度',
  ]);
  if (training) {
    for (const [key, [label, min, opts]] of Object.entries(TRAINING_FIELDS))
      rows.push([
        label,
        'training_' + key,
        subtest < min ? '-' : opts.find(([value]) => value === training[key])[1],
        '-',
        '訓練設定',
      ]);
    for (const block of result.blocks)
      rows.push([
        '第 ' + block.block + ' 區塊結果',
        'training_block_' + block.block,
        block.resultText,
        '-',
        block.dateTime,
      ]);
  }
  const subject = config.subjectId;
  const threshold = result.thresholdMs;
  const trials = result.trials.map((trial) => ({
    subjectId: subject,
    date_time: trial.dateTime,
    trial_id: trial.trialNumber,
    trial_rt: roundMs(trial.actualDurationMs || trial.durationMs || 0),
    trial_fps: trial.refreshHz || result.refreshHz,
    actual_duration_ms: trial.actualDurationMs,
    planned_duration_ms: trial.plannedDurationMs,
    duration_frames: trial.durationFrames,
    actual_frame_count: trial.actualFrameCount,
    dropped_frame_count: trial.droppedFrameCount,
    trial_contrast: trial.contrast,
    vehicle_size: trial.vehicleVisualAngle,
    central_vehicle: trial.centralTarget,
    peripheral_vehicle: directionName(trial.peripheralAxis, null),
    central_vehicle_click: trial.centralResponse,
    central_is_correct: trial.centralCorrect,
    peripheral_vehicle_click: directionName(trial.peripheralResponse, null),
    peripheral_is_correct: trial.peripheralCorrect,
    final_rt: threshold,
    user_reaction_time_ms: Math.round(trial.responseTimeMs),
    mouse_trajectory: trial.mouseTrajectory,
    actual_target_visual_angle: actual_angle,
    block: trial.block ?? null,
    centerMode: CENTER_MODES[trial.centerMode ?? 'identify'],
    practice: trial.practice,
  }));
  const json = {
    experiment: 'Peripheral Field Assessment & Rehabilitation',
    version: '2.0.0-clinical',
    date_time: when,
    subjectId: subject,
    subtestId: config.selectedSubtest,
    contrast: String(config.contrastPercent) + '%',
    targetVisualAngle: fixed(config.targetVisualAngleDeg, 1) + '°',
    vehicleVisualAngle: fixed(config.vehicleVisualAngleDeg, 1) + '°',
    final_rt: threshold,
    refreshHz: result.refreshHz,
    refreshMs: result.refreshMs,
    timing_invalid_repeats: result.timingInvalidRepeats,
    timing_stopped: result.timingStopped,
    trials: trials,
    blocks: result.blocks ?? [],
    actualTargetVisualAngle: actual_angle,
    eccentricityClamped: eccentricity.clamped,
  };
  return {
    prefix: date.replaceAll('-', '') + '-' + time.replaceAll(':', '') + '-Subtest' + subtest,
    raw: csv(RAW_HEADERS, rawRows),
    stats: csv(
      STAT_HEADERS,
      rows.map((row) => row.map(escape)),
    ),
    json,
  };
}
