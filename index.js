import { createPalette } from './palette.js?v=1.1.10';
import { mountIsland } from './island.js?v=1.1.10';
import { bindCaption, iconOptions, styles } from './icons.js?v=1.1.9';
import { mountBottom } from './bottom.js?v=1.1.10';
import { mountFallbackSheet } from './compat.js?v=1.1.10';

const key = 'PuppyMoonReader';

function start() {
    const ctx = window.SillyTavern.getContext();
    const root = document.documentElement;
    const settings = ctx.extensionSettings[key] || (ctx.extensionSettings[key] = {});
    const flags = {
        island: settings.island !== false,
        strong: settings.strong !== false,
        motion: settings.motion !== false,
        bookmarks: settings.bookmarks !== false,
        bottom: settings.bottom === true,
        hover: settings.hover !== false,
        caption: typeof settings.caption === 'string' ? settings.caption.trim().slice(0, 16) : '',
        icons: Object.prototype.hasOwnProperty.call(styles,settings.icons) ? settings.icons : 'theme',
        size: Number.isInteger(settings.size) && settings.size>=12 && settings.size<=30 ? settings.size : 0,
    };
    window.PuppyMoon?.dispose?.();
    // Clean up older Tavern Helper versions when switching to this extension.
    window.__moonPaperSyncV13?.dispose?.();
    window.__moonIslandClickV1?.dispose?.();
    let island, bottom, palette, fallbackSheet, closed = false;
    const entry = document.createElement('div');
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
                    <label class="checkbox_label"><input type="checkbox" data-quick="bookmarks"><span>消息书签</span></label>
                    <label class="checkbox_label"><input type="checkbox" data-quick="bottom"><span>底栏自动隐藏</span></label>
                    <label class="checkbox_label"><input type="checkbox" data-quick="hover"><span>悬停唤出</span></label>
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

    function sync() {
        if (document.activeElement !== caption) caption.value = flags.caption;
        for (const input of entry.querySelectorAll('[data-quick]')) {
            const name=input.dataset.quick;
            if(name==='icons') input.value=flags.icons;
            else if(name==='size') input.value=flags.size || (flags.icons==='text'?13:20);
            else input.checked = flags[name];
            input.disabled = name==='hover' ? !flags.bottom : ['motion','icons','size'].includes(name) && !flags.island;
        }
        entry.querySelector('output').value=flags.size ? flags.size+' px' : '默认';
        entry.querySelector('[data-default-size]').disabled=!flags.island || !flags.size;
        root.classList.toggle('pm-strong', flags.strong);
        root.classList.toggle('pm-still', !flags.motion);
        if (flags.island && !island) island = mountIsland();
        if (!flags.island && island) { island.dispose(); island = null; }
        island?.setIcons(flags.icons, flags.size);
        island?.setCaption(flags.caption);
        if (flags.bottom && !bottom) bottom=mountBottom(flags, ctx);
        if (!flags.bottom && bottom) { bottom.dispose(); bottom=null; }
    }
    function change(name, value) {
        if (!Object.prototype.hasOwnProperty.call(flags, name) || flags[name] === value) return;
        flags[name] = settings[name] = value;
        if (name === 'caption') {
            if (document.activeElement !== caption) caption.value = value;
            island?.setCaption(value);
        } else sync();
        if (name === 'hover') bottom?.syncHover();
        ctx.saveSettingsDebounced();
    }
    function dispose() {
        if (closed) return;
        closed = true;
        window.removeEventListener('pagehide', onHide);
        entry.remove();
        fallbackSheet?.remove();
        island?.dispose();
        bottom?.dispose();
        palette?.dispose();
        root.classList.remove('pm-strong', 'pm-still');
        if (window.PuppyMoon?.dispose === dispose) delete window.PuppyMoon;
    }
    function onHide(event) {
        if (!event.persisted) dispose();
    }
    try {
        fallbackSheet = mountFallbackSheet();
        sync();
        palette = createPalette(flags, change);
        const target = document.querySelector('#extensions_settings2') || document.querySelector('#extensions_settings');
        target?.append(entry);
        window.PuppyMoon = { open: palette.open, dispose };
        window.addEventListener('pagehide', onHide);
    } catch (error) {
        dispose();
        console.error('[嘎嘎透明美化] 初始化失败', error);
        window.toastr?.error('请查看浏览器控制台。', '嘎嘎透明美化加载失败');
    }
}

const context = window.SillyTavern.getContext();
const ready = (context.eventTypes ?? context.event_types)?.APP_READY;
if (ready && context.eventSource) context.eventSource.once(ready, () => { setTimeout(start, 0); });
else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
else start();
