export const DEFAULTS = Object.freeze({
  blur: 0,
  veil: 5,
  match: 85,
  sceneBlur: 0,
  mode: 'auto', // auto | dark | xuan | zhu | yan
  memoryOn: true,
  fontOn: true, colorsOn: true, typesettingOn: true,
  textMode: 'wallpaper',
  readingPaper: false,
  paperOpacity: 55,
  autoPaper: true,
  bodyColor: null,
  quoteColor: null,
  italicColor: null,
  boldColor: null,
  markColor: null,
  boldEmphasis: 'none', // none | dot | circle | triangle | underline
  quoteStyle: 'none',
  markOpacity: 40,
  markThickness: 2,
  paperGrain: 0,
  fontSize: 100,
  lineHeight: 190,
  inkWeight: 0
});

export const COLORS = Object.freeze({
  bodyColor: '#505050',
  quoteColor: '#6589AA',
  italicColor: '#505050',
  boldColor: '#2B2B2B',
  markColor: '#6589AA'
});

export const COLOR_TABS = Object.freeze([
  ['bodyColor', '正文'],
  ['quoteColor', '引用'],
  ['italicColor', '斜体'],
  ['boldColor', '粗体'],
  ['markColor', '引用装饰']
]);

export const BOLD_EMPHASIS_STYLES = Object.freeze([
  ['none', '无着重号'],
  ['dot', '圆点 ·'],
  ['circle', '空心圈 ◦'],
  ['sesame', '芝麻点 丶'],
  ['underline', '细底线']
]);

export const AMBIENT_MODES = Object.freeze([
  ['auto', '自动跟图', '跟随壁纸原色'],
  ['dark', '深夜墨纸', '护眼暗色跟图'],
  ['xuan', '古籍宣纸', '温润暖黄书页'],
  ['zhu', '江南竹青', '清冷竹叶微青'],
  ['yan', '暮云烟粉', '柔和灰粉藕荷']
]);

export const PRESET_THEMES = Object.freeze({
  xuan: {
    base: [232, 224, 206],
    veil: 12,
    bodyColor: '#3B342A', quoteColor: '#7A5238',
    italicColor: '#5C5040',
    boldColor: '#261F16',
    markColor: '#8C5A3C'
  },
  zhu: {
    base: [212, 221, 214],
    veil: 10,
    bodyColor: '#283630', quoteColor: '#486E62',
    italicColor: '#3E524B',
    boldColor: '#17241F',
    markColor: '#527A6D'
  },
  yan: {
    base: [228, 218, 220],
    veil: 10,
    bodyColor: '#3B2E32', quoteColor: '#7D5260',
    italicColor: '#59454B',
    boldColor: '#261A1E',
    markColor: '#8A5A6A'
  }
});

export const QUOTE_STYLES = Object.freeze([
  ['none', '无装饰', '朴素文字'],
  ['solid', '细实线', '文字下划线'],
  ['dashed', '虚线', '点划有序'],
  ['dotted', '点线', '细密点缀'],
  ['wavy', '波浪线', '轻柔波浪'],
  ['double', '双线', '两道细线'],
  ['marker', '荧光底线', '纸页划痕'],
  ['highlight', '整字荧光', '整段标记'],
  ['frame', '轻框线', '书页圈注']
]);

export function normalizeHex(text) {
  const raw = String(text || '').trim().replace(/^#/, '');
  if (/^[a-f\d]{3}$/i.test(raw)) return '#' + [...raw].map(c => c + c).join('').toUpperCase();
  if (/^[a-f\d]{6}$/i.test(raw)) return '#' + raw.toUpperCase();
  return null;
}

const clamp = (v,min,max) => Math.min(max, Math.max(min, Number(v) || 0));

function readTextOptions(value,prefs) {
  const legacy = !['wallpaper','preset'].includes(value.textMode);
  prefs.textMode = legacy ? (value.mode && value.mode !== 'auto' ? 'preset' : 'wallpaper') : value.textMode;
  prefs.readingPaper = value.readingPaper === true;
  prefs.paperOpacity = Number.isFinite(value.paperOpacity)
    ? clamp(Math.round(value.paperOpacity), 0, 100) : DEFAULTS.paperOpacity;
  for (const key of Object.keys(COLORS)) {
    const hex = typeof value[key] === 'string' ? normalizeHex(value[key]) : null;
    prefs[key] = legacy && hex === PRESET_THEMES[value.mode]?.[key] ? null : hex;
  }
}


export function normalizePrefs(stored = {}) {
    const prefs = {};
    prefs.blur = clamp(stored.blur ?? DEFAULTS.blur, 0, 12);
    prefs.veil = clamp(stored.veil ?? DEFAULTS.veil, 0, 45);
    prefs.match = clamp(stored.match ?? DEFAULTS.match, 0, 100);
    prefs.sceneBlur = clamp(stored.sceneBlur ?? DEFAULTS.sceneBlur, 0, 25);
    prefs.mode = AMBIENT_MODES.some(([id]) => id === stored.mode) ? stored.mode : DEFAULTS.mode;
    prefs.memoryOn = stored.memoryOn !== false;
    prefs.fontOn = stored.fontOn !== false;
    prefs.colorsOn = stored.colorsOn !== false;
    prefs.typesettingOn = stored.typesettingOn !== false;
    prefs.autoPaper = stored.autoPaper !== false;
    readTextOptions(stored,prefs);
    prefs.boldEmphasis = BOLD_EMPHASIS_STYLES.some(([id]) => id === stored.boldEmphasis) ? stored.boldEmphasis : DEFAULTS.boldEmphasis;
    prefs.quoteStyle = QUOTE_STYLES.some(([id]) => id === stored.quoteStyle) ? stored.quoteStyle : DEFAULTS.quoteStyle;
    prefs.markOpacity = clamp(stored.markOpacity ?? DEFAULTS.markOpacity, 5, 90);
    prefs.markThickness = clamp(stored.markThickness ?? DEFAULTS.markThickness, 1, 6);
    prefs.paperGrain = clamp(stored.paperGrain ?? DEFAULTS.paperGrain, 0, 35);
    prefs.fontSize = clamp(stored.fontSize ?? DEFAULTS.fontSize, 85, 130);
    prefs.lineHeight = clamp(stored.lineHeight ?? DEFAULTS.lineHeight, 150, 240);
    prefs.inkWeight = clamp(stored.inkWeight ?? DEFAULTS.inkWeight, 0, 35);
    return prefs;
}
