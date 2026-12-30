import { iconOptions } from './icons.js?v=1.4.2';
import { worldOptions } from './world.js?v=1.4.2';
import { AMBIENT_MODES, BOLD_EMPHASIS_STYLES, QUOTE_STYLES, COLOR_TABS } from './preferences.js?v=1.4.2';

export function panelMarkup() {
  const ambientButtons = AMBIENT_MODES.map(([key, label, desc]) =>
    `<button type="button" class="mode-chip" data-ambient-mode="${key}" aria-pressed="false"><strong>${label}</strong><span>${desc}</span></button>`
  ).join('');
  const boldEmphasisButtons = BOLD_EMPHASIS_STYLES.map(([key, label]) =>
    `<button type="button" data-bold-emphasis="${key}" aria-pressed="false">${label}</button>`
  ).join('');
  const quoteOptions = QUOTE_STYLES.map(([key, label]) =>
    `<button type="button" class="quote-option" data-quote-style="${key}" aria-pressed="false"><strong>${label}</strong></button>`
  ).join('');

  return `
    <style>
      :host { color-scheme:light; --moon-panel-bg:#e6e8e1; --moon-panel-ink:#1d211d; --moon-panel-muted:#505850; --moon-panel-control:#e0e3da; --moon-panel-hover:#d5d8cf; --moon-panel-selected:#c5c9bf; --moon-panel-border:#9ba195; }
      *,*::before,*::after { box-sizing:border-box; }
      .sheet { color:var(--moon-panel-ink) !important; background:var(--moon-panel-bg) !important; border:1px solid var(--moon-panel-border);
        border-radius:14px; padding:16px 17px; font:14px/1.65 "Huiwen-mincho",serif; }
      .heading,.caption { display:flex; align-items:center; justify-content:space-between; gap:10px; }
      .toggle-row { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin:10px 0 6px; padding:8px 10px;
        border:1px solid var(--moon-panel-border); border-radius:8px; background:var(--moon-panel-control); }
      [hidden] { display:none !important; }
      .toggle-item input {flex:none;margin:0}
      .toggle-item label {cursor:pointer;flex:1}
      .toggle-item { display:flex; align-items:center; justify-content:space-between; gap:6px; font-size:13px; }
      h2 { margin:0; font:500 19px/1.4 "Huiwen-mincho",serif; }
      .setting { margin:11px 0; }
      .subheading { margin:16px 0 9px; padding-top:11px; border-top:1px solid var(--moon-panel-border); font-size:14.5px; font-weight:600; display:flex; align-items:center; justify-content:space-between; }
      label,output { color:var(--moon-panel-ink) !important; font-size:13.5px; }
      output { color:var(--moon-panel-ink) !important; font-variant-numeric:tabular-nums; font-size:13px; }
      input[type=range] { display:block; width:100%; min-width:0; height:25px; margin:0; padding:0;
        border:0; background:transparent; appearance:auto; -webkit-appearance:auto; accent-color:var(--moon-panel-ink); }
      input[type=checkbox] { width:17px; height:17px; appearance:auto; -webkit-appearance:auto; accent-color:var(--moon-panel-ink); cursor:pointer; }
      button { font:13px/1.45 "Huiwen-mincho",serif; color:var(--moon-panel-ink) !important; background:var(--moon-panel-control);
        border:1px solid var(--moon-panel-border); border-radius:7px; padding:8px 9px; min-height:34px; cursor:pointer; }
      button:focus-visible,input:focus-visible { outline:2px solid var(--moon-panel-ink); outline-offset:2px; }
      .close { background:transparent !important; border:0; padding:0 6px; min-height:28px; font-size:23px; }
      .mode-grid { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:5px; margin:8px 0 12px; }
      .mode-chip { display:flex; flex-direction:column; align-items:center; justify-content:center; padding:7px 3px; min-height:48px; gap:2px; text-align:center; }
      .mode-chip strong { font-size:12px; font-weight:600; white-space:nowrap; }
      .mode-chip span { font-size:10px; color:var(--moon-panel-muted) !important; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%; }
      .color-tabs { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:4px; margin-bottom:9px; }
      .color-tabs button { padding:6px 2px; min-height:34px; white-space:nowrap; font-size:12px; }
      .emphasis-bar { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:4px; margin:7px 0; }
      .emphasis-bar button { padding:5px 2px; min-height:30px; font-size:11.5px; white-space:nowrap; }
      .selected { background:var(--moon-panel-selected) !important; border-color:var(--moon-panel-ink) !important; color:var(--moon-panel-ink) !important; font-weight:600; }
      .single-picker { display:grid; grid-template-columns:46px minmax(0,1fr) auto; gap:7px; align-items:center; }
      .single-picker #moon-color-picker { width:45px; height:40px; min-width:0; min-height:40px; padding:0;
        border:2px solid var(--moon-panel-border); border-radius:7px; cursor:pointer; box-shadow:inset 0 0 0 3px #ffffff70; }
      [hidden] { display:none !important; }
      .compact-hsv { display:grid; gap:3px; margin-top:7px; padding:9px 10px; border:1px solid var(--moon-panel-border);
        border-radius:8px; background:var(--moon-panel-control); }
      .hsv-row { display:grid; grid-template-columns:48px minmax(0,1fr) 42px; gap:8px; align-items:center; min-height:28px; }
      .hsv-row label { font-size:12px; }
      .hsv-row output { font:12px/1.3 monospace; text-align:right; }
      .compact-hsv input[type=range] { -webkit-appearance:none; appearance:none; display:block; width:100%;
        height:7px; border:0; border-radius:999px; padding:0; margin:0; min-width:0;
        cursor:pointer; box-shadow:inset 0 0 0 1px #00000018; }
      .compact-hsv #moon-hue { background:linear-gradient(to right,red,#ff0,lime,cyan,blue,magenta,red); }
      .compact-hsv input[type=range]::-webkit-slider-thumb { -webkit-appearance:none; appearance:none;
        width:15px; height:19px; border-radius:6px; border:2px solid white; background:#6e7d78;
        box-shadow:0 0 0 1px #5557,0 1px 3px #0003; cursor:ew-resize; }
      .compact-hsv input[type=range]::-moz-range-thumb { width:13px; height:16px; border-radius:6px;
        border:2px solid white; background:#6e7d78; box-shadow:0 0 0 1px #5557; }
      .single-picker input[type=text] { width:100%; min-width:0; height:40px; padding:6px 9px; font:14.5px/1.3 monospace;
        color:var(--moon-panel-ink) !important; border:1px solid var(--moon-panel-border); border-radius:7px; background:var(--moon-panel-control); text-transform:uppercase; }
      .single-picker input.invalid { border-color:#ad5049; box-shadow:0 0 0 1px #ad5049; }
      .single-picker button { padding:6px 8px; min-width:0; font-size:12px; white-space:nowrap; }
      .wide-action { width:100%; margin-top:7px; min-height:33px; font-size:12px; }
      .quote-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:5px; }
      .quote-option { min-width:0; display:flex; flex-direction:column; align-items:center; justify-content:center;
        gap:2px; padding:7px 3px; min-height:42px; background:var(--moon-panel-control); }
      .quote-option strong { font-size:12.5px; font-weight:500; }
      .preview { margin:10px 0 8px; padding:10px 9px; background:var(--moon-panel-control); border:1px solid var(--moon-panel-border);
        border-radius:7px; text-align:center; font-size:15px; line-height:1.75; }
      .preview-title { display:block; text-align:left; font-size:11.5px; color:var(--moon-panel-muted) !important; padding-bottom:4px; }
      .preview-line { display:block; }
      #moon-bookmark-list article {padding:8px 0;border-bottom:1px solid var(--moon-panel-border);overflow-wrap:anywhere}
      #moon-bookmark-list small {display:block}
      #moon-bookmark-list button {margin:4px 6px 0 0}
      details.fold-box { margin-top:14px; border:1px solid var(--moon-panel-border); border-radius:8px; background:var(--moon-panel-control); padding:8px 11px; }
      details.fold-box summary { cursor:pointer; font-weight:600; font-size:13.5px; list-style:none; display:flex; align-items:center; justify-content:space-between; }
      details.fold-box summary::-webkit-details-marker { display:none; }
      details.fold-box summary::after { content:"▾"; font-size:12px; opacity:.75; transition:transform .2s ease; }
      details.fold-box[open] summary::after { transform:rotate(180deg); }
      .fold-body { margin-top:8px; padding-top:6px; border-top:1px dashed var(--moon-panel-border); }
      .actions { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:13px; }
      .io-actions { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:8px; }
      .status { margin-top:9px; min-height:19px; font-size:12px; color:var(--moon-panel-muted) !important; }
      .sheet button:hover:not(.close) { background:var(--moon-panel-hover); }
      @media (max-width: 420px) {
        .mode-grid { grid-template-columns:repeat(3,minmax(0,1fr)); }
      }
      .preview-title { margin-top: 12px; }
.preview { position:relative; isolation:isolate; overflow:hidden; padding:16px; margin-top:0; text-align:left; }
.preview::before { content:""; position:absolute; inset:-2px; z-index:-1; background:var(--sample-image) center / cover no-repeat; filter:var(--sample-filter); }
.preview-line { padding:5px 8px; border-radius:4px; border-image:var(--sample-shape,none) 8 fill / 10px / max(0px,calc(.5em - 5px)) max(0px,calc(min(1em,18px) - 8px)); }
@media (max-width:767px) { .preview-line { border-image-width:8px; border-image-outset:max(0px,calc(.5em - 5px)) max(0px,calc(min(.65em,10px) - 8px)); } }
.reading-tools { display:flex; flex-wrap:wrap; gap:8px 14px; align-items:center; justify-content:space-between; margin-bottom:10px; }
.reading-tools select { color:var(--moon-panel-ink); background:var(--moon-panel-control); border:1px solid var(--moon-panel-border); border-radius:6px; padding:5px; font:inherit; }
.reading-tools label { display:flex; align-items:center; gap:4px; }
.color-tabs button { position:relative; min-width:0; }
.color-tabs button::before { content:""; display:block; width:24px; height:12px; margin:0 auto 4px; border-radius:4px; background:var(--swatch); box-shadow:inset 0 0 0 1px rgb(128 128 128 / 30%); }
.color-tabs button[data-locked]::after { content:"🔒"; position:absolute; right:3px; top:1px; font-size:9px; }
.actions { grid-template-columns:repeat(3,minmax(0,1fr)); }
button:disabled { opacity:.5; cursor:default; }
@media(max-width:420px) {
.sheet { padding:12px; }
.mode-grid { grid-template-columns:repeat(5,minmax(0,1fr)); }
.mode-chip { min-height:36px; }
.mode-chip span { display:none; }
.mode-chip strong { font-size:11px; }
}

      .font-library .fold-body {display:grid;grid-template-columns:minmax(0,1fr);gap:6px}
      .font-library :is(select,input,textarea) {display:block;width:100%;min-width:0;box-sizing:border-box;font:inherit;color:var(--moon-panel-ink);background:var(--moon-panel-control);border:1px solid var(--moon-panel-border);border-radius:6px;padding:7px 9px}
      #moon-font-file[hidden]{display:none!important} #moon-font-url{resize:vertical}
      .font-actions {display:flex;gap:6px;margin-bottom:8px}
      #moon-font-apply {margin-top:4px}
      #moon-font-status {font-size:12px;color:var(--moon-panel-muted);overflow-wrap:anywhere}
      .ink-follow-row {display:flex;gap:8px;align-items:center;justify-content:space-between;margin:0 0 8px;font-size:12px;color:var(--moon-panel-muted)}
      #moon-follow-all {min-height:28px;padding:3px 8px;flex-shrink:0}
      .sheet .heading h2 {margin:0; font:600 20px/1.45 Georgia,serif;letter-spacing:.015em}
      .sheet .toggle-row {grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 18px;padding:12px}
      .toggle-item input[type=checkbox] {appearance:none;-webkit-appearance:none;width:31px;height:18px;border:0;border-radius:15px;padding:0;position:relative;background:color-mix(in srgb,var(--moon-panel-ink) 22%,transparent)}
      @supports not (color:color-mix(in srgb, black 50%, transparent)) {
        .toggle-item input[type=checkbox] {background:var(--moon-panel-border)}
      }
      .toggle-item input:checked {background:var(--moon-panel-ink)}
      .toggle-item input::after {content:"";display:block;width:12px;height:12px;position:absolute;top:3px;left:3px;border-radius:100%;background:var(--moon-panel-bg)}
      .toggle-item input:checked::after {left:16px}
      .toggle-item input:focus-visible {outline:2px solid var(--moon-panel-ink);outline-offset:2px}
      .toggle-item input:disabled {opacity:.45;cursor:default}
      .pm-note {font-size:12px;color:var(--moon-panel-muted)}
      #pm-top-tools {margin-top:12px}
      #pm-caption {min-width:0;flex:1;border:1px solid var(--moon-panel-border);border-radius:999px;padding:7px;background:var(--moon-panel-control);color:inherit;font:500 12px/1.5 "Songti SC","STSong","Noto Serif CJK SC","SimSun",serif;letter-spacing:.1em;text-align:center}
      .pm-caption-row {gap:8px}
      .pm-caption-row button {padding:4px 8px}
      #pm-caption::placeholder {color:var(--moon-panel-muted)}
      #pm-effect-note {padding:6px 0;color:var(--moon-panel-ink)}
      #pm-preview-icons {display:flex;align-items:center;justify-content:space-evenly;min-height:40px;
        background:var(--moon-panel-control);border:1px solid var(--moon-panel-border);border-radius:24px;
        font-size:12px;container-type:inline-size}
      #pm-preview-icons span {display:block;width:min(var(--preview-size),7vw);height:min(var(--preview-size),7vw);background:currentColor}
      #pm-preview-icons[data-mode=text] span {background:none;width:auto;height:auto;font-size:min(var(--preview-size),3.6vw,20px)}
      @supports (width:1cqw) {
        #pm-preview-icons span {width:min(var(--preview-size),10cqw);height:min(var(--preview-size),10cqw)}
        #pm-preview-icons[data-mode=text] span {font-size:min(var(--preview-size),5cqw,20px)}
      }
      .pm-size-box {display:flex;gap:8px;align-items:center;margin-top:8px}
      .pm-size-box input {flex:1}
      .pm-size-box output {min-width:3em;text-align:right}
      .pm-size-box button {padding:3px 7px;min-height:28px}
      @media(max-width:400px) {.sheet .toggle-row{gap:10px;padding:10px 8px}.toggle-item label{font-size:12px}}
      @media(max-width:330px) {.sheet .toggle-row{grid-template-columns:1fr}}
    </style>
    <section class="sheet">
      <header class="heading"><h2>嘎嘎透明美化</h2><button type="button" class="close" data-close aria-label="关闭">×</button></header>
      <div class="pm-note" id="pm-effect-note" role="status" hidden></div>
      <div class="preview-title" id="moon-preview-note">当前壁纸 · 聊天区预览</div>
      <div class="preview" id="moon-preview-box">
        <div class="preview-line" id="moon-body-preview">窗外落起了雨。<em id="moon-italic-preview">我放下手里的书。</em><br>
        <q id="moon-quote-preview">你听，<em id="moon-nested-preview">雨声</em>近了。</q> <strong id="moon-bold-preview">她轻声说。</strong></div>
      </div>
      <div class="toggle-row">
        <div class="toggle-item"><label for="pm-island">顶部灵动岛</label><input id="pm-island" type="checkbox" data-pm="island"></div>
        <div class="toggle-item"><label for="pm-motion">展开动画</label><input id="pm-motion" type="checkbox" data-pm="motion"></div>
        <div class="toggle-item"><label for="pm-bottom">底栏自动隐藏</label><input id="pm-bottom" type="checkbox" data-pm="bottom"></div>
        <div class="toggle-item"><label for="pm-hover">悬停唤出</label><input id="pm-hover" type="checkbox" data-pm="hover"></div>
        <div class="toggle-item"><label for="pm-strong">强力覆盖</label><input id="pm-strong" type="checkbox" data-pm="strong"></div>
        <div class="toggle-item"><label for="pm-world">世界书布局优化</label><input id="pm-world" type="checkbox" data-pm="world"></div>
        <div class="toggle-item"><label for="pm-bookmarks">消息书签</label><input id="pm-bookmarks" type="checkbox" data-pm="bookmarks"></div>
        <div class="toggle-item"><label for="moon-enabled">启用壁纸同步</label><input type="checkbox" id="moon-enabled"></div>
        <div class="toggle-item"><label for="moon-memoryOn" title="记住氛围、阅读底和装饰样式。换图时五项文字颜色自动跟图。">按壁纸记忆外观</label><input type="checkbox" id="moon-memoryOn"></div>
        <div class="toggle-item"><label for="moon-font-on">全局字体</label><input type="checkbox" id="moon-font-on" aria-controls="moon-library"></div>
        <div class="toggle-item"><label for="moon-colors-on">文字配色</label><input type="checkbox" id="moon-colors-on" aria-controls="moon-ink-tools moon-text-mode moon-ornaments"></div>
      </div>

      <div class="reading-tools"><label for="pm-world-style">世界书样式</label><select id="pm-world-style">${worldOptions}</select></div>
      <div class="pm-note">强力覆盖会清除主题底色，保留头像与插图。</div>
      <section id="pm-top-tools">
        <div class="reading-tools pm-caption-row">
          <label for="pm-caption">灵动岛文字</label><input id="pm-caption" type="text">
          <button type="button" data-caption-reset aria-label="恢复默认灵动岛文字">默认</button>
        </div>
        <div class="reading-tools"><label for="pm-icons">顶栏图标</label><select id="pm-icons">${iconOptions()}</select></div>
        <div id="pm-preview-icons" aria-hidden="true"></div>
        <div class="pm-size-box"><label for="pm-size">图标大小</label><input id="pm-size" type="range" min="12" max="30" step="1">
          <output id="pm-size-output" for="pm-size"></output><button type="button" id="pm-size-reset">默认</button></div>
      </section>
      <div class="subheading"><span>纸面氛围</span></div>
      <div class="mode-grid" role="group" aria-label="氛围预设">${ambientButtons}</div>

      <div class="subheading"><span id="moon-ink-title">文字配色与阅读底</span></div>
      <div class="reading-tools"><select id="moon-text-mode" aria-label="文字配色来源"><option value="wallpaper">文字跟随壁纸</option><option value="preset">文字跟随纸色或主题</option></select>
        <label><input id="moon-reading-paper" type="checkbox">轻阅读底</label></div>
      <div class="setting" id="moon-paper-opacity-row" hidden>
        <div class="caption"><label for="moon-paperOpacity">阅读底浓度</label><output id="value-paperOpacity" for="moon-paperOpacity"></output></div>
        <label><input type="checkbox" id="moon-auto-paper">换壁纸时自动调节浓度</label>
        <input type="range" id="moon-paperOpacity" min="0" max="100" step="1">
      </div>
      <div id="moon-ink-tools">
      <div class="ink-follow-row"><span id="moon-follow-summary"></span><button type="button" id="moon-follow-all">全部跟随壁纸</button></div>
      <nav class="color-tabs" aria-label="选择要调节的颜色">
        ${COLOR_TABS.map(([id, label]) => `<button type="button" data-color-tab="${id}" aria-pressed="false">${label}</button>`).join('')}
      </nav>
      <div class="emphasis-bar" id="moon-bold-emphasis-bar" hidden role="group" aria-label="粗体着重号样式">
        ${boldEmphasisButtons}
      </div>
      <div class="single-picker">
        <button type="button" id="moon-color-picker" aria-label="展开色调饱和度亮度调节" aria-expanded="false" title="微调当前颜色"></button>
        <input type="text" id="moon-color-hex" inputmode="text" spellcheck="false" autocomplete="off" maxlength="7" placeholder="#6589AA" aria-label="直接输入十六进制色号">
        <button type="button" id="moon-color-reset">恢复模式默认</button>
      </div>
      <div class="compact-hsv" id="moon-hsv-editor" hidden>
        <div class="hsv-row"><label for="moon-hue">色调</label><input id="moon-hue" type="range" min="0" max="360" step="1"><output id="moon-hue-value"></output></div>
        <div class="hsv-row"><label for="moon-saturation">饱和度</label><input id="moon-saturation" type="range" min="0" max="100" step="1"><output id="moon-saturation-value"></output></div>
        <div class="hsv-row"><label for="moon-value">明度</label><input id="moon-value" type="range" min="0" max="100" step="1"><output id="moon-value-value"></output></div>
      </div>
      <details class="fold-box font-library"><summary>文字配色收藏</summary>
        <div class="fold-body">
          <label for="moon-palette-name">配色名称（可选）</label>
          <input id="moon-palette-name" placeholder="留空自动命名为配色1、配色2……">
          <button type="button" id="moon-save-palette">保存当前五项配色</button>
          <label for="moon-saved-list">已保存的配色</label><select id="moon-saved-list"></select>
          <button type="button" id="moon-use-palette">应用到当前壁纸</button>
        </div>
      </details>
      </div>
      <details class="fold-box" id="moon-bookmarks"><summary>本聊天书签</summary><div class="fold-body" id="moon-bookmark-list"></div></details>
      <details class="fold-box font-library"><summary>消息题记</summary>
        <div class="fold-body">
          <label for="moon-verse-mode">诗句设置</label>
          <select id="moon-verse-mode"><option value="shared">user 和 char 共用一句</option><option value="separate">user 和 char 分别设置</option></select>
          <div id="moon-verse-common">
            <label for="moon-verse-shared">共用诗句</label>
            <textarea id="moon-verse-shared" rows="2" placeholder="留空沿用主题原句"></textarea>
          </div>
          <div id="moon-verse-roles" hidden>
            <label for="moon-verse-user">user 的诗句</label>
            <textarea id="moon-verse-user" rows="2" placeholder="留空沿用主题原句"></textarea>
            <label for="moon-verse-char">char 的诗句</label>
            <textarea id="moon-verse-char" rows="2" placeholder="留空沿用主题原句"></textarea>
          </div>
          <div id="moon-verse-status" role="status"></div>
        </div>
      </details>
      <details class="fold-box font-library" id="moon-library"><summary>全局字体库</summary>
        <div class="fold-body">
          <label for="moon-font-list">当前字体</label>
          <select id="moon-font-list"></select>
          <div class="font-actions"><button type="button" id="moon-font-rename">改名</button><button type="button" id="moon-font-remove">移除</button></div>
          <label for="moon-font-url">字体链接或导入代码</label><textarea id="moon-font-url" rows="2" placeholder="粘贴字体网址或含 @import 的代码" spellcheck="false"></textarea>
          <button type="button" id="moon-font-pick">上传本地字体文件</button><input id="moon-font-file" type="file" accept=".ttf,.otf,.woff,.woff2" hidden>
          <div id="moon-font-family-row" hidden><label for="moon-font-family">选择字体</label><select id="moon-font-family"></select></div>
          <label for="moon-font-name">显示名称（可选）</label><input id="moon-font-name" type="text" placeholder="例如：我的手写体" autocomplete="off">
          <button type="button" id="moon-font-apply">导入并应用</button>
          <div id="moon-font-status" role="status" aria-live="polite"></div>
        </div>
      </details>
      <details class="fold-box" id="moon-ornaments"><summary>引用装饰与统一字色</summary><div class="fold-body">
      <div class="quote-grid" role="group" aria-label="引用标记风格">${quoteOptions}</div>
      <div class="setting"><div class="caption"><label for="moon-markOpacity">装饰颜色强度</label><output id="value-markOpacity"></output></div>
        <input type="range" id="moon-markOpacity" min="5" max="90" step="5"></div>
      <div class="setting"><div class="caption"><label for="moon-markThickness">下划线粗细</label><output id="value-markThickness"></output></div>
        <input type="range" id="moon-markThickness" min="1" max="6" step="1"></div>

      <button type="button" class="wide-action" id="moon-color-apply-all">将当前颜色统一应用到正文、引用、斜体、粗体</button>

      </div></details>
      <details class="fold-box"><summary>壁纸、柔光与肌理</summary><div class="fold-body">        <div class="setting"><div class="caption"><label for="moon-blur">UI 面板壁纸模糊</label><output id="value-blur"></output></div>
        <input type="range" id="moon-blur" min="0" max="12" step="1"></div>
      <div class="setting"><div class="caption"><label for="moon-sceneBlur">整张壁纸模糊（含顶底栏）</label><output id="value-sceneBlur"></output></div>
        <input type="range" id="moon-sceneBlur" min="0" max="25" step="1"></div>
      <div class="setting"><div class="caption"><label for="moon-veil">纸面柔光遮罩</label><output id="value-veil"></output></div>
        <input type="range" id="moon-veil" min="0" max="45" step="1"></div>
      <div class="setting"><div class="caption"><label for="moon-match">UI 跟色程度</label><output id="value-match"></output></div>
        <input type="range" id="moon-match" min="0" max="100" step="5"></div>
      <div class="setting"><div class="caption"><label for="moon-paperGrain">宣纸/墨水屏肌理噪点</label><output id="value-paperGrain"></output></div>
        <input type="range" id="moon-paperGrain" min="0" max="35" step="1"></div>

</div></details>
      <details class="fold-box">
        <summary><span>阅读排版微调（字号 / 行距 / 墨色浓淡）</span></summary>
        <div class="fold-body">
          <div class="toggle-item"><label for="moon-typesetting-on">启用阅读排版</label><input type="checkbox" id="moon-typesetting-on" aria-controls="moon-typesetting-tools"></div>
          <div id="moon-typesetting-tools">
            <div class="setting"><div class="caption"><label for="moon-fontSize">正文缩放比例</label><output id="value-fontSize"></output></div>
              <input type="range" id="moon-fontSize" min="85" max="130" step="1"></div>
            <div class="setting"><div class="caption"><label for="moon-lineHeight">正文行高</label><output id="value-lineHeight"></output></div>
              <input type="range" id="moon-lineHeight" min="150" max="240" step="5"></div>
            <div class="setting"><div class="caption"><label for="moon-inkWeight">墨色浓淡（宋体凝练加粗）</label><output id="value-inkWeight"></output></div>
              <input type="range" id="moon-inkWeight" min="0" max="35" step="1"></div>
          </div>
        </div>
      </details>

      <details class="fold-box">
          <summary>配置备份与恢复</summary>
          <div class="fold-body">
            <div class="pm-note">包含开关、图标、调色、排版、题记和配色收藏。不会转移聊天、书签、壁纸记录或字体库。</div>
            <div class="io-actions">
              <button type="button" id="pm-export">导出配置</button>
              <button type="button" id="pm-import">导入配置</button>
            </div>
            <input id="pm-file" type="file" accept=".json,application/json" hidden>
            <div class="pm-note" id="pm-backup-status" role="status"></div>
          </div>
        </details>
        <div id="moon-status" class="status" role="status">准备同步壁纸……</div>
      <div class="io-actions">
        <button type="button" data-export>复制当前配色码</button>
        <button type="button" data-import>粘贴导入配色码</button>
      </div>
      <div class="font-library" id="moon-code-box" hidden>
        <label for="moon-code">配色码</label><textarea id="moon-code" rows="4" spellcheck="false"></textarea>
        <button type="button" id="moon-read-code" hidden>应用配色码</button>
      </div>
      <div class="actions"><button id="moon-undo" type="button">撤销上次调整</button><button type="button" data-reset>恢复全部默认</button><button type="button" data-off>关闭效果</button></div>
    </section>`;

}
