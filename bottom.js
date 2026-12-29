// Keep SillyTavern's actual composer, its focus and native event handlers intact.
export function mountBottom(flags, ctx, getContext) {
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
    const menuIds = ['extensionsMenu', 'options', 'optionsPopout', 'qr-assistant', 'quick-reply-menu'];
    const menuSelector = menuIds.map(id => '#' + id).join(',');
    // Only the layout boxes themselves are blank. Extension buttons may be plain divs.
    const blankArea = '#form_sheld,#send_form,#nonQRFormItems,#leftSendForm,#rightSendForm,#qr--bar,.qr--buttons,.qr--set';
    const hasFocusVisible = CSS.supports('selector(:focus-visible)');
    let open = false, over = false, tapped = false, pressed = null;
    let blankStart = null, dismissed = null;
    let reveal = 0, close = 0;
    let sendFrame = 0, sentUntil = 0;
    const events = ctx.eventTypes ?? ctx.event_types;
    const sentEvent = events?.MESSAGE_SENT ?? events?.USER_MESSAGE_RENDERED;

    function editing() {
        const el = document.activeElement;
        return bar.contains(el) && el !== handle && (el.isContentEditable ||
            el.matches('textarea,select,input:not([type=button],[type=submit],[type=checkbox],[type=radio])') ||
            (hasFocusVisible && el.tabIndex >= 0 && el.matches(':focus-visible')));
    }

    function visible(node) {
        if (!node || node.hidden || node.getAttribute('aria-hidden') === 'true') return false;
        if (node.id === 'qr-assistant' && !node.classList.contains('visible')) return false;
        if (!node.getClientRects().length) return false;
        const style = getComputedStyle(node);
        return style.visibility !== 'hidden' && style.opacity !== '0';
    }

    // Resolve menus only when about to fold. QR can create or replace its popup
    // after the button click. An always-visible inline QR bar is not a popup.
    let watched = null;
    const observer = new MutationObserver(records => {
        if (!watched?.isConnected || records.some(r => r.type === 'attributes')) release();
    });
    function stopWatching() {
        observer.disconnect();
        watched = null;
    }
    function activeMenu() {
        for (const id of menuIds) {
            const node = document.getElementById(id);
            if (visible(node)) return node;
        }
        return null;
    }
    function holdMenu(node) {
        if (watched === node) return;
        stopWatching();
        watched = node;
        observer.observe(node, {
            attributes:true, attributeFilter:['hidden','class','style','aria-hidden']
        });
        // Some assistants remove the popup outright, without changing its class.
        observer.observe(node.parentNode, {childList:true});
    }
    function cancelClose() {
        clearTimeout(close);
        close = 0;
        stopWatching();
    }
    function paint(next) {
        clearTimeout(reveal);
        cancelClose();
        open = next;
        bar.classList.toggle('pm-bottom-open', open);
        handle.setAttribute('aria-expanded', String(open));
        handle.setAttribute('aria-label', open ? '收起输入栏' : '展开输入栏');
    }
    // Luker search and the native multi-delete controls share the composer.
    // They must remain reachable even after keyboard focus returns to chat.
    const tools = [...bar.querySelectorAll('#current_chat_tools_panel,#dialogue_del_mes')];
    let toolsOpen = false;
    function syncTools() {
        const active = tools.some(el => !el.hidden && el.getAttribute('aria-hidden') !== 'true' &&
            !el.classList.contains('displayNone') && getComputedStyle(el).display !== 'none');
        if (active === toolsOpen) return;
        toolsOpen = active;
        handle.disabled = active;
        if (active) {
            tapped = false;
            paint(true);
        } else release();
    }
    const toolsObserver = new MutationObserver(syncTools);
    for (const el of tools) toolsObserver.observe(el, {attributeFilter:['class','style','hidden','aria-hidden']});
    function busy() {
        return !open || toolsOpen || over || tapped || pressed !== null || editing();
    }
    function release() {
        if (close || busy()) return;
        close = setTimeout(() => {
            close = 0;
            if (busy()) return;
            const menu = activeMenu();
            if (menu) holdMenu(menu);
            else paint(false);
        }, 175);
    }
    function hide(click) {
        if (toolsOpen) return;
        dismissed = click ? {x:click.clientX, y:click.clientY, time:click.timeStamp} : null;
        tapped = over = false;
        pressed = null;
        if (editing()) document.activeElement.blur();
        paint(false);
    }
    // Wait for the native send handler to clear/refocus the editor. Never
    // infer a send from an Enter press, an empty textarea or a button click.
    function onSent(id) {
        if (!open || sendFrame) return;
        const chat = getContext?.()?.chat ?? ctx.chat;
        const message = chat?.[id];
        if (message && (!message.is_user || message.is_system || Number(id) !== chat.length - 1)) return;
        sendFrame = requestAnimationFrame(() => {
            sendFrame = 0;
            if (!open || bar.querySelector('#send_textarea')?.value) return;
            sentUntil = performance.now() + 200;
            hide();
        });
    }
    function resumeInput() {
        if (sendFrame) cancelAnimationFrame(sendFrame);
        sendFrame = sentUntil = 0;
    }
    if (sentEvent) ctx.eventSource?.on(sentEvent, onSent);
    function syncHover() {
        clearTimeout(reveal);
        over = flags.hover && bar.matches(':hover');
        if (over) cancelClose();
        else release();
    }
    // Require a fresh upward swipe after reaching the latest message.
    // Leave native scrolling alone and measure only at the gesture boundaries.
    const chat = document.getElementById('chat');
    if (chat) {
        let swipe = null;
        const atEnd = () => chat.scrollHeight - chat.clientHeight - chat.scrollTop <= 2;
        const passive = {passive:true, signal:controller.signal};
        function startSwipe(e) {
            swipe = null;
            if (open || e.touches.length !== 1 || e.defaultPrevented) return;
            if (e.target !== handle && e.target.closest('a,button,input,textarea,select,[contenteditable],[role="button"],.mes_buttons,.swipe_left,.swipe_right')) return;
            if (!atEnd()) return;
            const t = e.touches[0];
            swipe = {id:t.identifier, x:t.clientX, y:t.clientY};
        }
        function endSwipe(e) {
            const start = swipe;
            swipe = null;
            if (!start || open || e.defaultPrevented || e.touches.length || e.changedTouches.length !== 1) return;
            const t = e.changedTouches[0];
            const up = start.y - t.clientY;
            if (t.identifier !== start.id || up < 44 || up < Math.abs(t.clientX - start.x) * 1.5) return;
            if (!atEnd() || document.getSelection()?.isCollapsed === false) return;
            // A scrollable code block or embedded card owns its own gestures.
            for (let el = e.target; el && el !== chat && el !== handle; el = el.parentElement) {
                if (el.scrollHeight > el.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return;
            }
            tapped = true;
            paint(true);
        }
        for (const node of [chat,handle]) {
            node.addEventListener('touchstart',startSwipe,passive);
            node.addEventListener('touchend',endSwipe,passive);
            node.addEventListener('touchcancel',() => { swipe = null; },passive);
        }
    }
    function enterBar(e) {
        if (!flags.hover || e.pointerType !== 'mouse') return;
        if (!open && performance.now() < sentUntil) return;
        // The moving handle can pass under a stationary cursor during collapse.
        if (!open && dismissed && e.timeStamp - dismissed.time < 250 &&
            e.clientX === dismissed.x && e.clientY === dismissed.y) return;
        over = true;
        cancelClose();
        if (!open && !e.buttons) {
            clearTimeout(reveal);
            reveal = setTimeout(() => { if (flags.hover && over) paint(true); }, 60);
        }
    }
    on(bar,'pointerenter',enterBar);
    // After a click the expanding hit area can stay under the cursor for
    // the entire collapse. Then the next real move has no new pointerenter.
    on(handle,'pointermove',e => {
        if (!open && !over && !e.buttons) enterBar(e);
    });
    on(bar,'pointerleave',e => {
        if (e.pointerType !== 'mouse') return;
        clearTimeout(reveal);
        over = false;
        release();
    });
    on(handle,'click',e => {
        e.preventDefault();
        if (open) hide(e);
        else {
            tapped = !flags.hover || e.detail === 0 || !over;
            paint(true);
        }
    });
    on(bar,'click',e => {
        if (!open || e.defaultPrevented || !e.target.matches(blankArea)) return;
        // A drag from the editor or a button may also produce a click on its parent.
        if (e.detail && blankStart !== e.target) return;
        hide(e);
    });
    on(bar,'focusin',e => {
        if (!open && e.target.id === 'send_textarea' && !e.target.value && performance.now() < sentUntil) {
            e.target.blur();
            return;
        }
        if (e.target !== handle && editing()) paint(true);
    });
    on(bar,'focusout',release);
    on(document,'pointerdown',e => {
        resumeInput();
        // Don't move the handle out from under a press waiting for its click.
        if (reveal) clearTimeout(reveal);
        blankStart = null;
        if (!open) return;
        if (bar.contains(e.target) || e.target.closest?.(menuSelector)) {
            if (e.target.matches(blankArea)) blankStart = e.target;
            pressed = e.pointerId;
            cancelClose();
            return;
        }
        tapped = over = false;
        release();
    },true);
    function endPress(e) {
        if (e.pointerId !== pressed) return;
        pressed = null;
        release();
    }
    on(document,'pointerup',endPress,true);
    on(document,'pointercancel',endPress,true);
    on(window,'blur',() => {
        clearTimeout(reveal);
        pressed = null;
        over = false;
        release();
    });
    // Capture before Enter handlers that emit MESSAGE_SENT synchronously.
    on(document,'keydown',resumeInput,true);
    on(document,'keydown',e => {
        if (open && e.key === 'Escape' && !e.isComposing && !e.defaultPrevented &&
            !document.querySelector('dialog[open]') && !activeMenu()) hide();
    });
    bar.prepend(handle);
    root.classList.add('pm-bottom-auto');
    paint(editing());
    syncTools();
    return {syncHover, dispose() {
        toolsObserver.disconnect();
        controller.abort();
        if (sentEvent) ctx.eventSource?.removeListener(sentEvent, onSent);
        resumeInput();
        clearTimeout(reveal);
        cancelClose();
        handle.remove();
        bar.classList.remove('pm-bottom-open');
        root.classList.remove('pm-bottom-auto');
    }};
}
