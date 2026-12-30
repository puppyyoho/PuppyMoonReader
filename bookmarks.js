import { getHostContext } from './compat.js?v=1.4.1';

export function createBookmarks(host, getDialog, status) {
  const doc = host.document;
  let disposed = false;
  const context = getHostContext;
  const keyFor = ctx => ctx?.chatId ? 'moon-bookmarks-v1:' + JSON.stringify([
    ctx.groupId ? 'group' : 'character',
    ctx.groupId || ctx.characters?.[ctx.characterId]?.avatar || ctx.characterId,
    ctx.chatId
  ]) : '';
  const store = ctx => ctx.accountStorage || host.localStorage;
  function read(ctx) {
    const data = JSON.parse(store(ctx).getItem(keyFor(ctx)) || '[]');
    if (!Array.isArray(data)) throw Error('书签数据格式异常');
    return data;
  }
  const excerpt = msg => String(msg?.mes || '').replace(/\s+/g,' ').trim().slice(0,100);
  const stamp = msg => JSON.stringify([!!msg.is_user,msg.name || '',String(msg.send_date ?? '')]);
  // Build the index once per view. Use the excerpt to disambiguate repeated timestamps.
  function locate(chat, entries) {
    const result = new Map(), candidates = new Map();
    if (!entries.length) return result;
    chat.forEach((msg,i) => {
      if (!msg) return;
      const key = stamp(msg);
      if (!candidates.has(key)) candidates.set(key,[]);
      candidates.get(key).push(i);
    });
    for (const mark of entries) {
      const ids = candidates.get(mark.stamp) || [];
      const same = ids.filter(i => excerpt(chat[i]) === mark.excerpt);
      if (same.length === 1) result.set(mark.id,same[0]);
      else if (ids.length === 1 && chat[ids[0]].send_date) result.set(mark.id,ids[0]);
      else if (same.includes(mark.index)) result.set(mark.id,mark.index);
    }
    return result;
  }
  let list, chatNode, frame, subscriptions = [];
  const selector = '[data-moon-message-bookmark]';
  function decorate(row, marked) {
    const bar = row.querySelector('.mes_buttons');
    if (!bar) return;
    let btn = bar.querySelector(selector);
    if (!btn) {
      btn = doc.createElement('button');
      btn.type = 'button'; btn.dataset.moonMessageBookmark = '';
      btn.className = 'mes_button'; btn.style.cssText = 'border:0;background:transparent;color:inherit;cursor:pointer';
      bar.prepend(btn);
    }
    if (btn.getAttribute('aria-pressed') === String(!!marked)) return;
    btn.textContent = marked ? '★' : '☆';
    btn.title = marked ? '取消收藏' : '收藏这条消息';
    btn.setAttribute('aria-label',btn.title);
    btn.setAttribute('aria-pressed',String(!!marked));
  }
  function report(text) {
    if (getDialog()?.open) status(text);
    else if (host.toastr) host.toastr.info(text);
    else host.alert(text);
  }
  function persist(ctx, entries) {
    store(ctx).setItem(keyFor(ctx),JSON.stringify(entries));
    sync();
  }
  function messageClick(event) {
    const button = event.target.closest?.(selector);
    if (!button) return;
    event.stopPropagation();
    const ctx = context();
    if (!keyFor(ctx)) { report('请先打开一个聊天'); return; }
    const i = Number(button.closest('.mes[mesid]')?.getAttribute('mesid'));
    const msg = ctx.chat?.[i];
    if (!msg) return;
    try {
      const entries = read(ctx), found = locate(ctx.chat,entries);
      const existing = entries.find(m => found.get(m.id) === i);
      if (existing) {
        persist(ctx,entries.filter(mark => mark.id !== existing.id));
        return;
      } else {
        entries.unshift({id:host.crypto.randomUUID?.() || Date.now()+'-'+Math.random(),index:i,
          stamp:stamp(msg),excerpt:excerpt(msg),note:'',created:Date.now()});
      }
      persist(ctx,entries);
    } catch (_) { report('书签未能保存，请检查浏览器存储空间。'); }
  }
  function render() {
    if (!list || !list.parentElement.open) return;
    list.replaceChildren();
    const ctx = context(), key = keyFor(ctx);
    if (!key) { list.textContent = '请先打开一个聊天'; return; }
    let entries;
    try { entries=read(ctx); } catch (_) { list.textContent='无法读取本聊天书签'; return; }
    if (!entries.length) { list.textContent='点消息操作栏的 ☆ 收藏，再点 ★ 取消收藏。可在本列表编辑备注。'; return; }
    const found = locate(ctx.chat,entries);
    for (const mark of entries) {
      const row=doc.createElement('article');
      const title=doc.createElement('strong'), quote=doc.createElement('div'), time=doc.createElement('small');
      title.textContent=mark.note || '未填写备注';
      quote.textContent=mark.excerpt;
      time.textContent='收藏于 '+new Date(mark.created).toLocaleString();
      row.append(title,quote,time);
      function action(label, callback) {
        const btn=doc.createElement('button');
        btn.type='button'; btn.textContent=label;
        btn.onclick=async () => {
          try {
            const live=context();
            if (keyFor(live)!==key) { render(); return; }
            const all=read(live), item=all.find(m=>m.id===mark.id);
            if (!item) { render(); return; }
            await callback(live,all,item);
          } catch (_) { report('书签操作未完成'); }
        };
        row.append(btn);
        return btn;
      }
      const jump=action('跳到消息', async (live,all,item) => {
        const i=locate(live.chat,[item]).get(item.id);
        if (i === undefined) { render(); return; }
        const query='#chat .mes[mesid="'+i+'"]';
        if (!doc.querySelector(query)) {
          const first=doc.querySelector('#chat .mes[mesid]');
          const count=Math.max(1,Number(first?.getAttribute('mesid') ?? live.chat.length)-i);
          await live.executeSlashCommandsWithOptions?.('/chat-render '+count);
        }
        const current=context();
        if (disposed || keyFor(current)!==key) return;
        const index=locate(current.chat,[item]).get(item.id);
        const el=index===undefined ? null : doc.querySelector('#chat .mes[mesid="'+index+'"]');
        if (!el) { report('消息暂未显示，请展开更早的聊天记录'); return; }
        getDialog()?.close(); el.scrollIntoView({block:'center'});
        el.animate?.([{outline:'2px solid currentColor'},{outline:'2px solid transparent'}],{duration:1500});
      });
      if (!found.has(mark.id)) { jump.disabled=true; jump.textContent='原消息已删除或无法定位'; }
      action('编辑备注',(live,all,item) => {
        const note=host.prompt('编辑书签备注',item.note);
        if (note!==null) { item.note=note.trim(); persist(live,all); }
      });
      action('移除',(live,all,item) => {
        if (host.confirm('移除这条书签及其备注？')) persist(live,all.filter(m=>m.id!==item.id));
      });
      list.append(row);
    }
  }
  const added=new Set();
  let currentKey, markedStamps=new Set(), full=false;
  const observer=new host.MutationObserver(records=>{
    for(const record of records) {
      for(const row of record.removedNodes) if(row.nodeType===1 && row.matches('.mes')) {queue();return;}
      for(const row of record.addedNodes) if(row.nodeType===1 && row.matches('.mes')) added.add(row);
    }
    if(added.size) schedule();
  });
  function schedule() {
    if (frame) return;
    frame=host.requestAnimationFrame(()=>{
      frame=0;
      if(disposed) return;
      const ctx=context();
      if(full || currentKey!==keyFor(ctx) || doc.getElementById('chat')!==chatNode) {sync();return;}
      for(const row of added) {
        if(row.parentElement!==chatNode || !row.hasAttribute('mesid')) continue;
        const msg=ctx?.chat?.[Number(row.getAttribute('mesid'))];
        if(markedStamps.size && (!msg || markedStamps.has(stamp(msg)))) {sync();return;}
        decorate(row,false);
      }
      added.clear();
    });
  }
  function sync() {
    added.clear(); full=false;
    const next=doc.getElementById('chat');
    if (next!==chatNode) {
      observer.disconnect(); chatNode=next;
      if (next) observer.observe(next,{childList:true});
    }
    const ctx=context();
    let saved=[];
    try { if (keyFor(ctx)) saved=read(ctx); } catch (_) {}
    currentKey=keyFor(ctx);
    markedStamps=new Set(saved.map(mark=>mark.stamp));
    const marked=new Set(locate(ctx?.chat || [],saved).values());
    chatNode?.querySelectorAll('.mes[mesid]').forEach(row=>decorate(row,marked.has(Number(row.getAttribute('mesid')))));
    if (getDialog()?.open) render();
  }
  function queue() {
    full=true; schedule();
  }
  function messageChanged(index) {
    // A single edit or swipe in an unbookmarked chat needs only its own button.
    if (markedStamps.size || !Number.isInteger(index) || index < 0) { queue(); return; }
    const row = chatNode?.querySelector('.mes[mesid="'+index+'"]');
    if (row) { added.add(row); schedule(); }
  }
  const ctx=context();
  for (const name of ['CHAT_CHANGED','MESSAGE_DELETED','MESSAGE_UPDATED','MESSAGE_SWIPED']) {
    const event=(ctx?.eventTypes ?? ctx?.event_types)?.[name];
    const fn = name==='MESSAGE_UPDATED' || name==='MESSAGE_SWIPED' ? messageChanged : queue;
    if (event && ctx.eventSource) { ctx.eventSource.on(event,fn); subscriptions.push([ctx.eventSource,event,fn]); }
  }
  doc.addEventListener('click',messageClick);
  sync();
  return {render,bind(root){list=root.getElementById('moon-bookmark-list'); list.parentElement.addEventListener('toggle',render); render();},dispose(){
    disposed = true;
    observer.disconnect(); host.cancelAnimationFrame(frame);
    list?.parentElement?.removeEventListener('toggle',render);
    list?.replaceChildren(); added.clear();
    for (const [bus,event,fn] of subscriptions) bus.removeListener(event,fn);
    doc.removeEventListener('click',messageClick);
    doc.querySelectorAll(selector).forEach(btn=>btn.remove());
  }};
}
