import { dropdown } from './dropdown.js';
import {
  ANSWERS,
  ARROWS,
  AXES,
  COMPASS,
  DEFAULTS,
  DIRECTIONS,
  SUBTEST_TITLES,
  TRAINING_FIELDS,
} from './constants.js';
import { directionStats, eccentricity, geometry, percent } from './logic.js';
import { newSubject, validateConfig } from './storage.js';
import { Aborted, experiment } from './experiment.js';
import { exportsFor, timestamp } from './export.js';
import { timingError } from './timing.js';
const $ = (id) => document.getElementById(id);
const invoke = (name, args) => window.__TAURI__.core.invoke(name, args);
const status = (text) => {
  $('status').textContent = text;
};
const modes = {
  instruction: '說明 (Review)',
  practice: '練習 (Practice)',
  formal: '正式測驗 (Test)',
};
let settingsConfig = validateConfig();
let subject = newSubject();
let size;
let runConfig;
let result;
let finished;
let saved = false;
let controller;
let pending;
let writes = Promise.resolve();
function page(id) {
  for (const name of ['settings', 'rules', 'run', 'results']) $(name).hidden = name !== id;
  status('');
}
function persist() {
  clearTimeout(pending);
  const config = validateConfig(settingsConfig);
  writes = writes
    .catch(() => {})
    .then(() =>
      invoke('save_config', {
        config,
      }),
    );
  return writes;
}
function changed() {
  summary();
  clearTimeout(pending);
  pending = setTimeout(() => persist().catch((error) => status('無法儲存設定。' + error)), 350);
}
function btn(label, action, cls = 'btn btn-secondary') {
  const element = document.createElement('button');
  element.textContent = label;
  element.className = cls;
  element.onclick = action;
  return element;
}
function chips(container, labels) {
  container.replaceChildren(
    ...labels.map((label) => {
      const chip = document.createElement('span');
      chip.textContent = label;
      return chip;
    }),
  );
}
function summary() {
  const subject = $('subject-id-input').value || '--';
  $('badge-subject-id').textContent = subject;
  $('assessment-chip').textContent = 'Subtest ' + settingsConfig.selectedSubtest;
  $('training-chip').textContent = 'Subtest ' + settingsConfig.trainingSubtest;
  chips($('config-summary-tags'), [
    '受試者: ' + subject,
    'Subtest ' + settingsConfig.selectedSubtest,
    '對比度 ' + settingsConfig.contrastPercent + '%',
    '視角 ' + settingsConfig.targetVisualAngleDeg.toFixed(1) + '°',
    '車輛 ' + settingsConfig.vehicleVisualAngleDeg.toFixed(1) + '°',
    settingsConfig.selectedAxes.length + '/8 方向',
    settingsConfig.stopConditionType === 'adaptive_80' ? '80%信度自適應' : '固定題數',
  ]);
}
function trainFields() {
  const subtest = settingsConfig.trainingSubtest;
  const settings = settingsConfig.trainingSettings[subtest];
  const holder = $('fields');
  holder.replaceChildren();
  for (const [key, [label, minimum, options]] of Object.entries(TRAINING_FIELDS)) {
    const field = document.createElement('div');
    field.className = 'training-field';
    const heading = document.createElement('span');
    heading.textContent = label;
    const choices = options.map(([value, label]) => ({
      value,
      label,
    }));
    field.append(
      heading,
      dropdown({
        label,
        choices,
        caption: choices.find((option) => option.value === settings[key]).label,
        selected: settings[key],
        disabled: subtest < minimum,
        choose(value) {
          settings[key] = value;
          changed();
        },
      }),
    );
    holder.append(field);
  }
}
const numeric = {
  'input-screen-w': 'screenWidthCm',
  'input-screen-h': 'screenHeightCm',
  'input-distance': 'viewingDistanceCm',
  'slider-eccentricity': 'targetVisualAngleDeg',
  'slider-vehicle-size': 'vehicleVisualAngleDeg',
  'slider-contrast': 'contrastPercent',
};
function preview() {
  const screenGeometry = geometry(settingsConfig, size);
  const angles = eccentricity(settingsConfig, screenGeometry, 2);
  $('geometry-calc-info').textContent =
    '計算像素密度：' +
    Math.round(screenGeometry.ppcm) +
    ' PPCM　｜　畫面呈現視角上限：' +
    angles.render_limit_deg.toFixed(2) +
    '°　｜　車輛渲染寬度：' +
    Math.round(screenGeometry.vehicleWidthPx) +
    ' px';
  $('geometry-warning').style.display =
    angles.clamped || screenGeometry.isOverLimit ? 'flex' : 'none';
  $('geometry-warning-text').textContent = angles.clamped
    ? '設定偏心視角為 ' +
      settingsConfig.targetVisualAngleDeg.toFixed(1) +
      '°，受畫面呈現範圍限制，實際偏心視角為 ' +
      angles.actual_deg.toFixed(2) +
      '°。建議將觀看距離縮短至 ' +
      angles.fit_distance_cm.toFixed(2) +
      ' cm 以下，或降低偏心視角設定。'
    : '超過依實體螢幕尺寸估算的上限 ' +
      screenGeometry.maxVisualAngleDeg.toFixed(2) +
      '°。請確認螢幕尺寸與觀看距離。';
  $('val-eccentricity').textContent = settingsConfig.targetVisualAngleDeg.toFixed(1) + '°';
  $('val-vehicle-size').textContent = settingsConfig.vehicleVisualAngleDeg.toFixed(1) + '°';
  $('val-contrast').textContent = $('badge-contrast').textContent =
    settingsConfig.contrastPercent + '%';
  const gray = Math.round(255 * (1 - settingsConfig.contrastPercent / 100));
  $('contrast-preview-swatch').style.background = 'rgb(' + [gray, gray, gray].join(',') + ')';
}
function axes() {
  $('badge-axes').textContent = settingsConfig.selectedAxes.length + '/8 方向啟用';
  [...$('nine-grid-compass').children].forEach((button, i) => {
    const on =
      COMPASS[i] === null
        ? settingsConfig.selectedAxes.length === 8
        : settingsConfig.selectedAxes.includes(COMPASS[i]);
    button.classList.toggle('active', on);
    button.setAttribute('aria-pressed', on);
  });
}
async function rules(training) {
  for (const id of Object.keys(numeric))
    if (!$(id).reportValidity()) {
      $(id).focus();
      return;
    }
  let saveError = '';
  try {
    await persist();
  } catch (error) {
    saveError = '無法儲存設定。' + error;
  }
  try {
    size = await invoke('monitor');
  } catch (error) {
    status(String(error));
    return;
  }
  subject = $('subject-id-input').value.trim() || newSubject();
  $('subject-id-input').value = subject;
  runConfig = {
    ...structuredClone(settingsConfig),
    subjectId: subject,
    ...(training
      ? {
          selectedMode: 'training',
          selectedSubtest: settingsConfig.trainingSubtest,
        }
      : {}),
  };
  const subtest = runConfig.selectedSubtest;
  const trainingSettings = settingsConfig.trainingSettings[subtest];
  const mode = runConfig.selectedMode;
  const angles = eccentricity(settingsConfig, geometry(settingsConfig, size), 2);
  $('rule-title').textContent = SUBTEST_TITLES[subtest - 1];
  chips($('detail'), [
    '對比度: ' + settingsConfig.contrastPercent + '%',
    '設定偏心視角: ' +
      settingsConfig.targetVisualAngleDeg.toFixed(1) +
      '°' +
      (angles.clamped ? '（實際 ' + angles.actual_deg.toFixed(2) + '°）' : ''),
    '車輛大小: ' + settingsConfig.vehicleVisualAngleDeg.toFixed(1) + '°',
  ]);
  $('explanation').textContent = {
    instruction: '觀看車輛範例與作答畫面。說明結束後會返回設定。',
    practice: '每組四題。完成後可選擇是否重複練習。',
    formal: '刺激呈現時間會依作答結果調整，直到達到所選停止條件。',
    training:
      '共 ' +
      trainingSettings.blocks +
      ' 個區塊。' +
      (subtest === 1
        ? '各區塊依作答結果調整速度。'
        : '各區塊以 ' + trainingSettings.speed + ' 毫秒呈現，每區塊十六題。'),
  }[mode];
  const centralInstruction = {
    identify: '辨識中央方框內的汽車或卡車。',
    present_absent: '回答中央方框內是否有物體。',
    same_different: '回答中央方框內的兩個物體是否相同。',
  }[training ? trainingSettings.centerMode : 'identify'];
  const steps = [centralInstruction];
  if (subtest > 1) steps.push('接著選擇周邊車輛所在的輻射線。');
  $('task').replaceChildren(
    ...steps.map((text) => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }),
  );
  page('rules');
  status(saveError);
  $('start').focus();
}
async function start() {
  if (controller) return;
  controller = new AbortController();
  result = null;
  saved = false;
  let audio;
  let error;
  try {
    audio = new AudioContext();
    await audio.resume();
    size = await invoke('monitor');
    await invoke('fullscreen', {
      enabled: true,
    });
    page('run');
    const deadline = performance.now() + 3000;
    while (
      (Math.round(innerWidth * devicePixelRatio) !== size[0] ||
        Math.round(innerHeight * devicePixelRatio) !== size[1]) &&
      performance.now() < deadline
    )
      await new Promise(requestAnimationFrame);
    window.addEventListener('blur', () => controller?.abort(), {
      signal: controller.signal,
    });
    result = await experiment(
      $('run'),
      size,
      runConfig,
      controller.signal,
      audio,
      await invoke('nominal_refresh'),
      () => invoke('center_pointer'),
    );
  } catch (error) {
    if (!(error instanceof Aborted)) error = String(error);
  } finally {
    controller.abort();
    controller = null;
    await audio?.close();
    await invoke('fullscreen', {
      enabled: false,
    });
  }
  if (!result) {
    page('settings');
    if (error) status(error);
    return;
  }
  finished = timestamp();
  showResults(runConfig, result, finished);
  if (result.trials.length) await save(false, false);
}
async function save(json, pick) {
  try {
    const data = exportsFor(runConfig, result, pick ? timestamp() : finished);
    const ok = json
      ? await invoke('write_json', {
          day: new Date().toISOString().slice(0, 10),
          content: JSON.stringify(data.json, null, 2),
        })
      : await invoke('write_csvs', {
          prefix: data.prefix,
          raw: data.raw,
          stats: data.stats,
          pick,
        });
    if (ok) {
      saved = true;
      status(json ? '已儲存 JSON' : '已儲存 CSV');
    }
  } catch (error) {
    status('無法儲存。' + error);
  }
}
export function showResults(reportConfig, report, reportTime) {
  page('results');
  const root = $('results');
  runConfig = reportConfig;
  result = report;
  finished = reportTime;
  const formal = report.trials.filter((trial) => !trial.practice);
  const correct = formal.filter((trial) => trial.correct).length;
  const ms = (milliseconds) => (milliseconds == null ? '--' : milliseconds + ' ms');
  const angles = eccentricity(reportConfig, report.geometry);
  const cards = [
    ['處理速度反應門檻 (final_rt)', ms(report.thresholdMs)],
    ['最快正確呈現時間', ms(report.fastestMs)],
    [
      '整體正確率',
      percent(correct, formal.length) + '%　' + correct + ' / ' + formal.length + ' 題',
    ],
    ['螢幕標稱更新率', report.refreshHz + ' Hz (' + report.refreshMs + ' ms)'],
    ['對比度', reportConfig.contrastPercent + '%'],
  ];
  const card = ([label, value], index) => `
    <div class="results-summary-card ${index === 0 ? 'highlight' : ''}">
      <span class="results-summary-label">${label}</span>
      <strong class="results-summary-value">${value}</strong>
    </div>`;
  const rows = report.trials.map((trial) => [
    trial.trialNumber,
    ms(trial.actualDurationMs),
    trial.refreshHz + ' Hz',
    ANSWERS[trial.centralTarget],
    DIRECTIONS[trial.peripheralAxis] ?? '無',
    ANSWERS[trial.centralResponse],
    DIRECTIONS[trial.peripheralResponse] ?? '無',
    ms(Math.round(trial.responseTimeMs)),
    trial.correct ? '成功' : '失敗',
  ]);
  const dashboard = directionStats(formal).map(
    ([axis, name, count, , accuracy, responseTime, duration]) => {
      const grade =
        accuracy === null ? 'none' : accuracy >= 80 ? 'good' : accuracy >= 50 ? 'mid' : 'poor';
      const badge =
        accuracy === null
          ? '無測試'
          : accuracy +
            '% ' +
            {
              good: '優秀',
              mid: '中等',
              poor: '偏弱',
            }[grade];
      return `<div class="compass-card">
      <div class="compass-card-header"><span class="compass-card-dir">${ARROWS[axis]}　${name}</span>
        <span class="compass-card-tag tag-${grade}">${badge}</span></div>
      <div class="compass-card-stats"><span>呈現次數：<strong>${count} 次</strong></span>
        <span>平均作答反應：<strong>${ms(responseTime || null)}</strong></span>
        <span>刺激呈現時間：<strong>${ms(duration || null)}</strong></span></div></div>`;
    },
  );
  const blockCards = report.blocks.map((block) =>
    card(['第 ' + block.block + ' 區塊　' + block.dateTime, block.resultText]),
  );
  const headers = [
    '題次',
    '刺激呈現時間',
    '更新率 (FPS)',
    '中央目標',
    '周邊方位',
    '中央回答',
    '周邊回答',
    '作答反應',
    '判定',
  ];
  const body = rows.map(
    (row) => '<tr>' + row.map((value) => '<td>' + value + '</td>').join('') + '</tr>',
  );
  const blockSection =
    reportConfig.selectedMode === 'training'
      ? '<h2>訓練區塊結果</h2><div class="results-summary">' +
        (blockCards.join('') || '沒有完成的區塊。') +
        '</div>'
      : '';
  const timingStatus = report.timingStopped ? timingError : report.aborted ? '已中止' : '';
  root.innerHTML = `<section class="ufov-results" aria-labelledby="ufov-results-title">
    <header class="results-header"><div><p class="eyebrow">Clinical Assessment Report</p>
      <h1 class="section-title" id="ufov-results-title">測驗結果與空間分析</h1></div>
      <span>測試時間：${finished}</span></header>
    <div class="results-summary">${cards.map(card).join('')}</div>
    <div class="results-note-banner">
      設定偏心視角 <strong>${reportConfig.targetVisualAngleDeg.toFixed(1)}°</strong>
      實際偏心視角 <strong>${angles.actual_deg.toFixed(2)}°</strong>
      ${angles.clamped ? '（受畫面呈現範圍限制）' : ''}
      <br>${timingStatus} 因時序異常作廢的呈現次數：${report.timingInvalidRepeats}</div>
    ${blockSection}
    <section class="spatial-dashboard"><div class="spatial-dashboard-title">
      <h2>8 方向空間搜尋表現分析 (Spatial Search Dashboard)</h2></div>
      <div class="spatial-grid-compass">${dashboard.join('')}</div></section>
    <div class="ufov-table-wrap"><table class="results-table"><thead><tr>
      ${headers.map((label) => '<th>' + label + '</th>').join('')}</tr></thead>
      <tbody>${body.join('')}</tbody></table></div>
    <footer class="ufov-result-actions"></footer></section>`;
  root.querySelector('footer').append(
    btn('下載 CSV 臨床數據', () => save(false, true)),
    btn('下載 JSON (含軌跡)', () => save(true, true)),
    btn('返回設定', restart),
  );
}
const canLeave = () =>
  !result?.trials.length || saved || confirm('測驗結果尚未儲存。要離開結果畫面嗎？');
export async function init() {
  size = await invoke('monitor');
  try {
    settingsConfig = validateConfig(await invoke('load_config'));
  } catch (error) {
    status('無法讀取設定。' + error);
  }
  $('subject-id-input').value = subject;
  summary();
  $('subject-id-input').oninput = summary;
  $('subject-id-refresh-btn').onclick = () => {
    $('subject-id-input').value = newSubject();
    summary();
  };
  const subtests = SUBTEST_TITLES.map((label, index) => ({
    label,
    value: index + 1,
  }));
  $('assessment').append(
    dropdown({
      label: '評估',
      caption:
        SUBTEST_TITLES[settingsConfig.selectedSubtest - 1] +
        ' · ' +
        modes[settingsConfig.selectedMode],
      selected: settingsConfig.selectedSubtest + '-' + settingsConfig.selectedMode,
      choices: subtests.map((subtest) => ({
        label: subtest.label,
        children: Object.entries(modes).map(([mode, label]) => ({
          value: subtest.value + '-' + mode,
          label,
          caption: subtest.label + ' · ' + label,
        })),
      })),
      choose(value) {
        const [subtest, mode] = value.split('-');
        settingsConfig.selectedSubtest = Number(subtest);
        settingsConfig.selectedMode = mode;
        changed();
      },
    }),
  );
  $('training').append(
    dropdown({
      label: '訓練',
      choices: subtests,
      caption: SUBTEST_TITLES[settingsConfig.trainingSubtest - 1],
      selected: settingsConfig.trainingSubtest,
      choose(value) {
        settingsConfig.trainingSubtest = value;
        trainFields();
        changed();
      },
    }),
  );
  for (const [value, caption] of [
    ['adaptive_80', '信度 80% 門檻 (推薦)'],
    ['fixed_trials', '固定題數 (' + settingsConfig.selectedTrialCount + '題)'],
  ]) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'stop';
    input.checked = settingsConfig.stopConditionType === value;
    label.className = 'training-option' + (input.checked ? ' active' : '');
    input.onchange = () => {
      settingsConfig.stopConditionType = value;
      for (const card of $('stops').querySelectorAll('label'))
        card.classList.toggle('active', card.querySelector('input').checked);
      changed();
    };
    label.append(input, caption);
    $('stops').append(label);
  }
  trainFields();
  $('reset').onclick = () => {
    settingsConfig.trainingSettings[settingsConfig.trainingSubtest] = structuredClone(
      DEFAULTS.trainingSettings[settingsConfig.trainingSubtest],
    );
    trainFields();
    changed();
  };
  for (const [id, setting] of Object.entries(numeric)) {
    const element = $(id);
    element.value = settingsConfig[setting];
    element.oninput = () => {
      if (element.value && element.validity.valid) {
        settingsConfig[setting] = Number(element.value);
        preview();
        changed();
      }
    };
  }
  preview();
  for (const axis of COMPASS) {
    const button = btn(
      '',
      () => {
        if (axis === null)
          settingsConfig.selectedAxes =
            settingsConfig.selectedAxes.length === 8 ? [0, 2, 4, 6] : [...AXES];
        else if (!settingsConfig.selectedAxes.includes(axis))
          settingsConfig.selectedAxes = [...settingsConfig.selectedAxes, axis].sort();
        else if (settingsConfig.selectedAxes.some((axisValue) => axisValue !== axis))
          settingsConfig.selectedAxes = settingsConfig.selectedAxes.filter(
            (axisValue) => axisValue !== axis,
          );
        axes();
        changed();
      },
      'direction-btn',
    );
    button.innerHTML =
      '<span class="direction-btn-arrow">' +
      (ARROWS[axis] ?? 'ALL') +
      '</span><span class="direction-btn-label">' +
      (DIRECTIONS[axis] ?? '全選') +
      '</span>';
    $('nine-grid-compass').append(button);
  }
  axes();
  $('assessment-start').onclick = () => rules(false);
  $('training-start').onclick = () => rules(true);
  $('back').onclick = () => page('settings');
  $('start').onclick = start;
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (controller) controller.abort();
      else if (!$('rules').hidden) page('settings');
    }
  });
  await window.__TAURI__.window.getCurrentWindow().onCloseRequested(async (event) => {
    if (controller) {
      event.preventDefault();
      controller.abort();
    } else if (!canLeave()) event.preventDefault();
    else if (!$('settings').hidden) await persist();
  });
}
function restart() {
  if (canLeave()) {
    result = null;
    page('settings');
  }
}
