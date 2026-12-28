import { createPalette } from './palette.js';
import { mountIsland } from './island.js';

const key = 'PuppyMoonReader';

function start() {
    const ctx = window.SillyTavern.getContext();
    const root = document.documentElement;
    const settings = ctx.extensionSettings[key] ??= {};
    const flags = {
        island: settings.island !== false,
        strong: settings.strong !== false,
        motion: settings.motion !== false,
        bookmarks: settings.bookmarks !== false,
    };
    window.PuppyMoon?.dispose?.();
    // Clean up older Tavern Helper versions when switching to this extension.
    window.__moonPaperSyncV13?.dispose?.();
    window.__moonIslandClickV1?.dispose?.();
    let island, palette, closed = false;
    const entry = document.createElement('button');
    entry.type = 'button';
    entry.className = 'menu_button menu_button_icon';
    entry.id = 'puppymoon-settings';
    entry.innerHTML = '<i class="fa-solid fa-moon" aria-hidden="true"></i><span>PuppyMoon · 纸月</span>';
    entry.addEventListener('click', () => palette.open());

    function sync() {
        root.classList.toggle('pm-strong', flags.strong);
        root.classList.toggle('pm-still', !flags.motion);
        if (flags.island && !island) island = mountIsland();
        if (!flags.island && island) { island.dispose(); island = null; }
    }
    function change(name, value) {
        if (!Object.hasOwn(flags, name) || flags[name] === value) return;
        flags[name] = settings[name] = value;
        sync();
        ctx.saveSettingsDebounced();
    }
    function dispose() {
        if (closed) return;
        closed = true;
        window.removeEventListener('pagehide', onHide);
        entry.remove();
        island?.dispose();
        palette?.dispose();
        root.classList.remove('pm-strong', 'pm-still');
        if (window.PuppyMoon?.dispose === dispose) delete window.PuppyMoon;
    }
    function onHide(event) {
        if (!event.persisted) dispose();
    }
    try {
        sync();
        palette = createPalette(flags, change);
        const target = document.querySelector('#extensions_settings2') || document.querySelector('#extensions_settings');
        target?.append(entry);
        window.PuppyMoon = { open: palette.open, dispose };
        window.addEventListener('pagehide', onHide);
    } catch (error) {
        dispose();
        console.error('[PuppyMoon] 初始化失败', error);
        window.toastr?.error('请查看浏览器控制台。', '纸月加载失败');
    }
}

const context = window.SillyTavern.getContext();
const ready = (context.eventTypes ?? context.event_types)?.APP_READY;
if (ready && context.eventSource) context.eventSource.once(ready, () => { setTimeout(start, 0); });
else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
else start();
