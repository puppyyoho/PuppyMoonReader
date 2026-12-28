// Keep SillyTavern's actual composer, its focus and native event handlers intact.
export function mountBottom(flags) {
    const bar = document.getElementById('form_sheld');
    if (!bar || !bar.querySelector('#send_form')) return null;
    const root = document.documentElement;
    const handle = document.createElement('button');
    handle.id = 'pm-bottom-handle';
    handle.type = 'button';
    handle.setAttribute('aria-controls', 'send_form');
    const controller = new AbortController();
    const on = (node, type, fn, capture = false) =>
        node.addEventListener(type, fn, { capture, signal: controller.signal });
    const menuSelector = '#extensionsMenu, #options, #optionsPopout, #qr-assistant';
    let open = false, over = false, tapped = false, delay = 0;
    let menus = [];
    function editing() {
        return bar.contains(document.activeElement) && document.activeElement !== handle;
    }
    function menuOpen() {
        if (bar.querySelector(':is(#options_button,#extensionsMenuButton)[aria-expanded="true"]')) return true;
        return menus.some(node => node.isConnected && !node.hidden &&
            node.getAttribute('aria-hidden') !== 'true' &&
            (node.id !== 'qr-assistant' || node.classList.contains('visible')) &&
            node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden');
    }
    function paint(next) {
        clearTimeout(delay);
        open = next;
        if (!open) { observer.disconnect(); menus = []; }
        bar.classList.toggle('pm-bottom-open', open);
        handle.setAttribute('aria-expanded', String(open));
        handle.setAttribute('aria-label', open ? '收起输入栏' : '展开输入栏');
    }
    function release() {
        clearTimeout(delay);
        if (!open || over || tapped || editing()) return;
        delay = setTimeout(() => {
            if (!over && !tapped && !editing() && !menuOpen()) paint(false);
        }, 230);
    }
    // Watch only menu visibility while expanded, including menus created on first click.
    const observer = new MutationObserver(release);
    function bindMenus() {
        observer.disconnect();
        menus = [...document.querySelectorAll(menuSelector)];
        for (const node of menus) observer.observe(node, {
            attributes:true, attributeFilter:['hidden','class','style','aria-hidden']
        });
        for (const node of bar.querySelectorAll('#options_button,#extensionsMenuButton')) {
            observer.observe(node, {attributes:true, attributeFilter:['aria-expanded']});
        }
    }
    function show() {
        if (!open) bindMenus();
        paint(true);
    }
    function hide() {
        tapped = over = false;
        if (editing()) document.activeElement.blur();
        paint(false);
    }
    on(bar,'pointerenter',e => {
        if (!flags.hover || e.pointerType !== 'mouse') return;
        over = true;
        if (open) clearTimeout(delay);
        else delay = setTimeout(() => { if (flags.hover && over) show(); }, 85);
    });
    on(bar,'pointerleave',e => {
        if (e.pointerType !== 'mouse') return;
        over = false;
        release();
    });
    on(handle,'click',e => {
        e.preventDefault();
        if (open) hide();
        else { tapped = !flags.hover || e.detail === 0 || !over; show(); }
    });
    on(bar,'focusin',e => {
        if (e.target !== handle) show();
    });
    on(bar,'focusout',release);
    on(bar,'click',e => {
        if (e.target.closest('#options_button,#extensionsMenuButton')) {
            queueMicrotask(() => { if (open && !controller.signal.aborted) bindMenus(); });
        }
    });
    on(document,'pointerdown',e => {
        if (!open || bar.contains(e.target) || e.target.closest(menuSelector)) return;
        tapped = over = false;
        release();
    },true);
    on(document,'keydown',e => {
        if (open && e.key === 'Escape' && !e.isComposing && !e.defaultPrevented &&
            !document.querySelector('dialog[open]') && !menuOpen()) hide();
    });
    bar.prepend(handle);
    root.classList.add('pm-bottom-auto');
    paint(false);
    if (editing()) show();
    return {dispose() {
        controller.abort();
        clearTimeout(delay);
        observer.disconnect();
        handle.remove();
        bar.classList.remove('pm-bottom-open');
        root.classList.remove('pm-bottom-auto');
    }};
}
