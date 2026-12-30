// Original 24 × 24 glyphs. Key by drawer ID so reordering and extra extensions are safe.
const glyphs = [
  ['ai-config-button','参数',
    'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    'M2 6h4a3.2 3.2 0 0 1 6 0h10v2H12a3.2 3.2 0 0 1-6 0H2ZM2 16h10a3.2 3.2 0 0 1 6 0h4v2h-4a3.2 3.2 0 0 1-6 0H2Z'],
  ['sys-settings-button','连接',
    'M8 2.5v5m8-5v5M5 7.5h14v3a7 7 0 0 1-14 0ZM12 17.5v4',
    'M7 2h2v5h6V2h2v5h3v4a8 8 0 0 1-7 8v3h-2v-3a8 8 0 0 1-7-8V7h3Z'],
  ['advanced-formatting-button','格式',
    'M4 8V4h16v4M12 4v16m-4 0h8',
    'M3 4h18v5h-2l-1-2h-4v11l3 1v1H7v-1l3-1V7H6L5 9H3Z'],
  ['WI-SP-button','世界',
    'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    'M2 4q5-2 9 1v16q-4-3-9-1ZM22 4q-5-2-9 1v16q4-3 9-1Z'],
  ['user-settings-button','设置',
    'M10 2h4l.6 2.5 2 .9L19 4l2 3.5-1.8 2v4.8l1.8 2L19 20l-2.4-1.4-2 .9L14 22h-4l-.6-2.5-2-.9L5 20l-2-3.7 1.8-2V9.5L3 7.5 5 4l2.4 1.4 2-.9ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    'M10 2h4l1 3 2 1 3-1 2 4-2 2v2l2 2-2 4-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-4 2-2v-2L2 9l2-4 3 1 2-1ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0'],
  ['backgrounds-button','壁纸',
    'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 17l6-6 5 5 3-3 4 4M17 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
    'M5 3h14q3 0 3 3v12q0 3-3 3H5q-3 0-3-3V6q0-3 3-3ZM4 17l5-6 5 5 3-3 3 4v2H4ZM18 8a2 2 0 1 1-4 0 2 2 0 1 1 4 0'],
  ['extensions-settings-button','扩展',
    'M5.25 5.25h6a2.5 2.5 0 1 1 5 0h5v6a2.5 2.5 0 1 0 0 5v5h-5a2.5 2.5 0 1 0-5 0h-6v-5a2.5 2.5 0 1 1 0-5Z',
    'M2 5h6a3 3 0 1 1 6 0h5v5a3 3 0 1 1 0 6v6h-5a3 3 0 1 0-6 0H2v-6a3 3 0 1 0 0-6Z'],
  ['persona-management-button','身份',
    'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8.5 9v1m7-1v1M8 14q4 5 8 0',
    'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 8h2v3H7ZM15 8h2v3h-2ZM7 14h10q-5 8-10 0Z'],
  ['rightNavHolder','角色',
    'M17 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0M3 21q1-6 9-6t9 6',
    'M17 7a5 5 0 1 1-10 0 5 5 0 1 1 10 0M3 21q0-7 9-7t9 7Z'],
];

// Hand-drawn masks share the same ID mapping, ink and size in the toolbar and preview.
// Each vector has a rounded outline, optional solid details and an optional soft fill.
const art = {
  moon: {
    'ai-config-button': [
      'M3 21 15 9M7 17C5 9 13 3 21 2.5c-.2 3-.9 5.6-2.3 8L14 12l2.8.6C14 16 11 17.5 7 17Z',
      'M6 2Q6.5 5.5 10 6 6.5 6.5 6 10 5.5 6.5 2 6 5.5 5.5 6 2M13 20h8v1.5h-8Z'],
    'sys-settings-button': [
      'M14 14.5a4.5 4.5 0 0 0 0-6.4l-3-3a4.5 4.5 0 0 0-6.4 6.4L7 14m3-4.5a4.5 4.5 0 0 0 0 6.4l3 3a4.5 4.5 0 0 0 6.4-6.4L17 10',
      'M19 1q.4 3.6 4 4-3.6.4-4 4-.4-3.6-4-4 3.6-.4 4-4M5 15q.4 3.6 4 4-3.6.4-4 4-.4-3.6-4-4 3.6-.4 4-4'],
    'advanced-formatting-button': [
      'M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10L13 3v7h7M8 8h1M8 13h8M8 17h5'],
    'WI-SP-button': [
      'M12 8Q7 5 2 6v13q5-1 10 2 5-3 10-2V6q-3-.6-6 .4M12 8v13M5 11l3 .7M5 15l3 .7M16 12l3-1',
      'M13 .8Q13.5 4 17 4.5 13.5 5 13 8.2 12.5 5 9 4.5 12.5 4 13 .8'],
    'user-settings-button': [
      'M12 2 9.5 5 6 4.5l-.5 4L2 12l3.5 3.5.5 4 3.5-.5 2.5 3 2.5-3 3.5.5.5-4L22 12l-3.5-3.5-.5-4-3.5.5Z',
      'M12 6.7Q12.6 11 17 12 12.6 13 12 17.3 11.4 13 7 12 11.4 11 12 6.7'],
    'backgrounds-button': [
      'M3 20v-8a9 9 0 0 1 18 0v8ZM3 17l5-5 5 5 4-4 4 4',
      'M14 5.5a3.2 3.2 0 1 0 3.5 4A3.6 3.6 0 0 1 14 5.5'],
    'extensions-settings-button': [
      'M3 18 14 7l3 3L6 21Zm8-8 3 3',
      'M17.5.7q.6 4.1 4.8 4.8-4.2.7-4.8 4.8-.6-4.1-4.8-4.8Q16.9 4.8 17.5.7M7 2q.5 3 3.5 3.5Q7.5 6 7 9q-.5-3-3.5-3.5Q6.5 5 7 2M18 13q.5 3.5 4 4-3.5.5-4 4-.5-3.5-4-4 3.5-.5 4-4'],
    'persona-management-button': [
      'M20 14a9 9 0 1 1-10-11 8.2 8.2 0 0 0 10 11Z',
      'M16 2q.6 4.3 5 5-4.4.7-5 5-.6-4.3-5-5 4.4-.7 5-5M20.5 10l1 1.5-1 1.5-1-1.5Z'],
    'rightNavHolder': [
      'M4.5 21V10a7.5 7.5 0 1 1 15 0v11ZM7 20q.5-5 5-5t5 5M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0'],
  },
  puppy: {
    'ai-config-button': [
      'M3 7h4m5 0h9M3 17h9m5 0h4',
      'M9 10 5.6 6.8C3.3 4.2 6.8 1.8 9 4.2c2.2-2.4 5.7 0 3.4 2.6ZM15 20l-3.4-3.2c-2.3-2.6 1.2-5 3.4-2.6 2.2-2.4 5.7 0 3.4 2.6Z'],
    'sys-settings-button': [
      'M4 14a2.8 2.8 0 0 1 4-1L13 8a2.8 2.8 0 1 1 5-2 2.8 2.8 0 1 1-2 5l-5 5a2.8 2.8 0 1 1-5 2 2.8 2.8 0 0 1-2-4Z'],
    'advanced-formatting-button': [
      'M8 4H7q-3 0-3 3v11q0 3 3 3h10q3 0 3-3V7q0-3-3-3h-1M8 12h8M8 16h5',
      'M8 4q0-2 2-2h4q2 0 2 2v3H8Z'],
    'WI-SP-button': [
      'M12 6.2Q8 3.2 4 4.2q-2 .4-2 2v10q0 2 2 2 4-1 8 2 4-3 8-2 2 0 2-2V6.2q0-2-2-2-4-1-8 2v14M15 10.2h4m-4 4h3',
      'M7 15 4.7 12.5C3 10.5 5.5 8 7 10c1.5-2 4 .5 2.3 2.5Z'],
    'user-settings-button': [
      'M12 6C15-1 23 5 18 10c8 .6 4 10-2 7 1.5 7-9.5 7-8 0-6 3-10-6.4-2-7C1 5 9-1 12 6Z',
      'M14.4 12a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 0 1 4.8 0'],
    'backgrounds-button': [
      'M7 7 9 4h6l2 3h2q3 0 3 3v7q0 3-3 3H5q-3 0-3-3v-7q0-3 3-3Z',
      'M12 17 8.6 13.8C6.3 11.2 9.8 8.8 12 11.2c2.2-2.4 5.7 0 3.4 2.6Z'],
    'extensions-settings-button': [
      '', 'M6 15Q12 6 18 15c4 6-1 7-4 5.9q-2-.8-4 0C7 22 2 21 6 15ZM6.7 6a2.3 3.1-11 1 0 4.5-.9 2.3 3.1-11 1 0-4.5.9M12.8 5.1a2.3 3.1 11 1 0 4.5.9 2.3 3.1 11 1 0-4.5-.9M1.6 11.2a2.2 2.9-22 1 0 4.1-1.6 2.2 2.9-22 1 0-4.1 1.6M18.3 9.6a2.2 2.9 22 1 0 4.1 1.6 2.2 2.9 22 1 0-4.1-1.6'],
    'persona-management-button': [
      'M5 14q-4 2-3-3 1-8 6-6 4-2 8 0 5-2 6 6 1 5-3 3M8 5q-3 4-3 9 0 6 7 6t7-6q0-5-3-9M9 11v.7m6-.7v.7',
      'M10 14.5q0-1.2 2-1.2t2 1.2q-2 4-4 0'],
    'rightNavHolder': [
      'M3 9q0-3 3-3h12q3 0 3 3v9q0 3-3 3H6q-3 0-3-3ZM10 6V3h4v3M14 12h4m-4 4h3',
      'M11 11.5a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 1 1 4.4 0M5.5 18q0-3.5 3.3-3.5t3.3 3.5Z'],
  },
  mist: {
    'ai-config-button': [
      'M6 3v9m0 5v4M12 3v3m0 5v10m6-18v9m0 5v4',
      'M8.5 14a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M14.5 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M20.5 14a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
      'M2 6q0-4 4-4h12q4 0 4 4v12q0 4-4 4H6q-4 0-4-4Z'],
    'sys-settings-button': [
      'M5 12a10 10 0 0 1 14 0M2 8a14 14 0 0 1 20 0M8 16a6 6 0 0 1 8 0',
      'M14 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0','M2 8a14 14 0 0 1 20 0L12 20Z'],
    'advanced-formatting-button': [
      'M13 3H7Q4 3 4 6v12q0 3 3 3h10q3 0 3-3V10Z',
      'M12 3v5q0 3 3 3h5ZM7 15h10v2H7ZM7 11h3v2H7Z','M4 3h9l7 7v11H4Z'],
    'WI-SP-button': [
      'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c-5 3-5 15 0 18 5-3 5-15 0-18Z',
      '','M12 3a9 9 0 0 1 0 18C7 18 7 6 12 3Z'],
    'user-settings-button': [
      'M18.5 12a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0M12 2v1M12 21v1M2 12h1m18 0h1M5 5l.7.7m12.6 12.6.7.7M5 19l.7-.7M18.3 5.7 19 5',
      'M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0','M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0'],
    'backgrounds-button': [
      'M7 3h10q4 0 4 4v10q0 4-4 4H7q-4 0-4-4V7q0-4 4-4Z',
      'M3 16l5-5 5 5 4-4 4 4q0 5-4 5H7q-4 0-4-5ZM17 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
      'M7 3h10q4 0 4 4v10q0 4-4 4H7q-4 0-4-4V7q0-4 4-4Z'],
    'extensions-settings-button': [
      'M3 5q0-2 2-2h3q2 0 2 2v3q0 2-2 2H5q-2 0-2-2ZM3 16q0-2 2-2h3q2 0 2 2v3q0 2-2 2H5q-2 0-2-2ZM14 16q0-2 2-2h3q2 0 2 2v3q0 2-2 2h-3q-2 0-2-2ZM14 6.5h7M17.5 3v7',
      '', 'M3 3h7v7H3ZM14 14h7v7h-7Z'],
    'persona-management-button': [
      'M16.5 7A4.5 4.5 0 1 1 7.5 7a4.5 4.5 0 1 1 9 0ZM4 20q0-6 8-6t8 6q0 1-2 1H6q-2 0-2-1Z',
      'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0','M4 21q0-7 8-7t8 7Z'],
    'rightNavHolder': [
      'M12.5 9a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20q0-5 6.5-5t6.5 5Z',
      'M14 5a4 4 0 1 1 0 8q3.5-4 0-8ZM16 15q6 0 6 5h-4q0-3-2-5Z',
      'M12.5 9a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20q0-5 6.5-5t6.5 5Z'],
  },
  // Whole-pixel outlines on a 16 × 16 grid.
  pixel: {
    'ai-config-button': 'M1 4h2V2h5v2h7v2H8v2H3V6H1ZM5 4v2h1V4ZM1 10h7V8h5v2h2v2h-2v2H8v-2H1ZM10 10v2h1v-2Z',
    'sys-settings-button': 'M4 1h2v4h4V1h2v4h2v5h-2v2H9v3H7v-3H4v-2H2V5h2ZM4 7v2h2v1h4V9h2V7Z',
    'advanced-formatting-button': 'M2 2h12v4h-2V4H9v8h2v2H5v-2h2V4H4v2H2Z',
    'WI-SP-button': 'M1 3h5v1h4V3h5v10h-5v1H6v-1H1ZM3 5v6h3v1h1V6H6V5ZM9 6v6h1v-1h3V5h-3v1Z',
    'user-settings-button': 'M6 1h4v2h3v3h2v4h-2v3h-3v2H6v-2H3v-3H1V6h2V3h3ZM6 5v1H5v4h1v1h4v-1h1V6h-1V5Z',
    'backgrounds-button': 'M1 2h14v12H1ZM3 4v7h1V9h2V7h2v2h2v2h2v1h1V4ZM10 5h2v2h-2Z',
    'extensions-settings-button': 'M3 2h2v2h6V2h2v2h-1v1h2v2h1v5h-2v-3h-1v3H4v-3H3v3H1V7h1V5h2V4H3ZM5 7v2h2V7ZM9 7v2h2V7ZM4 12v2H2v-2ZM12 12h2v2h-2Z',
    'persona-management-button': 'M3 2h4v2h2V2h4v2h2v5h-2v2h-2v2H9v1H7v-1H5v-2H3v-2H1V4h2ZM4 4v1H3v2h2V5h1V4Z',
    'rightNavHolder': 'M5 1h6v2h2v7h-2v1h2v1h2v3H1v-3h2v-1h2v-1H3V3h2ZM5 6v3h6V6H9V5H7v1ZM7 11v2h2v-2Z',
  },
};

export const defaultCaption = '我写给你的如此贫乏';
// Both editors share IME handling. Never save a partially composed character.
export function bindCaption(input, save) {
  input.placeholder = defaultCaption;
  input.maxLength = 16;
  const commit = () => save(input.value.trim());
  input.addEventListener('input', event => { if (!event.isComposing) commit(); });
  input.addEventListener('compositionend', commit);
  input.addEventListener('change', () => {
    input.value = input.value.trim();
    commit();
  });
  input.parentElement.querySelector('[data-caption-reset]').onclick = () => {
    input.value = '';
    commit();
  };
}
export const styles = {
  theme:'跟随主题', line:'轻线', solid:'实心', text:'文字',
  moon:'月夜手札', puppy:'小狗日记', mist:'柔雾双调', pixel:'像素掌机',
};
export function iconOptions() {
  return Object.entries(styles).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('');
}

export function renderIconPreview(row, mode, size) {
  row.style.setProperty('--preview-size',(size || (mode==='text'?13:20))+'px');
  if (row.dataset.mode===mode) return;
  row.dataset.mode=mode;
  row.replaceChildren();
  if (mode==='theme') {
    row.textContent='沿用当前主题的图标';
    return;
  }
  for (const glyph of glyphs) {
    const item=document.createElement('span');
    if (mode==='text') item.textContent=glyph[1];
    else item.style.webkitMask=item.style.mask=mask(mode,glyph)+' center/contain no-repeat';
    row.append(item);
  }
}

function mask(mode,[id,,line,solid]) {
  const pixel = mode === 'pixel';
  const edge = pixel ? 16 : 24;
  const weight = mode === 'moon' ? 1.5 : mode === 'puppy' ? 1.85 : 1.65;
  const [outline,ink,wash] = pixel ? ['',art.pixel[id]] :
    art[mode]?.[id] ?? (mode === 'solid' ? ['',solid] : [line]);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${edge} ${edge}">`
    + (wash ? `<path fill-opacity=".3" d="${wash}"/>` : '')
    + (ink ? `<path fill-rule="evenodd" ${pixel ? 'shape-rendering="crispEdges"' : ''} d="${ink}"/>` : '')
    + (outline ? `<path fill="none" stroke="black" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round" d="${outline}"/>` : '')
    + '</svg>';
  return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
}

export function iconRules(mode) {
  if (mode==='theme') return '';
  const holder='html.moon-island-mounted #top-settings-holder';
  const icon=' > .drawer-toggle > .drawer-icon';
  const target=holder+' > :is('+glyphs.map(([id])=>'#'+id).join(',')+')'+icon;
  const text=mode==='text';
  const variables=glyphs.map(glyph=>
    holder+' > #'+glyph[0]+icon+'{--pm-glyph:'+(text ? '"'+glyph[1]+'"' : mask(mode,glyph))+';}').join('\n');
  return variables+'\n'+target+` {
    position:relative !important;
    background:none !important; mask:none !important; text-shadow:none !important; filter:none !important;
    color:var(--moon-bar-ink,var(--moon-top-icon-color,currentColor)) !important;
  }`+target+`::after { content:none !important; }
  `+target+`::before {
    display:block !important; position:static !important; flex:none !important; padding:0 !important;
    opacity:1 !important; transform:none !important; margin:0 !important; border:0 !important;
    pointer-events:none !important; box-shadow:none !important; filter:none !important;
    color:inherit !important; -webkit-text-fill-color:currentColor !important;
  `+(text ? `
    content:var(--pm-glyph) !important; width:auto !important; height:auto !important;
    white-space:nowrap !important; letter-spacing:0 !important; background:none !important; mask:none !important;
    font:500 min(var(--pm-icon-size,13px),4vw,20px)/1.2 var(--mainFontFamily,system-ui),sans-serif !important;
  ` : `
    content:"" !important; width:min(var(--pm-icon-size,20px),8vw) !important; aspect-ratio:1;
    height:min(var(--pm-icon-size,20px),8vw) !important; background:currentColor !important;
    -webkit-mask:var(--pm-glyph) center/contain no-repeat !important; mask:var(--pm-glyph) center/contain no-repeat !important;
  `)+'}';
}

const maxIconSize = mode => mode === 'text' ? 20 : 30;
export function iconSize(mode, size) {
  return Number.isInteger(size) && size >= 12 ? Math.min(size, maxIconSize(mode)) : 0;
}
export function updateSizeControl(slider, output, {icons, size}) {
  slider.max = maxIconSize(icons);
  slider.value = size || (icons === 'text' ? 13 : 20);
  output.value = size ? size + ' px' : '默认';
}
