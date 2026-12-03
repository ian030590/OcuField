import { init, showResults } from './app.js';
import { validateConfig } from './storage.js';
import { geometry } from './logic.js';

const template = document.querySelector('iframe');
if (!template.contentDocument?.querySelector('#settings')) {
  await new Promise((resolve) => template.addEventListener('load', resolve, { once: true }));
}
document.body.append(document.importNode(template.contentDocument.querySelector('main'), true));
template.remove();
let config = validateConfig({ selectedSubtest: 2, trainingSubtest: 2 });
const monitor = [1920, 1080];
window.__TAURI__ = {
  core: {
    async invoke(command, args) {
      switch (command) {
        case 'load_config':
          return config;
        case 'save_config':
          config = structuredClone(args.config);
          return;
        case 'monitor':
          return monitor;
        case 'nominal_refresh':
          return 60;
        case 'write_csvs':
        case 'write_json':
          return false;
        default:
          throw new Error('預覽模式無法開始施測');
      }
    },
  },
  window: { getCurrentWindow: () => ({ onCloseRequested: async () => {} }) },
};
await init();
const subject = document.getElementById('subject-id-input');
subject.value = 'DEMO_001';
subject.dispatchEvent(new Event('input'));
const page = new URLSearchParams(location.search).get('page');
if (page === 'rules') document.getElementById('assessment-start').click();
if (page === 'results') {
  const finished = '2026-02-03 04:05:06';
  const trials = Array.from({ length: 16 }, (_, index) => ({
    practice: false,
    trialNumber: index + 1,
    actualDurationMs: 350,
    refreshHz: 60,
    centralTarget: 'car',
    centralResponse: 'car',
    peripheralAxis: index % 8,
    peripheralResponse: (index + (index % 4 === 0 ? 1 : 0)) % 8,
    correct: index % 4 !== 0,
    responseTimeMs: 470 + index * 5,
  }));
  showResults(
    { ...config, selectedMode: 'training' },
    {
      geometry: geometry(config, monitor),
      thresholdMs: null,
      fastestMs: 350,
      refreshHz: 60,
      refreshMs: 16.67,
      timingInvalidRepeats: 0,
      timingStopped: false,
      aborted: false,
      trials,
      blocks: [{ block: 1, dateTime: finished, resultText: '16 題中答對 12 題' }],
    },
    finished,
  );
}
