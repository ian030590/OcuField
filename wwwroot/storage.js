import { DEFAULTS, TRAINING_FIELDS, RANGES, AXES } from './constants.js';
export function validateConfig(data = {}) {
  const config = structuredClone(DEFAULTS);
  if (!data || typeof data !== 'object') return config;
  if ([1, 2, 3].includes(data.selectedSubtest)) config.selectedSubtest = data.selectedSubtest;
  const training = Object.hasOwn(data, 'trainingSubtest')
    ? data.trainingSubtest
    : data.selectedMode === 'training'
      ? config.selectedSubtest
      : 1;
  if ([1, 2, 3].includes(training)) config.trainingSubtest = training;
  if (['formal', 'practice', 'instruction'].includes(data.selectedMode))
    config.selectedMode = data.selectedMode;
  if (data.stopConditionType === 'fixed_trials') config.stopConditionType = data.stopConditionType;
  if (Number.isFinite(data.selectedTrialCount) && data.selectedTrialCount > 0)
    config.selectedTrialCount = data.selectedTrialCount;
  const axes = Array.isArray(data.selectedAxes)
    ? data.selectedAxes.filter((axis) => AXES.includes(axis))
    : [];
  if (axes.length) config.selectedAxes = axes;
  for (const [key, [minimum, maximum]] of Object.entries(RANGES))
    if (Number.isFinite(data[key]) && data[key] >= minimum && data[key] <= maximum)
      config[key] = data[key];
  for (const subtest of [1, 2, 3])
    for (const [key, [, , options]] of Object.entries(TRAINING_FIELDS)) {
      const value = data.trainingSettings?.[subtest]?.[key];
      if (options.some(([optionValue]) => optionValue === value))
        config.trainingSettings[subtest][key] = value;
    }
  return config;
}
export function newSubject() {
  return (
    'SUBJ_' +
    Array.from(
      crypto.getRandomValues(new Uint32Array(6)),
      (randomValue) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[randomValue % 36],
    ).join('')
  );
}
