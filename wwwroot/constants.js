export const DIRECTIONS = ['上', '右上', '右', '右下', '下', '左下', '左', '左上'];
export const ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
export const COMPASS = [7, 0, 1, 6, null, 2, 5, 4, 3];
export const AXES = [0, 1, 2, 3, 4, 5, 6, 7];
export const ANSWERS = {
  car: '汽車',
  truck: '卡車',
  present: '有',
  absent: '沒有',
  same: '相同',
  different: '不同',
};
export const CENTER_CHOICES = {
  identify: ['car', 'truck'],
  present_absent: ['present', 'absent'],
  same_different: ['same', 'different'],
};
export const FIELD_AXES = {
  上: [6, 7, 0, 1, 2],
  左: [4, 5, 6, 7, 0],
  左上: [6, 7, 0],
  左下: [4, 5, 6],
  全部: [0, 1, 2, 3, 4, 5, 6, 7],
  下: [2, 3, 4, 5, 6],
  右: [0, 1, 2, 3, 4],
  右上: [0, 1, 2],
  右下: [2, 3, 4],
};
export const COLORS = {
  白: [255, 255, 255],
  藍: [0, 0, 255],
  紅: [255, 0, 0],
  綠: [0, 255, 0],
  黃: [255, 255, 0],
  灰: [192, 192, 192],
};
export const CENTER_MODES = { present_absent: '有無', identify: '辨識', same_different: '異同' };
export const SUBTEST_NAMES = ['Processing Speed', 'Divided Attention', 'Selective Attention'];
export const SUBTEST_TITLES = [
  'Subtest 1 處理速度 (Processing Speed)',
  'Subtest 2 分散注意力 (Divided Attention)',
  'Subtest 3 選擇性注意力 (Selective Attention)',
];
export const INSTRUCTIONS = [
  '看著中央方框。刺激出現後，選出中央出現的是汽車或卡車。',
  '看著中央方框。刺激出現後，先選中央車輛，再選周邊目標出現的方向。',
  '看著中央方框。刺激出現後，在三角形干擾物中辨識中央車輛，並選出周邊目標方向。',
];
export const CANDIDATE_HZ = [
  60, 75, 90, 100, 120, 144, 165, 180, 200, 240, 280, 300, 360, 480, 500, 540,
];
export const TRAINING_FIELDS = {
  centerMode: [
    '中央目標',
    1,
    [
      ['present_absent', '有無'],
      ['identify', '辨識'],
      ['same_different', '異同'],
    ],
  ],
  blocks: [
    '區塊數',
    1,
    [
      [1, '1'],
      [2, '2'],
      [3, '3'],
      [4, '4'],
      [5, '5'],
      [6, '6'],
      [7, '7'],
      [8, '8'],
      [9, '9'],
    ],
  ],
  warmup: [
    '暖身練習',
    1,
    [
      [true, '是'],
      [false, '否'],
    ],
  ],
  ring: [
    '訓練環',
    2,
    [
      [2, '外環'],
      [1, '中環'],
      [0, '內環'],
    ],
  ],
  speed: [
    '訓練速度',
    2,
    [
      [50, '50 ms'],
      [100, '100 ms'],
      [150, '150 ms'],
      [200, '200 ms'],
      [250, '250 ms'],
      [300, '300 ms'],
      [350, '350 ms'],
      [400, '400 ms'],
      [450, '450 ms'],
    ],
  ],
  vehicle: [
    '周邊車型',
    2,
    [
      ['truck', '卡車'],
      ['car', '汽車'],
    ],
  ],
  field: [
    '限制視野',
    2,
    [
      ['上', '上'],
      ['左', '左'],
      ['左上', '左上'],
      ['左下', '左下'],
      ['全部', '全部'],
      ['下', '下'],
      ['右', '右'],
      ['右上', '右上'],
      ['右下', '右下'],
    ],
  ],
  color: [
    '車輛顏色',
    2,
    [
      ['白', '白'],
      ['藍', '藍'],
      ['紅', '紅'],
      ['綠', '綠'],
      ['黃', '黃'],
      ['灰', '灰'],
    ],
  ],
  intensity: [
    '干擾物強度',
    3,
    [
      [255, '正常'],
      [105, '暗'],
    ],
  ],
};
export const DEFAULTS = {
  trainingSettings: {
    1: {
      centerMode: 'present_absent',
      blocks: 1,
      warmup: true,
      ring: 2,
      speed: 50,
      vehicle: 'truck',
      field: '全部',
      color: '白',
      intensity: 255,
    },
    2: {
      centerMode: 'identify',
      blocks: 1,
      warmup: false,
      ring: 2,
      speed: 350,
      vehicle: 'truck',
      field: '全部',
      color: '白',
      intensity: 255,
    },
    3: {
      centerMode: 'identify',
      blocks: 1,
      warmup: false,
      ring: 2,
      speed: 350,
      vehicle: 'truck',
      field: '全部',
      color: '白',
      intensity: 255,
    },
  },
  selectedSubtest: 1,
  trainingSubtest: 1,
  selectedMode: 'formal',
  stopConditionType: 'adaptive_80',
  selectedTrialCount: 48,
  selectedAxes: [0, 1, 2, 3, 4, 5, 6, 7],
  screenWidthCm: 53.1,
  screenHeightCm: 29.9,
  viewingDistanceCm: 50,
  targetVisualAngleDeg: 15.0,
  vehicleVisualAngleDeg: 2.5,
  contrastPercent: 100,
};
export const RANGES = {
  screenWidthCm: [10, 300],
  screenHeightCm: [10, 300],
  viewingDistanceCm: [10, 300],
  targetVisualAngleDeg: [5, 35],
  vehicleVisualAngleDeg: [0.8, 5],
  contrastPercent: [5, 100],
};
export const RAW_HEADERS = [
  '受試者代號',
  '測驗日期',
  '測驗時間',
  'Subtest項目代碼',
  'Subtest項目名稱',
  '題次序號',
  '題次類型',
  '設定呈現時間 (ms)',
  '實際呈現時間 (ms)',
  '呈現影格數',
  '遺失影格數',
  '螢幕更新率 (Hz)',
  '對比度 (%)',
  '車輛大小視角 (度)',
  '周邊偏心視角 (度)',
  '中央目標種類',
  '中央作答選擇',
  '中央作答正確',
  '周邊目標方位代碼',
  '周邊目標方位名稱',
  '周邊作答選擇代碼',
  '周邊作答選擇名稱',
  '周邊作答正確',
  '本題整體判定',
  '作答反應時間 (ms)',
  '滑鼠軌跡取樣數',
  '滑鼠軌跡數據 (JSON)',
  '實際周邊偏心視角 (度)',
  '訓練區塊',
  '中央目標模式',
];
export const STAT_HEADERS = ['參數項目', '參數代碼', '設定數值', '單位', '詳細說明'];
