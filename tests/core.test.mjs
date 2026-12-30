import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { iconSize, updateSizeControl } from '../icons.js';
import { DEFAULTS, COLORS, normalizePrefs } from '../preferences.js';
import { validateBackup, saveBackupValues } from '../backup.js';
import { worldStyles, knownWorldStyle } from '../world.js';

function sample() {
  return {
    format:'PuppyMoonReader', version:1, enabled:true,
    flags:{icons:'text',size:20,caption:'听雨',world:false,worldStyle:'jade',island:true,strong:false,
      bookmarks:true,hover:true,motion:false,bottom:true},
    prefs:{...DEFAULTS, mode:'zhu',bodyColor:'#FFAADD',fontSize:118,readingPaper:true},
    verse:{mode:'separate',shared:'',user:'我',char:'你'},
    palettes:[{name:'夜读', colors:{...COLORS}}],
  };
}

test('default and legacy reading preferences',()=>{
  assert.deepEqual(normalizePrefs(),DEFAULTS);
  const legacy=normalizePrefs({mode:'xuan',bodyColor:'#3b342a',quoteColor:'#a0c',fontSize:250,paperOpacity:-5});
  assert.equal(legacy.bodyColor,null);
  assert.equal(legacy.quoteColor,'#AA00CC');
  assert.equal(legacy.textMode,'preset');
  assert.equal(legacy.fontSize,130);
  assert.equal(legacy.paperOpacity,0);
});

test('reading layout can be disabled without losing settings or rejecting older backups',()=>{
  const file=sample();
  delete file.prefs.typesettingOn;
  assert.equal(validateBackup(file).prefs.typesettingOn,true);
  file.prefs.typesettingOn=false;
  assert.deepEqual(validateBackup(file).prefs,file.prefs);
  file.prefs.typesettingOn='false';
  assert.throws(()=>validateBackup(file));
});

test('both icon limits, defaults and text conversion',()=>{
  assert.equal(iconSize('line',30),30);
  assert.equal(iconSize('text',30),20);
  assert.equal(iconSize('pixel',11),0);
  const slider={},output={};
  updateSizeControl(slider,output,{icons:'text',size:0});
  assert.deepEqual(slider,{max:20,value:13});
  assert.equal(output.value,'默认');
});

test('backup round-trip drops host and device data',()=>{
  const file=sample();
  file.chat=['private']; file.flags.token='secret';
  file.prefs.wallpaperMemories={'example.jpg':{}};
  file.verse.other='hidden';file.palettes[0].colors.unrelated=1;
  assert.deepEqual(validateBackup(JSON.parse(JSON.stringify(file))),sample());
});

test('older backups use the default paper layout and invalid styles are rejected',()=>{
  const file=sample();
  delete file.flags.worldStyle;
  assert.equal(validateBackup(file).flags.worldStyle,'paper');
  file.flags.worldStyle='invalid';
  assert.throws(()=>validateBackup(file));
});

test('all six styles round-trip and inherited properties are not choices',()=>{
  assert.equal(Object.keys(worldStyles).length,6);
  for (const style of Object.keys(worldStyles)) {
    const file=sample();
    file.flags.worldStyle=style;
    assert.equal(validateBackup(file).flags.worldStyle,style);
  }
  for (const key of ['constructor','__proto__',null,42]) assert.equal(knownWorldStyle(key),false);
});

test('reject broken backups before writing anything',()=>{
  for(const item of [null,{}, {...sample(),version:2}, {...sample(),verse:{}},
    {...sample(),palettes:[{name:'broken'}]}, {...sample(),prefs:{...DEFAULTS,bodyColor:'bad color'}},
    {...sample(),flags:{...sample().flags,icons:'constructor'}},
    {...sample(),flags:{...sample().flags,size:25}}]) {
    assert.throws(()=>validateBackup(item));
  }
});

test('quota failure restores old values and removes partial additions',()=>{
  const data=new Map([['verse','old']]);
  const storage={getItem:key=>data.get(key)??null, removeItem:key=>data.delete(key),
    setItem(key,value) { if(key==='prefs') throw Error('quota'); data.set(key,value); }};
  assert.throws(()=>saveBackupValues(storage,{verse:'new',inks:[],prefs:{}}));
  assert.deepEqual([...data],[['verse','old']]);
});

test('all extension imports and bundled stylesheet use the release version',()=>{
  const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
  const manifest=JSON.parse(read('manifest.json'));
  const visited=new Set();
  function walk(file) {
    if(visited.has(file)) return;
    visited.add(file);
    for(const [,target,version] of read(file).matchAll(/['"]\.\/([\w.-]+\.(?:js|css))\?v=([\d.]+)['"]/g)) {
      assert.equal(version,manifest.version,target);
      walk(target);
    }
  }
  walk(manifest.js);
  assert.ok(visited.has(manifest.css));
  assert.ok(visited.has('backup.js'));
});
