const state = {items:[], mode:'empty', busy:false, result:null, manualCount:false, prior:null};
const settingIds = ['count','tier','ppi','last'];
function config() {
  const tier = Number($('tier').value);
  const ppi = Number($('ppi').value);
  const options = state.mode === 'files' || state.mode === 'empty' ?
    edition.options(tier,ppi) :
    {targets: Printset.presets[Number($('last').value)].map(code=>Printset.target(code,tier,ppi))};
  return {...options, expected:Number($('count').value)};
}
function busy(value) {
  state.busy = value;
  document.querySelector('main').setAttribute('aria-busy',String(value));
  document.querySelectorAll('button,input,select,textarea').forEach(node => { node.disabled = value; });
  if (!value) updateActions();
}
function updateActions() {
  const real = state.mode === 'files', empty = !state.items.length;
  const demo = state.mode === 'bad' || state.mode === 'good';
  $('add').hidden = !real;
  $('pick').className = real ? '' : 'primary';
  $('pick').textContent = real || state.prior ? t('替换全部','Replace all') : t('选择图片','Choose images');
  $('clear').hidden = !!state.prior;
  $('clear').disabled = empty;
  $('drop-title').textContent = real ? t('拖到这里追加图片','Drop more images here to add them') :
    t('拖入一套裁好的 JPG 或 PNG','Drop a set of cropped JPGs or PNGs here');
  $('manage').hidden = !real;
  $('fix').hidden = state.mode !== 'bad';
  $('demo').hidden = state.mode === 'bad' && !state.prior;
  $('demo').textContent = state.prior ? t('回到我的图片','Back to my files') :
    demo ? t('重看问题示例','Review sample errors') : t('查看问题示例','Try a sample');
  $('export').disabled = !state.result?.ready;
  $('export').textContent = demo ? t('下载示例包','Download sample') : t('下载交付包','Download bundle');
  $('log').disabled = empty;
  edition.onState?.(state);
}

function render(editor=true) {
  message();
  message('',false,'saved');
  const real = state.mode === 'files', empty = !state.items.length;
  const sample = !real && !empty;
  let result;
  try {
    result = Printset.inspect(state.items, config());
  } catch (error) {
    console.error(error);
    result = Printset.inspect(state.items,{targets:[],configError:t('无法生成预览，请检查设置。','Could not prepare the preview. Check your settings.')});
  }
  state.result = result;
  const total = Math.max(result.rows.length,result.count) * result.targets.length;
  $('h').textContent = empty ? t('等待图片','Waiting for images') :
    real ? t('我的套装','My print set') :
      state.mode === 'bad' ? t('示例 · 三幅作品','Sample · Three artworks') : t('示例 · 完整套装','Sample · Complete set');
  const score = result.passed+' / '+total;
  const n = state.items.length;
  $('s').textContent = empty ? '' : t('已读 '+n+' 个文件，'+score+' 个位置通过。',n+' files · '+score+' slots passed.');
  $('countHint').hidden = !real || $('count').value!=='0';
  $('countHint').textContent = t('自动识别到 '+result.rows.length+' 幅。选定实际作品数，才能发现整幅漏选。','Detected '+result.rows.length+' artworks. Set the intended count to catch a missing artwork.');
  paintGrid(result,real);
  paintResult(result,real);
  $('edit').hidden = !real;
  if (editor) paintEditor(result);
  if (real && editor) {
    const covers = result.rows.slice(0,3).filter(row => row.cover);
    $('prints').replaceChildren(...covers.map(row => thumb(row.cover)));
  } else if (sample && editor) {
    $('prints').replaceChildren();
    for (const row of result.rows.slice(0,3)) if (row.cover) $('prints').append(thumb(row.cover));
  }
  if (empty) $('prints').replaceChildren();
  if (!state.busy) updateActions();
}

function rememberSet() {
  return {items:state.items,manualCount:state.manualCount,settings:settingIds.map(id=>$(id).value)};
}
function restoreSet() {
  const previous = state.prior;
  state.prior = null;
  state.mode = 'files';
  state.items = previous.items;
  state.manualCount = previous.manualCount;
  settingIds.forEach((id,i)=>$(id).value=previous.settings[i]);
  render();
}
function reset() {
  if (state.busy) return;
  if (state.prior) return restoreSet();
  state.items = [];
  state.mode = 'empty';
  state.manualCount = false;
  $('files').value='';
  $('count').value='0';
  $('edit').open=false;
  render();
  $('pick').focus({preventScroll:true});
}

async function read(files, action='all', mode='files') {
  if (state.busy || !files.length) return;
  const replacing = Number.isInteger(action);
  const append = action === 'add' && state.mode === 'files';
  const keep = replacing || append ? state.items.slice() : [];
  const sources = keep.map(item=>item.file);
  if (replacing) sources.splice(action,1);
  if (!Printset.fits([...sources,...files])) {
    message(t('本次未导入，原有图片已保留。一次最多 50 张，合计不超过 150 MB。','No change. Choose up to 50 files and 150 MB total.'));
    return;
  }
  busy(true);
  try {
    const incoming = [];
    for (const file of files) {
      const progress = (incoming.length+1)+' / '+files.length;
      message(t('正在本机读取图片 ','Reading locally ')+progress,true);
      incoming.push(await decodeImage(file));
    }
    if (replacing) {
      if (incoming[0].bad) {
        message(t('替换文件无法读取，已保留原文件。','Could not read the replacement. The previous file is unchanged.'));
        return;
      }
      const before = keep[action];
      if (!before.bad) {
        incoming[0].group = before.group;
        incoming[0].slot = before.slot || incoming[0].slot;
      }
      keep.splice(action,1,incoming[0]);
    } else keep.push(...incoming);
    const checked = await Printset.duplicates(keep);
    if (mode!=='files') {
      if (state.mode==='files') state.prior=rememberSet();
      state.manualCount=false;
      $('ppi').value='150';
      $('tier').value='1';
      $('count').value='3';
      $('last').value='0';
    } else {
      if (state.mode!=='files' && !state.manualCount) $('count').value='0';
      state.prior = null;
    }
    state.items=checked;
    state.mode=mode;
    if (!replacing) $('edit').open=false;
    render();
  } catch(error) {
    console.error(error);
    message(t('读取失败，请从本地磁盘重新选择文件。','Could not read the files. Reselect them from a local drive.'));
  } finally {
    busy(false);
  }
  if (replacing && $('edit').open) focusEntry(state.items[action]);
}
async function removeItem(index) {
  if (state.busy) return;
  if (state.items.length===1) return reset();
  busy(true);
  try {
    state.items = await Printset.duplicates(state.items.filter((_,i)=>i!==index));
    render();
  } catch {
    message(t('无法重新核对文件。请从本地磁盘重新选择。','Could not recheck the files. Select them again.'));
  } finally {
    busy(false);
  }
  const next = state.items[Math.min(index,state.items.length-1)];
  if (next) focusEntry(next);
}

// The action belongs to one file picker invocation, never to later selections.
function choose(action) {
  if (state.busy) return;
  const input = $('files');
  input.value = '';
  input.multiple = !Number.isInteger(action);
  const restore = () => {
    input.value='';
    input.multiple=true;
    input.onchange=()=>take('all');
    input.oncancel=null;
  };
  function take(operation) {
    const files = [...input.files];
    restore();
    read(files,operation);
  }
  input.onchange=()=>take(action);
  input.oncancel=restore;
  input.click();
}
function save(blob, filename) {
  const link = el('a');
  const url = URL.createObjectURL(blob);
  link.download = filename;
  link.href = url;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function checklist() {
  if (!state.items.length || state.busy) return;
  const a = state.result;
  const lines = [document.querySelector('.brand').innerText+' · '+$('h').textContent,
    $('s').textContent,$('ppi').value+' PPI',
    ...a.issues.map(describe), '',
    ...a.targets.map(g=>label(g.code)+' / '+g.caption+' / '+dim(g.w,g.h)+' px'), '',
    ...a.plans.map(plan=>plan.name+' / '+plan.size+' bytes'), '',
    ...state.items.map(item=>[item.group,label(item.slot),item.file.name,dim(item.w,item.h),bytes(item.file.size)].join(' | '))];
  if (a.ready) {
    lines.push('',t('原文件与打包文件对照','Original to packaged filename'));
    for (const plan of a.plans) {
      for (const entry of plan.entries.filter(e=>e.file)) lines.push(entry.file.name+' → '+plan.name+'/'+entry.name);
    }
  }
  save(new Blob(['\uFEFF',lines.join('\r\n')],{type:'text/plain;charset=utf-8'}),'Printset-checklist.txt');
}

async function exportFiles(singleIndex) {
  const a = state.result;
  if (!a?.ready || state.busy) return;
  const single = Number.isInteger(singleIndex);
  const plans = single ? [a.plans[singleIndex]] : a.plans;
  busy(true);
  try {
    const outer = new JSZip();
    for (const [i,plan] of plans.entries()) {
      message(t('正在本机打包 ','Packing locally ')+(i+1)+' / '+plans.length,true,'saved');
      const data = await Printset.pack(plan, JSZip);
      if (single) save(new Blob([data],{type:'application/zip'}),plan.name);
      else outer.file(plan.name,data);
    }
    if (!single) {
      const bundle = await outer.generateAsync({type:'blob',compression:'STORE'});
      save(bundle,state.mode==='files'?'Printset-bundle.zip':'Printset-example.zip');
    }
    message(single ? plans[0].name+t(' 已生成。',' is ready.') :
      t('已生成 '+plans.length+' 个内包。解压一次后请逐个预览。','Created '+plans.length+' inner ZIPs. Unzip once and review each one.'),true,'saved');
  } catch (error) {
    console.error(error);
    message(t('打包失败，请检查原文件是否移动或修改，再重新选择。','Could not pack the files. Check whether they moved or changed, then reselect them.'),false,'saved');
  } finally { busy(false); }
}

function start() {
  for (let i=1;i<=10;i++) $('count').add(new Option(String(i),String(i)));
  Printset.presets.forEach((codes,i)=>{
    const name = codes.slice(3).map(code=>code==='ISO'?'ISO A':code.replace('x','×')).join(' + ');
    $('last').add(new Option(name,i));
  });
  for (const id of settingIds) $(id).onchange=()=>{
    if (id==='count') state.manualCount=true;
    render(id==='last');
  };
  $('lang').onclick=()=>{english=!english; copyLanguage(); render(); showConnection();};
  $('help').onclick=()=>showSection('guide');
  $('manage').onclick=()=>showSection('edit');
  $('demo').onclick=()=>state.prior ? restoreSet() : read(sampleFiles(false),'all','bad');
  $('fix').onclick=()=>read(sampleFiles(true),'all','good');
  $('clear').onclick=reset;
  $('pick').onclick=()=>choose('all');
  $('add').onclick=()=>choose('add');
  $('files').onchange=event=>{const files=[...event.target.files];event.target.value='';read(files);};
  $('log').onclick=checklist;
  $('export').onclick=()=>exportFiles();
  for (const type of ['dragover','drop']) window.addEventListener(type,event=>event.preventDefault());
  $('drop').ondragover=()=>$('drop').classList.add('active');
  $('drop').ondragleave=()=>$('drop').classList.remove('active');
  $('drop').ondrop=event=>{
    $('drop').classList.remove('active');
    const files=[...event.dataTransfer.files];
    if (files.length) read(files,state.mode==='files'?'add':'all');
    else message(t('请拖入 JPG 或 PNG 文件。','Drop JPG or PNG files here.'));
  };
  edition.init?.();
  copyLanguage();
  showConnection();
  render();
  read(sampleFiles(false),'all','bad');
}
start();
