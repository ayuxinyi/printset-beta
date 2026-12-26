const state = {items:[], mode:'empty', busy:false, result:null, manualCount:false, prior:null, home:null};
const settingIds = ['count','tier','ppi','last'];
const main = document.querySelector('main');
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
  main.setAttribute('aria-busy',String(value));
  document.querySelectorAll('button,input,select,textarea').forEach(node => { node.disabled = value; });
  if (!value) updateActions();
}
function updateActions() {
  const real = state.mode === 'files', empty = !state.items.length;
  const demo = !real && !empty, ready = state.result.ready;
  main.className = empty ? 'empty' : real ? 'personal' : 'practice';
  $('intro').hidden = $('names').hidden = $('prints').hidden = !empty;
  document.querySelector('.start-copy').hidden = !empty;
  $('drop').setAttribute('aria-labelledby',empty ? 'drop-title' : 'h');
  document.querySelector('.set-name').hidden = empty;
  $('results').hidden = $('after').hidden = empty;
  $('manage').hidden = $('try').hidden = $('clear').hidden = !real;
  $('add').hidden = !real || state.items.length >= Printset.MAX_FILES;
  $('pick').hidden = !!state.prior;
  $('pick').classList.toggle('primary',empty);
  $('pick').querySelector('span').textContent = real ? t('替换全部','Replace all') :
    demo ? t('选择自己的图片','Choose my images') : t('选择图片','Choose images');
  $('demo').hidden = real;
  $('demo').querySelector('span').textContent = state.prior ? t('回到我的图片','Back to my files') :
    demo ? t('退出示例','Exit sample') : t('试用示例','Try a sample');
  $('fix').hidden = !demo || ready;
  $('export').hidden = $('export').disabled = !ready;
  const caption = demo ? t('下载示例包','Download sample') : t('下载交付包','Download bundle');
  const labelNode = $('export').querySelector('span') || $('export');
  labelNode.textContent = caption;
  $('log').disabled = empty;
  $('edit').hidden = !real || !$('edit').open;
  $('manage').setAttribute('aria-expanded',String(real && $('edit').open));
  edition.onState?.(state);
  updateSettingSummary(state.result);
}

function render(editor=true) {
  message();
  message('',false,'saved');
  const real = state.mode === 'files', empty = !state.items.length;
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
    real ? t('我的作品','My artwork') : t('示例作品','Sample artwork');
  const score = result.passed+' / '+total;
  const n = state.items.length, groups = result.rows.length;
  const meta = t(groups+' 幅画 · '+n+' 张图',groups+(groups===1?' artwork':' artworks')+' · '+n+(n===1?' file':' files'));
  $('s').textContent = empty ? '' : meta+' · '+bytes(state.items.reduce((sum,x)=>sum+x.file.size,0));
  const checkGroups = real && groups>10;
  $('score').textContent = checkGroups ? t('待核对分组','Check groups') : total ? score+t(' 通过',' passed') : '';
  $('edit-status').textContent = checkGroups ? t(groups+' 个分组，最多 10 个',groups+' groups, 10 max') : result.ready ? t('已全部通过','All checks passed') :
    t('还有 '+result.issues.length+' 项待处理',result.issues.length+' to review');
  $('countHint').hidden = !real || $('count').value!=='0';
  $('countHint').textContent = t('识别到 '+groups+' 幅画。手动指定作品数量，可以发现整幅漏选。',
    'Found '+groups+'. Set the intended artwork count to catch a whole missing work.');
  paintSettings(result);
  paintGrid(result,real);
  paintResult(result,real);
  if (editor) paintEditor(result);
  if (!state.busy) updateActions();
}
function rememberSet() {
  return {items:state.items, manualCount:state.manualCount, settings:settingIds.map(id=>$(id).value),
    expanded:$('settings').open, comparison:$('comparison').open};
}
function restoreSettings(previous) {
  state.manualCount = previous.manualCount;
  settingIds.forEach((id,i)=>$(id).value=previous.settings[i]);
  $('settings').open = previous.expanded;
  $('comparison').open = previous.comparison;
}
function focusResult() {
  const target = state.items.length ? $('h') : $('pick');
  target.focus({preventScroll:true});
  if (state.items.length) $('drop').scrollIntoView({block:'nearest'});
  else window.scrollTo(0,0);
}
function restoreSet() {
  const previous = state.prior;
  state.prior = null;
  state.mode = 'files';
  state.items = previous.items;
  restoreSettings(previous);
  render();
  focusResult();
}
function reset() {
  if (state.busy) return;
  if (state.prior) return restoreSet();
  if (state.home) {
    restoreSettings(state.home);
    state.home = null;
  } else {
    state.manualCount = false;
    $('count').value = '0';
    $('settings').open = false;
  }
  state.items = [];
  state.mode = 'empty';
  $('files').value='';
  $('edit').open = $('comparison').open = false;
  render();
  focusResult();
}

async function read(files, action='all', mode='files') {
  if (state.busy || !files.length) return;
  if (mode==='files' && state.prior) return;
  const replacing = Number.isInteger(action);
  const slot = typeof action === 'object' ? action : null;
  if (slot && (state.mode !== 'files' || files.length !== 1 || slot.files.length ||
      !state.result.issues.includes(slot))) return;
  const append = (!!slot || action === 'add') && state.mode === 'files';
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
    if (!replacing && !append && state.mode==='files' && incoming.every(file=>file.bad)) {
      message(t('所选文件都无法读取。原有图片已保留，请重新选择 JPG 或 PNG。',
        'None of the selected files could be read. Your set is unchanged. Choose JPG or PNG files.'));
      return;
    }
    if (slot) {
      const file = incoming[0];
      if (file.bad || file.actual !== slot.goal.code) {
        message(t('未补入。请选择 '+slot.group+' 的 '+label(slot.goal.code)+' 图片，其他文件已保留。',
          'Nothing added. Choose a valid '+label(slot.goal.code)+' image for '+slot.group+'.'));
        return;
      }
      file.group = slot.group;
      file.slot = slot.goal.code;
      keep.push(file);
    } else if (replacing) {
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
    if (mode==='repair') {
      mode='bad';
    } else if (mode!=='files') {
      if (state.mode==='files') state.prior=rememberSet();
      if (state.mode==='empty') state.home=rememberSet();
      $('settings').open=false;
      state.manualCount=false;
      $('ppi').value='150';
      $('tier').value='1';
      $('count').value='3';
      $('last').value='0';
    } else {
      if (state.home) restoreSettings(state.home);
      state.home=null;
      if (state.mode!=='files' && !state.manualCount) $('count').value='0';
      state.prior = null;
    }
    state.items=checked;
    state.mode=mode;
    if (!replacing) $('edit').open=false;
    if (!replacing && !append && action!=='repair') $('comparison').open=false;
    if (!replacing && !append) $('settings').open=false;
    render();
    if (mode==='bad' && state.result.ready) state.mode='good';
  } catch(error) {
    console.error(error);
    message(t('读取失败，请从本地磁盘重新选择文件。','Could not read the files. Reselect them from a local drive.'));
  } finally {
    busy(false);
  }
  if (replacing && $('edit').open) focusEntry(state.items[action]);
  else if (state.result.ready) {
    $('export').focus({preventScroll:true});
    $('results').scrollIntoView({block:'nearest'});
  } else if (replacing || slot || action==='repair') {
    const next=$('issues').querySelector('.issue-action');
    (next || $('outcome-title')).focus({preventScroll:true});
    (next || $('outcome-title')).scrollIntoView({block:'nearest'});
  } else focusResult();
}

// Only the three intentional practice errors have a bundled, corrected file.
function sampleReplacement(cell) {
  if (!cell.goal || state.mode !== 'bad' || $('ppi').value !== '150' || $('tier').value !== '1' || $('last').value !== '0') return null;
  const key = cell.group+'_'+cell.goal.code+'.png';
  const expected = {'Dune_3x4.png':'missing','Tide_4x5.png':'small','Mesa_11x14.png':'duplicate'};
  if (expected[key] !== cell.type) return null;
  return () => {
    const [replacement] = sampleFiles(true,key);
    const files = state.items.map(item=>item.file);
    if (cell.item) files[state.items.indexOf(cell.item)] = replacement;
    else files.push(replacement);
    read(files,'repair','repair');
  };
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
  if (state.busy || state.prior) return;
  const input = $('files');
  input.value = '';
  input.multiple = action==='all' || action==='add';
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
    $('s').textContent,$('score').textContent,$('ppi').value+' PPI',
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
  } finally { busy(false); if (!single) $('export').focus({preventScroll:true}); }
}

function openSample() {
  if (!state.busy) return read(sampleFiles(false),'all','bad');
}
function setUpDrop() {
  const overlay = $('drop-overlay');
  const modalOpen = () => document.querySelector('dialog[open]');
  const hide = () => {overlay.hidden=true;};
  window.addEventListener('dragover',event=>{
    event.preventDefault();
    if (state.busy || modalOpen() || !event.dataTransfer.types.includes('Files')) return;
    if (state.prior) {
      event.dataTransfer.dropEffect='none';
      overlay.querySelector('span').textContent=t('请先回到我的图片，再追加文件','Return to your files before adding images');
    } else {
      event.dataTransfer.dropEffect='copy';
      overlay.querySelector('span').textContent=state.mode==='files' ? t('松开以追加图片','Drop to add images') : t('松开以检查图片','Drop to check your images');
    }
    overlay.hidden=false;
  });
  window.addEventListener('dragleave',event=>{if (!event.relatedTarget) hide();});
  window.addEventListener('blur',hide);
  window.addEventListener('dragend',hide);
  window.addEventListener('drop',event=>{
    event.preventDefault();
    hide();
    if (state.busy || modalOpen() || state.prior) return;
    const files=[...event.dataTransfer.files];
    if (files.length) read(files,state.mode==='files'?'add':'all');
    else message(t('请拖入 JPG 或 PNG 文件。','Drop JPG or PNG files here.'));
  });
}
function start() {
  for (let i=1;i<=10;i++) $('count').add(new Option(String(i),String(i)));
  Printset.presets.forEach((codes,i)=>{
    const name = codes.slice(3).map(label).join(' + ');
    $('last').add(new Option(name,i));
  });
  for (const id of settingIds) $(id).onchange=()=>{
    if (id==='count') state.manualCount=true;
    render(id==='last');
  };
  $('lang').onclick=()=>{english=!english; copyLanguage(); render(); showConnection();};
  $('help').onclick=()=>openGuide('guide');
  $('private').onclick=()=>openGuide('privacy');
  for (const id of ['settings','comparison']) {
    const panel=$(id);
    panel.ontoggle=()=>{
      // Reveal new controls when the summary sits near the bottom of the screen.
      // A restored panel or a jump to a specific field already has a focus target.
      if (!panel.open || document.activeElement!==panel.querySelector('summary')) return;
      const bounds=panel.getBoundingClientRect();
      if (bounds.bottom>innerHeight && bounds.top>0) {
        panel.scrollIntoView({block:bounds.height>innerHeight ? 'start' : 'nearest'});
      }
    };
  }
  $('settingsDone').onclick=()=>{
    $('settings').open=false;
    const target=state.items.length ? $('outcome-title') : $('pick');
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'nearest'});
  };
  $('manage').onclick=()=>showSection('edit');
  $('edit').ontoggle=()=>{
    if (!$('edit').open && $('edit').contains(document.activeElement)) $('manage').focus();
    $('edit').hidden=!$('edit').open;
    $('manage').setAttribute('aria-expanded',String($('edit').open));
  };
  $('editDone').onclick=()=>{
    $('edit').open=false;
    $('outcome-title').focus({preventScroll:true});
    $('results').scrollIntoView({block:'start'});
  };
  $('demo').onclick=()=>state.mode==='empty' ? openSample() : reset();
  $('try').onclick=openSample;
  $('fix').onclick=()=>read(sampleFiles(true),'all','good');
  $('clear').onclick=()=>$('confirm').showModal();
  $('confirm').onclose=()=>{
    if ($('confirm').returnValue==='clear') reset();
    $('confirm').returnValue='';
  };
  $('drop').onclick=event=>{
    if (state.mode==='empty' && !event.target.closest('button,input')) choose('all');
  };
  $('pick').onclick=()=>choose('all');
  $('add').onclick=()=>choose('add');
  $('files').onchange=event=>{const files=[...event.target.files];event.target.value='';read(files);};
  $('log').onclick=checklist;
  $('export').onclick=()=>exportFiles();
  setUpDrop();
  edition.init?.();
  copyLanguage();
  showConnection();
  render();
}
start();
