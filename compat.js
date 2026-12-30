// Both forks support the SillyTavern API. Resolve it at use time because
// hosts can install aliases late and getContext() returns a chat snapshot.
export function getHostContext() {
    for (const name of ['SillyTavern', 'Luker', 'TauriTavern', 'st']) {
        try {
            const ctx = window[name]?.getContext?.();
            if (ctx?.extensionSettings && typeof ctx.saveSettingsDebounced === 'function') return ctx;
        } catch {
            // The module behind this alias may still be initializing.
        }
    }
}

// Measure the page's actual CSS cascade once. A WebView can parse JS modules
// and show the shadow dialog while ignoring every rule inside @layer.
function supportsLayers() {
    const probe = document.createElement('style');
    probe.textContent = '@layer puppyMoon { :root { --pm-layer-test: ok !important } } :root { --pm-layer-test: no !important }';
    document.head.append(probe);
    const result = getComputedStyle(document.documentElement).getPropertyValue('--pm-layer-test').trim();
    probe.remove();
    return result === 'ok';
}

export const layered = supportsLayers();
export const canMix = CSS.supports('color', 'color-mix(in srgb, black 50%, transparent)');

export function priorityCSS(css) {
    if (layered) return '@layer puppyMoon {\n' + css + '\n}';
    // Raise specificity on our own page selectors only, without walking messages.
    return css.replace(/(^|[{},])(\s*)html\.(?=pm-|moon-)/gm, '$1$2html:not(#pm-a#pm-b).');
}

// Old engines discard the entire layer, including the static bottom bar rules.
// Reuse the same local sheet, without the wrapper, only on those engines.
export function mountFallbackSheet() {
    if (layered) return;
    const node = document.createElement('style');
    node.id = 'pm-compat-sheet';
    document.head.append(node);
    fetch(new URL('./style.css?v=1.4.1', import.meta.url))
        .then(response => {
            if (!response.ok) throw Error('HTTP ' + response.status);
            return response.text();
        })
        .then(css => {
            if (!node.isConnected) return;
            const match = css.match(/@layer\s+puppyMoon\s*\{([\s\S]*)\}\s*$/);
            if (!match) throw Error('样式文件版本不匹配');
            node.textContent = priorityCSS(match[1]);
        })
        .catch(error => {
            if (!node.isConnected) return;
            console.warn('[嘎嘎透明美化] 兼容样式加载失败', error);
            window.toastr?.warning('兼容样式加载失败，请刷新页面。', '嘎嘎透明美化');
        });
    return node;
}
