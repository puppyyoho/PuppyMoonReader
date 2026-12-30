import { DEFAULTS, COLORS, normalizePrefs, normalizeHex } from './preferences.js?v=1.4.2';
import { styles, iconSize } from './icons.js?v=1.4.2';
import { knownWorldStyle } from './world.js?v=1.4.2';

const toggles = ['world','island','motion','strong','bottom','hover','bookmarks'];
const MAX_BYTES = 2 * 1024 * 1024;
const record = v => v && typeof v === 'object' && !Array.isArray(v);
function check(valid) {
  if (!valid) throw Error('文件内容不完整或格式有误，请选择本扩展导出的配置。');
}

// Use the same allow-list on export and import. Never serialize host settings,
// chat records, wallpaper URLs, per-wallpaper keys or the font database.
export function validateBackup(input) {
  check(record(input) && input.format === 'PuppyMoonReader' && input.version === 1);
  const {flags, prefs, enabled, verse, palettes} = input;
  check(typeof enabled === 'boolean' && record(flags) && record(prefs) && record(verse) && Array.isArray(palettes));
  const settings = {};
  check(flags.worldStyle === undefined || knownWorldStyle(flags.worldStyle));
  settings.worldStyle = flags.worldStyle ?? 'paper';
  for (const key of toggles) {
    check(typeof flags[key] === 'boolean');
    settings[key] = flags[key];
  }
  check(typeof flags.icons === 'string' && Object.prototype.hasOwnProperty.call(styles,flags.icons));
  check(typeof flags.caption === 'string' && flags.caption.length <= 16);
  check(Number.isInteger(flags.size) && flags.size === iconSize(flags.icons, flags.size));
  Object.assign(settings, {icons:flags.icons, size:flags.size, caption:flags.caption.trim()});
  const appearance = normalizePrefs(prefs);
  for (const key of Object.keys(DEFAULTS)) {
    // Backups before 1.4.2 always applied saved typesetting with wallpaper sync.
    if (key === 'typesettingOn' && !Object.hasOwn(prefs,key)) continue;
    const value = prefs[key];
    if (key in COLORS && typeof value === 'string') check(!!normalizeHex(value));
    else check(appearance[key] === value);
  }
  check(['shared','separate'].includes(verse.mode));
  const lines = {mode:verse.mode};
  for (const key of ['shared','user','char']) {
    check(typeof verse[key] === 'string');
    lines[key] = verse[key];
  }
  const saved = palettes.map(item => {
    check(record(item) && typeof item.name === 'string' && record(item.colors));
    const colors = {};
    for (const key of Object.keys(COLORS)) {
      const value = item.colors[key];
      if (key === 'bodyColor' && value == null) { colors[key] = null; continue; }
      check(typeof value === 'string' && !!normalizeHex(value));
      colors[key] = normalizeHex(value);
    }
    return {name:item.name, colors};
  });
  return {format:'PuppyMoonReader',version:1,flags:settings,prefs:appearance,enabled,verse:lines,palettes:saved};
}

export function saveBackupValues(storage, values) {
  const previous = new Map();
  try {
    for (const [key,value] of Object.entries(values)) {
      const old = storage.getItem(key);
      storage.setItem(key, JSON.stringify(value));
      previous.set(key,old);
    }
  } catch {
    for (const [key,old] of [...previous].reverse()) {
      if (old === null) storage.removeItem(key);
      else storage.setItem(key,old);
    }
    throw Error('配置未保存，请检查浏览器存储空间。');
  }
}

export function bindBackup(root, snapshot, apply) {
  const button = id => root.getElementById('pm-'+id);
  const status = button('backup-status');
  const picker = button('file');
  button('export').onclick = () => {
    try {
      const data = validateBackup({format:'PuppyMoonReader', version:1, ...snapshot()});
      const blob = new Blob([JSON.stringify(data,null,2)], {type:'application/json'});
      if (blob.size > MAX_BYTES) throw Error('配置超过 2 MB，无法导出。');
      const link = document.createElement('a');
      link.download = 'PuppyMoonReader-'+new Date().toISOString().slice(0,10)+'.json';
      link.href = URL.createObjectURL(blob);
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      link.click();
      status.textContent = '配置已生成，请查看下载列表。';
    } catch (error) { status.textContent = '导出失败，'+error.message; }
  };
  button('import').onclick = () => picker.click();
  picker.onchange = async () => {
    const file = picker.files[0];
    picker.value = '';
    if (!file) return;
    try {
      if (file.size > MAX_BYTES) throw Error('配置文件不能超过 2 MB。');
      const data = validateBackup(JSON.parse(await file.text()));
      if (!root.host.isConnected) return;
      if (!window.confirm('将替换当前美化设置、题记和配色收藏（导入 '+data.palettes.length+' 组）。继续导入吗？')) {
        status.textContent = '已取消导入。';
        return;
      }
      apply(data);
      status.textContent = '已恢复设置、题记和 '+data.palettes.length+' 组配色收藏。';
    } catch (error) {
      status.textContent = error instanceof SyntaxError ? '导入失败，请选择有效的 JSON 文件。' : '导入失败，'+error.message;
    }
  };
}
