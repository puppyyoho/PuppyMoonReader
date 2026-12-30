// Run from repository root. Pass the path to a SillyTavern checkout with public/.
// Requires playwright-core and a local Chromium browser. No live user data.
import { chromium } from 'playwright-core';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import assert from 'node:assert/strict';
const pub = resolve(process.argv[2] || '../SillyTavern','public');
const html = path => readFileSync(resolve(pub,path),'utf8');
const index = html('index.html');
const header = html('scripts/templates/worldInfoKeywordHeaders.html');
const start = index.indexOf('<div class="world_entry">');
assert.ok(start>0);
const entry = index.slice(start,index.indexOf('</form>',start))+'</form></div>';
const toolbar = index.slice(index.indexOf('<div id="world_popup">'),index.indexOf('<div id="world_popup_entries_list">'));
const styles = ['css/fontawesome.min.css','css/solid.min.css','style.css','css/st-tailwind.css','css/world-info.css','css/mobile-styles.css','extension/style.css'];
const colors = process.argv.includes('--colors');
const phone = colors || process.argv.includes('--mobile');
const wrapped = process.argv.includes('--wrapped');
const fixture = `<!doctype html><html><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  ${styles.map(path=>'<link rel="stylesheet" href="'+path+'">').join('')}
  <style>
    :root {--mainFontSize:16px;--SmartThemeBodyColor:#292825;--SmartThemeBorderColor:#ccc8bf;
      --SmartThemeBlurTintColor:#faf8f3;--SmartThemeQuoteColor:#528375;--SmartThemeShadowColor:transparent}
    body {background:#f6f4ee;color:#292825;display:block;padding:0;margin:0;font-size:var(--mainFontSize);}
    #world_popup {display:flex; width:100%;background:#faf8f1; padding:0 2px;}
    #world_info_search::placeholder {color:#767676;}
    #world_popup_entries_list {width:100%;padding:0;overflow:auto;}
    #world_popup_entries_list .text_pole {background:#fff9; color:inherit; border:1px solid #cbc7bf;}
    #world_popup_entries_list .inline-drawer-content {display:none}
  </style>
  </head><body>${phone?'<div id="WorldInfo" class="drawer-content openDrawer" style="position:static;width:100%;padding:6px;transition:none">':''}
  ${toolbar}<div id="world_popup_entries_list">${header}${entry.repeat(3)}</div></div>
  ${phone?'</div>':''}
  <div id="extensions_settings2" hidden></div><div id="extensionsMenu" hidden></div>
  <div id="chat" hidden><div class="mes" mesid="0"><div class="mes_buttons"></div></div></div>
  <script>
    const ctx={extensionSettings:{PuppyMoonReader:{island:false}},saveSettingsDebounced(){},chatId:'test',
      characterId:0,chat:[{name:'test',mes:'private message',send_date:1}]};
    window.SillyTavern={getContext:()=>ctx};
    localStorage.setItem('moon-paper-reading-v4',JSON.stringify({enabled:false}));
    document.querySelectorAll('#WIEntryHeaderTitlesPC small').forEach((el,i)=>el.textContent=['标题（备注）','触发策略','插入位置','深度','顺序','触发概率 %'][i]);
    document.querySelector('#world_editor_select').add(new Option('云岫志','0',true,true));
    document.querySelector('#world_info_search').placeholder='搜索标题或关键词';
    document.querySelectorAll('.world_entry').forEach((row,i)=>{
      const field = name => row.querySelector('[name="'+name+'"]');
      row.querySelector('.inline-drawer-toggle').onclick=event=>{
        const open=event.currentTarget.classList.toggle('up');
        row.querySelector('.inline-drawer-content').style.display=open?'block':'none';
      };
      row.querySelector('.killSwitch').onclick=()=>row.classList.toggle('disabledWIEntry');
      for (const key of ['move','duplicate','delete']) {
        row.querySelector('.'+key+'_entry_button').onclick=()=>row.dataset.lastAction=key;
      }
      field('comment').value=['南境 · 白石城的旧日盟约','物品设定｜银叶徽章与王室信物的来历','流沙集市的旅人'][i];
      field('comment').style.height='34px';
      field('entryStateSelector').selectedIndex=i===1?0:1;
      field('position').options[0].text='角色定义前（↑Char）';
      field('position').options[1].text='角色定义后（↓Char）';
      field('position').selectedIndex=[0,6,1][i];
      field('depth').disabled=i!==1;
      if(i!==1) field('depth').style.visibility='hidden';
      field('depth').value='1234';
      field('order').value=[100,1024,9999][i];
      field('probability').value='100';
      row.querySelectorAll('input').forEach(el=>el.style.width='calc(3em + 15px)');
      row.querySelectorAll('.WIEntryHeaderTitleMobile').forEach((el,j)=>el.textContent=['插入位置','深度','顺序','触发概率 %'][j]);
    });
    if (${wrapped}) {
      const book = document.querySelector('#world_editor_select').parentElement;
      const tools = document.querySelector('#world_info_search').parentElement;
      book.append(...tools.childNodes);
      tools.remove();
      book.insertAdjacentHTML('afterend','<div id="find-replace">查找替换</div>');
      for (const head of document.querySelectorAll('.world_entry .inline-drawer-header')) {
        const box = document.createElement('div');
        box.append(...head.childNodes);
        head.append(box);
        head.style.setProperty('display','flex','important');
      }
    }
  </script><script type="module" src="/extension/index.js"></script></body></html>`;
const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome', headless:true});
try {await run();} finally {await browser.close();}

async function run() {
  const page=await browser.newPage(phone?{viewport:{width:360,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}:{viewport:{width:1200,height:850}});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.log(e);});
  page.on('console',msg=>{if(msg.type()==='error' && !msg.text().includes('Failed to load resource')) console.log(msg.text());});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='http://fixture.test') return route.abort();
    if(url.pathname==='/') return route.fulfill({contentType:'text/html',body:fixture});
    const extension=url.pathname.startsWith('/extension/');
    const root=extension?process.cwd():pub;
    const path=resolve(root,url.pathname.slice(extension?11:1));
    if(!path.startsWith(root+sep)||!existsSync(path)) return route.fulfill({status:404});
    return route.fulfill({path});
  });
  await page.goto('http://fixture.test/');
  await page.waitForFunction(()=>!!window.PuppyMoon,null,{timeout:5000});
  await page.evaluate(()=>document.fonts.ready);
  const list=page.locator('#world_popup_entries_list');
  page.setDefaultTimeout(colors?10000:4000);
  const popup=page.locator('#world_popup');
  const row=list.locator('.world_entry').nth(1);
  const title=row.locator('[data-field=comment]');
  if (phone) {
    if (colors) await checkColors(page,popup);
    else await checkPhone(page,popup,list,row,title);
    assert.deepEqual(errors,[]);
    return;
  }
  for (const drag of [true,false]) {
    if (!drag) await page.locator('.drag-handle').evaluateAll(nodes=>nodes.forEach(n=>n.remove()));
    for(const style of ['paper','jade','white','orbit','rose','mist']) {
      await page.locator('#pm-quick-world').evaluate((el,s)=>{
        el.value=s;el.dispatchEvent(new Event('input',{bubbles:true}));
      },style);
      assert.equal(await list.getAttribute('data-pmw'),style);
      assert.equal(await page.locator('.pmw-skin select').inputValue(),style);
      for(const width of [1200,960,810,760,520,460,390,350,320,285]) {
        await popup.evaluate((el,w)=>el.style.width=w+'px',width);
        const result=await list.evaluate(el=>{
          const rect = node=>node.getBoundingClientRect();
          const row=el.querySelectorAll('.world_entry')[1];
          const controls=[...row.querySelectorAll('.pmw-line button,.drag-handle')];
          const overlap=[];
          for (const [i,button] of controls.entries()) {
            const a=rect(button);
            for (const other of controls.slice(i+1)) {
              const b=rect(other);
              if (Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)
                overlap.push([button.dataset.field,other.dataset.field]);
            }
          }
          const cols=[...el.querySelectorAll('#WIEntryHeaderTitlesPC small')];
          const center=node=>rect(node).x+rect(node).width/2;
          const align=rect(cols[0]).width?cols.map((node,i)=>Math.round(center(node)-center(controls[i+(controls[0].classList.contains('drag-handle')?1:0)]))):[];
          return {overflow:el.scrollWidth-el.clientWidth,overlap,align,
            clips:controls.filter(b=>b.scrollWidth>b.clientWidth+2 || b.scrollHeight>b.clientHeight+2).map(n=>n.outerHTML)};
        });
        if (process.env.PREVIEW && !drag && [1200,390,320].includes(width))
          await popup.screenshot({path:resolve(process.env.PREVIEW,style+width+'.png')});
        assert.ok(result.overflow<=1 && !result.clips.length && !result.overlap.length,style+width+JSON.stringify(result));
        if(width>=960) assert.ok(result.align.length===6 && result.align.slice(1).every(v=>Math.abs(v)<=3),JSON.stringify(result));
        assert.equal(await row.locator('[data-field=order] span').textContent(),'1024');
        assert.equal(await row.locator('[data-field=probability] span').textContent(),'100%');
      }
      console.log('10 widths passed',style,drag?'sortable':'fixed');
    }
  }
  await popup.evaluate(el=>el.style.width='390px');
  await page.locator('.pmw-skin select').selectOption('jade');
  assert.equal(await page.locator('#pm-quick-world').inputValue(),'jade');
  await row.locator('[data-field=order]').click();
  assert.ok(await row.locator('input[name=order]').evaluate(el=>el===document.activeElement && el.clientWidth>=el.scrollWidth));
  await row.locator('input[name=order]').fill('2176');
  assert.equal(await row.locator('[data-field=order] span').textContent(),'2176');
  await row.locator('textarea').fill('编辑后的标题');
  assert.equal(await title.textContent(),'编辑后的标题');
  await title.click();
  assert.equal(await row.locator('textarea').isVisible(),false);
  await row.locator('[role=switch]').click();
  assert.equal(await row.locator('[role=switch]').getAttribute('aria-checked'),'false');
  await page.locator('.pmw-filter').selectOption('off');
  assert.equal(await list.locator('.pmw-line:visible').count(),1);
  await page.locator('.pmw-filter').selectOption('all');
  for (const key of ['move','duplicate','delete']) {
    await row.locator('.pmw-more').click();
    await row.locator('[data-action='+key+']').click();
    assert.equal(await row.getAttribute('data-last-action'),key);
  }
  await page.locator('.pmw-book').click();
  assert.equal(await page.locator('#world_editor_select').isVisible(),true);
  await page.locator('.pmw-book').click();
  await page.evaluate(()=>window.PuppyMoon.open());
  assert.equal(await page.locator('#pm-world-style').inputValue(),'jade');
  await page.locator('#pm-world-style').selectOption('orbit');
  assert.equal(await page.locator('#pm-quick-world').inputValue(),'orbit');
  await page.locator('#pm-world').uncheck();
  assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('pm-world')),false);
  assert.equal(await list.evaluate(el=>getComputedStyle(el).containerType),'normal');
  assert.equal(await list.locator('.pmw-line').count(),0);
  assert.equal(await row.locator('textarea').inputValue(),'编辑后的标题');
  await page.locator('#pm-world').check();
  await page.locator('#pm-island').check();
  await page.locator('#pm-icons').selectOption('line');
  await page.locator('#pm-size').fill('29');
  await page.locator('#pm-icons').selectOption('text');
  for (const selector of ['#pm-size','#pm-quick-size']) {
    assert.equal(await page.locator(selector).getAttribute('max'),'20');
    assert.equal(await page.locator(selector).inputValue(),'20');
  }
  await page.locator('#pm-caption').fill('月亮');
  await page.locator('#moon-font-on').uncheck();
  await page.locator('#moon-verse-shared').evaluate(el=>{
    el.value='窗前明月'; el.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await page.locator('#moon-enabled').check();
  await page.getByText(/阅读排版微调/).click();
  const typesetting=page.locator('#moon-typesetting-on');
  assert.ok(await typesetting.isChecked());
  for (const [name,value] of Object.entries({fontSize:115,lineHeight:205,inkWeight:15})) {
    await page.locator('#moon-'+name).fill(String(value));
  }
  await page.waitForFunction(()=>document.documentElement.style.getPropertyValue('--moon-ink-stroke')==='0.15px');
  const typography=()=>page.evaluate(()=>{
    const root=document.documentElement;
    return [root.classList.contains('moon-typo-custom-on'),...['--moon-typo-size','--moon-typo-lh','--moon-ink-stroke'].map(key=>root.style.getPropertyValue(key))];
  });
  assert.deepEqual(await typography(),[true,'115%','2.05','0.15px']);
  await typesetting.uncheck();
  assert.deepEqual(await typography(),[false,'','','']);
  assert.equal(await page.locator('#moon-typesetting-tools').isVisible(),false);
  assert.ok(await page.locator('#moon-enabled').isChecked());
  assert.equal(await page.locator('#moon-preview-box').evaluate(el=>el.style.fontSize),'');
  await typesetting.check();
  assert.deepEqual(await typography(),[true,'115%','2.05','0.15px']);
  await typesetting.uncheck();
  await page.getByText('配置备份与恢复',{exact:true}).click();
  const pending=page.waitForEvent('download',{timeout:5000});
  await page.locator('#pm-export').click();
  const download=await pending;
  const file=await download.path();
  const saved=readFileSync(file,'utf8');
  assert.equal(JSON.parse(saved).flags.caption,'月亮');
  assert.equal(JSON.parse(saved).prefs.typesettingOn,false);
  await typesetting.check();
  assert.ok(!saved.includes('private message'));
  await page.locator('#pm-world').uncheck();
  await page.locator('#pm-world').check();
  await page.locator('#pm-world-style').selectOption('jade');
  await page.locator('#pm-world').uncheck();
  await page.locator('#pm-caption').fill('修改');
  await page.locator('#moon-enabled').uncheck();
  await page.locator('#moon-font-on').check();
  await page.locator('#pm-file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await page.getByText(/导入失败/).first().waitFor({timeout:3000});
  assert.equal(await page.locator('#pm-caption').inputValue(),'修改');
  page.once('dialog',d=>d.accept());
  await page.locator('#pm-file').setInputFiles(file);
  await page.getByText(/已恢复设置/).first().waitFor({timeout:3000});
  assert.equal(await page.locator('#pm-caption').inputValue(),'月亮');
  assert.equal(await page.locator('#pm-world').isChecked(),true);
  assert.equal(await list.getAttribute('data-pmw'),'orbit');
  assert.equal(await page.locator('#moon-enabled').isChecked(),true);
  assert.equal(await page.locator('#moon-font-on').isChecked(),false);
  assert.equal(await typesetting.isChecked(),false);
  assert.deepEqual(await typography(),[false,'','','']);
  await typesetting.check();
  assert.deepEqual(await typography(),[true,'115%','2.05','0.15px']);
  assert.equal(await page.locator('#moon-fontSize').inputValue(),'115');
  assert.equal(await page.locator('#moon-verse-shared').inputValue(),'窗前明月');
  await page.locator('#pm-bookmarks').uncheck();
  assert.equal(await page.locator('[data-moon-message-bookmark]').count(),0);
  await page.locator('#pm-bookmarks').check();
  assert.equal(await page.locator('[data-moon-message-bookmark]').count(),1);
  await page.evaluate(()=>document.querySelector('dialog').close());
  await page.locator('[data-moon-message-bookmark]').evaluate(btn=>btn.click());
  assert.equal(await page.locator('[data-moon-message-bookmark]').getAttribute('aria-pressed'),'true');
  await page.setViewportSize({width:390,height:844});
  await popup.evaluate(el=>{
    const parent=document.createElement('div');
    parent.className='drawer-content openDrawer';
    parent.style.cssText='position:static;width:100%;padding:0;transition:none';
    el.before(parent);
    parent.append(el);
    el.style.width='100%';
    el.querySelector('.world_entry').classList.add('disabledWIEntry');
  });
  await page.evaluate(()=>document.fonts.ready);
  for (const style of ['white','rose','mist','orbit']) {
    await page.locator('.pmw-skin select').selectOption(style);
    assert.equal(await page.locator('#pm-quick-world').inputValue(),style);
    assert.equal(await popup.getAttribute('data-pmw'),style);
    const fit = await popup.evaluate(el=>el.scrollWidth-el.clientWidth);
    assert.ok(fit<=1, style+' mobile overflow '+fit);
    if(process.env.PREVIEW) await popup.screenshot({path:resolve(process.env.PREVIEW,style+'-sync.png')});
  }
  await list.locator('[data-field=comment]').first().click();
  await list.locator('textarea').first().click({timeout:3000});
  await list.locator('textarea').first().blur();
  const mobile=await list.evaluate(el=>({
    overflow:el.scrollWidth-el.clientWidth,
    title:el.querySelector('textarea').clientWidth,
    order:el.querySelector('input[name="order"]').clientWidth,
    readable:getComputedStyle(el.querySelector('.disabledWIEntry')).opacity,
  }));
  assert.ok(mobile.overflow<=1 && mobile.title>160 && mobile.order>55 && Number(mobile.readable)>.6,JSON.stringify(mobile));
  if(process.env.PREVIEW) await list.screenshot({path:resolve(process.env.PREVIEW,'mobile.png')});
  await list.evaluate((el,template)=>{
    const rows=el.querySelectorAll('.world_entry');
    const container=document.createElement('div');
    container.innerHTML=template;
    const next=container.firstElementChild;
    next.querySelector('textarea').value='新页';
    rows.forEach(r=>r.remove());el.append(next);
  },entry);
  await list.getByText('新页',{exact:true}).waitFor();
  assert.equal(await list.locator('.pmw-line').count(),1);
  await page.evaluate(()=>window.PuppyMoon.dispose());
  assert.equal(await page.locator('.pmw-banner,.pmw-line,.pmw-filter').count(),0);
  assert.equal(await page.locator('.pm-world,#puppymoon-settings,[data-moon-message-bookmark]').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Browser checks passed');
}

// Use the actual wallpaper sampler and settings. Changing the layout must not
// change the palette, and a wallpaper change must not require reopening the book.
async function checkColors(page,popup) {
  const setSync=async enabled=>{
    await page.evaluate(()=>window.PuppyMoon.open());
    await page.locator('#moon-enabled').setChecked(enabled);
    await page.evaluate(()=>document.querySelector('dialog').close());
  };
  const wallpaper=async (from,to)=>page.evaluate(([from,to])=>{
    const bg=document.getElementById('bg1') || document.createElement('div');
    bg.id='bg1';
    bg.style.cssText='position:fixed;inset:0;z-index:-1;background-size:cover';
    if (!bg.isConnected) document.body.prepend(bg);
    const canvas=document.createElement('canvas');
    canvas.width=240; canvas.height=400;
    const ctx=canvas.getContext('2d');
    const gradient=ctx.createLinearGradient(0,0,240,400);
    gradient.addColorStop(0,from); gradient.addColorStop(1,to);
    ctx.fillStyle=gradient; ctx.fillRect(0,0,240,400);
    bg.style.backgroundImage='url('+canvas.toDataURL()+')';
  },[from,to]);
  await wallpaper('#bfdecc','#fff0dc');
  await setSync(true);
  for (const mode of ['light','dark','preset','theme']) {
    if (mode==='dark') await wallpaper('#182438','#452843');
    if (mode==='preset') {
      await page.evaluate(()=>window.PuppyMoon.open());
      await page.locator('[data-ambient-mode=yan]').evaluate(b=>b.click());
      await page.evaluate(()=>document.querySelector('dialog').close());
    }
    if (mode==='theme') await setSync(false);
    await page.waitForFunction(mode=>{
      const html=document.documentElement;
      if (mode==='theme') return !html.style.getPropertyValue('--moon-native-accent');
      const ink=html.style.getPropertyValue('--moon-native-ink');
      return ink && (Number(ink.match(/\d+/)[0])>128)===(mode==='dark');
    },mode);
    for (const style of ['paper','jade','white','orbit','rose','mist']) {
      await popup.locator('.pmw-skin select').selectOption(style);
      const result=await popup.evaluate((el,mode)=>{
        const get=(sel,pseudo)=>getComputedStyle(el.querySelector(sel),pseudo);
        const probe=document.createElement('span');
        el.append(probe);
        const value=name=>{
          probe.style.setProperty('background-color','var(--'+name+')','important');
          return getComputedStyle(probe).backgroundColor;
        };
        const ink=value(mode==='theme'?'SmartThemeBodyColor':'moon-native-ink');
        const accent=value(mode==='theme'?'SmartThemeQuoteColor':'moon-native-accent');
        const surface=value(mode==='theme'?'SmartThemeBlurTintColor':'moon-native-surface');
        const row=el.querySelector('.pmw-line');
        row.append(probe);
        const rowSurface=value('wi-surface');
        probe.remove();
        const toggle=get('[role=switch]','::before');
        const problems=[];
        for (const sel of ['.pmw-name strong','.pmw-line [data-field=comment]','.pmw-filter']) {
          if (get(sel).color!==ink) problems.push([sel,get(sel).color,ink]);
        }
        for (const [sel,key] of [['.pmw-hills stop','stopColor'],['.pmw-stars g','stroke'],['.pmw-logo svg','stroke']]) {
          if (get(sel)[key]!==accent) problems.push([sel,get(sel)[key],accent]);
        }
        if (![toggle.backgroundColor,toggle.color].includes(accent)) problems.push(['switch',toggle.backgroundColor,toggle.color,accent]);
        if (mode!=='theme' && getComputedStyle(el).backgroundColor!=='rgba(0, 0, 0, 0)') problems.push(['opaque popup']);
        if (rowSurface!==surface) problems.push(['surface',rowSurface,surface]);
        return problems;
      },mode);
      assert.deepEqual(result,[],mode+' '+style+' '+JSON.stringify(result));
      if (process.env.PREVIEW && mode!=='theme') await popup.screenshot({path:resolve(process.env.PREVIEW,style+'-'+mode+'.png')});
    }
    console.log('6 layouts follow',mode);
  }
}

// Run with --mobile for each client, plus --wrapped on SillyTavern to exercise
// a combined toolbar and a theme wrapping the native controls in another div.
async function checkPhone(page,popup,list,row,title) {
  await title.waitFor();
  const native=row.locator('.inline-drawer-header');
  const order=row.locator('input[name=order]');
  for (const width of [360,320,390,430]) {
    await page.setViewportSize({width,height:844});
    await page.evaluate(w=>{
      document.documentElement.style.setProperty('--mainFontSize',({320:14,360:16,390:18,430:15})[w]+'px');
      document.documentElement.style.setProperty('--mainFontFamily',w===390?'serif':'sans-serif');
    },width);
    for (const style of ['paper','jade','white','orbit','rose','mist']) {
      await popup.locator('.pmw-skin select').selectOption(style);
      assert.equal(await list.getAttribute('data-pmw'),style);
      assert.equal(await list.locator('.inline-drawer-header:visible').count(),0);
      assert.equal(await list.locator('.pmw-line:visible').count(),3);
      const alignment=await list.evaluate(el=>{
        const issues=[];
        const previous=new Map();
        const selectors=['[data-field=comment]','[data-state]','[role=switch]','.pmw-more','.drag-handle','.world_entry_select_label',
          '[data-field=order] small','[data-field=order] span','[data-field=probability] span'];
        for (const head of el.querySelectorAll('.pmw-header')) {
          const top=head.getBoundingClientRect().top;
          const title=head.querySelector('[data-field=comment]');
          const range=document.createRange();
          range.selectNodeContents(title);
          const first=range.getClientRects()[0];
          const center=first.top+first.height/2;
          // These Chinese titles should fill each line before wrapping.
          // The last line may be any length, but must still start on the left.
          const lines=[...range.getClientRects()];
          const box=title.getBoundingClientRect();
          const fontSize=parseFloat(getComputedStyle(title).fontSize);
          for (const [i,line] of lines.entries()) {
            if (Math.abs(line.left-box.left)>1) issues.push(['title start',title.textContent,line.left,box.left]);
            if (i<lines.length-1 && box.right-line.right>=fontSize+1)
              issues.push(['early wrap',title.textContent,box.right-line.right]);
          }
          // Check the glyphs, not just their buttons. The label and order
          // start together, the numbers sit under the switch and menu.
          const textBox=selector=>{
            range.selectNodeContents(head.querySelector(selector));
            return range.getBoundingClientRect();
          };
          const middle=r=>r.left+r.width/2;
          const state=textBox('[data-state] span');
          const order=head.querySelector('[data-field=order]');
          if (getComputedStyle(order).position!=='absolute') {
            const fields=['[data-field=order] small','[data-field=order] span','[data-field=probability] span'];
            const centers=fields.map(sel=>{const box=textBox(sel);return box.top+box.height/2;});
            if (Math.max(...centers)-Math.min(...centers)>1) issues.push(['parameter row',centers]);
            const delta=state.left-textBox('[data-field=order] small').left;
            if (state.width && Math.abs(delta)>1) issues.push(['strategy / order',delta]);
            const offset=middle(head.querySelector('[role=switch]').getBoundingClientRect())-middle(textBox('[data-field=order] span'));
            if (Math.abs(offset)>1) issues.push(['switch / order',offset]);
          }
          const probability=middle(head.querySelector('.pmw-more').getBoundingClientRect())-middle(textBox('[data-field=probability] span'));
          if (Math.abs(probability)>1) issues.push(['menu / probability',probability]);
          for (const [i,key] of selectors.entries()) {
            const r=head.querySelector(key)?.getBoundingClientRect();
            if (!r?.width) continue;
            const metrics=[r.left,r.right];
            if (i<6) metrics.push(r.top-top);
            if (i>0 && i<6 && Math.abs(r.top+r.height/2-center)>2)
              issues.push(['vertical',key,r.top+r.height/2-center]);
            if (previous.has(key) && metrics.some((n,j)=>Math.abs(previous.get(key)[j]-n)>1))
              issues.push(['column',key,metrics,previous.get(key)]);
            previous.set(key,metrics);
          }
          if (el.dataset.pmw==='orbit') {
            const line=head.querySelector('.pmw-line');
            const star=getComputedStyle(line,'::before');
            const y=line.getBoundingClientRect().top+parseFloat(star.top);
            if (Math.abs(center-y)>2) issues.push(['star',center-y]);
          }
        }
        return issues;
      });
      assert.deepEqual(alignment,[],style+' '+width+' '+JSON.stringify(alignment));
      const check = async open => {
        const result=await popup.evaluate((el,open)=>{
          const list=el.querySelector('#world_popup_entries_list');
          const entry=list.querySelectorAll('.world_entry')[1];
          const boxes=[...entry.querySelectorAll('.pmw-line button,.drag-handle,.world_entry_select_label,.inline-drawer-header :is(textarea,select,input:not([type=checkbox]))')].filter(n=>n.getClientRects().length);
          const issues=[];
          for (const [node,source] of [[entry.querySelector('[data-field=comment]'),entry.querySelector('.inline-drawer')],[el.querySelector('.pmw-name strong'),el]]) {
            const font=getComputedStyle(node), original=getComputedStyle(source);
            if (font.fontFamily!==original.fontFamily || font.fontSize!==original.fontSize)
              issues.push(['font',font.fontFamily,font.fontSize,original.fontFamily,original.fontSize]);
          }
          for (const [i,node] of boxes.entries()) {
            const a=node.getBoundingClientRect();
            const name=n=>n.name||n.dataset.field||n.className||n.role;
            if (a.left<0 || a.right>innerWidth+1 || a.width<10) issues.push(['size',name(node),a.left,a.width]);
            if (node.matches('button,input') && node.scrollWidth>node.clientWidth+2) issues.push(['clip',name(node)]);
            for (const other of boxes.slice(i+1)) {
              const b=other.getBoundingClientRect();
              if (Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)
                issues.push(['overlap',name(node),name(other)]);
            }
          }
          if (open) {
            const summary=entry.querySelector('.pmw-line').getBoundingClientRect();
            for (const name of ['comment','entryStateSelector','position','depth','order','probability']) {
              const rect=entry.querySelector('[name='+name+']').getBoundingClientRect();
              if (rect.top<summary.bottom-1 || rect.width<(name==='comment'?120:36)) issues.push(['editor',name,rect.width,rect.top]);
            }
          }
          if (list.scrollWidth>list.clientWidth+1) issues.push(['overflow',list.scrollWidth,list.clientWidth]);
          return issues;
        },open);
        if (process.env.PREVIEW && (width===360 || result.length))
          await popup.screenshot({path:resolve(process.env.PREVIEW,style+width+(open?'-open':'')+'.png')});
        assert.deepEqual(result,[],style+' '+width+' '+JSON.stringify(result));
      };
      await check(false);
      if (style==='paper' && width===360) {
        const tops=await row.locator('.pmw-meta button').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top));
        assert.ok(Math.max(...tops)-Math.min(...tops)<2,'Paper metadata wraps at 360px');
      }
      await row.locator('[data-field=order]').tap();
      await native.waitFor();
      assert.ok(await order.evaluate(el=>document.activeElement===el));
      await check(true);
      await title.tap();
      await native.waitFor({state:'hidden'});
    }
    console.log('6 mobile styles passed',width);
  }
  await page.setViewportSize({width:360,height:844});
  await row.locator('textarea[name=comment]').evaluate(node=>{
    node.value='南境';
    node.dispatchEvent(new Event('input',{bubbles:true}));
  });
  assert.ok(await title.evaluate(button=>{
    const range=document.createRange();
    range.selectNodeContents(button);
    const rect=range.getBoundingClientRect();
    const style=getComputedStyle(button);
    const box=button.getBoundingClientRect();
    return rect.width<=parseFloat(style.fontSize)*2.1 && Math.abs(box.left-rect.left)<=1 && box.height<2*parseFloat(style.lineHeight);
  }),'Short titles must sit on the left without extra spacing or a blank second line');
  await row.locator('[role=switch]').tap();
  await row.locator('[role=switch][aria-checked=false]').waitFor();
  await row.locator('.pmw-more').tap();
  await row.locator('[data-action=duplicate]').tap();
  assert.equal(await row.getAttribute('data-last-action'),'duplicate');
  if (wrapped) {
    assert.ok(await popup.locator('#find-replace').isVisible());
    assert.ok(await popup.locator('#world_editor_select').evaluate(el=>el.clientWidth>=el.parentElement.clientWidth*.9));
  }
  const bulk=row.locator('.world_entry_select_label');
  if (await bulk.count()) {
    await bulk.tap();
    assert.ok(await bulk.locator('input').isChecked());
  }
  await page.evaluate(()=>window.PuppyMoon.dispose());
  assert.ok(await native.isVisible());
  assert.equal(await native.locator('.drag-handle').count(),1);
  assert.equal(await native.locator('.world_entry_select_label').count(),await bulk.count());
  if (wrapped) assert.equal(await native.evaluate(n=>n.style.display),'flex');
  assert.equal(await popup.locator('.pmw-header,.pmw-wrapper,.pmw-native,.pmw-banner').count(),0);
}
