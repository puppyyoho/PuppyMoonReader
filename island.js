import { defaultCaption, iconRules } from './icons.js?v=1.1.2';
import { priorityCSS } from './compat.js?v=1.1.2';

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
  height: 100dvh !important;
  max-height: 100dvh !important;
}
html.${ACTIVE} body:not(.waifuMode) #chat {
  max-height: calc(100vh - var(--bottomFormBlockSize)) !important;
  max-height: calc(100dvh - var(--bottomFormBlockSize)) !important;
}

/* 固定原生栏的位置，抽屉始终相对视口居中。 */
html.${ACTIVE} #top-settings-holder {
  position: fixed !important;
  top: calc(env(safe-area-inset-top, 0px) + 6px) !important;
  left: 0 !important;
  right: 0 !important;
  margin: 0 auto !important;
  transform: none !important;
  width: min(720px, calc(100vw - 16px)) !important;
  max-width: calc(100vw - 16px) !important;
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

  --moon-island-base: var(--moon-ui-menu-color, #D0D1CA);
  --moon-island-soft: var(--moon-ui-control-color, #C0C4B9);
  --moon-island-edge: var(--moon-ui-border-color, #94988B);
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
  transition: transform 210ms cubic-bezier(.35, 0, .22, 1);
  /* Only transforms animate; no persistent compositor hint. */
}
html.${ACTIVE} .moon-island-surface > span {
  position: absolute;
  top: 0;
  bottom: 0;
  box-sizing: border-box;
  background-color: color-mix(in srgb, var(--moon-island-base) 16%, transparent);
  background-image: linear-gradient(180deg,
    color-mix(in srgb, var(--moon-island-base) 24%, transparent),
    color-mix(in srgb, var(--moon-island-soft) 10%, transparent) 58%, transparent);
  border: 1px solid color-mix(in srgb, var(--moon-island-edge) 44%, transparent);
}
@supports not (color:color-mix(in srgb, black 50%, transparent)) {
  html.${ACTIVE} .moon-island-surface > span {
    background:rgba(155,155,155,.16);
    border:1px solid rgba(128,128,128,.35);
  }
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
  height: 100% !important;
  min-height: 0 !important;
  opacity: 0 !important;
  pointer-events: none !important;
  transform: none !important;
  transition: opacity 95ms ease, color .16s ease !important;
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
  color: var(--moon-native-ink,#373934) !important;
  -webkit-text-fill-color: currentColor !important;
  text-shadow: none !important;
  border: 0 !important;
  border-radius: 999px !important;
  background: var(--moon-native-surface,#eeeee9) !important;
  transition: opacity 125ms ease 65ms, visibility 0s 65ms !important;
  box-shadow: none !important;
  cursor: pointer !important;
  pointer-events: auto !important;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
@supports (color:color-mix(in srgb, black 50%, transparent)) {
  html.${ACTIVE} #top-settings-holder > #${TRIGGER_ID} {
    background:color-mix(in srgb,var(--moon-native-surface,#eeeee9) 84%,transparent) !important;
  }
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
  transition: transform 240ms cubic-bezier(.22, .82, .25, 1);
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
  transition: opacity 140ms ease, color .16s ease !important;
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
  top: calc(env(safe-area-inset-top, 0px) + 52px) !important;
  left: 0 !important;
  right: 0 !important;
  margin-left: auto !important;
  margin-right: auto !important;
  transform: none !important;
  width: min(720px, calc(100vw - 16px)) !important;
  max-width: calc(100vw - 16px) !important;
  max-height: calc(100vh - env(safe-area-inset-top, 0px) - 60px) !important;
  max-height: calc(100dvh - env(safe-area-inset-top, 0px) - 60px) !important;
  box-sizing: border-box !important;
  border-radius: 16px !important;
  pointer-events: auto !important;
}

@media (prefers-reduced-motion: reduce) {
  html.${ACTIVE} #top-settings-holder > .moon-island-surface,
  html.${ACTIVE} #top-settings-holder > .moon-island-surface > span {
    will-change: auto;
  }
  html.${ACTIVE} #top-settings-holder > .moon-island-surface,
html.${ACTIVE} #top-settings-holder > .moon-island-surface > span,
  html.${ACTIVE} #top-settings-holder#top-settings-holder > #${TRIGGER_ID},
  html.${ACTIVE} #top-settings-holder > .drawer > .drawer-toggle > .drawer-icon {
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

  const drawers = [...holder.querySelectorAll(':scope > .drawer > .drawer-content')];
  const hasOpenDrawer = () => drawers.some(d => d.classList.contains('openDrawer') || d.classList.contains('open'));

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

  wasDrawerOpen = hasOpenDrawer();
  isExpanded = !wasDrawerOpen; // 强制首次同步
  setExpanded(wasDrawerOpen);

  // 性能优化：仅精准监听 9 个顶层 .drawer-content 本身的 class 变化，绝不使用 subtree: true 监听内部成千上万个预设/正则节点！
  const observer = new host.MutationObserver(() => {
    if (disposed) return;
    const nowOpen = hasOpenDrawer();
    if (nowOpen !== wasDrawerOpen) {
      wasDrawerOpen = nowOpen;
      setExpanded(nowOpen);
    }
  });
  for (const drawerContent of drawers) {
    observer.observe(drawerContent, { attributes: true, attributeFilter: ['class'] });
  }

  trigger.addEventListener('click', onTriggerClick);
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
