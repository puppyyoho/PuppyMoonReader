import { defaultCaption, iconRules } from './icons.js?v=1.4.0';
import { priorityCSS } from './compat.js?v=1.4.0';

export function mountIsland() {
  // 纸月灵动岛：在固定尺寸的顶栏内独立移动胶囊外观。
  const SINGLETON = '__moonIslandClickV1';
  const STYLE_ID = 'moon-island-click-v1-style';
  const TRIGGER_ID = 'moon-island-trigger';
  const ACTIVE = 'moon-island-mounted';
  const EXPANDED = 'moon-island-expanded';
  const ANIMATED = 'moon-island-animated';

  const host = window;
  const doc = host.document;
  host[SINGLETON]?.dispose?.();
  const holder = doc.getElementById('top-settings-holder');
  if (!holder) return;
  let disposed = false;
  let wasDrawerOpen = false;
  let isExpanded = false;

  const css = `
/* 设置抽屉与预设编辑窗分属两个层叠上下文，编辑窗应在抽屉上方。 */
html.${ACTIVE} {
  --moon-island-open-layer: 4005;
  --pm-safe-top: var(--tt-inset-top, env(safe-area-inset-top, 0px));
  --pm-safe-bottom: var(--tt-viewport-bottom-inset, var(--tt-inset-bottom, env(safe-area-inset-bottom, 0px)));
  --pm-safe-side: max(var(--tt-inset-left, env(safe-area-inset-left, 0px)), var(--tt-inset-right, env(safe-area-inset-right, 0px)));
  --pm-bar-width: calc(100vw - 16px - 2 * var(--pm-safe-side));
}
html.${ACTIVE} :is(#completion_prompt_manager_popup, #openai_prompt_manager_popup) {
  z-index: calc(var(--moon-island-open-layer) + 1) !important;
}

html.${ACTIVE} #top-bar { display: none !important; }

/* 只在普通聊天布局释放顶部空间；不干扰立绘模式。 */
html.${ACTIVE} body:not(.waifuMode) #sheld {
  top: 0 !important;
  height: 100vh !important;
  max-height: 100vh !important;
  height: var(--doc-height, 100vh) !important;
  max-height: var(--doc-height, 100vh) !important;
}
@supports (height: 100dvh) {
  html.${ACTIVE} body:not(.waifuMode) #sheld {
    height: min(100dvh, var(--doc-height, 100dvh)) !important;
    max-height: min(100dvh, var(--doc-height, 100dvh)) !important;
  }
}
html.${ACTIVE} body:not(.waifuMode) #chat {
  max-height: calc(100vh - var(--bottomFormBlockSize)) !important;
  max-height: calc(100dvh - var(--bottomFormBlockSize)) !important;
}

/* 固定原生栏的位置，抽屉始终相对视口居中。 */
html.${ACTIVE} #top-settings-holder {
  position: fixed !important;
  top: calc(var(--pm-safe-top) + 6px) !important;
  left: 0 !important;
  right: 0 !important;
  margin: 0 auto !important;
  transform: none !important;
  width: min(720px, var(--pm-bar-width)) !important;
  max-width: var(--pm-bar-width) !important;
  height: 40px !important;
  min-height: 40px !important;
  padding: 0 4px !important;
  box-sizing: border-box !important;
  border: 0 !important;
  border-radius: 20px !important;
  background: transparent !important;
  background-image: none !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  pointer-events: none !important;
  z-index: 3005 !important;
  display: flex !important;
  flex-flow: row nowrap !important;
  align-items: center !important;
  gap: 0 !important;
}
/* Equal slots for visible drawers, independent of theme glyph widths and the
   strong color override. Do not override display on hidden drawers. */
html.${ACTIVE} #top-settings-holder > .drawer {
  flex: 1 1 0 !important;
  max-width: none !important;
}
html.${ACTIVE} #top-settings-holder > .drawer,
html.${ACTIVE} #top-settings-holder > .drawer > .drawer-toggle,
html.${ACTIVE} #top-settings-holder > .drawer > .drawer-toggle > .drawer-icon {
  box-sizing: border-box !important;
  min-width: 0 !important;
  min-height: 0 !important;
  height: 100% !important;
  margin: 0 !important;
  padding: 0 !important;
  inset: auto !important;
}
html.${ACTIVE} #top-settings-holder > .drawer > .drawer-toggle,
html.${ACTIVE} #top-settings-holder > .drawer > .drawer-toggle > .drawer-icon {
  display: flex !important;
  width: 100% !important;
  align-items: center !important;
  justify-content: center !important;
  text-indent: 0 !important;
  transform: none !important;
}

/* 三块表面相接：中段只伸缩，端盖各自移动，圆角和两端的描边随之保留。 */
html.${ACTIVE} #top-settings-holder > .moon-island-surface {
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  transform-origin: 50% 0;
  transform: translateY(2px) scaleY(.65);
}
html.${ACTIVE} #top-settings-holder > .moon-island-surface,
html.${ACTIVE} #top-settings-holder > .moon-island-surface > span {
  transition: none !important;
}
html.${ACTIVE} .moon-island-surface > span {
  position: absolute;
  top: 0;
  bottom: 0;
  box-sizing: border-box;
  background:var(--moon-bar-wash,rgba(155,155,155,.16)) !important;
  border:1px solid var(--moon-bar-edge,rgba(128,128,128,.35));
}
html.${ACTIVE} .moon-island-surface > .moon-island-left,
html.${ACTIVE} .moon-island-surface > .moon-island-right {
  width: 20px;
}
html.${ACTIVE} .moon-island-surface > .moon-island-left {
  left: 0;
  border-right: 0;
  border-radius: 20px 0 0 20px;
  transform-origin: right center;
  transform: translateX(var(--moon-cap-travel)) scaleX(.65);
}
html.${ACTIVE} .moon-island-surface > .moon-island-right {
  right: 0;
  border-left: 0;
  border-radius: 0 20px 20px 0;
  transform-origin: left center;
  transform: translateX(calc(-1 * var(--moon-cap-travel))) scaleX(.65);
}
html.${ACTIVE} .moon-island-surface > .moon-island-center {
  left: 20px;
  right: 20px;
  border-left: 0;
  border-right: 0;
  transform: scaleX(var(--moon-center-scale));
}
html.${ACTIVE} #top-settings-holder#top-settings-holder::after { content:none !important; }

/* 收起时关闭抽屉切换按钮触摸与显示 */
html.${ACTIVE} #top-settings-holder > .drawer > .drawer-toggle {
  pointer-events: none !important;
}
html.${ACTIVE} #top-settings-holder > .drawer > .drawer-toggle > .drawer-icon {
  opacity: 0 !important;
  pointer-events: none !important;
  transition: none !important;
}

/* 题字使用真实按钮，透明热区向下延伸，避开正文的点击区域。 */
html.${ACTIVE} #top-settings-holder > #${TRIGGER_ID} {
  position: absolute !important;
  top: 3px !important;
  left: 0 !important;
  right: 0 !important;
  margin: 0 auto !important;
  z-index: 3 !important;
  display: block !important;
  box-sizing: border-box !important;
  width: var(--moon-caption-width, 162px) !important;
  max-width: 100% !important;
  height: 24px !important;
  min-height: 0 !important;
  padding: 0 8px !important;
  font: 500 12px/24px "Songti SC","STSong","Noto Serif CJK SC","SimSun",serif !important;
  letter-spacing: .16em !important;
  text-indent: .16em !important;
  text-align: center !important;
  white-space: nowrap !important;
  overflow: visible !important;
  color: var(--moon-bar-ink,var(--SmartThemeBodyColor,#373934)) !important;
  -webkit-text-fill-color: currentColor !important;
  text-shadow: 0 0 2px var(--moon-bar-tint,transparent) !important;
  border: 0 !important;
  border-radius: 999px !important;
  background: transparent !important;
  transition: none !important;
  box-shadow: none !important;
  cursor: pointer !important;
  pointer-events: auto !important;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
html.${ACTIVE} #top-settings-holder > #${TRIGGER_ID}::before {
  content:"" !important;
  position:absolute !important;
  inset:-3px 0 -12px !important;
  background:none !important;
}
html.${ACTIVE} #top-settings-holder > #${TRIGGER_ID}::after {content:none !important;}
html.${ACTIVE} #top-settings-holder > #${TRIGGER_ID}:focus-visible {
  outline: 1px dotted currentColor !important;
  outline-offset: 2px !important;
}

/* 展开后恢复原生按钮交互。 */
html.${ACTIVE} #top-settings-holder.${EXPANDED} {
  z-index: var(--moon-island-open-layer) !important;
}
html.${ACTIVE} #top-settings-holder.${EXPANDED} > .moon-island-surface,
html.${ACTIVE} #top-settings-holder.${EXPANDED} > .moon-island-surface > span {
  transform: none;
  transition: transform 240ms cubic-bezier(.22, .82, .25, 1) !important;
}
/* 胶囊留白仍接收点按，交互状态只作用于表面及原生按钮。 */
html.${ACTIVE} #top-settings-holder.${EXPANDED} > .moon-island-surface {
  pointer-events: auto;
}
html.${ACTIVE} #top-settings-holder.${EXPANDED} > #${TRIGGER_ID} {
  opacity: 0 !important;
  transition: opacity 80ms ease, visibility 0s 80ms !important;
  visibility: hidden !important;
  pointer-events: none !important;
}
html.${ACTIVE} #top-settings-holder.${EXPANDED} > .drawer > .drawer-toggle,
html.${ACTIVE} #top-settings-holder.${EXPANDED} > .drawer > .drawer-toggle > .drawer-icon {
  pointer-events: auto !important;
}
html.${ACTIVE} #top-settings-holder.${EXPANDED} > .drawer > .drawer-toggle > .drawer-icon {
  opacity: 1 !important;
  transition: opacity 140ms ease !important;
}

/* 首次注入不执行过渡动画 */
html.${ACTIVE}:not(.${ANIMATED}) #top-settings-holder > .moon-island-surface,
html.${ACTIVE}:not(.${ANIMATED}) #top-settings-holder > .moon-island-surface > span,
html.${ACTIVE}:not(.${ANIMATED}) #top-settings-holder > #${TRIGGER_ID},
html.${ACTIVE}:not(.${ANIMATED}) #top-settings-holder > .drawer > .drawer-toggle > .drawer-icon {
  transition: none !important;
}

/* 原生抽屉统一相对于整个屏幕视口水平居中对齐 */
html.${ACTIVE} #top-settings-holder > .drawer > .drawer-content,
html.${ACTIVE} #top-settings-holder > .drawer > .drawer-content.fillLeft,
html.${ACTIVE} #top-settings-holder > .drawer > .drawer-content.fillRight {
  position: fixed !important;
  top: calc(var(--pm-safe-top) + 52px) !important;
  left: 0 !important;
  right: 0 !important;
  margin-left: auto !important;
  margin-right: auto !important;
  transform: none !important;
  width: min(720px, var(--pm-bar-width)) !important;
  max-width: var(--pm-bar-width) !important;
  max-height: calc(var(--doc-height, 100vh) - var(--pm-safe-top) - var(--pm-safe-bottom) - 60px) !important;
  max-height: calc(min(100dvh, var(--doc-height, 100dvh)) - var(--pm-safe-top) - var(--pm-safe-bottom) - 60px) !important;
  box-sizing: border-box !important;
  border-radius: 16px !important;
  pointer-events: auto !important;
}

/* Only the island's entrance animates. Keep native drawers instant at every width. */
html.${ACTIVE} #top-settings-holder > .drawer > .drawer-content.closedDrawer:not(.openDrawer,.open) {
  pointer-events: none !important;
}
html.${ACTIVE} #top-settings-holder > .drawer > .drawer-content.openDrawer {
  translate: none !important;
  clip-path: none !important;
  visibility: visible !important;
  opacity: 1 !important;
}
html.${ACTIVE} #top-settings-holder > .drawer > .drawer-content,
html.${ACTIVE} #top-settings-holder .inline-drawer-content {
  transition: none !important;
  animation: none !important;
}
html.${ACTIVE} #top-settings-holder > .drawer > .drawer-toggle,
html.${ACTIVE} #top-settings-holder .inline-drawer-toggle {
  touch-action: manipulation;
}

@media (prefers-reduced-motion: reduce) {
  html.${ACTIVE} #top-settings-holder > .moon-island-surface,
  html.${ACTIVE} #top-settings-holder > .moon-island-surface > span {
    will-change: auto;
  }
  html.${ACTIVE} #top-settings-holder#top-settings-holder > .moon-island-surface,
  html.${ACTIVE} #top-settings-holder#top-settings-holder > .moon-island-surface > span,
  html.${ACTIVE} #top-settings-holder#top-settings-holder > #${TRIGGER_ID},
  html.${ACTIVE} #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle > .drawer-icon {
    transition: none !important;
  }
}
`;

  const style = doc.createElement('style');
  style.id = STYLE_ID;
  // Layered important geometry wins over ordinary theme overrides.
  style.textContent = priorityCSS(css);
  doc.head.appendChild(style);

  const iconStyle = doc.createElement('style');
  let currentMode, currentSize;
  function setIcons(mode,size) {
    if (mode!==currentMode) {
      currentMode=mode;
      iconStyle.textContent=mode==='theme' ? '' : priorityCSS(iconRules(mode));
      if (mode==='theme') iconStyle.remove();
      else if (!iconStyle.isConnected) doc.head.append(iconStyle);
    }
    if (size===currentSize && holder.dataset.pmIcons===mode) return;
    currentSize=size;
    holder.dataset.pmIcons=mode;
    if (size) holder.style.setProperty('--pm-icon-size',size+'px');
    else holder.style.removeProperty('--pm-icon-size');
    holder.toggleAttribute('data-pm-sized',!!size);
  }

  const surface = doc.createElement('span');
  surface.className = 'moon-island-surface';
  surface.setAttribute('aria-hidden', 'true');
  for (const side of ['left', 'center', 'right']) {
    const piece = doc.createElement('span');
    piece.className = 'moon-island-' + side;
    surface.appendChild(piece);
  }
  holder.appendChild(surface);

  // 收起时两端各 13px，题字始终在变换层之外，避免字形拉伸。
  let surfaceWidth = 0, captionWidth = 164;
  // 只在挂载或尺寸变化时量取宽度，点按和动效期间无需逐帧测量。
  function syncSurface(width) {
    if (width <= 40) return;
    surfaceWidth = width;
    const middle = width - 40;
    const closedMiddle = Math.min(captionWidth - 26, middle);
    surface.style.setProperty('--moon-center-scale', String(closedMiddle / middle));
    surface.style.setProperty('--moon-cap-travel', (middle - closedMiddle) / 2 + 'px');
  }
  function measureSurface() {
    syncSurface(surface.getBoundingClientRect().width);
  }

  const trigger = doc.createElement('button');
  trigger.id = TRIGGER_ID;
  trigger.type = 'button';
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', 'top-settings-holder');
  holder.appendChild(trigger);
  function setCaption(value) {
    const text = value || defaultCaption;
    if (trigger.textContent === text) return;
    trigger.textContent = text;
    trigger.setAttribute('aria-label', text + '，展开顶部功能栏');
    captionWidth = Math.max(104, Array.from(text).length * 15 + 30);
    trigger.style.setProperty('--moon-caption-width', (captionWidth - 2) + 'px');
    syncSurface(surfaceWidth);
  }
  setCaption();

  let drawers = [];
  const hasOpenDrawer = () => drawers.some(d => d.classList.contains('openDrawer') || d.classList.contains('open'));
  let switchFrame = 0;

  // SillyTavern waits for the outgoing animation if it finds an unpinned
  // openDrawer. With the animation off, close only the previous
  // native pair and let the original click open and initialize the next one.
  function prepareSwitch(event) {
    if (!isExpanded || event.defaultPrevented || event.button > 0) return;
    const toggle = event.target.closest?.('.drawer-toggle');
    if (toggle?.parentElement?.parentElement !== holder || toggle.matches('[aria-disabled="true"],:disabled')) return;
    const target = toggle.parentElement.querySelector(':scope > .drawer-content.closedDrawer');
    if (!target || !drawers.includes(target) || target.matches('.openDrawer,.open,.resizing')) return;
    for (const old of drawers) {
      if (!old.matches('.openDrawer:not(.pinnedOpen,.resizing)')) continue;
      const icon = old.parentElement?.querySelector(':scope > .drawer-toggle .openIcon:not(.drawerPinnedOpen)');
      if (!icon) continue;
      icon.classList.replace('openIcon','closedIcon');
      old.classList.replace('openDrawer','closedDrawer');
      // Mutation observers may run between capture and the native click.
      if (!switchFrame) switchFrame = host.requestAnimationFrame(() => {
        switchFrame = 0;
        if (!disposed && !hasOpenDrawer()) setExpanded(false);
      });
    }
  }

  // Run after the delegated handler. Complete just this header's slide, leaving
  // jQuery's global animation settings, other panels and toggle callbacks alone.
  function finishInlineSlide(event) {
    if (!holder.contains(event.target)) return;
    const header = event.target.closest?.('.inline-drawer-toggle');
    if (!header || event.target.closest('input,textarea,select,.text_pole')) return;
    const body = header.closest('.inline-drawer')?.querySelector(':scope > .inline-drawer-content');
    const jq = host.jQuery || host.$;
    if (!body || body.style.overflow !== 'hidden' || !jq?.fn?.slideToggle) return;
    const slide = jq(body);
    if (slide.is(':animated')) slide.stop(false,true);
  }

  function setExpanded(open) {
    if (disposed) return;
    const next = !!open || hasOpenDrawer();
    if (next === isExpanded) return;
    isExpanded = next;
    holder.classList.toggle(EXPANDED, next);
    trigger.setAttribute('aria-expanded', String(next));
  }

  function onTriggerClick(e) {
    e.preventDefault();
    e.stopPropagation();
    setExpanded(true);
  }

  function onOutsidePointer(e) {
    if (!isExpanded) return;
    if (holder.contains(e.target) && e.target !== surface) return;
    setExpanded(false);
  }

  function onKeyDown(e) {
    if (e.key === 'Escape' && isExpanded && !hasOpenDrawer()) setExpanded(false);
  }


  // Rebind only when a host adds or replaces a top-level drawer.
  const observer = new host.MutationObserver(records => {
    if (disposed) return;
    if (records.some(record => record.type === 'childList')) bindDrawers();
    const nowOpen = hasOpenDrawer();
    if (nowOpen !== wasDrawerOpen) {
      wasDrawerOpen = nowOpen;
      if (nowOpen || !switchFrame) setExpanded(nowOpen);
    }
  });
  function bindDrawers() {
    observer.disconnect();
    drawers = [...holder.querySelectorAll(':scope > .drawer > .drawer-content')];
    observer.observe(holder, {childList:true});
    for (const content of drawers) observer.observe(content, {attributeFilter:['class']});
  }
  bindDrawers();
  wasDrawerOpen = hasOpenDrawer();
  isExpanded = !wasDrawerOpen;
  setExpanded(wasDrawerOpen);

  trigger.addEventListener('click', onTriggerClick);
  holder.addEventListener('click', prepareSwitch, true);
  host.addEventListener('click', finishInlineSlide);
  doc.addEventListener('pointerdown', onOutsidePointer, { capture: true, passive: true });
  doc.addEventListener('keydown', onKeyDown, true);
  doc.documentElement.classList.add(ACTIVE);

  measureSurface();
  const sizeObserver = host.ResizeObserver && new host.ResizeObserver(([entry]) => {
    if (!disposed) syncSurface(entry.contentRect.width);
  });
  if (sizeObserver) sizeObserver.observe(surface);
  else host.addEventListener('resize', measureSurface);

  let animationFrame1 = 0;
  let animationFrame2 = 0;
  const raf = host.requestAnimationFrame?.bind(host) || ((fn) => fn());
  animationFrame1 = raf(() => {
    if (disposed) return;
    animationFrame2 = raf(() => {
      if (!disposed) doc.documentElement.classList.add(ANIMATED);
    });
  });

  function dispose() {
    if (disposed) return;
    disposed = true;
    observer.disconnect();
    if (switchFrame) host.cancelAnimationFrame(switchFrame);
    holder.removeEventListener('click', prepareSwitch, true);
    host.removeEventListener('click', finishInlineSlide);
    trigger.removeEventListener('click', onTriggerClick);
    doc.removeEventListener('pointerdown', onOutsidePointer, { capture: true });
    doc.removeEventListener('keydown', onKeyDown, true);
    holder.classList.remove(EXPANDED);
    doc.documentElement.classList.remove(ACTIVE, ANIMATED);
    if (host.cancelAnimationFrame) {
      host.cancelAnimationFrame(animationFrame1);
      host.cancelAnimationFrame(animationFrame2);
    }
    sizeObserver?.disconnect();
    host.removeEventListener('resize', measureSurface);
    surface.remove();
    trigger.remove();
    style.remove();
    iconStyle.remove();
    delete holder.dataset.pmIcons;
    holder.removeAttribute('data-pm-sized');
    holder.style.removeProperty('--pm-icon-size');
    if (host[SINGLETON]?.dispose === dispose) delete host[SINGLETON];
  }

  host[SINGLETON] = { dispose, setIcons, setCaption };
  return host[SINGLETON];
}
