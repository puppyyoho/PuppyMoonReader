import { priorityCSS } from './compat.js?v=1.3.1';

export function createFontLibrary(win, typography, enabled) {
  const page = win.document;
  const storeKey = 'moon-paper-font-library-v1';
  const cache = new Map();

  let state = { entries: [], active: '' };
  let ui, request = 0, pendingFamilies, usedFaces = [], alias = '', status = '';
  let activeId = '', choice = '', loading = false, pickedFile = null;
  let fontContext;
  function remoteFontConstructor() {
    // 只为字体请求设置来源策略，酒馆页面的策略保持独立。
    if (!fontContext) {
      fontContext=page.createElement('iframe');
      fontContext.hidden=true;
      fontContext.setAttribute('aria-hidden','true');
      fontContext.tabIndex=-1;
      page.body.append(fontContext);
      const meta=fontContext.contentDocument.createElement('meta');
      meta.name='referrer'; meta.content='no-referrer';
      fontContext.contentDocument.head.append(meta);
    }
    return fontContext.contentWindow.FontFace;
  }
  try {
    const saved = JSON.parse(win.localStorage.getItem(storeKey) || 'null');
    if (saved && Array.isArray(saved.entries)) {
      state.entries = saved.entries.filter(e => e && ['id','url','family','name'].every(k => typeof e[k] === 'string'));
      state.active = state.entries.some(e => e.id === saved.active) ? saved.active : '';
    }
  } catch (_) {}

  function commit(entries, active) {
    const next = { entries, active };
    win.localStorage.setItem(storeKey, JSON.stringify(next));
    state = next;
  }
  function urlOf(value, base) {
    const url = new URL(value, base);
    if (!['https:', 'http:'].includes(url.protocol)) throw Error('请输入 HTTP 或 HTTPS 字体链接。');
    return url.href;
  }
  function inputUrl(text) {
    const clean = text.trim().replace(/\\\r?\n/g, '\n').replace(/\\([:/])/g,'$1')
      .replace(/&(?:#x0*20|#0*32|nbsp);/gi,' ').replace(/&quot;/gi,'"').replace(/&apos;/gi,"'").replace(/&amp;/gi,'&');
    const pasted = clean.match(/@import\s+(?:url\(\s*(?:"([^"]+)"|'([^']+)'|([^)\s]+))\s*\)|"([^"]+)"|'([^']+)')/i);
    try { return urlOf(pasted ? pasted.slice(1).find(Boolean) : clean); }
    catch (_) { throw Error('请输入完整的字体文件或 CSS 链接。'); }
  }
  // 元数据与已有链接共用字体列表，文件数据保存在当前酒馆来源的 IndexedDB。
  async function fileStore(method, id, data) {
    if (!win.indexedDB) throw Error('当前浏览器没有启用本地字体存储。');
    const db = await new Promise((resolve,reject)=>{
      const open = win.indexedDB.open('moon-paper-font-files',1);
      open.onupgradeneeded = ()=>open.result.createObjectStore('fonts');
      open.onsuccess = ()=>resolve(open.result);
      open.onerror = ()=>reject(open.error);
    });
    try {
      return await new Promise((resolve,reject)=>{
        const tx = db.transaction('fonts',method==='get' ? 'readonly' : 'readwrite');
        const store = tx.objectStore('fonts');
        const op = method==='put' ? store.put(data,id) : store[method](id);
        tx.oncomplete = ()=>resolve(op.result);
        tx.onabort = ()=>reject(tx.error || Error('字体文件存储失败。'));
      });
    } finally { db.close(); }
  }
  const sourceFor = url => 'url(' + JSON.stringify(url) + ')';
  function directFont(url) {
    let name = new URL(url).pathname.split('/').pop() || '网络字体';
    try { name = decodeURIComponent(name); } catch (_) {}
    name = name.replace(/\.(woff2?|ttf|otf)$/i, '') || '网络字体';
    return new Map([[name, [{ src:sourceFor(url), desc:{} }]]]);
  }
  async function readFontSource(url, signal) {
    if (cache.has(url)) return cache.get(url);
    if (/\.(woff2?|ttf|otf)$/i.test(new URL(url).pathname)) return directFont(url);
    const groups = new Map(), visited = new Set();
    async function parseSheet(address, first) {
      if (visited.has(address)) return;
      visited.add(address);
      const response = await win.fetch(address, {
        credentials:'omit', referrerPolicy:'no-referrer',
        headers:{Accept:'text/css,*/*;q=0.1'}, signal
      });
      if (!response.ok) throw Error('字体链接返回 HTTP ' + response.status + '。');
      const base = response.url || address;
      const buffer = await response.arrayBuffer();
      const head = Array.from(new Uint8Array(buffer,0,Math.min(4,buffer.byteLength)));
      const tag = String.fromCharCode(...head);
      if (['wOF2','wOFF','OTTO','true'].includes(tag) || head.join(',') === '0,1,0,0') {
        if (!first) throw Error('CSS 引用的样式表实际是字体文件。');
        for (const [k,v] of directFont(address)) groups.set(k,v);
        return;
      }
      let css = new TextDecoder().decode(buffer).replace(/\/\*[\s\S]*?\*\//g,'');
      const imports = [];
      css = css.replace(/@import\s+(?:url\(\s*(?:"([^"]+)"|'([^']+)'|([^\s)]+))\s*\)|"([^"]+)"|'([^']+)')[^;]*;/gi,
        (_,a,b,c,d,e) => { imports.push(urlOf(a||b||c||d||e,base)); return ''; });
      for (const child of imports) await parseSheet(child,false);
      const sheet = new win.CSSStyleSheet();
      sheet.replaceSync(css);
      function collect(rules) {
        for (const rule of rules) {
          if (rule.type === win.CSSRule.FONT_FACE_RULE) {
            const get = key => rule.style.getPropertyValue(key).trim();
            const family = get('font-family').replace(/^(['"])(.*)\1$/,'$2');
            const raw = get('src');
            if (!family || !raw) continue;
            const src = raw.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/gi,
              (_,a,b,c) => {
                const value = (a ?? b ?? c).trim();
                if (/^data:(?:font\/|application\/(?:font-|x-font-|octet-stream))[^,]*;base64,/i.test(value)) return sourceFor(value);
                return sourceFor(urlOf(value,base));
              });
            const desc = {};
            for (const [prop,key] of [['font-style','style'],['font-weight','weight'],['font-stretch','stretch'],['unicode-range','unicodeRange']]) {
              if (get(prop)) desc[key] = get(prop);
            }
            if (!groups.has(family)) groups.set(family,[]);
            groups.get(family).push({src,desc});
          } else if (rule.cssRules) collect(rule.cssRules);
        }
      }
      collect(sheet.cssRules);
    }
    await parseSheet(url,true);
    if (!groups.size) throw Error('链接中没有可用的字体声明，请使用字体文件或 @font-face 样式表。');
    cache.set(url,groups);
    return groups;
  }

  function paint() {
    typography.setFont(alias, usedFaces);
  }
  function release() {
    usedFaces.forEach(f=>page.fonts.delete(f));
    usedFaces=[]; alias=''; activeId='';
  }
  const byId = id => state.entries.find(e=>e.id===id);
  let controller;
  function begin(message) {
    controller?.abort();
    controller = new win.AbortController();
    loading = true; status=message; render();
    return ++request;
  }
  function finish(token,message) {
    if (token !== request) return;
    loading=false; status=message; render();
  }
  function failure(e) {
    if (e instanceof TypeError || e.name === 'TypeError' || e.name === 'NetworkError') {
      return '字体加载失败，请检查链接是否可访问，以及字体站是否允许跨域加载。';
    }
    return e.message || '字体加载失败。';
  }
  async function use(entry, specs, token, importing, fileData) {
    const familyAlias = 'PaperMoonWebFont'+token;
    const Face = entry.kind==='file' ? win.FontFace : remoteFontConstructor();
    const faces = specs.map(s => new Face(familyAlias,s.src,{...s.desc,display:'swap'}));
    // 只验证一个常规字形分片，其余按页面实际用字加载。
    const probe = faces.find(f=>f.style==='normal' && /^(normal|400)( |$)/.test(f.weight)) || faces[0];
    await probe.load();
    if (token !== request) return;
    const entries = importing ? [...state.entries.filter(e=>e.id!==entry.id),entry] : state.entries;
    if (fileData) await fileStore('put',entry.id,fileData);
    try {
      if (token !== request) {
        if (fileData) await fileStore('delete',entry.id);
        return;
      }
      commit(entries,entry.id);
    } catch (e) {
      if (fileData) await fileStore('delete',entry.id);
      throw e;
    }
    release();
    faces.forEach(f=>page.fonts.add(f));
    usedFaces=faces; alias=familyAlias; activeId=entry.id; choice=entry.id;
    paint(); pendingFamilies=null;
    finish(token,'已应用「'+entry.name+'」');
  }
  async function select(id) {
    if (!running) return;
    choice=id;
    pendingFamilies=null;
    const token=begin('正在加载字体…');
    try {
      if (!id) {
        commit(state.entries,''); release(); paint(); finish(token,'已恢复酒馆原字体'); return;
      }
      const entry=byId(id);
      if (entry.kind==='file') {
        const data=await fileStore('get',id);
        if (token!==request) return;
        if (!data) throw Error('本地字体文件已被清理，请重新选择文件。');
        await use(entry,[{src:data,desc:{}}],token,false);
        return;
      }
      const groups=await readFontSource(entry.url,controller.signal);
      if(token!==request) return;
      const specs=groups.get(entry.family);
      if(!specs) throw Error('来源中的字体名称已变化，请重新导入。');
      await use(entry,specs,token,false);
    } catch(e) { finish(token,failure(e)); }
  }
  async function importUrl() {
    if (!running) return;
    const token=begin('正在解析字体链接…');
    try {
      if (pickedFile) {
        const file=pickedFile;
        if (!/\.(woff2?|ttf|otf)$/i.test(file.name)) throw Error('请选择 WOFF2、WOFF、TTF 或 OTF 字体文件。');
        status='正在读取「'+file.name+'」…'; render();
        const data=await file.arrayBuffer();
        if (token!==request) return;
        const family=file.name.replace(/\.[^.]+$/,'');
        const name=field('name').value.trim() || family;
        const id='f'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
        await use({id,url:'',family,name,kind:'file'},[{src:data,desc:{}}],token,true,data);
        if(token===request) {pickedFile=null;field('file').value='';field('name').value='';}
        return;
      }
      const url=inputUrl(field('url').value);
      const groups=await readFontSource(url,controller.signal);
      if(token!==request) return;
      if(groups.size>1 && pendingFamilies?.url!==url) {
        pendingFamilies={url,groups};
        field('family').replaceChildren(...Array.from(groups.keys(),n=>option(n,n)));
        finish(token,'这个链接包含多个字体，请选择后导入。'); return;
      }
      const family=groups.size===1 ? groups.keys().next().value : field('family').value;
      const existing=state.entries.find(e=>e.url===url && e.family===family);
      const name=field('name').value.trim() || existing?.name || family;
      const entry={id:existing?.id || ('f'+Date.now().toString(36)+Math.random().toString(36).slice(2,8)), url,family,name};
      await use(entry,groups.get(family),token,true);
      if(token===request) {field('url').value='';field('name').value='';}
    } catch(e) {finish(token,failure(e));}
  }
  const field = name=>ui.getElementById('moon-font-'+name);
  function option(value,label) {
    const node=page.createElement('option');
    node.value=value; node.textContent=label; return node;
  }
  function render() {
    if (!ui) return;
    const picker=field('list');
    picker.replaceChildren(option('','酒馆原字体'),...state.entries.map(e=>option(e.id,e.name)));
    picker.value=choice;
    field('status').textContent=status;
    field('rename').disabled=loading || !picker.value;
    field('remove').disabled=loading || !picker.value;
    field('family-row').hidden=!pendingFamilies;
    field('apply').disabled=loading;
    field('pick').disabled=loading;
  }
  function attach(root) {
    ui=root; typography.attach(root); render();
    field('list').addEventListener('change',()=>select(field('list').value));
    field('apply').addEventListener('click',importUrl);
    field('pick').addEventListener('click',()=>field('file').click());
    field('file').addEventListener('change',()=>{
      const file=field('file').files[0];
      if (!file) return;
      pickedFile=file;pendingFamilies=null;field('url').value='';
      status='已选择「'+file.name+'」，点「导入并应用」即可保存。';render();
    });
    field('url').addEventListener('input',()=>{
      if(pickedFile) {pickedFile=null;field('file').value='';status='';render();}
      if(pendingFamilies) {pendingFamilies=null;render();}
    });
    field('rename').addEventListener('click',()=>{
      const entry=byId(field('list').value);
      if(!entry) return;
      const name=win.prompt('给这款字体起个名字',entry.name)?.trim();
      if(!name) return;
      try {commit(state.entries.map(e=>e.id===entry.id ? {...e,name} : e),state.active);status='已改名为「'+name+'」';}
      catch(e){status=failure(e);}
      render();
    });
    field('remove').addEventListener('click',async ()=>{
      const entry=byId(field('list').value);
      if(!entry || !win.confirm('从字体库移除「'+entry.name+'」？')) return;
      try {
        commit(state.entries.filter(e=>e.id!==entry.id),state.active===entry.id ? '' : state.active);
        if (activeId===entry.id) {release();paint();}
        choice=activeId;status='已移除「'+entry.name+'」';
        if(entry.kind==='file') await fileStore('delete',entry.id);
      }
      catch(e){status=failure(e);}
      render();
    });
  }
  let running=enabled;
  choice=state.active;
  if(running && state.active) select(state.active);
  function setEnabled(on) {
    if (on===running) return;
    running=on;
    request++; controller?.abort(); loading=false;
    pendingFamilies=null; choice=state.active; status='';
    if (!running) {
      release(); paint(); fontContext?.remove(); fontContext=null;
      cache.clear(); render();
    } else if (state.active) select(state.active);
    else render();
  }
  return {attach,setEnabled,dispose(){
    request++; controller?.abort(); release(); paint(); fontContext?.remove(); ui=null; cache.clear();
  }};
}

// Apply the same typography to document trees, open components and accessible frames.
export function createTypography(page, flags) {
  const roots = new Map(), components = new Set();
  let family = '', faces = [], italic = '';
  const icons = ':is(.fa,.fas,.far,.fal,.fab,.fad,.fat,.fass,[class^="fa-"],[class*=" fa-"],[class*="material-icons"],[class*="material-symbols"],[class*="material-symbol"],.bi,.glyphicon,.iconfont,svg,svg *,math,math *)';
  const text = ':not(' + icons + ')';
  const emphasis = ':is(em,i,.italic,.italics,[style*="font-style: italic" i],[style*="font-style:italic" i],[style*="font-style: oblique" i],[style*="font-style:oblique" i])';
  const thought = ':is(.mes_reasoning,.mes_reasoning_content,.reasoning-content,[data-role="reasoning-content"])';
  function css(root) {
    // Two IDs give these user-selected overrides precedence over themed control styles.
    const scope = root.host ? '' : ':root ';
    const priority = ':not(#moon-unused-a#moon-unused-b)';
    let rules = '';
    if (family) {
      const stack = '"' + family + '", system-ui, sans-serif';
      const vars = ['--mainFontFamily','--font-main','--font-code','--font-number','--font-label']
        .map(key => key + ':' + stack + ' !important').join(';');
      rules += (root.host ? ':host' : ':root') + '{' + vars + '}'
        + scope + priority + text + '{font-family:' + stack + ' !important}';
    }
    if (italic) {
      const ink = root === page && italic.startsWith('#') ? 'var(--moon-italic-text-color)' : italic;
      if (italic.startsWith('#')) {
        rules += (root.host ? ':host' : ':root') + '{--SmartThemeEmColor:' + ink + ' !important}';
      }
      const targets = [emphasis, thought, thought+' *', emphasis+' :where(span,a)'];
      rules += targets.map(target => scope + target + priority + text).join(',')
        + '{color:var(--pm-local-ink,' + ink + ') !important;-webkit-text-fill-color:currentColor !important}';
    }
    return rules;
  }
  function draw(root, item) {
    const owner = root.ownerDocument || root;
    if (!root.host && root !== page && item.faces !== faces) {
      for (const face of item.faces) root.fonts.delete(face);
      for (const face of faces) root.fonts.add(face);
      item.faces = faces;
    }
    const rules = flags.strong ? priorityCSS(css(root)) : css(root);
    if (item.style.textContent !== rules) item.style.textContent = rules;
    if (!item.style.parentNode) (root.host ? root : owner.head || owner.documentElement).append(item.style);
  }

  function remove(root, item) {
    item.style.remove();
    for (const face of item.faces) root.fonts.delete(face);
    roots.delete(root);
  }
  function prune() {
    for (const [root,item] of roots) {
      if (root === page) continue;
      const parent = root.host || root.defaultView?.frameElement;
      if (!parent?.isConnected || !roots.has(parent.getRootNode()) ||
          (!root.host && parent.contentDocument !== root)) remove(root,item);
    }
  }
  function add(root) {
    if (roots.has(root)) return;
    const owner = root.ownerDocument || root;
    roots.set(root, {style:owner.createElement('style'), faces:[]});
  }
  // 仅切换字体时查询已有 iframe；不监听 DOM，也不遍历聊天后代。
  function existingFrames() {
    for (const root of roots.keys()) {
      for (const frame of root.querySelectorAll('iframe')) {
        try {
          const child = frame.contentDocument;
          if (child?.documentElement) add(child);
        } catch (_) {}
      }
    }
  }
  function refresh(discoverFrames = false) {
    if (!family && !italic) {
      for (const [root,item] of roots) remove(root,item);
      return;
    }
    prune();
    add(page);
    for (const root of components) {
      if (root.host?.isConnected) add(root);
      else components.delete(root);
    }
    if (discoverFrames) existingFrames();
    for (const [root,item] of roots) draw(root,item);
  }
  return {
    repaint() { refresh(); },
    setFont(name,newFaces) {
      if (family === name && faces === newFaces) return;
      family = name; faces = newFaces; refresh(!!name);
    },
    setItalic(value) {
      if (italic === value) return;
      if (value.startsWith('#')) page.documentElement.style.setProperty('--moon-italic-text-color',value);
      else page.documentElement.style.removeProperty('--moon-italic-text-color');
      italic = value; refresh();
    },
    // 本脚本的面板由创建者明确注册，不依赖扫描发现。
    attach(root) {
      components.add(root);
      if (!family && !italic) return;
      add(root); draw(root,roots.get(root));
    }
  };
}
