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
    const entry = document.createElement('div');
    entry.id = 'puppymoon-settings';
    entry.innerHTML = `
        <div class="inline-drawer">
            <div class="inline-drawer-toggle inline-drawer-header">
                <b><i class="fa-solid fa-moon" aria-hidden="true"></i> PuppyMoon · 纸月</b>
                <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
            </div>
            <div class="inline-drawer-content">
                <div class="pm-shortcuts">
                    <label class="checkbox_label"><input type="checkbox" data-quick="island"><span>顶部灵动岛</span></label>
                    <label class="checkbox_label"><input type="checkbox" data-quick="motion"><span>展开动画</span></label>
                    <label class="checkbox_label"><input type="checkbox" data-quick="strong"><span>强力覆盖</span></label>
                    <label class="checkbox_label"><input type="checkbox" data-quick="bookmarks"><span>消息书签</span></label>
                </div>
                <button type="button" class="menu_button menu_button_icon pm-open">
                    <i class="fa-solid fa-palette" aria-hidden="true"></i><span>打开纸月控制台</span>
                </button>
            </div>
        </div>`;
    entry.querySelector('.pm-open').addEventListener('click', () => palette.open());
    entry.addEventListener('change', event => {
        const name = event.target.dataset.quick;
        if (name) palette.setFlag(name, event.target.checked);
    });

    function sync() {
        for (const input of entry.querySelectorAll('[data-quick]')) {
            input.checked = flags[input.dataset.quick];
            input.disabled = input.dataset.quick === 'motion' && !flags.island;
        }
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
