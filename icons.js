// Original 24 × 24 glyphs. Key by drawer ID so reordering and extra extensions are safe.
const glyphs = [
  ['ai-config-button','参数',
    'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    'M2 6h4a3.2 3.2 0 0 1 6 0h10v2H12a3.2 3.2 0 0 1-6 0H2ZM2 16h10a3.2 3.2 0 0 1 6 0h4v2h-4a3.2 3.2 0 0 1-6 0H2Z'],
  ['sys-settings-button','连接',
    'M8 3v5m8-5v5M5 8h14v3a7 7 0 0 1-14 0ZM12 18v4',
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
    'M4 4h6a2.5 2.5 0 1 1 5 0h5v6a2.5 2.5 0 1 0 0 5v5h-5a2.5 2.5 0 1 0-5 0H4v-5a2.5 2.5 0 1 1 0-5Z',
    'M3 4h6a3 3 0 1 1 6 0h5v5a3 3 0 1 1 0 6v6h-5a3 3 0 1 0-6 0H3v-6a3 3 0 1 0 0-6Z'],
  ['persona-management-button','身份',
    'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8.5 9v1m7-1v1M8 14q4 5 8 0',
    'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 8h2v3H7ZM15 8h2v3h-2ZM7 14h10q-5 8-10 0Z'],
  ['rightNavHolder','角色',
    'M17 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0M3 21q1-6 9-6t9 6',
    'M17 7a5 5 0 1 1-10 0 5 5 0 1 1 10 0M3 21q0-7 9-7t9 7Z'],
];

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
export const styles = {theme:'跟随主题', line:'轻线', solid:'实心', text:'文字'};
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
  for (const [,name,line,solid] of glyphs) {
    const item=document.createElement('span');
    if (mode==='text') item.textContent=name;
    else item.style.webkitMask=item.style.mask=mask(mode==='solid'?solid:line,mode==='solid')+' center/contain no-repeat';
    row.append(item);
  }
}

function mask(path,solid) {
  const paint=solid ? 'fill="black" fill-rule="evenodd"' : 'fill="none" stroke="black" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path '+paint+' d="'+path+'"/></svg>';
  return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
}

export function iconRules(mode) {
  if (mode==='theme') return '';
  const holder='html.moon-island-mounted #top-settings-holder';
  const icon=' > .drawer-toggle > .drawer-icon';
  const target=holder+' > :is('+glyphs.map(([id])=>'#'+id).join(',')+')'+icon;
  const text=mode==='text';
  const variables=glyphs.map(([id,name,line,solid])=>
    holder+' > #'+id+icon+'{--pm-glyph:'+(text ? '"'+name+'"' : mask(mode==='solid'?solid:line,mode==='solid'))+';}').join('\n');
  return variables+'\n'+target+` {
    position:relative !important; display:flex !important; align-items:center !important; justify-content:center !important;
    width:100% !important; min-width:0 !important; padding:0 !important; margin:0 !important;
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
  `)+'}'+target+'.openIcon::before {transform: translateY(-1px) !important;}';
}
