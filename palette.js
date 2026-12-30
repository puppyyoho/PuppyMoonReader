import { createFontLibrary, createTypography } from './fonts.js?v=1.4.2';
import { createBookmarks } from './bookmarks.js?v=1.4.2';
import { panelMarkup } from './panel.js?v=1.4.2';
import { bindBackup, saveBackupValues } from './backup.js?v=1.4.2';
import { DEFAULTS, COLORS, COLOR_TABS, BOLD_EMPHASIS_STYLES, AMBIENT_MODES, PRESET_THEMES, QUOTE_STYLES, normalizeHex, normalizePrefs } from './preferences.js?v=1.4.2';
import { bindCaption, updateSizeControl, renderIconPreview } from './icons.js?v=1.4.2';
import { canMix, layered, priorityCSS, getHostContext } from './compat.js?v=1.4.2';

export function createPalette(flags, change) {
  const MENU_ID = 'moon-wallpaper-wand-entry-v13';
  const KEY = 'moon-paper-reading-v4';
  const PALETTES_KEY = 'moon-paper-saved-inks-v1';
  const LEGACY_KEY = 'moon-paper-sync-v6-params';
  const SINGLETON = '__moonPaperSyncV13';
  const DIALOG_ID = 'moon-paper-sync-v13-dialog';
  const EFFECT_STYLE_ID = 'moon-v13-scene-text-and-quotes';

  const GRAIN_SVG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E")`;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, Number(v) || 0));
  const mix = (a, b, p) => a.map((v, i) => Math.round(v * (1 - p) + b[i] * p));
  const cssRGB = a => `rgb(${a.map(v => Math.round(v)).join(' ')})`;

  let host = null, doc = null, dialog = null, shadow = null;
  let watcher = null, timer = null, blurTimer = null, generation = 0;
  let watchedNodes = [], visibleLayer = null, chatMessage = null;
  let lastWallpaper = '', lastWidth = 0;
  const mobile = window.matchMedia('(pointer: coarse), (max-width: 767px)');
  let enabled = false, disposed = false, source = '';
  let savedEnabled = true;
  let prefs = { ...DEFAULTS }, sampled = [208, 209, 202], canSample = false;
  let wallpaperMemories = {};
  let cachedImage = null, cachedUrl = '', currentBlobUrl = '';
  let activeColorTab = 'bodyColor';
  let pickerHSV = { h: 0, s: 0, v: 100 };
  let panelPalette = null;
  const themeDefaults = {};
  const sceneCache = new Map();
  let scene = null, generatedInks = {}, paperWash = 'transparent';
  let undoState = '', lastSaved = '', resizeTimer = null, statusText = '';
  let blurGeneration = 0;
  let inkScene, inkMode, inkPaper, previewImage;

  function revokeBlurUrl() {
    if (currentBlobUrl && host?.URL) {
      try { host.URL.revokeObjectURL(currentBlobUrl); } catch (_) {}
      currentBlobUrl = '';
    }
  }

  function makePanelPalette(menu, wallpaper) {
    const bg = mix(menu, wallpaper, .12);
    const ink = uiInk(bg);
    const lightBackground = luminance(ink) < luminance(bg);
    // Keep the selected chip distinguishable without washing out its small caption.
    let amount = lightBackground ? .15 : .22;
    while (amount > 0 && contrast(luminance(ink), luminance(mix(bg,ink,amount))) < 5.5) {
      amount = Math.max(0,amount-.02);
    }
    const control = mix(bg, ink, amount*.38);
    const controlHover = mix(bg, ink, amount*.75);
    const selected = mix(bg, ink, amount);
    const subtleInk = softenInk(ink, selected, .18, 4.5);
    const border = mix(bg, ink, lightBackground ? .28 : .32);
    return { bg, ink, subtleInk, control, controlHover, selected, border };
  }

  function applyPanelPalette() {
    if (!shadow || !panelPalette) return;
    const style = shadow.host.style;
    const map = {
      '--moon-panel-bg': panelPalette.bg,
      '--moon-panel-ink': panelPalette.ink,
      '--moon-panel-muted': panelPalette.subtleInk,
      '--moon-panel-control': panelPalette.control,
      '--moon-panel-hover': panelPalette.controlHover,
      '--moon-panel-selected': panelPalette.selected,
      '--moon-panel-border': panelPalette.border
    };
    for (const [name, rgb] of Object.entries(map)) style.setProperty(name, cssRGB(rgb));
  }

  function normalizeWallpaperKey(url) {
    if (!url) return '';
    const clean = String(url).split('?')[0].split('#')[0];
    return clean.length > 140 ? clean.slice(-140) : clean;
  }

  let manualPaper = false, pendingPaper = false;

  function snapshotCurrentWallpaperMemory() {
    if (!prefs.memoryOn || !source) return;
    const key = normalizeWallpaperKey(source);
    if (!key) return;
    wallpaperMemories[key] = {
      mode: prefs.mode,
      readingPaper: prefs.readingPaper,
      paperOpacity: prefs.paperOpacity,
      manualPaper,
      veil: prefs.veil,
      boldEmphasis: prefs.boldEmphasis,
      quoteStyle: prefs.quoteStyle,
      markOpacity: prefs.markOpacity,
      markThickness: prefs.markThickness
    };
    const keys = Object.keys(wallpaperMemories);
    if (keys.length > 35) delete wallpaperMemories[keys[0]];
  }

  function restoreWallpaperMemoryIfAvailable(url) {
    if (!prefs.memoryOn || !url) return false;
    const key = normalizeWallpaperKey(url);
    const mem = wallpaperMemories[key];
    if (!mem) return false;
    if (AMBIENT_MODES.some(([id]) => id === mem.mode)) prefs.mode = mem.mode;
    if (typeof mem.veil === 'number') prefs.veil = clamp(mem.veil, 0, 45);
    prefs.readingPaper = mem.readingPaper === true;
    prefs.paperOpacity = clamp(mem.paperOpacity ?? DEFAULTS.paperOpacity, 0, 100);
    if (BOLD_EMPHASIS_STYLES.some(([id]) => id === mem.boldEmphasis)) prefs.boldEmphasis = mem.boldEmphasis;
    if (QUOTE_STYLES.some(([id]) => id === mem.quoteStyle)) prefs.quoteStyle = mem.quoteStyle;
    if (typeof mem.markOpacity === 'number') prefs.markOpacity = clamp(mem.markOpacity, 5, 90);
    if (typeof mem.markThickness === 'number') prefs.markThickness = clamp(mem.markThickness, 1, 6);
    return true;
  }

  function applyStoredPrefs(stored) { prefs = normalizePrefs(stored); }

  function loadPrefs() {
    try {
      const stored = JSON.parse(host.localStorage.getItem(KEY) || host.localStorage.getItem(LEGACY_KEY) || '{}');
      applyStoredPrefs(stored);
      wallpaperMemories = (stored.wallpaperMemories && typeof stored.wallpaperMemories === 'object') ? stored.wallpaperMemories : {};
      savedEnabled = stored.enabled !== false;
      lastWallpaper = typeof stored.lastWallpaper === 'string' ? stored.lastWallpaper : '';
    } catch (_) {
      prefs = { ...DEFAULTS };
      wallpaperMemories = {};
      savedEnabled = true;
    }
  }

  function savePrefs() {
    try {
      const current = JSON.stringify(prefs);
      if (lastSaved && current !== lastSaved) undoState = lastSaved;
      lastSaved = current;
      const undo = shadow?.getElementById('moon-undo');
      if (undo) undo.disabled = !undoState;
      snapshotCurrentWallpaperMemory();
      host.localStorage.setItem(KEY, JSON.stringify({
        ...prefs,
        wallpaperMemories,
        lastWallpaper,
        enabled: savedEnabled
      }));
    } catch (_) { /* 存储不可用时不影响显示 */ }
  }

  function parseUrl(value) {
    const m = /url\(\s*(?:"([^"]+)"|'([^']+)'|([^)]*))\s*\)/i.exec(value || '');
    return (m?.[1] || m?.[2] || m?.[3] || '').trim();
  }

  // A theme can hide the wallpaper selected by SillyTavern behind an important gradient.
  // Mirror only explicit inline URLs. Never feed the computed override back into detection.
  let wallpaperStyle = null;
  const oledActive = () => doc.documentElement.classList.contains('tt-oled-background');
  function syncWallpaperSource() {
    const rules=[];
    if (enabled && flags.strong && !oledActive()) {
      for (const id of ['bg_custom','bg2','bg1']) {
        const layer=doc.getElementById(id);
        const url=parseUrl(layer?.style.backgroundImage);
        if (!url) continue;
        rules.push('#'+id+'{background-image:'+cssUrl(url)+' !important}');
      }
    }
    if (!rules.length) { wallpaperStyle?.remove(); wallpaperStyle=null; return; }
    const css=priorityCSS(rules.join('\n'));
    if (!wallpaperStyle) {
      wallpaperStyle=doc.createElement('style');
      wallpaperStyle.id='puppymoon-wallpaper-source';
      doc.head.append(wallpaperStyle);
    }
    if (wallpaperStyle.textContent!==css) wallpaperStyle.textContent=css;
  }
  function wallpaperElement() {
    if (oledActive()) return null;
    for (const id of ['bg_custom', 'bg2', 'bg1']) {
      const target = doc?.getElementById(id);
      if (!target) continue;
      const style = host.getComputedStyle(target);
      if (style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0' && parseUrl(style.backgroundImage)) return target;
    }
    return null;
  }
  function readWallpaper(node = wallpaperElement()) {
    if (!node) return '';
    // While the host transitions, computed style can still be the old image.
    // In strong mode use the same source we mirror in syncWallpaperSource.
    const inline = enabled && flags.strong && parseUrl(node.style.backgroundImage);
    if (inline) {
      try { return new URL(inline, doc.baseURI).href; } catch { /* fall back to the resolved CSS */ }
    }
    return parseUrl(host.getComputedStyle(node).backgroundImage);
  }

  function cssUrl(value) {
    return `url(${JSON.stringify(value)})`;
  }

  function status(message) {
    statusText = message;
    const node = shadow?.getElementById('moon-status');
    if (node) node.textContent = message;
  }

  const luminance = rgb => rgb.reduce((sum, value, i) => {
    const channel = value / 255;
    return sum + [.2126, .7152, .0722][i] *
      (channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4);
  }, 0);
  const toHex = rgb => '#' + rgb.map(c => Math.round(c).toString(16).padStart(2, '0')).join('').toUpperCase();
  const contrast = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);

  function sceneGeometry(url = source) {
    const bg = wallpaperElement();
    if (!bg) return null;
    const area = bg.getBoundingClientRect();
    const style = host.getComputedStyle(bg);
    const viewW = area.width || host.innerWidth, viewH = area.height || host.innerHeight;
    const chat = doc.getElementById('chat')?.getBoundingClientRect();
    const x = chat?.width ? clamp(chat.left - area.left, 0, viewW - 1) : 0;
    const y = chat?.height ? clamp(chat.top - area.top, 0, viewH - 1) : 0;
    const w = Math.max(1, Math.min(chat?.width || viewW, viewW - x));
    const h = Math.max(1, Math.min(chat?.height || viewH, viewH - y));
    const cacheKey = [url, viewW, viewH, x,y,w,h,style.backgroundSize,style.backgroundPosition].join('|');
    const island = doc.getElementById('moon-island-trigger')?.getBoundingClientRect();
    const islandX = (island?.width ? island.left + island.width/2 : host.innerWidth/2) - area.left;
    const islandY = (island?.height ? island.top + island.height/2 : 20) - area.top;
    return {cacheKey,viewW,viewH,x,y,w,h,style,islandX,islandY};
  }
  function readScene(image, geometry = sceneGeometry()) {
    const {cacheKey,viewW,viewH,x,y,w,h,style,islandX,islandY} = geometry;
    if (sceneCache.has(cacheKey)) return sceneCache.get(cacheKey);
    const iw = image.naturalWidth, ih = image.naturalHeight;
    const length = (token, base) => token?.endsWith('%') ? parseFloat(token)*base/100 :
      token?.endsWith('px') ? parseFloat(token) : NaN;
    let dw, dh;
    if (['contain','cover'].includes(style.backgroundSize)) {
      const ratio = (style.backgroundSize === 'contain' ? Math.min : Math.max)(viewW/iw, viewH/ih);
      dw = iw * ratio; dh = ih * ratio;
    } else {
      const [a,b] = style.backgroundSize.split(' ');
      dw = length(a, viewW); dh = length(b, viewH);
      if (!Number.isFinite(dw)) dw = Number.isFinite(dh) ? dh*iw/ih : iw;
      if (!Number.isFinite(dh)) dh = dw*ih/iw;
    }
    const dx = length(style.backgroundPositionX, viewW-dw) || 0;
    const dy = length(style.backgroundPositionY, viewH-dh) || 0;
    // One small readback for the chat and its heading, even on high-DPI screens.
    const width = mobile.matches ? 24 : 40, height = mobile.matches ? 32 : 48;
    const canvas = doc.createElement('canvas');
    canvas.width = width; canvas.height = height+1;
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    ctx.fillStyle = cssRGB(themeFallback());
    ctx.fillRect(0,0,width,height+1);
    ctx.scale(width/w,height/h);
    ctx.drawImage(image, dx-x, dy-y, dw, dh);
    // Sample the area behind the island independently from the chat crop.
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillRect(0,height,width,1);
    const sx = (islandX-dx-80)*iw/dw, sy = (islandY-dy-10)*ih/dh;
    ctx.drawImage(image,sx,sy,160*iw/dw,20*ih/dh,0,height,width,1);
    const pixels = ctx.getImageData(0,0,width,height+1).data;
    if (!pixels[3]) throw Error('无法读取壁纸像素');
    const headerEnd = Math.max(1,Math.round(height*Math.min(1,180/h)))*width*4;
    const groups = new Map(), values = [], header = [], top = [], sums = [0,0,0];
    for (let i=0; i<pixels.length; i+=4) {
      const rgb = [pixels[i],pixels[i+1],pixels[i+2]];
      const sample = {rgb, light:luminance(rgb)};
      if (i >= width*height*4) { top.push(sample); continue; }
      values.push(sample);
      if (i < headerEnd) header.push(sample);
      const key = (rgb[0]>>5)*64 + (rgb[1]>>5)*8 + (rgb[2]>>5);
      const bucket = groups.get(key) || {sum:[0,0,0], n:0};
      rgb.forEach((v,j)=>{ bucket.sum[j]+=v; sums[j]+=v; });
      bucket.n++;
      groups.set(key,bucket);
    }
    const buckets = [...groups.values()].map(({sum,n})=>({rgb:sum.map(s=>s/n),n}));
    const main = buckets.sort((a,b)=>b.n-a.n)[0].rgb;
    function accentScore({rgb,n}) {
      const chroma = Math.max(...rgb)-Math.min(...rgb);
      const distance = Math.hypot(...rgb.map((v,i)=>v-main[i]));
      return Math.sqrt(n) * (8+chroma) * (24+distance);
    }
    const eligible = buckets.filter(b=>b.n >= Math.max(3, buckets[0].n*.018));
    const accent = eligible.sort((a,b)=>accentScore(b)-accentScore(a))[0]?.rgb || main;
    values.sort((a,b)=>a.light-b.light);
    header.sort((a,b)=>a.light-b.light);
    top.sort((a,b)=>a.light-b.light);
    const result = {mean:sums.map(s=>s/values.length),main,accent,
      headerTone: header[Math.floor(header.length / 2)].rgb, topTone:top[Math.floor(top.length/2)].rgb,
      tones:[.10,.30,.50,.70,.90].map(p=>values[Math.floor(values.length*p)].rgb),
      // Keep crop coordinates only. Do not retain six full-resolution Image objects.
      crop: {x,y,w,h,dx,dy,dw,dh}};
    if (sceneCache.size >= 6) sceneCache.delete(sceneCache.keys().next().value);
    sceneCache.set(cacheKey,result);
    return result;
  }

  let roundedWash = 'none';
  let readingWashRGB = null;
  const layerColors = new Map();
  let colorContext;
  function backgroundRGBA(node) {
    return renderedRGBA(host.getComputedStyle(node).backgroundColor);
  }
  function renderedRGBA(css) {
    if (layerColors.has(css)) return layerColors.get(css);
    let rgba;
    if (/^rgba?\(/i.test(css)) rgba = css.match(/[\d.]+/g)?.map(Number);
    else if (/^#[0-9a-f]{6}$/i.test(css)) rgba = css.slice(1).match(/../g).map(pair => parseInt(pair,16));
    else try {
      // Chromium may serialize a color-mix as color(srgb ...) with fractional channels.
      if (!colorContext) {
        const canvas = doc.createElement('canvas');
        canvas.width = canvas.height = 1;
        colorContext = canvas.getContext('2d', {willReadFrequently:true});
      }
      colorContext.clearRect(0,0,1,1);
      colorContext.fillStyle = css;
      colorContext.fillRect(0,0,1,1);
      const [r,g,b,a] = colorContext.getImageData(0,0,1,1).data;
      rgba = [r,g,b,a / 255];
    } catch (_) {
      // Some mobile privacy modes block pixel reads, even for a one-pixel canvas.
      rgba = [0,0,0,0];
    }
    if (layerColors.size >= 48) layerColors.clear();
    layerColors.set(css, rgba);
    return rgba;
  }
  function readingPaperImage(rgb, opacity) {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="rgb('+rgb.join(',')+')" fill-opacity="'+opacity+'"/></svg>';
    return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
  }

  let inkEnabled;
  function makeInks() {
    if (inkEnabled!==prefs.colorsOn) { inkScene=undefined; inkEnabled=prefs.colorsOn; }
    if (!prefs.colorsOn && !prefs.readingPaper) {
      inkScene=undefined; generatedInks={}; paperWash='transparent'; roundedWash='none'; return;
    }
    let opacity = prefs.readingPaper ? prefs.paperOpacity / 100 : 0;
    if (scene && scene === inkScene && prefs.mode === inkMode && opacity === inkPaper) return;
    inkScene = scene; inkMode = prefs.mode; inkPaper = opacity;
    if (!scene) {
      generatedInks = {};
      const dark = prefs.mode === 'dark' || (prefs.mode === 'auto' && luminance(sampled) < .18);
      readingWashRGB = dark ? [21,25,25] : [248,246,236];
      paperWash = prefs.readingPaper ? 'rgba('+readingWashRGB.join(',')+','+opacity+')' : 'transparent';
      roundedWash = opacity ? readingPaperImage(readingWashRGB,opacity) : 'none';
      return;
    }

    // 聊天气泡和聊天区的半透明底色也会改变屏幕上的实际明暗。
    const layers = [];
    const chat = doc.getElementById('chat');
    let node = chat?.lastElementChild?.querySelector('.mes_text') || chat?.querySelector('.mes_text') || chat;
    for (;node && node !== doc.body;node=node.parentElement) {
      const rgba = backgroundRGBA(node);
      if (rgba?.length >= 3 && (rgba[3] ?? 1)>0) layers.unshift(rgba);
    }
    const tones = scene.tones.map(rgb=>{
      let color = prefs.mode === 'dark' ? rgb.map(n=>n*.46) : rgb;
      for (const layer of layers) color = mix(color,layer,layer[3] ?? 1);
      return color;
    });
    const brightness = tones.map(luminance);
    const median = brightness[2];
    let darkInk = contrast(0,median) >= contrast(1,median);
    // Keep the original light/dark paper choice based on the sampled chat background.
    const paper = darkInk ? [248,246,236] : [21,25,25];
    let bg = brightness;

    function chroma(rgb) { return Math.max(...rgb)-Math.min(...rgb); }
    // 中性主背景优先借画面辅色。即使为可读性调整亮度，也保留墨色的色相。
    const accent = scene.accent;
    const primary = chroma(scene.main) >= Math.max(18, chroma(accent)*.4) ? scene.main : accent;
    function tintAt(seed, strength, light) {
      const lo = Math.min(...seed), span = chroma(seed);
      if (span < 3) return [0,0,0].map(()=>Math.round(light*255));
      const sat = strength * Math.min(1,span/65);
      const width = (1-Math.abs(2*light-1))*sat;
      return seed.map(channel=>Math.round(255*(light+width*((channel-lo)/span-.5))));
    }
    function ink(seed,strength,preferred,min,max,target) {
      let best, lowest = Infinity;
      for (let i=0;i<=80;i++) {
        const light = min+(max-min)*i/80;
        const rgb = tintAt(seed,strength,light), l = luminance(rgb);
        const ratios = bg.map(b=>contrast(l,b));
        // 中间区域优先。阴影和高光占一小块时，不让它们把整页字都推向纯黑或纯白。
        const loss = [0.04,.16,.60,.16,.04].reduce((sum,w,j)=>sum+w*Math.max(0,target-ratios[j]),0)
          + Math.abs(light-preferred)*3;
        if (loss < lowest) { best=rgb; lowest=loss; }
      }
      // Midtones can leave every candidate in the preferred hue range too faint.
      // Only adjust generated text, never a manual swatch or a decorative mark.
      if (target >= 4.5 && contrast(luminance(best),bg[2]) < 4.5) {
        const end = darkInk ? [0,0,0] : [255,255,255];
        for (let step=1; step<=20; step++) {
          const candidate=mix(best,end,step/20);
          if (contrast(luminance(candidate),bg[2]) >= 4.5) return toHex(candidate);
        }
        return toHex(end);
      }
      return toHex(best);
    }
    const bodyInk = () => darkInk ? ink(primary,.46,.24,.14,.32,5.6) : ink(primary,.43,.84,.72,.93,5.6);
    if (prefs.readingPaper && prefs.autoPaper && pendingPaper) {
      generatedInks = prefs.colorsOn ? {bodyColor:bodyInk()} : {};
      const ink = luminance(renderedRGBA(prefs.colorsOn ? getEffectiveColor('bodyColor') : getThemeHex('bodyColor')).slice(0,3));
      let bestAmount = 0, bestRatio = 0;
      for (let amount = 0; amount <= 100; amount += 5) {
        const ratio = Math.min(...tones.map(rgb => contrast(ink,luminance(mix(rgb,paper,amount/100)))));
        if (ratio > bestRatio) { bestRatio = ratio; bestAmount = amount; }
        if (ratio >= 4.5) break;
      }
      prefs.paperOpacity = bestAmount;
      opacity = inkPaper = bestAmount / 100;
      pendingPaper = false;
      savePrefs();
    }
    readingWashRGB = paper;
    roundedWash = opacity > 0 ? readingPaperImage(paper, opacity) : 'none';
    paperWash = prefs.readingPaper ? 'rgb('+paper.join(' ')+' / '+prefs.paperOpacity+'%)' : 'transparent';
    if (!prefs.colorsOn) { generatedInks={}; return; }
    bg = tones.map(rgb=>luminance(mix(rgb,paper,opacity)));
    darkInk = contrast(0,bg[2]) >= contrast(1,bg[2]);
    const bodyColor = bodyInk();
    generatedInks = darkInk ? {
      bodyColor,
      quoteColor:ink(accent,.75,.30,.19,.38,4.6),
      italicColor:ink(primary,.36,.33,.23,.39,4.6),
      boldColor:ink(primary,.54,.17,.10,.25,6.2),
      markColor:ink(accent,.70,.47,.29,.57,2.4)
    } : {
      bodyColor,
      quoteColor:ink(accent,.79,.77,.66,.89,4.6),
      italicColor:ink(primary,.34,.73,.65,.85,4.6),
      boldColor:ink(primary,.56,.91,.82,.96,6.2),
      markColor:ink(accent,.72,.67,.55,.78,2.4)
    };
  }

  function themeFallback() {
    if (oledActive()) return [0, 0, 0];
    const root = host.getComputedStyle(doc.documentElement);
    const text = root.getPropertyValue('--SmartThemeBlurTintColor').trim();
    const match = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(text);
    if (match) return [+match[1], +match[2], +match[3]];
    const hex = /^#([0-9a-f]{6})$/i.exec(text);
    if (hex) return [1, 3, 5].map(i => parseInt(hex[1].slice(i - 1, i + 1), 16));
    return [185, 189, 178];
  }

  function makeEffectStyle() {
    let node = doc.getElementById(EFFECT_STYLE_ID);
    if (node) return;
    node = doc.createElement('style');
    node.id = EFFECT_STYLE_ID;
    node.textContent = `
/* 开启整张壁纸模糊时添加 scale(1.04) 防止屏幕四周出现高斯模糊白边/黑边漏底 */
html.moon-wallpaper-sync-on.moon-scene-blur-on :is(#bg1, #bg2, #bg_custom) {
  filter: blur(var(--moon-scene-blur, 0px)) !important;
  transform: scale(1.04);
  transition: filter 0.2s ease, transform 0.2s ease;
}

/* 夜间墨纸暗色护眼模式：压暗背景遮罩与玻璃底板，自动柔和提亮图标与文字 */
html.moon-wallpaper-sync-on.moon-dark-paper-on :is(#bg1, #bg2, #bg_custom) {
  filter: blur(var(--moon-scene-blur, 0px)) brightness(0.46) saturate(0.82) !important;
}
html.moon-wallpaper-sync-on.moon-dark-paper-on {
  --moon-glass-light: color-mix(in srgb, var(--moon-ui-control-color) 75%, #161A18 25%) !important;
}
html.moon-wallpaper-sync-on.moon-dark-paper-on.moon-body-color-on {
  --moon-dropdown-ink: #DCDFD8 !important;
  --moon-top-icon-color: color-mix(in srgb, var(--moon-ui-border-color) 35%, #D5D9D0 65%) !important;
  --moon-bottom-icon-color: color-mix(in srgb, var(--moon-ui-border-color) 35%, #D5D9D0 65%) !important;
  --moon-top-icon-active: #F2F4EE !important;
  --moon-bottom-icon-active: #F2F4EE !important;
}
html.moon-wallpaper-sync-on.moon-dark-paper-on :is(.drawer-content, .popup, .ui-dialog, .modal-content, .dialogue_popup) {
  background-image:
    linear-gradient(rgb(18 21 19 / 56%), rgb(18 21 19 / 56%)),
    linear-gradient(rgb(16 19 17 / var(--moon-paper-veil)), rgb(16 19 17 / var(--moon-paper-veil))),
    var(--moon-paper-image) !important;
}

/* 宣纸/墨水屏微噪点纸纹叠加层 */
html.moon-wallpaper-sync-on.moon-paper-grain-on body::after {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 9998;
  pointer-events: none;
  background-image: ${GRAIN_SVG};
  background-repeat: repeat;
  background-size: 130px 130px;
  mix-blend-mode: multiply;
  opacity: var(--moon-paper-grain, 0);
}
html.moon-wallpaper-sync-on.moon-dark-paper-on.moon-paper-grain-on body::after {
  mix-blend-mode: soft-light;
}

/* 阅读排版微调：字号、行高、墨色浓淡（中文字体微描边凝练感） */
html.moon-wallpaper-sync-on.moon-typo-custom-on #chat .mes .mes_text {
  font-size: var(--moon-typo-size, 100%) !important;
  line-height: var(--moon-typo-lh, 1.9) !important;
  -webkit-text-stroke: var(--moon-ink-stroke, 0px) currentColor;
}


/* 整条消息共用一层纸面。头像、题记和正文之间的留白也属于这张纸。 */
html.moon-wallpaper-sync-on.moon-reading-paper #chat > .mes:not(.selected,.chat_tools_match_found,.chat_tools_match_active) {
  background-image: linear-gradient(var(--moon-reading-paper), var(--moon-reading-paper)) !important;
  background-clip: padding-box !important;
  border-radius: 10px !important;
}
@media (max-width: 767px) {
  html.moon-wallpaper-sync-on.moon-reading-paper #chat > .mes:not(.selected,.chat_tools_match_found,.chat_tools_match_active) { border-radius: 8px !important; }
}
html.moon-body-color-on, html.moon-body-color-on body {
  --SmartThemeBodyColor: var(--moon-body-text-color) !important;
  --color-text-body: var(--moon-body-text-color) !important;
  --color-text-main: var(--moon-body-text-color) !important;
  --color-text-title: var(--moon-body-text-color) !important;
  --color-text-hover: var(--moon-body-text-color) !important;
  --color-text-muted: color-mix(in srgb,var(--moon-body-text-color) 83%,transparent) !important;
  --color-text-ticket: var(--color-text-muted) !important;
  --color-text-subtle: color-mix(in srgb,var(--moon-body-text-color) 70%,transparent) !important;
  color: var(--moon-body-text-color) !important;
}
html.moon-body-color-on #chat .mes_text {
  -webkit-text-fill-color: currentColor !important;
  color: var(--moon-body-text-color) !important;
}
html.moon-body-color-on #chat .mes .mes_text > p:not([style*="color"]) {
  color: var(--moon-body-text-color) !important;
  -webkit-text-fill-color: currentColor !important;
}
html.moon-wallpaper-sync-on.moon-quote-color-on #chat .mes_text :is(q, blockquote) {
  color: var(--moon-quote-text-color) !important;
  -webkit-text-fill-color: currentColor !important;
}
html.moon-wallpaper-sync-on.moon-bold-color-on #chat .mes_text :is(strong, b) {
  color: var(--moon-bold-text-color) !important;
  -webkit-text-fill-color: currentColor !important;
}

/* 粗体着重号样式 */
html.moon-wallpaper-sync-on[data-moon-bold-emphasis="dot"] #chat .mes_text :is(strong, b) {
  text-emphasis: filled dot var(--moon-bold-emphasis-ink, currentColor) !important;
  -webkit-text-emphasis: filled dot var(--moon-bold-emphasis-ink, currentColor) !important;
  text-emphasis-position: under right !important;
  -webkit-text-emphasis-position: under right !important;
}
html.moon-wallpaper-sync-on[data-moon-bold-emphasis="circle"] #chat .mes_text :is(strong, b) {
  text-emphasis: open circle var(--moon-bold-emphasis-ink, currentColor) !important;
  -webkit-text-emphasis: open circle var(--moon-bold-emphasis-ink, currentColor) !important;
  text-emphasis-position: under right !important;
  -webkit-text-emphasis-position: under right !important;
}
html.moon-wallpaper-sync-on[data-moon-bold-emphasis="sesame"] #chat .mes_text :is(strong, b) {
  text-emphasis: filled sesame var(--moon-bold-emphasis-ink, currentColor) !important;
  -webkit-text-emphasis: filled sesame var(--moon-bold-emphasis-ink, currentColor) !important;
  text-emphasis-position: under right !important;
  -webkit-text-emphasis-position: under right !important;
}
html.moon-wallpaper-sync-on[data-moon-bold-emphasis="underline"] #chat .mes_text :is(strong, b) {
  text-decoration: underline solid var(--moon-bold-emphasis-ink, currentColor) !important;
  text-decoration-thickness: 1.5px !important;
  text-underline-offset: 0.22em !important;
}

html.moon-wallpaper-sync-on[data-moon-quote-style] #chat .mes .mes_text q {
  text-decoration: none !important;
  background: transparent !important;
  background-image: none !important;
  box-shadow: none !important;
  border: 0 !important;
  border-radius: 0 !important;
  padding: 0 !important;
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
}
html.moon-wallpaper-sync-on[data-moon-quote-style="solid"] #chat .mes .mes_text q,
html.moon-wallpaper-sync-on[data-moon-quote-style="dashed"] #chat .mes .mes_text q,
html.moon-wallpaper-sync-on[data-moon-quote-style="dotted"] #chat .mes .mes_text q,
html.moon-wallpaper-sync-on[data-moon-quote-style="wavy"] #chat .mes .mes_text q,
html.moon-wallpaper-sync-on[data-moon-quote-style="double"] #chat .mes .mes_text q {
  text-decoration-line: underline !important;
  text-decoration-color: var(--moon-mark-ink) !important;
  text-decoration-thickness: var(--moon-mark-thickness, 2px) !important;
  text-underline-offset: .2em !important;
  text-decoration-skip-ink: auto;
}
html.moon-wallpaper-sync-on[data-moon-quote-style="solid"] #chat .mes .mes_text q { text-decoration-style: solid !important; }
html.moon-wallpaper-sync-on[data-moon-quote-style="dashed"] #chat .mes .mes_text q { text-decoration-style: dashed !important; }
html.moon-wallpaper-sync-on[data-moon-quote-style="dotted"] #chat .mes .mes_text q { text-decoration-style: dotted !important; }
html.moon-wallpaper-sync-on[data-moon-quote-style="wavy"] #chat .mes .mes_text q { text-decoration-style: wavy !important; }
html.moon-wallpaper-sync-on[data-moon-quote-style="double"] #chat .mes .mes_text q { text-decoration-style: double !important; }
html.moon-wallpaper-sync-on[data-moon-quote-style="marker"] #chat .mes .mes_text q {
  background: linear-gradient(to top, var(--moon-mark-ink) 0 35%, transparent 35%) !important;
  background-image: linear-gradient(to top, var(--moon-mark-ink) 0 35%, transparent 35%) !important;
  padding: 0 .035em !important;
}
html.moon-wallpaper-sync-on[data-moon-quote-style="highlight"] #chat .mes .mes_text q {
  background: var(--moon-mark-ink) !important;
  background-image: none !important;
  padding: .03em .12em !important;
  border-radius: .12em !important;
}
html.moon-wallpaper-sync-on[data-moon-quote-style="frame"] #chat .mes .mes_text q {
  box-shadow: inset 0 0 0 1px var(--moon-mark-ink) !important;
  padding: .04em .14em !important;
  border-radius: .14em !important;
}
`;
    const panels = 'html.moon-wallpaper-sync-on.moon-body-color-on :is(.drawer-content,.popup,.ui-dialog,.modal-content,.dialogue_popup)';
    node.textContent += `
html.moon-wallpaper-sync-on :is(.drawer-content,.popup,.ui-dialog,.modal-content,.dialogue_popup) {
  --moon-glass-light: var(--moon-native-surface);
  --moon-glass-control: color-mix(in srgb,var(--moon-native-surface) 30%,transparent);
  --moon-glass-hover: color-mix(in srgb,var(--moon-native-surface) 56%,transparent);
  background-color: var(--moon-native-surface) !important;
  background-image: linear-gradient(var(--moon-native-wash),var(--moon-native-wash)), var(--moon-paper-image,none) !important;
}

html.moon-wallpaper-sync-on.moon-body-color-on #chat {
  --book-title-color: var(--moon-book-title);
  --book-note-color: var(--moon-book-note);
  --book-meta-color: var(--moon-book-meta);
  --book-rule-color: var(--moon-book-rule);
}
html.moon-wallpaper-sync-on.moon-body-color-on, html.moon-wallpaper-sync-on.moon-body-color-on.moon-dark-paper-on {
  --moon-top-icon-color: var(--moon-bar-ink) !important;
  --moon-bottom-icon-color: var(--moon-send-ink) !important;
  --moon-top-icon-active: var(--moon-bar-ink) !important;
  --moon-bottom-icon-active: var(--moon-send-ink) !important;
  --moon-dropdown-ink: var(--moon-menu-ink) !important;
}
${panels}, html.moon-wallpaper-sync-on.moon-body-color-on.moon-dark-paper-on :is(.drawer-content,.popup,.ui-dialog,.modal-content,.dialogue_popup) {
  --SmartThemeBodyColor: var(--moon-native-ink) !important;
  --color-text-body: var(--moon-native-ink) !important;
  --color-text-title: var(--moon-native-ink) !important;
  --color-text-main: var(--moon-native-ink) !important;
  --color-text-hover: var(--moon-native-ink) !important;
  --color-text-muted: var(--moon-native-muted) !important;
  --color-text-subtle: var(--moon-native-muted) !important;
  --color-text-ticket: var(--moon-native-muted) !important;
  --pm-local-ink: var(--moon-native-ink);
  color: var(--moon-native-ink) !important;
  -webkit-text-fill-color: currentColor !important;
  text-shadow: none !important;
}
${panels} :is(label,legend,summary,h2,h3,h4,h5,small,output,textarea,select,button,.menu_button,.text_pole,.inline-drawer-header,.range-block-title,.range-block-counter,.drawer-icon,.fa-solid,.fa-regular,.fa-fw,input:not([type=color]),.checkbox_label span) {
  color: var(--moon-native-ink) !important;
  -webkit-text-fill-color: currentColor !important;
  text-shadow: none !important;
}
${panels} :is(input,textarea)::placeholder { color: var(--moon-native-muted) !important; opacity:1; }
${panels} :is(option,optgroup) { background-color: var(--moon-native-surface) !important; color: var(--moon-native-ink) !important; }
${panels} input[type=checkbox]:checked::after { border-color: var(--moon-native-ink) !important; }
${panels} :is(input,select,textarea,button,.menu_button):focus-visible { outline: 2px solid var(--moon-native-ink); outline-offset: 1px; }
/* Tint native hints through the host token. Themes may hide ::placeholder
   and draw their own prompt on the form, including focus-dependent opacity. */
html.moon-wallpaper-sync-on.moon-body-color-on #form_sheld #send_textarea {
  --SmartThemeEmColor: var(--moon-send-ink);
  color: var(--moon-send-ink) !important;
  -webkit-text-fill-color: currentColor !important;
}
html.moon-wallpaper-sync-on.moon-body-color-on #form_sheld #send_form {
  --moon-compose-opacity: var(--moon-bottom-opacity,65%);
  --pm-local-ink: var(--moon-send-ink);
  color:var(--moon-send-ink) !important;
  background:color-mix(in srgb,var(--moon-composer-bg) max(var(--moon-compose-opacity),var(--moon-composer-min-opacity)),transparent) !important;
}
html.moon-wallpaper-sync-on.moon-body-color-on #form_sheld:focus-within #send_form {
  --moon-compose-opacity:var(--moon-bottom-focus-opacity,78%);
}
@supports not (color:color-mix(in srgb, black 50%, transparent)) {
  html.moon-wallpaper-sync-on.moon-body-color-on #form_sheld #send_form {
    background:var(--moon-composer-bg) !important;
  }
}
html.moon-wallpaper-sync-on.moon-body-color-on #form_sheld #send_form :is(#options_button,#extensionsMenuButton,#send_but) {
  color:var(--moon-send-ink) !important; -webkit-text-fill-color:currentColor !important; opacity:1 !important;
}
html.moon-wallpaper-sync-on.moon-body-color-on :is(#extensionsMenu,#options,#optionsPopout) {
  --moon-dropdown-bg:var(--moon-ui-menu-color) !important;
  --moon-dropdown-item:var(--moon-ui-menu-color) !important;
  --moon-dropdown-hover:var(--moon-ui-hover-color) !important;
  --moon-dropdown-ink:var(--moon-menu-ink) !important;
  --pm-local-ink:var(--moon-menu-ink);
  color:var(--moon-dropdown-ink) !important;
}
html.moon-wallpaper-sync-on.moon-body-color-on :is(#extensionsMenu,#options .options-content,#optionsPopout),
html.moon-wallpaper-sync-on.moon-body-color-on #options:is(.options-content,.list-group),
html.moon-wallpaper-sync-on.moon-body-color-on :is(#options,#optionsPopout,#extensionsMenu) :is(.list-group,.list-group-item,.option,.options-content) {
  background:var(--moon-ui-menu-color) !important;
  color:var(--moon-menu-ink) !important;
  -webkit-text-fill-color:currentColor !important;
}
html.moon-wallpaper-sync-on.moon-body-color-on :is(#options,#optionsPopout,#extensionsMenu) :is(.list-group-item,.option,li,[role="menuitem"]) :is(i,span,small,div),
html.moon-wallpaper-sync-on.moon-body-color-on #extensionsMenu .extensionsMenuExtensionButton {
  color:var(--moon-menu-ink) !important; -webkit-text-fill-color:currentColor !important;
}
html.moon-wallpaper-sync-on.moon-body-color-on :is(#options,#optionsPopout,#extensionsMenu) :is(.list-group-item,.option,li,[role="menuitem"]):is(:hover,:focus-visible,:active,.selected,[aria-selected="true"]) {
  background:var(--moon-ui-hover-color) !important;
  color:var(--moon-menu-ink) !important;
  filter:none !important;
}

`;
    if (flags.strong) node.textContent = priorityCSS(node.textContent);
    doc.head.appendChild(node);
  }

  // Keep a little wallpaper hue only when it leaves enough contrast on this surface.
  function uiInk(bg) {
    const ink = readableInk(bg);
    const tinted = mix(ink, scene?.accent || sampled, .16);
    return contrast(luminance(tinted), luminance(bg)) >= 7 ? tinted : ink;
  }

  function composerPalette(tint) {
    const ink = uiInk(tint);
    const light = luminance(ink);
    const end = contrast(light,0) >= contrast(light,1) ? [0,0,0] : [255,255,255];
    const score = rgb => contrast(light,luminance(rgb));
    function surface(seed, target) {
      for (let step=0; step<20; step++) {
        const rgb=mix(seed,end,step/20);
        if (score(rgb)>=target) return rgb;
      }
      return end;
    }
    const base=surface(tint,7);
    // Bound translucency even when a bright or dark patch scrolls underneath.
    const worstBackdrop=end[0]===0 ? [255,255,255] : [0,0,0];
    let minimum=0;
    while (minimum<100 && score(mix(worstBackdrop,base,minimum/100))<4.5) minimum+=5;
    return {base,ink,minimum};
  }

  function bookBackground() {
    let bg = scene?.headerTone || sampled;
    if (prefs.mode === 'dark') bg = bg.map(value => value * .46);
    const chat = doc.getElementById('chat');
    const layers = [];
    for (let node = chat?.querySelector('.mes') || chat; node && node !== doc.body; node = node.parentElement) {
      const rgba = backgroundRGBA(node);
      if (rgba?.length >= 3) layers.unshift(rgba);
    }
    for (const layer of layers) bg = mix(bg, layer, layer[3] ?? 1);
    if (prefs.readingPaper && readingWashRGB) bg = mix(bg, readingWashRGB, prefs.paperOpacity / 100);
    return bg;
  }
  function updateBookColors(bg) {
    const ink = readableInk(bg);
    const style = doc.documentElement.style;
    for (const [role, amount, ratio] of [['title',0,4.5],['note',.16,4.5],['meta',.22,4.5],['rule',.46,3]]) {
      style.setProperty('--moon-book-' + role, cssRGB(softenInk(ink, bg, amount, ratio)));
    }
  }

  function readableInk(bg) {
    const light = luminance(bg);
    const black = [12,15,14], white = [250,250,246];
    const ink = contrast(luminance(black), light) >= contrast(luminance(white), light) ? black : white;
    if (contrast(luminance(ink), light) >= 4.5) return ink;
    return contrast(0, light) >= contrast(1, light) ? [0,0,0] : [255,255,255];
  }

  function softenInk(ink, bg, amount, minimum, toward = bg) {
    for (let blend = amount; blend > 0; blend -= .025) {
      const muted = mix(ink, toward, blend);
      if (contrast(luminance(muted), luminance(bg)) >= minimum) return muted;
    }
    return ink;
  }

  function getEffectiveColor(key) {
    if (prefs[key]) return prefs[key];
    if (prefs.textMode === 'wallpaper' && generatedInks[key]) return generatedInks[key];
    if (prefs.mode === 'dark' || (!scene && prefs.mode === 'auto' && luminance(sampled) < .18)) {
      const darkDefaults = {
        bodyColor: '#D8DDD6', quoteColor: '#94B4C8',
        italicColor: '#B8C2B9',
        boldColor: '#EEF2EC',
        markColor: '#94B4C8'
      };
      return darkDefaults[key];
    }
    if (PRESET_THEMES[prefs.mode]?.[key]) {
      return PRESET_THEMES[prefs.mode][key];
    }
    return key === 'bodyColor' ? COLORS.bodyColor : null;
  }

  let appearanceFrame = 0;
  const changes=new Set();
  function queueAppearance(key) {
    changes.add(key);
    if (!appearanceFrame) appearanceFrame=host.requestAnimationFrame(flushAppearance);
  }
  function flushAppearance() {
    if (!appearanceFrame) return;
    host.cancelAnimationFrame(appearanceFrame); appearanceFrame=0;
    const batch=new Set(changes); changes.clear();
    if (disposed || !enabled) return;
    if (batch.has('veil') || batch.has('match')) applyPalette();
    if (batch.has('paperOpacity') || batch.has('color')) applyExtraAppearance();
    else if (doc.documentElement.classList.contains('moon-wallpaper-sync-on')) {
      const html=doc.documentElement;
      if (batch.has('fontSize') || batch.has('lineHeight') || batch.has('inkWeight')) applyTypesetting(html);
      if (batch.has('sceneBlur')) {
        html.style.setProperty('--moon-scene-blur',prefs.sceneBlur+'px');
        html.classList.toggle('moon-scene-blur-on',prefs.sceneBlur>0);
      }
      if (batch.has('paperGrain')) {
        html.style.setProperty('--moon-paper-grain',(prefs.paperGrain/100).toFixed(3));
        html.classList.toggle('moon-paper-grain-on',prefs.paperGrain>0);
      }
      if (prefs.colorsOn && batch.has('markOpacity')) html.style.setProperty('--moon-mark-opacity',prefs.markOpacity+'%');
      if (prefs.colorsOn && batch.has('markThickness')) html.style.setProperty('--moon-mark-thickness',prefs.markThickness+'px');
    }
    if (dialog?.open) updateQuotePreview();
  }
  function applyTypesetting(html) {
    if (!prefs.typesettingOn || !enabled) {
      html.classList.remove('moon-typo-custom-on');
      for (const key of ['--moon-typo-size','--moon-typo-lh','--moon-ink-stroke']) html.style.removeProperty(key);
      return;
    }
    const hasTypoCustom = prefs.fontSize !== 100 || prefs.lineHeight !== 190 || prefs.inkWeight > 0;
    html.style.setProperty('--moon-typo-size', `${prefs.fontSize}%`);
    html.style.setProperty('--moon-typo-lh', String((prefs.lineHeight / 100).toFixed(2)));
    html.style.setProperty('--moon-ink-stroke', `${(prefs.inkWeight / 100).toFixed(2)}px`);
    html.classList.toggle('moon-typo-custom-on', hasTypoCustom);

  }
  function applyExtraAppearance(includePalette = false) {
    if (!doc) return;
    const html = doc.documentElement;
    const tint=enabled && prefs.colorsOn;
    // Read all theme surfaces before mutating inherited styles. Interleaved reads
    // and writes force a full style recalculation for every message in the chat.
    if (enabled) makeInks();
    const book = tint && bookBackground();
    if (includePalette) applyPalette();
    html.classList.toggle('moon-body-color-on',tint);
    if (tint) {
      makeEffectStyle();
      const bodyColor=getEffectiveColor('bodyColor');
      html.style.setProperty('--moon-body-text-color',bodyColor,flags.strong ? 'important' : '');
    } else html.style.removeProperty('--moon-body-text-color');
    typography.setItalic(tint ? getEffectiveColor('italicColor') || 'var(--SmartThemeEmColor, inherit)' : '');
    html.classList.toggle('moon-reading-paper', enabled && prefs.readingPaper);
    if (enabled && prefs.readingPaper) html.style.setProperty('--moon-reading-paper',paperWash);
    else html.style.removeProperty('--moon-reading-paper');
    if (!enabled || !html.classList.contains('moon-wallpaper-sync-on')) {
      html.classList.remove(
        'moon-scene-blur-on', 'moon-dark-paper-on', 'moon-paper-grain-on', 'moon-typo-custom-on',
        'moon-quote-color-on', 'moon-italic-color-on', 'moon-bold-color-on'
      );
      html.removeAttribute('data-moon-quote-style');
      html.removeAttribute('data-moon-bold-emphasis');
      return;
    }
    makeEffectStyle();
    if (tint) updateBookColors(book);
    html.style.setProperty('--moon-scene-blur', `${prefs.sceneBlur}px`);
    html.classList.toggle('moon-scene-blur-on', prefs.sceneBlur > 0);
    html.classList.toggle('moon-dark-paper-on', prefs.mode === 'dark');

    html.style.setProperty('--moon-paper-grain', String((prefs.paperGrain / 100).toFixed(3)));
    html.classList.toggle('moon-paper-grain-on', prefs.paperGrain > 0);

    applyTypesetting(html);
    if (!tint) {
      html.classList.remove('moon-quote-color-on','moon-italic-color-on','moon-bold-color-on');
      html.removeAttribute('data-moon-quote-style');
      html.removeAttribute('data-moon-bold-emphasis');
      for (const key of ['quote-text-color','bold-text-color','bold-emphasis-ink','mark-color','mark-opacity','mark-thickness','mark-ink',
        'book-title','book-note','book-meta','book-rule']) html.style.removeProperty('--moon-'+key);
      return;
    }
    for (const [key, className, variable] of [
      ['quoteColor', 'moon-quote-color-on', '--moon-quote-text-color'],
      ['boldColor', 'moon-bold-color-on', '--moon-bold-text-color']
    ]) {
      const effective = getEffectiveColor(key);
      if (effective) html.style.setProperty(variable, effective,flags.strong ? 'important' : '');
      else html.style.removeProperty(variable);
      html.classList.toggle(className, !!effective);
    }

    const boldCol = getEffectiveColor('boldColor') || getThemeHex('boldColor');
    html.style.setProperty('--moon-bold-emphasis-ink', canMix ? `color-mix(in srgb, ${boldCol} 78%, transparent)` : boldCol);
    if (prefs.boldEmphasis === 'none') html.removeAttribute('data-moon-bold-emphasis');
    else html.setAttribute('data-moon-bold-emphasis', prefs.boldEmphasis);

    const marker = getEffectiveColor('markColor') || getThemeHex('markColor');
    html.style.setProperty('--moon-mark-color', marker);
    html.style.setProperty('--moon-mark-opacity', `${prefs.markOpacity}%`);
    html.style.setProperty('--moon-mark-thickness', `${prefs.markThickness}px`);
    html.style.setProperty('--moon-mark-ink', canMix ? 'color-mix(in srgb, var(--moon-mark-color) var(--moon-mark-opacity), transparent)' : marker);
    if (prefs.quoteStyle === 'none') html.removeAttribute('data-moon-quote-style');
    else html.setAttribute('data-moon-quote-style', prefs.quoteStyle);
  }

  function getThemeHex(key) {
    if (themeDefaults[key]) return themeDefaults[key];
    const name = ({markColor:'--SmartThemeQuoteColor', quoteColor:'--SmartThemeQuoteColor',
      italicColor:'--SmartThemeEmColor'})[key] || '--SmartThemeBodyColor';
    let raw = '';
    try { raw = host.getComputedStyle(doc.documentElement).getPropertyValue(name).trim(); } catch (_) {}
    let m = /^#([0-9a-f]{6})$/i.exec(raw);
    if (m) return `#${m[1].toUpperCase()}`;
    m = /^#([0-9a-f]{3})$/i.exec(raw);
    if (m) return '#' + [...m[1]].map(x => x + x).join('').toUpperCase();
    m = /rgba?\(\s*(\d{1,3})[,\s]+(\d{1,3})[,\s]+(\d{1,3})/i.exec(raw);
    if (m) return '#' + [1, 2, 3].map(i => Number(m[i]).toString(16).padStart(2, '0')).join('').toUpperCase();
    return COLORS[key] || '#505050';
  }

  function applyPalette() {
    if (!enabled || !doc) return;
    let control, menu, hover, selected, border;
    const preset = PRESET_THEMES[prefs.mode];

    const autoDark = prefs.mode === 'auto' && luminance(scene?.tones[2] || sampled) < .18;
    if (prefs.mode === 'dark' || autoDark) {
      // 深夜墨纸模式：保留壁纸色相，压入深墨色区间
      const tinted = mix([32, 36, 34], sampled, (prefs.match / 100) * 0.38);
      control = mix(tinted, [28, 32, 30], 0.45);
      menu = mix(control, [20, 24, 22], 0.35);
      hover = mix(control, [215, 222, 214], 0.12);
      selected = mix(control, [215, 222, 214], 0.20);
      border = mix(control, [170, 178, 170], 0.28);
      panelPalette = makePanelPalette(menu, sampled);
    } else if (preset) {
      // 经典纸色预设（宣纸 / 竹青 / 烟粉），轻度融合当前壁纸
      const base = mix(preset.base, sampled, (prefs.match / 100) * 0.22);
      control = mix(base, [247, 246, 240], 0.22);
      menu = mix(control, [250, 249, 244], 0.28);
      hover = mix(control, [90, 86, 80], 0.10);
      selected = mix(control, [90, 86, 80], 0.17);
      border = mix(control, [82, 78, 72], 0.32);
      panelPalette = makePanelPalette(menu, base);
    } else {
      // 默认日间跟图模式
      const raw = mix([185, 189, 178], sampled, prefs.match / 100);
      const luma = .2126 * raw[0] + .7152 * raw[1] + .0722 * raw[2];
      const lift = luma < 192 ? clamp((192 - luma) / (245 - luma), 0, .83) : 0;
      control = mix(raw, [247, 247, 242], lift);
      menu = mix(control, [248, 248, 245], .27);
      hover = mix(control, [92, 98, 88], .10);
      selected = mix(control, [92, 98, 88], .17);
      border = mix(control, [82, 88, 80], .34);
      panelPalette = makePanelPalette(menu, sampled);
    }

    applyPanelPalette();
    const style = doc.documentElement.style;
    const base = prefs.mode === 'dark' || preset || autoDark ? menu : sampled;
    const pale = luminance(readableInk(base)) < .2;
    const surface = mix(base, pale ? [248,247,243] : [18,22,21], .55);
    const ink = uiInk(surface);
    // Keep the image visible. Add wash only when the lighter or darker sampled areas need it.
    const muted = softenInk(ink, surface, .20, 4.5);
    const accent = softenInk(ink, surface, .75, 4.5, preset ? base : scene?.accent || sampled);
    const extremes = scene ? [scene.tones[0], scene.tones[4]] : [[0,0,0],[255,255,255]];
    let wash = .10 + prefs.veil / 100;
    while (wash < .94 && extremes.some(tone =>
      contrast(luminance(muted), luminance(mix(tone, surface, wash))) < 4.5)) wash += .04;
    style.setProperty('--moon-native-wash', 'rgb(' + surface.join(' ') + ' / ' + wash + ')');
    const backdrop = prefs.mode === 'dark' ? sampled.map(v => v * .46) : sampled;
    const top = scene?.topTone || sampled;
    const topTone = prefs.mode === 'dark' ? top.map(v=>Math.round(v*.46)) : top;
    const topTint = mix(topTone, luminance(topTone) < .18 ? [12,16,18] : [248,246,239], .38);
    const topInk = readableInk(mix(topTone,topTint,.36));
    style.setProperty('--moon-bar-wash','rgba('+topTint.join(',')+',.36)');
    style.setProperty('--moon-bar-edge','rgba('+topInk.join(',')+',.17)');
    const composer = composerPalette(mix(surface, backdrop, .25));
    const menuInk = uiInk(menu);
    if (contrast(luminance(menuInk),luminance(hover)) < 4.5) hover = menu;
    style.setProperty('--moon-composer-min-opacity',composer.minimum+'%');
    for (const [k, v] of Object.entries({
      '--moon-native-surface': surface,
      '--moon-native-ink': ink,
      '--moon-native-muted': muted,
      '--moon-native-accent': accent,
      '--moon-menu-ink': menuInk,
      '--moon-bar-ink': topInk,
      '--moon-bar-tint': topTint,
      '--moon-send-ink': composer.ink,
      '--moon-composer-bg': composer.base,
      '--moon-ui-control-color': control,
      '--moon-ui-menu-color': menu,
      '--moon-ui-hover-color': hover,
      '--moon-ui-selected-color': selected,
      '--moon-ui-border-color': border
    })) style.setProperty(k, cssRGB(v),flags.strong ? 'important' : '');
    style.setProperty('--moon-paper-veil', `${prefs.veil}%`);
  }

  function loadForPalette(url) {
    if (cachedImage && cachedUrl === url && cachedImage.complete && cachedImage.naturalWidth > 0) {
      return Promise.resolve(cachedImage);
    }
    return new Promise((resolve, reject) => {
      const img = new host.Image();
      img.decoding = 'async';
      if (new URL(url,doc.baseURI).origin !== host.location.origin) img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('壁纸受跨域限制'));
      img.src = url;
    });
  }

  async function blurCopy(image) {
    if (!prefs.blur) return null;
    const dpr = Math.min(2, Math.max(1, host.devicePixelRatio || 1));
    const rw = Math.max(340, host.innerWidth || 420), rh = Math.max(600, host.innerHeight || 800);
    const scale = mobile.matches ? Math.min(.75, 420 / rw, 760 / rh) : Math.min(dpr * 0.65, 960 / rw, 1600 / rh);
    const w = Math.max(1, Math.round(rw * scale)), h = Math.max(1, Math.round(rh * scale));
    const canvas = doc.createElement('canvas');
    canvas.width = w; canvas.height = h;
    try {
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) throw new Error('浏览器不支持画布');
      ctx.fillStyle = cssRGB(sampled); ctx.fillRect(0, 0, w, h);
      const b = prefs.blur * scale;
      ctx.filter = `blur(${b}px)`;
      const size = Math.max(w / image.naturalWidth, h / image.naturalHeight) * (1 + b * 3 / Math.min(w, h));
      const iw = image.naturalWidth * size, ih = image.naturalHeight * size;
      ctx.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih);
      if (canvas.toBlob && host.URL?.createObjectURL) {
        const blobUrl = await new Promise(res => {
          try { canvas.toBlob(blob => res(blob ? host.URL.createObjectURL(blob) : null), 'image/webp', 0.90); }
          catch (_) { res(null); }
        });
        if (blobUrl) return blobUrl;
      }
      return canvas.toDataURL('image/webp', .90);
    } finally { canvas.width = 0; canvas.height = 0; }
  }

  async function updatePanelBlurOnly(loadedImage) {
    if (!enabled || disposed || !doc || !source) return;
    const current = ++blurGeneration;
    const html = doc.documentElement;
    if (prefs.blur <= 0) {
      revokeBlurUrl();
      html.style.setProperty('--moon-paper-image', cssUrl(source),flags.strong ? 'important' : '');
      status(canSample ? '壁纸已显示 · 已提取壁纸颜色' : '壁纸已显示 · 使用主题色作为后备');
      return;
    }
    try {
      const image = loadedImage || await loadForPalette(source);
      if (!enabled || disposed || current !== blurGeneration) return;
      const blurred = await blurCopy(image);
      if (blurred && enabled && current === blurGeneration) {
        revokeBlurUrl();
        currentBlobUrl = blurred.startsWith('blob:') ? blurred : '';
        html.style.setProperty('--moon-paper-image', cssUrl(blurred),flags.strong ? 'important' : '');
      } else if (blurred?.startsWith('blob:')) {
        host.URL.revokeObjectURL(blurred);
      }
    } catch (_) {}
  }

  function stopWatching() {
    host?.removeEventListener('resize', scheduleResample);
    host?.removeEventListener('focus', checkWallpaper);
    doc?.removeEventListener('visibilitychange', checkWallpaper);
    for (const off of wallpaperListeners.splice(0)) off();
    watchedNodes = []; visibleLayer = null; chatMessage = null;
    host?.clearTimeout(resizeTimer);
    watcher?.disconnect(); watcher = null;
    if (timer !== null) host?.clearTimeout(timer);
    if (blurTimer !== null) host?.clearTimeout(blurTimer);
    timer = null; blurTimer = null;
  }

  function restore(persist = true) {
    generation++;
    blurGeneration++;
    enabled = false; if (persist) { savedEnabled = false; savePrefs(); }
    stopWatching();
    wallpaperStyle?.remove(); wallpaperStyle=null;
    revokeBlurUrl();
    source = '';
    scene = null;
    if (doc) {
      const html = doc.documentElement;
      html.classList.remove('moon-wallpaper-sync-on');
      applyExtraAppearance();
      for (const key of [
        '--moon-paper-image', '--moon-paper-veil','--moon-bar-tint','--moon-bar-edge','--moon-bar-wash',
        '--moon-composer-bg','--moon-composer-min-opacity',
        '--moon-book-title','--moon-book-note','--moon-book-meta','--moon-book-rule',
        '--moon-native-surface','--moon-native-ink','--moon-native-muted','--moon-native-accent','--moon-native-wash','--moon-menu-ink','--moon-bar-ink','--moon-send-ink',
        '--moon-ui-control-color', '--moon-ui-menu-color', '--moon-ui-hover-color',
        '--moon-ui-selected-color', '--moon-ui-border-color',
        '--moon-scene-blur', '--moon-paper-grain', '--moon-typo-size', '--moon-typo-lh', '--moon-ink-stroke',
        '--moon-body-text-color', '--moon-quote-text-color', '--moon-italic-text-color', '--moon-bold-text-color',
        '--moon-bold-emphasis-ink', '--moon-mark-color', '--moon-mark-opacity', '--moon-mark-thickness', '--moon-mark-ink'
      ]) html.style.removeProperty(key);
    }
    updateControls();
    status('已关闭壁纸同步；原来的 UI 配色已恢复。');
  }

  async function refresh(url = readWallpaper()) {
    if (!enabled || disposed || !doc) return;
    const current = ++generation;
    blurGeneration++;
    host.clearTimeout(resizeTimer);
    const html = doc.documentElement;
    if (!html.classList.contains('moon-wallpaper-sync-on')) {
      html.classList.add('moon-wallpaper-sync-on');
      makeEffectStyle();
    }
    const isStale = () => !enabled || disposed || current !== generation;
    const inline = visibleLayer?.style.backgroundImage;
    let next = null, image = null;
    if (url) {
      status('正在提取壁纸颜色……');
      try {
        const geometry = sceneGeometry(url);
        next = geometry && sceneCache.get(geometry.cacheKey);
        if (!next || prefs.blur > 0) {
          image = await loadForPalette(url);
          if (isStale() || inline !== visibleLayer?.style.backgroundImage) return;
          if (!next) next = readScene(image, geometry);
        }
      } catch (_) {
        // Inaccessible images use a readable palette once. Do not repeatedly
        // repaint every message for a blocked canvas or a cross-origin URL.
      }
    }
    if (isStale() || inline !== visibleLayer?.style.backgroundImage) return;
    const changed = source !== url;
    if (changed && source) snapshotCurrentWallpaperMemory();
    source = url;
    const restored = changed && !!url && restoreWallpaperMemoryIfAvailable(url);
    if (changed && url) {
      const memory = restored && wallpaperMemories[normalizeWallpaperKey(url)];
      manualPaper = !!memory && (memory.manualPaper ?? typeof memory.paperOpacity === 'number');
      pendingPaper = prefs.autoPaper && prefs.readingPaper && !manualPaper;
      if (prefs.colorsOn && lastWallpaper !== url) resetInkOverrides();
      lastWallpaper = url;
      undoState = '';
      lastSaved = JSON.stringify(prefs);
      savePrefs();
    }
    if (url !== cachedUrl || image) {
      cachedImage = image;
      cachedUrl = image ? url : '';
    }
    scene = next;
    sampled = scene ? scene.mean : themeFallback();
    canSample = !!scene;
    inkScene = undefined;
    // Keep the previous palette until the selected wallpaper is ready. Apply
    // only the final colors and image together, without an intermediate gray.
    applyExtraAppearance(true);
    revokeBlurUrl();
    if (url) html.style.setProperty('--moon-paper-image', cssUrl(url), flags.strong ? 'important' : '');
    else html.style.removeProperty('--moon-paper-image');
    updateControls();
    if (prefs.blur > 0 && image) await updatePanelBlurOnly(image);
    if (isStale()) return;
    const memTag = restored ? ' · 已恢复此壁纸的纸面外观' : '';
    status(oledActive() ? 'TT 纯黑背景已启用，退出后自动恢复壁纸取色。' :
      !url ? '尚未检测到壁纸，已沿用纸色或主题。' : canSample ?
      '壁纸已显示 · 已提取壁纸颜色' + memTag : '当前壁纸取色受限，可手动选择纸色与字色。');
  }

  function resetInkOverrides() {
    prefs.textMode = 'wallpaper';
    for (const [key] of COLOR_TABS) prefs[key] = null;
  }

  function bindWallpaperNodes() {
    const nodes = ['bg_custom','bg2','bg1'].map(id => doc.getElementById(id)).filter(Boolean);
    if (nodes.length === watchedNodes.length && nodes.every((node,i) => node === watchedNodes[i])) return;
    watcher.disconnect();
    watchedNodes = nodes;
    for (const node of nodes) watcher.observe(node, {attributes:true, attributeFilter:['style','class','id']});
  }

  let lastOLED;
  function checkWallpaper() {
    if (!enabled || disposed || doc.hidden) return;
    bindWallpaperNodes();
    syncWallpaperSource();
    const node = wallpaperElement();
    const layerChanged = node !== visibleLayer || lastOLED !== oledActive();
    lastOLED = oledActive();
    visibleLayer = node;
    const message = doc.querySelector('#chat .mes');
    const chatChanged = chatMessage !== message;
    chatMessage = message;
    const url = readWallpaper(node);
    if (url !== source || layerChanged) { refresh(url); return true; }
    if (chatChanged && scene) {
      inkScene = undefined;
      applyExtraAppearance();
    }
  }

  const wallpaperListeners = [];
  function requestWallpaperCheck() {
    if (disposed || !enabled) return;
    host.clearTimeout(timer);
    timer = host.setTimeout(() => {
      timer = null;
      if (!doc.hidden && !checkWallpaper()) scheduleResample(true);
    }, mobile.matches ? 155 : 85);
  }
  function startWatching() {
    stopWatching();
    lastWidth = host.innerWidth;
    host.addEventListener('resize', scheduleResample);
    host.addEventListener('focus', checkWallpaper);
    doc.addEventListener('visibilitychange', checkWallpaper);
    watcher = new host.MutationObserver(requestWallpaperCheck);
    lastOLED = oledActive();
    const oledObserver = new host.MutationObserver(() => {
      if (lastOLED !== oledActive()) checkWallpaper();
    });
    oledObserver.observe(doc.documentElement, {attributeFilter:['class']});
    wallpaperListeners.push(() => oledObserver.disconnect());
    const ctx = getHostContext();
    const events = ctx.eventTypes ?? ctx.event_types;
    for (const name of ['BACKGROUND_CHANGED','CHAT_CHANGED','THEME_UPDATED']) {
      const event = events?.[name];
      if (!event || !ctx.eventSource) continue;
      ctx.eventSource.on(event, requestWallpaperCheck);
      wallpaperListeners.push(() => ctx.eventSource.removeListener(event, requestWallpaperCheck));
    }
    bindWallpaperNodes();
    syncWallpaperSource();
    visibleLayer = wallpaperElement();
    chatMessage = doc.querySelector('#chat .mes');
  }

  function scheduleResample(force) {
    // Mobile keyboards and collapsing address bars change only viewport height.
    // Recolor on width/orientation and real wallpaper layout changes instead.
    if (mobile.matches && force !== true && lastWidth === host.innerWidth) return;
    lastWidth = host.innerWidth;
    const current = generation;
    host.clearTimeout(resizeTimer);
    resizeTimer = host.setTimeout(async () => {
      if (!enabled || !source || current !== generation || doc.hidden || timer !== null) return;
      try {
        const geometry = sceneGeometry();
        if (!geometry || !canSample) return;
        let next = sceneCache.get(geometry.cacheKey);
        if (!next) {
          const image = await loadForPalette(source);
          if (!enabled || current !== generation || timer !== null) return;
          cachedImage = image; cachedUrl = source;
          next = readScene(image,geometry);
        }
        if (next === scene) return;
        scene = next; sampled = scene.mean; canSample = true;
        applyExtraAppearance(true); updateControls();
      } catch (_) {}
    }, 180);
  }

  function turnOn() {
    if (disposed || !doc) return;
    enabled = true; savedEnabled = true; savePrefs();
    startWatching();
    updateControls();
    refresh();
  }

  function hexToHSV(hex) {
    const str = normalizeHex(hex) || '#505050';
    const rgb = [1, 3, 5].map(i => parseInt(str.slice(i, i + 2), 16) / 255);
    const [r, g, b] = rgb, high = Math.max(r, g, b), low = Math.min(r, g, b), d = high - low;
    let h = 0;
    if (d) {
      if (high === r) h = ((g - b) / d) % 6;
      else if (high === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h = ((h * 60) + 360) % 360;
    }
    return { h: Math.round(h), s: Math.round(high === 0 ? 0 : d / high * 100), v: Math.round(high * 100) };
  }

  function hsvToHex({ h, s, v }) {
    h = ((Number(h) % 360) + 360) % 360; s = clamp(s, 0, 100) / 100; v = clamp(v, 0, 100) / 100;
    const c = v * s, x = c * (1 - Math.abs(h / 60 % 2 - 1)), m = v - c;
    let rgb;
    if (h < 60) rgb = [c, x, 0]; else if (h < 120) rgb = [x, c, 0];
    else if (h < 180) rgb = [0, c, x]; else if (h < 240) rgb = [0, x, c];
    else if (h < 300) rgb = [x, 0, c]; else rgb = [c, 0, x];
    return '#' + rgb.map(a => Math.round((a + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  function syncCompactPicker(hex, keepHSV = false) {
    if (!shadow) return;
    const col = normalizeHex(hex) || '#505050';
    if (!keepHSV) pickerHSV = hexToHSV(col);
    const swatch = shadow.getElementById('moon-color-picker');
    if (swatch) swatch.style.backgroundColor = col;
    const hueColor = hsvToHex({ h: pickerHSV.h, s: 100, v: 100 });
    const valueColor = hsvToHex({ h: pickerHSV.h, s: pickerHSV.s, v: 100 });
    const hues = { hue: 'h', saturation: 's', value: 'v' };
    for (const [name, key] of Object.entries(hues)) {
      const control = shadow.getElementById('moon-' + name);
      const output = shadow.getElementById('moon-' + name + '-value');
      if (control) control.value = String(pickerHSV[key]);
      if (output) output.textContent = String(pickerHSV[key]) + (name === 'hue' ? '°' : '%');
    }
    const saturation = shadow.getElementById('moon-saturation');
    const value = shadow.getElementById('moon-value');
    if (saturation) saturation.style.background = `linear-gradient(to right, #fff, ${hueColor})`;
    if (value) value.style.background = `linear-gradient(to right, #000, ${valueColor})`;
  }

  function updateIconControls() {
    if (!shadow || !dialog?.open) return;
    shadow.getElementById('pm-top-tools').hidden=!flags.island;
    const caption = shadow.getElementById('pm-caption');
    if (shadow.activeElement !== caption) caption.value = flags.caption;
    shadow.getElementById('pm-icons').value=flags.icons;
    updateSizeControl(shadow.getElementById('pm-size'), shadow.getElementById('pm-size-output'), flags);
    shadow.getElementById('pm-size-reset').disabled=!flags.size;
    if (flags.island) renderIconPreview(shadow.getElementById('pm-preview-icons'),flags.icons,flags.size);
  }
  function updateControls(keepHSV = false) {
    if (!shadow || !dialog?.open) return;
    updateIconControls();
    for (const input of shadow.querySelectorAll('[data-pm]')) input.checked=flags[input.dataset.pm];
    shadow.getElementById('pm-world-style').value=flags.worldStyle;
    shadow.getElementById('pm-world-style').disabled=!flags.world;
    shadow.getElementById('moon-bookmarks').hidden=!flags.bookmarks;
    shadow.getElementById('pm-motion').disabled=!flags.island;
    shadow.getElementById('pm-hover').disabled=!flags.bottom;
    const on = shadow.getElementById('moon-enabled');
    if (on) on.checked = enabled;
    const note = shadow.getElementById('pm-effect-note');
    note.textContent = !enabled ? '壁纸同步已关闭，配色和阅读底已暂停。' :
      !layered || !canMix ? '已启用浏览器兼容样式' : '';
    note.hidden = !note.textContent;
    shadow.querySelector('[data-off]').textContent = enabled ? '关闭效果' : '开启效果';
    const mem = shadow.getElementById('moon-memoryOn');
    if (mem) mem.checked = prefs.memoryOn;
    shadow.getElementById('moon-font-on').checked=prefs.fontOn;
    shadow.getElementById('moon-colors-on').checked=prefs.colorsOn;
    shadow.getElementById('moon-typesetting-on').checked=prefs.typesettingOn;
    shadow.getElementById('moon-typesetting-tools').hidden=!prefs.typesettingOn;
    shadow.getElementById('moon-library').hidden=!prefs.fontOn;
    for (const id of ['moon-ink-tools','moon-text-mode','moon-ornaments']) shadow.getElementById(id).hidden=!prefs.colorsOn;
    shadow.getElementById('moon-ink-title').textContent=prefs.colorsOn ? '文字配色与阅读底' : '阅读底';
    const locked = COLOR_TABS.filter(([key])=>prefs[key]).map(([,label])=>label);
    const automatic = prefs.textMode === 'wallpaper';
    let followInfo = !enabled ? '壁纸同步已关闭' : !automatic ? '使用纸色或主题字色' :
      oledActive() ? 'TT 纯黑背景' : !canSample ? '尚未取得壁纸颜色' : '跟图 '+(COLOR_TABS.length-locked.length)+'/'+COLOR_TABS.length;
    if (locked.length) followInfo += ' · 已锁定'+locked.join('、');
    shadow.getElementById('moon-follow-summary').textContent = followInfo;
    shadow.getElementById('moon-follow-all').hidden = automatic && !locked.length;
    shadow.getElementById('moon-text-mode').value = prefs.textMode;
    shadow.getElementById('moon-reading-paper').checked = prefs.readingPaper;
    shadow.getElementById('moon-auto-paper').checked = prefs.autoPaper;
    shadow.getElementById('moon-paper-opacity-row').hidden = !prefs.readingPaper;
    shadow.getElementById('moon-undo').disabled = !undoState;
    shadow.getElementById('moon-status').textContent = statusText;

    for (const [key, suffix, scale] of [
      ['blur', 'px', 1],
      ['sceneBlur', 'px', 1],
      ['veil', '%', 1],
      ['match', '%', 1],
      ['paperGrain', '%', 1],
      ['paperOpacity', '%', 1],
      ['markOpacity', '%', 1],
      ['markThickness', 'px', 1],
      ['fontSize', '%', 1],
      ['lineHeight', '', 0.01],
      ['inkWeight', 'px', 0.01]
    ]) {
      const input = shadow.getElementById(`moon-${key}`);
      const output = shadow.getElementById(`value-${key}`);
      if (input) input.value = String(prefs[key]);
      if (output) {
        const val = scale === 1 ? prefs[key] : (prefs[key] * scale).toFixed(2);
        output.textContent = `${val}${suffix}`;
      }
    }

    shadow.querySelectorAll('[data-ambient-mode]').forEach(btn => {
      const selected = btn.dataset.ambientMode === prefs.mode;
      btn.classList.toggle('selected', selected);
      btn.setAttribute('aria-pressed', String(selected));
    });

    if (!prefs.colorsOn) { updateQuotePreview(); return; }
    shadow.querySelectorAll('[data-color-tab]').forEach(button => {
      const active = button.dataset.colorTab === activeColorTab;
      const key = button.dataset.colorTab;
      button.style.setProperty('--swatch',getEffectiveColor(key) || getThemeHex(key));
      button.toggleAttribute('data-locked',!!prefs[key]);
      button.title = button.textContent + (prefs[key] ? ' · 已锁定' : ' · 随配色变化');
      button.classList.toggle('selected', active);
      button.setAttribute('aria-pressed', String(active));
    });

    const boldBar = shadow.getElementById('moon-bold-emphasis-bar');
    if (boldBar) boldBar.hidden = activeColorTab !== 'boldColor';
    shadow.querySelectorAll('[data-bold-emphasis]').forEach(btn => {
      const selected = btn.dataset.boldEmphasis === prefs.boldEmphasis;
      btn.classList.toggle('selected', selected);
      btn.setAttribute('aria-pressed', String(selected));
    });

    const color = getEffectiveColor(activeColorTab) || getThemeHex(activeColorTab);
    const hex = shadow.getElementById('moon-color-hex');
    if (hex) { hex.value = color; hex.classList.remove('invalid'); }
    syncCompactPicker(color, keepHSV);
    const reset = shadow.getElementById('moon-color-reset');
    if (reset) {
      reset.textContent = prefs[activeColorTab] ? '解锁此色' : '锁定此色';
      reset.setAttribute('aria-pressed',String(!!prefs[activeColorTab]));
    }
    const all = shadow.getElementById('moon-color-apply-all');
    if (all) all.hidden = activeColorTab === 'markColor';

    shadow.querySelectorAll('[data-quote-style]').forEach(button => {
      const selected = button.dataset.quoteStyle === prefs.quoteStyle;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    updateQuotePreview();
  }

  function chooseColor(hex, fromHSV = false) {
    const valid = normalizeHex(hex);
    if (!valid) return false;
    prefs[activeColorTab] = valid;
    if (!fromHSV) savePrefs();
    if (fromHSV) {
      syncCompactPicker(valid, true);
      shadow.getElementById('moon-color-hex').value = valid;
      queueAppearance('color');
      return true;
    }
    updateControls();
    applyExtraAppearance();
    status('已应用 ' + COLOR_TABS.find(([id]) => id === activeColorTab)?.[1] + '颜色 ' + valid);
    return true;
  }

  function currentInks() {
    return Object.fromEntries(COLOR_TABS.map(([key]) => [key, getEffectiveColor(key) || getThemeHex(key)]));
  }

  function readPalettes() {
    const items = JSON.parse(host.localStorage.getItem(PALETTES_KEY) || '[]');
    if (!Array.isArray(items)) throw new Error('配色收藏格式有误');
    return items.filter(item => item && typeof item.name === 'string' && COLOR_TABS.every(([key]) => (key === 'bodyColor' && item.colors?.bodyColor == null) || normalizeHex(item.colors?.[key])));
  }

  function renderPalettes(items, selected) {
    const list = shadow.getElementById('moon-saved-list');
    list.replaceChildren();
    for (const name of items.length ? items.map(item => item.name) : ['暂无收藏']) {
      const option = doc.createElement('option');
      option.textContent = name; option.value = name; list.appendChild(option);
    }
    if (selected) list.value = selected;
    list.disabled = !items.length;
    shadow.getElementById('moon-use-palette').disabled = !items.length;
  }

  function savePalette() {
    const items = readPalettes();
    const input = shadow.getElementById('moon-palette-name');
    let name = input.value.trim();
    if (!name) {
      let index = 1;
      while (items.some(entry => entry.name === '配色' + index)) index++;
      name = '配色' + index;
    }
    if (items.some(entry => entry.name === name)) { status('已存在同名配色，请换一个名称'); return; }
    items.push({name, colors:currentInks()});
    host.localStorage.setItem(PALETTES_KEY, JSON.stringify(items));
    renderPalettes(items, name);
    input.value = '';
    status('已保存「' + name + '」');
  }

  function applyAmbientMode(modeId) {
    if (!AMBIENT_MODES.some(([id]) => id === modeId)) return;
    prefs.mode = modeId;
    if (PRESET_THEMES[modeId]) prefs.veil = PRESET_THEMES[modeId].veil;
    savePrefs();
    applyExtraAppearance(true);
    updateControls();
    const label = AMBIENT_MODES.find(([id]) => id === modeId)?.[1] || modeId;
    status(`已切换至「${label}」氛围预设`);
  }

  const VERSE_KEY = 'moon-paper-message-epigraph-v1';
  const verse = {mode:'shared', shared:'', user:'', char:''};
  let verseStyle;

  function applyVerse() {
    if (!verseStyle) verseStyle = doc.createElement('style');
    const texts = verse.mode === 'shared'
      ? [['[is_user]', verse.shared]]
      : [['[is_user="true" i]', verse.user], ['[is_user="false" i]', verse.char]];
    const rules = [];
    for (const [role, text] of texts) {
      if (!text.trim()) continue;
      // CSS.escape also escapes quotes, backslashes and line breaks inside a CSS string.
      rules.push('#chat .mes' + role + ':not([is_system="true" i])::after { --book-epigraph:"'
        + host.CSS.escape(text) + '" !important; white-space:pre-line; }');
    }
    if (!rules.length) { verseStyle.remove(); return; }
    verseStyle.textContent = rules.join('\n');
    if (!verseStyle.isConnected) doc.head.append(verseStyle);
  }

  function loadVerse() {
    try {
      const value = JSON.parse(host.localStorage.getItem(VERSE_KEY));
      if (value?.mode === 'separate') verse.mode = 'separate';
      for (const key of ['shared','user','char']) {
        if (typeof value?.[key] === 'string') verse[key] = value[key];
      }
    } catch (_) {}
    applyVerse();
  }

  function bindVerse(root) {
    const field = name => root.getElementById('moon-verse-' + name);
    function showMode() {
      field('common').hidden = verse.mode !== 'shared';
      field('roles').hidden = verse.mode === 'shared';
    }
    function save() {
      applyVerse();
      try {
        host.localStorage.setItem(VERSE_KEY,JSON.stringify(verse));
        field('status').textContent = '';
      } catch (_) {
        field('status').textContent = '题记已应用，本次更改未能保存到浏览器。';
      }
    }
    function sync() {
      field('mode').value = verse.mode;
      for (const key of ['shared','user','char']) field(key).value = verse[key];
      field('status').textContent = '';
      showMode();
    }
    sync();
    field('mode').addEventListener('change', () => {
      verse.mode = field('mode').value;
      showMode(); save();
    });
    for (const key of ['shared','user','char']) {
      const input = field(key);
      input.addEventListener('input', () => { verse[key] = input.value; save(); });
    }
    return sync;
  }

  function restoreBackup(data, syncVerse) {
    flushAppearance();
    const wallpaper = readWallpaper() || lastWallpaper;
    saveBackupValues(host.localStorage, {
      [PALETTES_KEY]:data.palettes,
      [VERSE_KEY]:data.verse,
      [KEY]:{...data.prefs, enabled:data.enabled, wallpaperMemories, lastWallpaper:wallpaper}
    });
    Object.assign(verse, data.verse);
    syncVerse();
    applyVerse();
    renderPalettes(data.palettes);
    for (const [name,value] of Object.entries(data.flags)) setFlag(name,value);
    shadow.getElementById('pm-caption').value = flags.caption;
    prefs = data.prefs;
    lastWallpaper = wallpaper;
    manualPaper = true;
    pendingPaper = false;
    inkScene = undefined;
    undoState = lastSaved = '';
    fonts.setEnabled(prefs.fontOn);
    // Save against the current wallpaper before refresh re-reads its local memory.
    if (!enabled && data.enabled) {
      const key = normalizeWallpaperKey(wallpaper);
      if (key && prefs.memoryOn) delete wallpaperMemories[key];
      turnOn();
    } else if (!data.enabled) restore();
    else { savePrefs(); applyExtraAppearance(true); refresh(); }
    updateControls();
  }

  function makeDialog() {
    if (dialog?.isConnected) return dialog;
    dialog = doc.createElement('dialog');
    dialog.id = DIALOG_ID;
    dialog.setAttribute('aria-label', '嘎嘎透明美化');
    const dims = {
      position: 'fixed', inset: '0', margin: 'auto', padding: '0',
      width: 'min(460px, calc(100vw - 24px))', maxWidth: 'calc(100vw - 24px)',
      maxHeight: CSS.supports('height','1dvh') ? '86dvh' : '86vh', border: '0', borderRadius: '14px', background: 'transparent',
      boxShadow: 'none', color: '#262626', overflowY: 'auto', boxSizing: 'border-box'
    };
    for (const [key, value] of Object.entries(dims)) {
      dialog.style.setProperty(key.replace(/[A-Z]/g, m => '-' + m.toLowerCase()), value, 'important');
    }
    const shell = doc.createElement('div'); dialog.appendChild(shell);
    shadow = shell.attachShadow({ mode: 'open' });
    applyPanelPalette();
    shadow.innerHTML = panelMarkup();

    bindCaption(shadow.getElementById('pm-caption'), value => setFlag('caption',value));
    shadow.addEventListener('input', e => {
      const id = e.target?.id;
      if (id==='pm-icons') { setFlag('icons',e.target.value); return; }
      if (id==='pm-world-style') { setFlag('worldStyle',e.target.value); return; }
      if (id==='pm-size') { setFlag('size',e.target.valueAsNumber); return; }
      if (e.target.dataset.pm) {
        setFlag(e.target.dataset.pm,e.target.checked);
        return;
      }
      if (id === 'moon-typesetting-on') {
        flushAppearance();
        prefs.typesettingOn=e.target.checked;
        applyTypesetting(doc.documentElement);
        savePrefs(); updateControls();
        status(!prefs.typesettingOn ? '已恢复主题排版，微调数值已保留' :
          enabled ? '已开启阅读排版' : '开启壁纸同步后应用阅读排版');
        return;
      }
      if (id === 'moon-font-on' || id === 'moon-colors-on') {
        flushAppearance();
        if (id === 'moon-font-on') {
          prefs.fontOn=e.target.checked;
          fonts.setEnabled(prefs.fontOn);
        } else {
          prefs.colorsOn=e.target.checked;
          applyExtraAppearance();
        }
        savePrefs(); updateControls();
        status(id === 'moon-font-on' ? (prefs.fontOn ? '已开启全局字体' : '已恢复主题字体，字体库已保留') :
          (!prefs.colorsOn ? '已恢复主题字色，配色设置已保留' : enabled ? '已开启文字配色' : '开启壁纸同步后应用文字配色'));
        return;
      }
      if (id === 'moon-auto-paper') {
        prefs.autoPaper = e.target.checked;
        pendingPaper = false; inkScene = undefined;
        savePrefs(); applyExtraAppearance(); updateControls(); return;
      }
      if (id === 'moon-paperOpacity') { manualPaper = true; pendingPaper = false; }
      if (id === 'moon-reading-paper' && !e.target.checked) pendingPaper = false;
      if (id === 'moon-text-mode' || id === 'moon-reading-paper') {
        if (id === 'moon-text-mode') prefs.textMode = e.target.value;
        else prefs.readingPaper = e.target.checked;
        savePrefs(); applyExtraAppearance(); updateControls(); return;
      }
      if (id === 'moon-enabled') { e.target.checked ? turnOn() : restore(); return; }
      if (id === 'moon-memoryOn') {
        prefs.memoryOn = !!e.target.checked;
        savePrefs();
        status(prefs.memoryOn ? '已开启按壁纸记忆外观' : '已关闭壁纸外观记忆');
        return;
      }
      if (['moon-hue', 'moon-saturation', 'moon-value'].includes(id)) {
        const map = { 'moon-hue': 'h', 'moon-saturation': 's', 'moon-value': 'v' };
        pickerHSV[map[id]] = Number(e.target.value);
        chooseColor(hsvToHex(pickerHSV), true);
        return;
      }
      if (id === 'moon-color-hex') {
        const valid = normalizeHex(e.target.value);
        e.target.classList.toggle('invalid', e.target.value.trim().length > 0 && !valid);
        if (valid) {
          prefs[activeColorTab] = valid;
          syncCompactPicker(valid);
          applyExtraAppearance();
          updateQuotePreview();
          shadow.getElementById('moon-color-reset').textContent = '解锁此色';
        }
        return;
      }
      const key = id?.startsWith('moon-') ? id.slice(5) : '';
      if (!['paperOpacity', 'blur', 'sceneBlur', 'veil', 'match', 'paperGrain', 'markOpacity', 'markThickness', 'fontSize', 'lineHeight', 'inkWeight'].includes(key)) return;
      prefs[key] = Number(e.target.value);
      const output = shadow.getElementById('value-'+key);
      if (output) output.value = key === 'lineHeight' ? (prefs[key]/100).toFixed(2) :
        key === 'inkWeight' ? (prefs[key]/100).toFixed(2)+'px' : prefs[key]+(['blur','sceneBlur','markThickness'].includes(key) ? 'px' : '%');
      if (['paperOpacity', 'markOpacity', 'markThickness', 'paperGrain', 'fontSize', 'lineHeight', 'inkWeight'].includes(key)) {
        queueAppearance(key);
        return;
      }
      if (!enabled) return;
      if (key === 'veil' || key === 'match' || key === 'sceneBlur') { queueAppearance(key); return; }
      if (key === 'blur') {
        if (blurTimer !== null) host.clearTimeout(blurTimer);
        blurTimer = host.setTimeout(() => { blurTimer = null; updatePanelBlurOnly(); }, 140);
      }
    });

    shadow.addEventListener('change', e => {
      if (e.target.id==='pm-size') return;
      if (e.target.type === 'range') { flushAppearance(); savePrefs(); updateControls(); return; }
      if (e.target.id === 'moon-color-hex') {
        if (!chooseColor(e.target.value)) { status('色号无效，请输入 #RRGGBB 或 #RGB'); updateControls(); }
      }
    });

    shadow.addEventListener('keydown', e => {
      if (e.target?.id === 'moon-color-hex' && e.key === 'Enter') {
        e.preventDefault();
        if (!chooseColor(e.target.value)) status('色号无效，请输入 #RRGGBB 或 #RGB');
        e.target.blur();
      }
    });

    shadow.addEventListener('click', async e => {
      if (e.target.closest('#pm-size-reset')) { setFlag('size',0); return; }
      const modeBtn = e.target.closest('[data-ambient-mode]');
      if (modeBtn) { applyAmbientMode(modeBtn.dataset.ambientMode); return; }

      const tab = e.target.closest('[data-color-tab]');
      if (tab) { activeColorTab = tab.dataset.colorTab; updateControls(); return; }

      const empBtn = e.target.closest('[data-bold-emphasis]');
      if (empBtn) {
        prefs.boldEmphasis = empBtn.dataset.boldEmphasis;
        savePrefs(); updateControls(); applyExtraAppearance();
        status('已切换粗体着重样式');
        return;
      }

      if (e.target.closest('#moon-color-picker')) {
        const area = shadow.getElementById('moon-hsv-editor');
        const swatch = shadow.getElementById('moon-color-picker');
        area.hidden = !area.hidden;
        swatch.setAttribute('aria-expanded', String(!area.hidden));
        if (!area.hidden) syncCompactPicker(getEffectiveColor(activeColorTab) || getThemeHex(activeColorTab));
        return;
      }

      const option = e.target.closest('[data-quote-style]');
      if (option) { prefs.quoteStyle = option.dataset.quoteStyle; savePrefs(); updateControls(); applyExtraAppearance(); return; }

      if (e.target.closest('#moon-follow-all')) {
        resetInkOverrides();
        savePrefs(); applyExtraAppearance(); updateControls();
        status('五项颜色已设为跟随壁纸');
        return;
      }
      if (e.target.closest('#moon-color-reset')) {
        prefs[activeColorTab] = prefs[activeColorTab] ? null : getEffectiveColor(activeColorTab) || getThemeHex(activeColorTab);
        savePrefs(); applyExtraAppearance(); updateControls(); return;
      }

      if (e.target.closest('#moon-color-apply-all')) {
        const color = normalizeHex(shadow.getElementById('moon-color-hex').value);
        if (!color) { status('先输入正确的颜色'); return; }
        for (const k of ['bodyColor', 'quoteColor', 'italicColor', 'boldColor']) prefs[k] = color;
        savePrefs(); updateControls(); applyExtraAppearance(); status('四种文字颜色已统一为 ' + color); return;
      }

      if (e.target.closest('#moon-save-palette, #moon-use-palette')) {
        try {
          if (e.target.id === 'moon-save-palette') savePalette();
          else {
            const selected = shadow.getElementById('moon-saved-list').value;
            const entry = readPalettes().find(item => item.name === selected);
            if (!entry) { renderPalettes(readPalettes()); status('请重新选择收藏'); return; }
            for (const [key] of COLOR_TABS) prefs[key] = entry.colors[key] ?? null;
            savePrefs(); applyExtraAppearance(); updateControls();
            status('已应用「' + entry.name + '」，下次换图自动跟随壁纸');
          }
        } catch (_) {
          status('配色收藏读写失败，请检查浏览器本地存储');
        }
        return;
      }

      if (e.target.closest('[data-export], [data-import]')) {
        const exporting = !!e.target.closest('[data-export]');
        const field = shadow.getElementById('moon-code');
        shadow.getElementById('moon-code-box').hidden = false;
        shadow.getElementById('moon-read-code').hidden = exporting;
        field.readOnly = exporting;
        field.placeholder = exporting ? '' : '粘贴配色码';
        field.value = exporting ? JSON.stringify({...prefs, ...currentInks()}) : '';
        field.focus();
        if (!exporting) { status('粘贴后点「应用配色码」'); return; }
        field.select();
        try {
          await host.navigator.clipboard.writeText(field.value);
          status('配色码已复制，也可从文本框手动复制');
        } catch (_) {
          status('配色码已生成，请手动复制文本框中的内容');
        }
        return;
      }

      if (e.target.closest('#moon-read-code')) {
        const raw = shadow.getElementById('moon-code').value.trim();
        try {
          const parsed = JSON.parse(raw);
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !Object.keys(DEFAULTS).some(k=>k in parsed)) throw new Error('参数无效');
          applyStoredPrefs({...parsed,fontOn:prefs.fontOn,colorsOn:prefs.colorsOn,typesettingOn:prefs.typesettingOn});
          savePrefs(); applyExtraAppearance(true); updateControls();
          if (enabled) updatePanelBlurOnly();
          status('配色方案导入成功！');
        } catch (_) {
          status('导入失败：配色码格式不正确');
        }
        return;
      }

      if (e.target.closest('[data-close]')) { dialog.close(); return; }
      if (e.target.closest('#moon-undo') && undoState) {
        applyStoredPrefs(JSON.parse(undoState)); fonts.setEnabled(prefs.fontOn); undoState = ''; lastSaved = '';
        savePrefs(); applyExtraAppearance(true); updateControls();
        if (enabled) updatePanelBlurOnly();
        return;
      }
      if (e.target.closest('[data-off]')) { enabled ? restore() : turnOn(); return; }
      if (e.target.closest('[data-reset]')) {
        manualPaper = false; pendingPaper = false; inkScene = undefined;
        prefs = { ...DEFAULTS };
        fonts.setEnabled(prefs.fontOn);
        activeColorTab = 'bodyColor';
        if (source) delete wallpaperMemories[normalizeWallpaperKey(source)];
        savePrefs(); applyExtraAppearance(true); updateControls();
        if (enabled) refresh();
      }
    });

    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    try { renderPalettes(readPalettes()); } catch (_) { renderPalettes([]); status('无法读取配色收藏'); }
    const syncVerse = bindVerse(shadow);
    bindBackup(shadow, () => ({flags, prefs, enabled, verse, palettes:readPalettes()}),
      data => restoreBackup(data, syncVerse));
    bookmarks?.bind(shadow);
    doc.body.appendChild(dialog);
    fonts.attach(shadow);
    return dialog;
  }

  function previewUrl() {
    if (scene?.preview) return scene.preview;
    if (!scene?.crop || !cachedImage || cachedUrl!==source) return source;
    const {x,y,w,h,dx,dy,dw,dh}=scene.crop;
    const strip=Math.min(h,w/3);
    const canvas=doc.createElement('canvas');
    canvas.width=480; canvas.height=Math.max(1,Math.round(480*strip/w));
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=cssRGB(themeFallback());
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.scale(canvas.width/w,canvas.height/strip);
    ctx.drawImage(cachedImage,dx-x,dy-y-(h-strip)/2,dw,dh);
    scene.preview=canvas.toDataURL('image/jpeg',.84);
    return scene.preview;
  }

  function updateQuotePreview() {
    if (shadow) {
      const card = shadow.getElementById('moon-preview-box');
      let url;
      try { url = previewUrl(); }
      catch (_) {
        // A blocked canvas export must not disable or overwrite the user's settings.
        url = source;
        if (scene) scene.preview = source;
      }
      if (previewImage !== url) {
        previewImage = url;
        card.style.setProperty('--sample-image', url ? cssUrl(url) : 'none');
      }
      card.style.setProperty('--sample-filter', (prefs.sceneBlur ? 'blur('+Math.min(8,prefs.sceneBlur*.6)+'px) ' : '') +
        (prefs.mode === 'dark' ? 'brightness(.46) saturate(.82)' : 'brightness(1)'));
      card.style.setProperty('--sample-shape',roundedWash);
      card.style.fontSize = prefs.typesettingOn ? (15*prefs.fontSize/100)+'px' : '';
      card.style.lineHeight = prefs.typesettingOn ? prefs.lineHeight/100 : '';
      shadow.getElementById('moon-preview-note').textContent = !source ? '文字预览' :
        scene ? '当前壁纸 · 聊天区预览' : '壁纸预览 · 取色不可用时沿用主题色';
      shadow.getElementById('moon-nested-preview').style.color = getEffectiveColor('italicColor') || getThemeHex('italicColor');
    }
    const demo = shadow?.getElementById('moon-quote-preview');
    const bodyDemo = shadow?.getElementById('moon-body-preview');
    const italicDemo = shadow?.getElementById('moon-italic-preview');
    const boldDemo = shadow?.getElementById('moon-bold-preview');

    if (shadow && (!prefs.colorsOn || !enabled)) {
      shadow.getElementById('moon-preview-note').textContent='主题字色预览';
      for (const [role,key] of [['body','body'],['quote','quote'],['italic','italic'],['nested','italic'],['bold','bold']]) {
        const sample=shadow.getElementById('moon-'+role+'-preview');
        sample.style.cssText=''; sample.style.color=getThemeHex(key+'Color');
      }
      return;
    }
    const bodyCol = getEffectiveColor('bodyColor');
    const italicCol = getEffectiveColor('italicColor') || 'var(--SmartThemeEmColor, inherit)';
    const boldCol = getEffectiveColor('boldColor') || bodyCol;

    if (bodyDemo) {
      bodyDemo.style.color = bodyCol;
      bodyDemo.style.webkitTextStroke = prefs.typesettingOn ? `${(prefs.inkWeight / 100).toFixed(2)}px currentColor` : '';
    }
    if (italicDemo) italicDemo.style.color = italicCol;
    if (boldDemo) {
      boldDemo.style.cssText = '';
      boldDemo.style.color = boldCol;
      if (prefs.boldEmphasis === 'dot') {
        boldDemo.style.textEmphasis = `filled dot ${boldCol}`;
        boldDemo.style.webkitTextEmphasis = `filled dot ${boldCol}`;
        boldDemo.style.textEmphasisPosition = 'under right';
      } else if (prefs.boldEmphasis === 'circle') {
        boldDemo.style.textEmphasis = `open circle ${boldCol}`;
        boldDemo.style.webkitTextEmphasis = `open circle ${boldCol}`;
        boldDemo.style.textEmphasisPosition = 'under right';
      } else if (prefs.boldEmphasis === 'sesame') {
        boldDemo.style.textEmphasis = `filled sesame ${boldCol}`;
        boldDemo.style.webkitTextEmphasis = `filled sesame ${boldCol}`;
        boldDemo.style.textEmphasisPosition = 'under right';
      } else if (prefs.boldEmphasis === 'underline') {
        boldDemo.style.textDecoration = `underline solid ${boldCol}`;
        boldDemo.style.textUnderlineOffset = '0.2em';
      }
    }

    if (!demo) return;
    const ink = getEffectiveColor('markColor') || getThemeHex('markColor');
    const h = normalizeHex(ink) || '#6589AA';
    const accent = `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${prefs.markOpacity / 100})`;
    demo.style.cssText = '';
    demo.style.color = getEffectiveColor('quoteColor') || getThemeHex('quoteColor');
    if (['solid', 'dashed', 'dotted', 'wavy', 'double'].includes(prefs.quoteStyle)) {
      demo.style.textDecoration = `underline ${prefs.quoteStyle} ${accent}`;
      demo.style.textDecorationThickness = `${prefs.markThickness}px`;
      demo.style.textUnderlineOffset = '.2em';
    } else if (prefs.quoteStyle === 'marker') {
      demo.style.background = `linear-gradient(to top, ${accent} 0 35%,transparent 35%)`;
    } else if (prefs.quoteStyle === 'highlight') {
      demo.style.background = accent; demo.style.padding = '.03em .12em'; demo.style.borderRadius = '.12em';
    } else if (prefs.quoteStyle === 'frame') {
      demo.style.boxShadow = `inset 0 0 0 1px ${accent}`; demo.style.padding = '.04em .14em'; demo.style.borderRadius = '.14em';
    }
  }

  let bookmarks;
  // Both the native extension drawer and the standalone dialog use this path.
  function setFlag(key,value) {
    if (disposed || !Object.prototype.hasOwnProperty.call(flags,key) || flags[key]===value) return;
    change(key,value);
    if (key==='icons' || key==='size' || key==='caption') { updateIconControls(); return; }
    if (key==='bookmarks') {
      bookmarks?.dispose();
      bookmarks=flags.bookmarks ? createBookmarks(host, () => dialog, status) : null;
      if (shadow) bookmarks?.bind(shadow);
    }
    if (key==='strong') {
      doc.getElementById(EFFECT_STYLE_ID)?.remove();
      typography.repaint();
      inkScene=undefined;
      if (enabled) {
        makeEffectStyle();
        if (!checkWallpaper()) applyExtraAppearance(true);
      }
    }
    updateControls();
  }

  function showControls() {
    try {
      if (!initialize()) { console.warn('[嘎嘎透明美化] 未找到酒馆主页面'); return; }
      const el = makeDialog();
      if (!el.open) el.showModal();
      updateControls(); bookmarks?.render();
    } catch (e) {
      console.error('[嘎嘎透明美化] 打开失败', e);
      host?.toastr?.error('控制台打开失败，已保留当前美化设置。', '嘎嘎透明美化');
    }
  }

  function dispose() {
    if (disposed) return;
    host?.cancelAnimationFrame(appearanceFrame); appearanceFrame=0;
    verseStyle?.remove();
    bookmarks?.dispose();
    fonts?.dispose();
    restore(false); disposed = true;
    revokeBlurUrl();
    cachedImage = null; cachedUrl = '';
    dialog?.remove(); dialog = null; shadow = null;
    menuEntry?.remove(); menuEntry = null;
    doc?.getElementById(EFFECT_STYLE_ID)?.remove();
    if (host?.[SINGLETON]?.dispose === dispose) delete host[SINGLETON];
  }

  let fonts, typography;
  function initialize() {
    if (host || disposed) return !!host;
    host = window;
    if (!host) return false;
    doc = host.document;
    host[SINGLETON]?.dispose?.();
    host[SINGLETON] = { dispose };
    typography=createTypography(doc, flags);
    loadVerse();
    loadPrefs();
    lastSaved = JSON.stringify(prefs);
    fonts=createFontLibrary(host, typography, prefs.fontOn);
    if (flags.bookmarks) bookmarks=createBookmarks(host, () => dialog, status);
    for (const key of Object.keys(COLORS)) themeDefaults[key] = getThemeHex(key);
    if (savedEnabled) turnOn();
    return true;
  }

  let menuEntry = null;
  function addWandEntry() {
    if (disposed) return false;
    if (!initialize()) return false;
    const main = host;
    const menu = main?.document?.getElementById('extensionsMenu');
    if (!menu) return false;
    if (menuEntry?.parentNode === menu) return true;
    const existing = main.document.getElementById(MENU_ID);
    if (existing) existing.remove();

    const item = main.document.createElement('div');
    item.id = MENU_ID;
    item.className = 'list-group-item flex-container flexGap5';
    item.setAttribute('role', 'button');
    item.setAttribute('tabindex', '0');
    item.setAttribute('aria-label', '打开嘎嘎透明美化');

    const icon = main.document.createElement('div');
    icon.className = 'fa-fw fa-solid fa-moon extensionsMenuExtensionButton';
    icon.setAttribute('aria-hidden', 'true');
    const label = main.document.createElement('span');
    label.textContent = '嘎嘎透明美化';
    label.style.whiteSpace = 'nowrap';
    item.append(icon, label);

    item.addEventListener('click', e => {
      e.preventDefault();
      showControls();
    });
    item.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        item.click();
      }
    });
    menu.appendChild(item);
    menuEntry = item;
    return true;
  }

  try {
    initialize();
    return {open:showControls, attachMenu:addWandEntry, setFlag, dispose};
  } catch (error) {
    dispose();
    throw error;
  }
}
