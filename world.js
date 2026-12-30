export const worldStyles = Object.freeze({
    paper: '纸月目录', jade: '青瓷卡片', white: '素白索引',
    orbit: '星轨夜读', rose: '玫瑰书笺', mist: '雾蓝档案',
});
export const knownWorldStyle = value => typeof value === 'string' && Object.prototype.hasOwnProperty.call(worldStyles,value);
export const worldOptions = Object.entries(worldStyles).map(([key,label]) => '<option value="'+key+'">'+label+'</option>').join('');

// Compact summaries for the host's live World Info forms. The native controls
// stay in their original drawer so the host owns editing, validation and saves.
const positions = {
    '0':'↑ 角色定义前', '1':'↓ 角色定义后', '2':'↑ 作者注释前', '3':'↓ 作者注释后',
    '5':'↑ 示例消息前', '6':'↓ 示例消息后', '7':'→ 出口',
};
const states = {normal:'关键词', constant:'常驻', vectorized:'向量'};
const actions = {move:'移动 / 复制到其他世界书', duplicate:'复制条目', delete:'删除条目'};
const lineMarkup = `
    <button type="button" data-field="comment"></button>
    <button type="button" data-field="entryStateSelector"><span></span></button>
    <div class="pmw-meta">
        <button type="button" data-field="position"><span></span><span class="pmw-short"></span></button>
        <button type="button" data-field="depth"><small>深度</small><span></span></button>
        <button type="button" data-field="order"><small>顺序</small><span></span></button>
        <button type="button" data-field="probability"><small>概率</small><span></span></button>
    </div>
    <div class="pmw-actions">
        <button type="button" role="switch" aria-label="启用条目"></button>
        <button type="button" class="pmw-more" aria-label="更多操作" aria-expanded="false">•••</button>
    </div>`;

function put(node, value) {
    if (node.textContent !== value) node.textContent = value;
}

function displayPosition(select) {
    const option = select.selectedOptions[0];
    if (select.value === '4') {
        const roles = ['系统','用户','助手'];
        const role = roles[option?.dataset.role];
        return role ? '指定深度 · ' + role : '指定深度';
    }
    return positions[select.value] || option?.textContent.trim() || '插入位置';
}

function mountEntry(row) {
    const header = row.querySelector('.world_entry_form > .inline-drawer > .inline-drawer-header');
    const title = header?.querySelector('.WIEntryTitleAndStatus');
    const params = header?.querySelector('.WIEnteryHeaderControls,.WIEntryHeaderControls');
    if (!title || !params) return;
    const toggle = header.querySelector('.inline-drawer-toggle');
    const kill = header.querySelector('.killSwitch');
    const fields = {};
    for (const name of ['comment','entryStateSelector','position','depth','order','probability']) {
        fields[name] = header.querySelector('[name="'+name+'"]');
        if (!fields[name]) return;
    }
    if (!toggle || !kill) return;
    const line = document.createElement('div');
    line.className = 'pmw-line';
    line.innerHTML = lineMarkup;
    const controls = Object.fromEntries([...line.querySelectorAll('[data-field]')].map(b => [b.dataset.field,b]));
    const power = line.querySelector('[role=switch]');
    const more = line.querySelector('.pmw-more');
    const buttons = Object.entries(actions).map(([key,label]) => ({
        key, label, node:header.querySelector('.'+key+'_entry_button'),
    })).filter(item => item.node);
    more.hidden = !buttons.length;
    // Keep the native header intact for delegated drawer events. Hide it as a
    // unit so extra mobile wrappers cannot leak controls into the summary.
    const summary = document.createElement('div');
    summary.className = 'pmw-header';
    const moved = [];
    for (const node of header.querySelectorAll('.drag-handle,.world_entry_select_label')) {
        const anchor = document.createComment('pmw');
        node.replaceWith(anchor);
        moved.push({node,anchor});
        summary.append(node);
    }
    summary.append(line);
    header.before(summary);
    const display = header.style.display, priority = header.style.getPropertyPriority('display');
    const wrappers = new Set();
    for (const group of [title,params]) {
        for (let p=group.parentElement; p!==header; p=p.parentElement) wrappers.add(p);
    }
    for (const node of wrappers) node.classList.add('pmw-wrapper');
    header.classList.add('pmw-native');
    row.classList.add('pmw-entry');
    const expanded = () => toggle.classList.contains('up') || toggle.getAttribute('aria-expanded') === 'true';
    const active = () => !row.classList.contains('disabledWIEntry') && !kill.classList.contains('fa-toggle-off');
    function update() {
        const open = expanded();
        summary.classList.toggle('pmw-open',open);
        header.classList.toggle('pmw-open',open);
        header.style.setProperty('display',open?'grid':'none','important');
        controls.comment.setAttribute('aria-expanded',String(open));
        put(controls.comment,fields.comment.value.trim() || fields.comment.placeholder || '未命名条目');
        const state = fields.entryStateSelector.value;
        const label = states[state] || fields.entryStateSelector.selectedOptions[0]?.textContent.trim() || '策略';
        controls.entryStateSelector.dataset.state = state;
        controls.entryStateSelector.title = label;
        controls.entryStateSelector.setAttribute('aria-label',label);
        put(controls.entryStateSelector.firstElementChild,label);
        const position = displayPosition(fields.position);
        put(controls.position.firstElementChild,position);
        put(controls.position.lastElementChild,position.replace(/^指定深度 · /,''));
        controls.position.setAttribute('aria-label',position);
        controls.position.title = fields.position.selectedOptions[0]?.textContent.trim() || '插入位置';
        for (const name of ['depth','order','probability']) {
            const field = fields[name], btn = controls[name];
            const unset = field.disabled || (name === 'probability' && field.closest('.probabilityContainer')?.style.display === 'none');
            btn.disabled = !!unset;
            const text = unset || field.value === '' ? '—' : field.value + (name === 'probability' ? '%' : '');
            put(btn.lastElementChild,text);
            btn.setAttribute('aria-label',btn.firstElementChild.textContent+' '+text);
        }
        power.setAttribute('aria-checked',String(active()));
        power.title = active() ? '停用这条世界书条目' : '启用这条世界书条目';
    }
    function edit(name) {
        if (name === 'comment' || !expanded()) toggle.click();
        update();
        if (expanded()) {
            fields[name].focus({preventScroll:true});
            fields[name].scrollIntoView({block:'nearest'});
        }
    }
    function dispose() {
        for (const {node,anchor} of moved) {
            if (summary.contains(node)) anchor.replaceWith(node);
            else anchor.remove();
        }
        summary.remove();
        for (const node of wrappers) node.classList.remove('pmw-wrapper');
        header.style.setProperty('display',display,priority);
        header.classList.remove('pmw-native','pmw-open');
        row.classList.remove('pmw-entry','pmw-filtered');
    }
    update();
    return {header, summary, update, edit, dispose, kill, power, more, buttons, active, state:() => fields.entryStateSelector.value};
}

const landscape = `<svg class="pmw-hills" viewBox="0 0 460 170" aria-hidden="true" preserveAspectRatio="xMaxYMax meet">
<defs>
<linearGradient id="pmw-haze" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".6"/><stop offset="1" stop-color="currentColor" stop-opacity=".04"/></linearGradient>
<linearGradient id="pmw-hill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity=".25"/></linearGradient>
<filter id="pmw-crag" x="-10%" width="120%"><feTurbulence type="fractalNoise" baseFrequency=".093 .18" numOctaves="4" seed="43" result="f"/><feDisplacementMap in="SourceGraphic" in2="f" scale="9" xChannelSelector="R" yChannelSelector="G"/></filter>
</defs>
<circle cx="314" cy="62" r="34" fill="currentColor" opacity=".45"/>
<path d="M0 126 55 113 107 98 146 100 181 79 200 85 226 64 252 74 277 95 304 101 348 79 370 83 424 45 481 61V164H0Z" filter="url(#pmw-crag)" fill="url(#pmw-haze)" opacity=".52"/>
<path d="M12 148 Q92 111 125 119L159 105 176 111 202 90 223 88 267 105 307 113 334 92 371 76 394 85 443 52 488 63V166H0Z" fill="url(#pmw-haze)" filter="url(#pmw-crag)" opacity=".74"/>
<path d="M45 156 130 133 158 134 218 114 254 122 302 125 350 100 370 105 410 89 427 95 471 79V179H0Z" fill="url(#pmw-hill)" opacity=".72" filter="url(#pmw-crag)"/>
<path d="M131 168 200 148 231 150 271 138 294 141 333 127 360 131 392 118 441 105 472 85V184Z" fill="url(#pmw-hill)" filter="url(#pmw-crag)" opacity=".84"/>
<g stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round"><path d="M205 44q8-1 12 5 3-7 11-9M243 31q5 0 8 4 3-5 9-6M255 56q4-1 7 2 2-4 7-5"/></g>
</svg>`;

// Keep the real search, new entry and pagination controls. Collapsing the tools
// is only supported on the known two-row toolbar, never on an unfamiliar fork.
function mountToolbar(list, signal, filterPage, chooseStyle) {
    const popup = list.closest('#world_popup');
    if (!popup) return;
    const selector = popup.querySelector('#world_editor_select');
    const search = popup.querySelector('#world_info_search');
    const bookRow = selector?.parentElement, tools = search?.parentElement;
    if (!bookRow || !tools) return;
    const compact = bookRow !== tools && bookRow.parentElement === popup && tools.parentElement === popup &&
        tools.querySelector('#world_popup_new') && !bookRow.contains(list) && !tools.contains(list);
    const banner = document.createElement('div');
    banner.className = 'pmw-banner';
    banner.innerHTML = landscape + `
      <button type="button" class="pmw-book" aria-expanded="false" title="切换世界书和管理工具">
        <span class="pmw-logo" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 6.5Q7 3 2 5v14q5-2 10 1.5Q17 17 22 19V5q-5-2-10 1.5Zm0 0v14"/></svg></span>
        <span class="pmw-name"><small>世界书管理 ⌄</small><strong></strong></span>
      </button>
      <span class="pmw-count"></span>
      <label class="pmw-skin" title="切换世界书样式">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 3h7v15a3.5 3.5 0 0 1-7 0zM3 9h7M3 14h7M10 10l6-6 5 5-12 12M16 14h5v7H8"/>
          <circle cx="6.5" cy="18" r=".7"/>
        </svg>
        <select aria-label="切换世界书样式">${worldOptions}</select>
      </label>
      <svg class="pmw-stars" aria-hidden="true" viewBox="0 0 200 88" fill="none">
        <g stroke="currentColor" stroke-width=".7"><ellipse cx="99" cy="48" rx="83" ry="16" transform="rotate(-19 99 48)" opacity=".67"/>
        <ellipse cx="99" cy="48" rx="63" ry="24" transform="rotate(22 99 48)" opacity=".32"/>
        <circle cx="99" cy="48" r="31" stroke-dasharray="1 3" opacity=".72"/></g>
        <g fill="currentColor"><path d="M104 28a21 21 0 1 0 15 30 21 21 0 0 1-15-30"/>
        <circle cx="46" cy="51" r="2.6"/><circle cx="158" cy="41" r="2"/>
        <path d="M140 5q0 9-7 9 7 0 7 9 0-9 7-9-7 0-7-9M57 13q0 6-5 6 5 0 5 6 0-6 5-6-5 0-5-6M174 57q0 7-6 7 6 0 6 7 0-7 6-7-6 0-6-7"/></g>
      </svg>`;
    const skin = banner.querySelector('.pmw-skin select');
    skin.addEventListener('change',() => chooseStyle(skin.value),{signal});
    const filter = document.createElement('select');
    filter.className = 'pmw-filter text_pole';
    filter.setAttribute('aria-label','筛选本页条目');
    for (const [key,text] of Object.entries({all:'本页全部',normal:'关键词',constant:'常驻',vectorized:'向量',on:'已启用',off:'已停用'})) {
        filter.add(new Option(text,key));
    }
    filter.addEventListener('change',() => filterPage(filter.value),{signal});
    const legend = document.createElement('div');
    legend.className = 'pmw-legend';
    legend.innerHTML = '<span>关键词触发</span><span>常驻</span><span>向量</span>';
    list.before(legend);
    if (compact) {
        bookRow.before(banner);
        tools.append(filter);
        bookRow.classList.add('pmw-book-tools');
        tools.classList.add('pmw-entry-tools');
    } else {
        popup.prepend(banner);
        banner.append(filter);
    }
    const book = banner.querySelector('.pmw-book');
    const count = banner.querySelector('.pmw-count');
    const name = banner.querySelector('strong');
    let current;
    function expand(value) {
        popup.classList.toggle('pmw-manage',value);
        if (compact) book.setAttribute('aria-expanded',String(value));
    }
    if (compact) {
        book.addEventListener('click',() => expand(!popup.classList.contains('pmw-manage')),{signal});
    } else {
        book.removeAttribute('aria-expanded');
        book.title = '定位到世界书选择框';
        put(book.querySelector('small'),'当前世界书');
        book.addEventListener('click',() => selector.focus(),{signal});
    }
    function sync() {
        const title = selector.value !== '' && selector.selectedOptions[0]?.textContent.trim();
        popup.classList.toggle('pmw-selected',!!title);
        if (current !== title) {
            current = title;
            put(name,title || '选择世界书');
            expand(false);
            filter.value = 'all';
            filterPage('all');
        }
    }
    selector.addEventListener('change',sync,{signal});
    return {popup,sync,skin,count,dispose(){
        delete popup.dataset.pmw;
        banner.remove(); filter.remove(); legend.remove();
        popup.classList.remove('pmw-manage','pmw-selected');
        bookRow.classList.remove('pmw-book-tools');
        tools.classList.remove('pmw-entry-tools');
    }};
}

export function mountWorld(chooseStyle) {
    const list = document.getElementById('world_popup_entries_list');
    if (!list || !CSS.supports('container-type','inline-size') || !CSS.supports('selector(:has(*))')) return;
    const controller = new AbortController();
    const {signal} = controller;
    const items = new Map();
    let menu, owner, selected = 'all', frame = 0;
    function closeMenu() {
        menu?.remove();
        owner?.more.setAttribute('aria-expanded','false');
        menu = owner = null;
    }
    function showMenu(item) {
        const same = owner === item;
        closeMenu();
        if (same) return;
        owner = item;
        item.more.setAttribute('aria-expanded','true');
        menu = document.createElement('div');
        menu.className = 'pmw-pop';
        for (const {key,label,node} of item.buttons) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            button.dataset.action = key;
            button.onclick = () => {
                closeMenu();
                if (list.contains(node)) node.click();
            };
            menu.append(button);
        }
        // Stay inside the drawer for the host's outside-click handling.
        item.summary.append(menu);
        if (menu.showPopover) {
            menu.popover = 'manual';
            menu.showPopover();
        }
        const anchor = item.more.getBoundingClientRect();
        const rect = menu.getBoundingClientRect();
        menu.style.left = Math.max(6,Math.min(innerWidth-rect.width-6,anchor.right-rect.width))+'px';
        menu.style.top = Math.max(6,anchor.bottom+rect.height+8>innerHeight ? anchor.top-rect.height-4 : anchor.bottom+4)+'px';
        menu.firstElementChild.focus({preventScroll:true});
    }
    function stats() {
        let enabled=0, visible=0;
        for (const [row,item] of items) {
            const active = item.active();
            const show = selected==='all' || selected===item.state() || selected===(active?'on':'off');
            row.classList.toggle('pmw-filtered',!show);
            if (show) { visible++; if (active) enabled++; }
        }
        if (toolbar) put(toolbar.count,'本页 '+visible+' 条 · 启用 '+enabled+' 条');
    }
    const toolbar = mountToolbar(list,signal,value => {selected=value; stats();},chooseStyle);
    function scan() {
        frame = 0;
        for (const [row,item] of items) {
            if (row.parentElement === list && row.contains(item.header) && row.contains(item.summary)) continue;
            if (owner === item) closeMenu();
            item.dispose();
            items.delete(row);
        }
        for (const row of list.children) {
            if (!row.classList.contains('world_entry') || items.has(row) || row.classList.contains('ui-sortable-placeholder')) continue;
            const item = mountEntry(row);
            if (item) items.set(row,item);
        }
        list.classList.toggle('pmw-ready',items.size>0);
        toolbar?.sync();
        stats();
    }
    function schedule() {
        if (!frame) frame = requestAnimationFrame(scan);
    }
    function lookup(target) { return items.get(target.closest?.('.world_entry')); }
    function refresh(event) {
        const item = lookup(event.target);
        if (!item || !item.header.contains(event.target)) return;
        item.update();
        if (event.target.name === 'entryStateSelector') stats();
    }
    list.addEventListener('input',refresh,{signal});
    list.addEventListener('change',refresh,{signal});
    list.addEventListener('click',event => {
        const item = lookup(event.target);
        const button = event.target.closest('.pmw-line button');
        if (!item || !button) return;
        event.stopPropagation();
        if (button === item.more) {showMenu(item);return;}
        closeMenu();
        if (button === item.power) item.kill.click();
        else if (button.dataset.field) item.edit(button.dataset.field);
    },{signal});
    document.addEventListener('pointerdown',e => {
        if (menu && !menu.contains(e.target) && !owner.more.contains(e.target)) closeMenu();
    },{capture:true,signal});
    document.addEventListener('keydown',e => {
        if (menu && e.key==='Escape') {
            e.preventDefault(); e.stopPropagation();
            owner.more.focus({preventScroll:true}); closeMenu();
        }
    },{capture:true,signal});
    document.addEventListener('scroll',closeMenu,{capture:true,passive:true,signal});
    window.addEventListener('resize',closeMenu,{signal});
    scan();
    // Watch only the list. Batch pagination/sorting, and refresh only affected
    // summaries for native drawer events, toggles and changes to placeholders.
    const observer = new MutationObserver(records => {
        const changed = new Set();
        let recount = false;
        for (const {target,type} of records) {
            if (target===list) {schedule(); continue;}
            if (type==='childList') {
                if (target.matches?.('.world_entry')) schedule();
                continue;
            }
            const item = lookup(target);
            if (!item) continue;
            if (target.matches('.world_entry,.killSwitch')) recount=true;
            if (target.matches('.inline-drawer-toggle,.killSwitch,.world_entry,[name=comment],[name=depth]')) changed.add(item);
        }
        for (const item of changed) item.update();
        if (recount) stats();
    });
    observer.observe(list,{childList:true,subtree:true,attributeFilter:['class','disabled','placeholder','aria-expanded']});
    return {
        connected:() => document.getElementById(list.id) === list && list.isConnected,
        setStyle(value) {
            list.dataset.pmw = value;
            if (toolbar) {
                toolbar.popup.dataset.pmw = value;
                toolbar.skin.value = value;
            }
        },
        dispose() {
            controller.abort(); cancelAnimationFrame(frame); observer.disconnect();
            closeMenu();
            for (const item of items.values()) item.dispose();
            items.clear();
            delete list.dataset.pmw;
            list.classList.remove('pmw-ready');
            toolbar?.dispose();
        },
    };
}
