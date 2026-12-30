import { createPalette } from './palette.js?v=1.4.1';
import { mountIsland } from './island.js?v=1.4.1';
import { bindCaption, iconOptions, styles, iconSize, updateSizeControl } from './icons.js?v=1.4.1';
import { mountBottom } from './bottom.js?v=1.4.1';
import { mountWorld, worldOptions, knownWorldStyle } from './world.js?v=1.4.1';
import { getHostContext, mountFallbackSheet } from './compat.js?v=1.4.1';

const key = 'PuppyMoonReader';

function start(ctx) {
    const root = document.documentElement;
    const settings = ctx.extensionSettings[key] || (ctx.extensionSettings[key] = {});
    const flags = {
        world: settings.world !== false,
        worldStyle: knownWorldStyle(settings.worldStyle) ? settings.worldStyle : 'paper',
        island: settings.island !== false,
        strong: settings.strong !== false,
        motion: settings.motion !== false,
        bookmarks: settings.bookmarks !== false,
        bottom: settings.bottom === true,
        hover: settings.hover !== false,
        caption: typeof settings.caption === 'string' ? settings.caption.trim().slice(0, 16) : '',
        icons: Object.prototype.hasOwnProperty.call(styles,settings.icons) ? settings.icons : 'theme',
        size: iconSize(settings.icons, settings.size),
    };
    window.PuppyMoon?.dispose?.();
    // Clean up older Tavern Helper versions when switching to this extension.
    window.__moonPaperSyncV13?.dispose?.();
    window.__moonIslandClickV1?.dispose?.();
    let island, bottom, palette, world, fallbackSheet, closed = false;
    const entry = document.createElement('div');
    let attachTimer;
    const attachEvents = [];
    const events = ctx.eventTypes ?? ctx.event_types;
    entry.id = 'puppymoon-settings';
    entry.innerHTML = `
        <div class="inline-drawer">
            <div class="inline-drawer-toggle inline-drawer-header">
                <b><i class="fa-solid fa-moon" aria-hidden="true"></i> 嘎嘎透明美化</b>
                <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
            </div>
            <div class="inline-drawer-content">
                <div class="pm-shortcuts">
                    <label class="checkbox_label"><input type="checkbox" data-quick="island"><span>顶部灵动岛</span></label>
                    <label class="checkbox_label"><input type="checkbox" data-quick="motion"><span>展开动画</span></label>
                    <label class="checkbox_label"><input type="checkbox" data-quick="strong"><span>强力覆盖</span></label>
                    <label class="checkbox_label"><input type="checkbox" data-quick="world"><span>世界书布局优化</span></label>
                    <label class="checkbox_label"><input type="checkbox" data-quick="bookmarks"><span>消息书签</span></label>
                    <label class="checkbox_label"><input type="checkbox" data-quick="bottom"><span>底栏自动隐藏</span></label>
                    <label class="checkbox_label"><input type="checkbox" data-quick="hover"><span>悬停唤出</span></label>
                </div>
                <small class="pm-host-note" hidden></small>
                <div class="pm-icon-controls">
                    <label for="pm-quick-world">世界书样式</label>
                    <select id="pm-quick-world" data-quick="worldStyle">
                        ${worldOptions}
                    </select>
                </div>
                <div class="pm-icon-controls">
                    <label for="pm-quick-caption">灵动岛文字</label>
                    <input type="text" class="text_pole" id="pm-quick-caption">
                    <button type="button" class="menu_button" data-caption-reset aria-label="恢复默认灵动岛文字">默认</button>
                </div>
                <div class="pm-icon-controls">
                    <label for="pm-quick-icons">顶栏图标</label>
                    <select id="pm-quick-icons" data-quick="icons">${iconOptions()}</select>
                </div>
                <div class="pm-icon-controls">
                    <label for="pm-quick-size">图标大小</label>
                    <input id="pm-quick-size" type="range" min="12" max="30" data-quick="size">
                    <output for="pm-quick-size"></output>
                    <button type="button" class="menu_button" data-default-size>默认</button>
                </div>
                <button type="button" class="menu_button menu_button_icon pm-open">
                    <i class="fa-solid fa-palette" aria-hidden="true"></i><span>打开美化控制台</span>
                </button>
            </div>
        </div>`;
    entry.querySelector('.pm-open').addEventListener('click', () => palette.open());
    entry.querySelector('[data-default-size]').onclick = () => palette.setFlag('size',0);
    const caption = entry.querySelector('#pm-quick-caption');
    bindCaption(caption, value => palette.setFlag('caption', value));
    entry.addEventListener('input', event => {
        const name = event.target.dataset.quick;
        if (name) palette.setFlag(name, event.target.type==='checkbox' ? event.target.checked :
            name==='size' ? event.target.valueAsNumber : event.target.value);
    });

    const note = entry.querySelector('.pm-host-note');
    function hostBar() {
        if (root.hasAttribute('data-tt-drawer-bar')) return 'TT 原生抽屉栏';
        const body = document.body.classList;
        if (body.contains('luker-immersive-mode') && !body.contains('luker-immersive-keep-top-bar')) return 'Luker 沉浸模式';
        return '';
    }
    let nativeBar = hostBar();
    function syncIsland() {
        const active = flags.island && !nativeBar;
        note.hidden = !flags.island || !nativeBar;
        note.textContent = note.hidden ? '' : `正在使用${nativeBar}，退出后自动恢复灵动岛。`;
        if (active && !island) island = mountIsland();
        if (!active && island) { island.dispose(); island = null; }
        island?.setIcons(flags.icons, flags.size);
        island?.setCaption(flags.caption);
    }
    const modes = new MutationObserver(() => {
        const next = hostBar();
        if (nativeBar === next) return;
        nativeBar = next;
        syncIsland();
    });
    function sync() {
        if (document.activeElement !== caption) caption.value = flags.caption;
        for (const input of entry.querySelectorAll('[data-quick]')) {
            const name=input.dataset.quick;
            if(name==='worldStyle') { input.value=flags.worldStyle; input.disabled=!flags.world; continue; }
            if(name==='icons') input.value=flags.icons;
            else if(name==='size') updateSizeControl(input,entry.querySelector('output'),flags);
            else input.checked = flags[name];
            input.disabled = name==='hover' ? !flags.bottom : ['motion','icons','size'].includes(name) && !flags.island;
        }
        entry.querySelector('[data-default-size]').disabled=!flags.island || !flags.size;
        root.classList.toggle('pm-world', flags.world);
        if (world && (!flags.world || !world.connected())) { world.dispose(); world=null; }
        if (flags.world) {
            world ??= mountWorld(value => palette.setFlag('worldStyle',value));
            world?.setStyle(flags.worldStyle);
        }
        root.classList.toggle('pm-strong', flags.strong);
        root.classList.toggle('pm-still', !flags.motion);
        syncIsland();
        if (flags.bottom && !bottom) bottom=mountBottom(flags, ctx, getHostContext);
        if (!flags.bottom && bottom) { bottom.dispose(); bottom=null; }
    }
    function change(name, value) {
        if (!Object.prototype.hasOwnProperty.call(flags, name) || flags[name] === value) return;
        if (name === 'size') value = iconSize(flags.icons, value);
        flags[name] = settings[name] = value;
        if (name === 'icons') flags.size = settings.size = iconSize(value, flags.size);
        if (name === 'caption') {
            if (document.activeElement !== caption) caption.value = value;
            island?.setCaption(value);
        } else sync();
        if (name === 'hover') bottom?.syncHover();
        ctx.saveSettingsDebounced();
    }
    function attach() {
        if (closed) return;
        if (flags.world && !world?.connected()) sync();
        if (!entry.isConnected) {
            const target = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
            target?.append(entry);
        }
        if ((flags.island && !nativeBar && !island) || (flags.bottom && !bottom)) sync();
        const menuReady = palette.attachMenu();
        const controlsReady = (!flags.bottom || bottom) && (!flags.island || nativeBar || island);
        if (!entry.isConnected || !menuReady || !controlsReady) return false;
        clearTimeout(attachTimer);
        return true;
    }
    function attachWhenReady(attempt = 0) {
        if (closed || attach()) return;
        const delay = [250, 750, 2000, 5000][attempt];
        if (delay) attachTimer = setTimeout(() => attachWhenReady(attempt + 1), delay);
    }
    function dispose() {
        if (closed) return;
        closed = true;
        modes.disconnect();
        clearTimeout(attachTimer);
        for (const event of attachEvents) ctx.eventSource.removeListener(event, attach);
        window.removeEventListener('pagehide', onHide);
        entry.remove();
        fallbackSheet?.remove();
        island?.dispose();
        bottom?.dispose();
        world?.dispose();
        palette?.dispose();
        root.classList.remove('pm-world', 'pm-strong', 'pm-still');
        if (window.PuppyMoon?.dispose === dispose) delete window.PuppyMoon;
    }
    function onHide(event) {
        if (!event.persisted) dispose();
    }
    try {
        fallbackSheet = mountFallbackSheet();
        sync();
        palette = createPalette(flags, change);
        modes.observe(root, {attributeFilter:['data-tt-drawer-bar']});
        modes.observe(document.body, {attributeFilter:['class']});
        attachWhenReady();
        for (const event of [events?.CHAT_CHANGED, events?.EXTENSION_SETTINGS_LOADED]) {
            if (!event || !ctx.eventSource?.on) continue;
            ctx.eventSource.on(event, attach);
            attachEvents.push(event);
        }
        window.PuppyMoon = { open: palette.open, dispose };
        window.addEventListener('pagehide', onHide);
    } catch (error) {
        dispose();
        console.error('[嘎嘎透明美化] 初始化失败', error);
        window.toastr?.error('请查看浏览器控制台。', '嘎嘎透明美化加载失败');
    }
}

// Some WebViews load modules before the host bridge, others after APP_READY.
// Wait for the event when available, with a bounded fallback for late imports.
function boot(attempt = 0) {
    const context = getHostContext();
    if (!context) {
        const delay = [50, 100, 200, 400, 800, 1600, 3200, 6400][attempt];
        if (delay) setTimeout(() => boot(attempt + 1), delay);
        else console.warn('[嘎嘎透明美化] 未找到酒馆扩展接口，请刷新页面。');
        return;
    }
    const ready = (context.eventTypes ?? context.event_types)?.APP_READY;
    if (!ready || !context.eventSource?.once) return start(context);
    let started = false;
    function launch() {
        if (started) return;
        started = true;
        clearTimeout(fallback);
        setTimeout(() => start(getHostContext() || context), 0);
    }
    const fallback = setTimeout(launch, 1800);
    context.eventSource.once(ready, launch);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => boot(), {once:true});
else boot();
