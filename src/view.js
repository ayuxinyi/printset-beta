const $ = id => document.getElementById(id);
const {dim, label, bytes} = Printset;
const requested = new URLSearchParams(location.search).get('lang');
let english = !/^zh/i.test(requested || navigator.language || 'en');
const t = (zh, en) => english ? en : zh;
function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function icon(name) {
  const node=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const use=document.createElementNS(node.namespaceURI,'use');
  node.classList.add('icon');
  node.setAttribute('aria-hidden','true');
  use.setAttribute('href','#i-'+name);
  node.append(use);
  return node;
}
function thumb(url) {
  const image = el('img');
  image.alt = '';
  image.src = url;
  return image;
}
function button(text, action, name, className) {
  const node = el('button', text, className);
  node.type = 'button';
  node.onclick = action;
  if (name) node.setAttribute('aria-label',name);
  return node;
}
function message(text = '', ok = false, id = 'notice') {
  const node = $(id);
  node.textContent = text;
  node.className = ok ? 'good' : '';
  if (text && !ok && id==='notice') node.scrollIntoView({block:'nearest'});
}
function showSection(id, target) {
  const panel = $(id);
  panel.hidden = false;
  panel.open = true;
  const focus = target || panel.querySelector('summary');
  focus.focus({preventScroll:true});
  focus.scrollIntoView({block:'center'});
}
function openGuide(id) {
  const dialog=$(id);
  dialog.showModal();
  dialog.scrollTop=0;
}
function copyLanguage() {
  document.documentElement.lang = t('zh-CN','en');
  document.title = $('title').dataset[english ? 'e' : 'z'] + ' | ' + document.querySelector('.brand').innerText;
  for (const node of document.querySelectorAll('[data-z]')) {
    node.textContent = english ? node.dataset.e : node.dataset.z;
  }
  $('lang').querySelector('span').textContent = t('English','中文');
  $('lang').querySelector('span').lang = t('en','zh-CN');
  $('lang').lang = t('en','zh-CN');
  for (const close of document.querySelectorAll('.close')) close.setAttribute('aria-label',t('关闭','Close'));
  $('close').setAttribute('aria-label',t('关闭预览','Close preview'));
}
function statusName(type) {
  const names = {
    missing: t('漏图','Missing'),multiple: t('多张','Multiple'),ratio: t('比例不符','Wrong ratio'),
    duplicate: t('文件重复','Duplicate'),small: t('像素不足','Too small'),pass: t('通过','Pass')
  };
  return names[type];
}
function describe(issue) {
  const {type, item, goal, plan} = issue;
  if (type === 'config') return issue.message;
  if (type === 'count') return t('目标 '+issue.count+' 幅，识别到 '+issue.found+' 幅。请检查分组，或补上缺少的作品。',
    'Expected '+issue.count+' artworks but found '+issue.found+'. Check names or add missing artworks.');
  if (type === 'unreadable') return item.file.name + t(' 无法解码。请替换为可打开的 JPG 或 PNG。',' could not be read. Replace it with a valid JPG or PNG.');
  if (type === 'unassigned') return item.file.name + (item.slot ? ' ('+label(item.slot)+')' : '') +
    t(' 不在所选比例中。请核对比例组合或手动分配。',' has no matching column. Check your ratios or assign it manually.');
  if (type === 'oversize') {
    const excess = plan.size - Printset.MAX_BYTES;
    return plan.name + t(' 含说明共 '+plan.size.toLocaleString('en-US')+' 字节，超过 20 MB 上限。请至少减少 '+excess.toLocaleString('en-US')+' 字节。',
      ' exceeds 20 MB with its guide. Reduce images by at least '+excess.toLocaleString('en-US')+' bytes.');
  }
  if (type === 'rawsize') return label(goal.code) + ' · ' + bytes(issue.size) +
    t('，原图合计已达 20 MB 上限，请先缩小文件。',' of images alone reaches the 20 MB limit. Use smaller files.');
  const filename = type==='duplicate' ? item.file.name+' ' : '';
  return issue.group+' · '+label(goal.code)+' · '+statusName(type)+' · '+filename+issueDetail(issue);
}
function issueDetail(issue) {
  const {type, item, goal} = issue;
  const need = dim(goal.w,goal.h)+' px';
  switch (type) {
    case 'missing': return t('至少需要 '+need+'。','Add an image of at least '+need+'.');
    case 'multiple': return t('同一位置有 '+issue.files.length+' 张图，请改分组或移除多余文件。','Reassign or remove extra files in this slot.');
    case 'ratio': return item.file.name+t(' 实际为 ',' is ')+(item.actual ? label(item.actual) : dim(item.w,item.h)+' px')+t('，请核对文件名和裁切。','. Check the name and crop.');
    case 'small': return dim(item.w,item.h)+' px'+t('，至少需要 '+need+'。','. Minimum '+need+'.');
    case 'duplicate': return t('与 '+item.twin.file.name+' 完全相同。','Identical to '+item.twin.file.name+'.');
  }
}
function description(cell) {
  if (!cell.item) return '≥ '+dim(cell.goal.w,cell.goal.h);
  if (cell.files.length > 1) return cell.files.length + t(' 个文件',' files');
  return dim(cell.item.w,cell.item.h);
}
function paintGrid(result, real) {
  const grid = $('grid');
  grid.replaceChildren();
  grid.hidden = !result.rows.length || !result.targets.length;
  $('none').hidden = !grid.hidden;
  $('none').textContent = !state.items.length ? t('选择图片或查看内置示例。','Choose images or try a sample.') :
    result.targets.length ? t('没有可读取的图片。','No readable files.') : t('请先选择比例。','Choose your ratios first.');
  if (grid.hidden) return;
  grid.setAttribute('aria-label',$('h').textContent);
  const heading = grid.createTHead().insertRow();
  const first = el('th',t('作品','Artwork'));
  first.scope = 'col';
  heading.append(first);
  for (const goal of result.targets) {
    const th = el('th', label(goal.code));
    th.scope = 'col';
    th.append(el('small',goal.caption));
    heading.append(th);
  }
  const body = grid.createTBody();
  for (const row of result.rows) {
    const tr = body.insertRow();
    const heading = el('th');
    heading.scope = 'row';
    const art = el('div',null,'art');
    if (row.cover) art.append(thumb(row.cover));
    const name = el('b',row.group);
    name.title = row.group;
    art.append(name);
    heading.append(art);
    tr.append(heading);
    for (const cell of row.cells) {
      const td = tr.insertCell();
      const goal = label(cell.goal.code)+' · '+cell.goal.caption;
      const info = statusName(cell.type)+' '+description(cell);
      const name = [row.group,goal,info,cell.item?.file.name].filter(Boolean).join(', ');
      const box = button(null,()=>previewCell(cell,real),name,'cell');
      td.className = cell.type === 'pass' ? 'pass' : 'fail';
      box.setAttribute('aria-haspopup','dialog');
      box.title = cell.files.map(x=>x.file.name).join(' / ') || goal;
      const meta = el('span');
      const mark = el('b',cell.type === 'pass' ? null : statusName(cell.type));
      if (cell.type !== 'pass') {
        const short = {missing:t('漏图','Miss'), small:t('过小','Low'), duplicate:t('重复','Copy'),
          multiple:t('多张','Multi'), ratio:t('比例','Ratio')};
        mark.dataset.short = short[cell.type];
      }
      mark.setAttribute('aria-hidden','true');
      meta.append(mark,el('small',description(cell)));
      box.append(meta);
      td.append(box);
    }
  }
}
function previewCell(cell, real) {
  const dialog = $('preview');
  const {item, goal, group} = cell;
  const need = dim(goal.w,goal.h)+' px';
  $('preview-title').textContent = group+' · '+label(goal.code)+' · '+statusName(cell.type);
  $('proof').replaceChildren();
  if (cell.type==='duplicate') {
    for (const file of [item.twin,item]) {
      const figure=el('figure');
      const name=el('figcaption',file.file.name);
      figure.append(thumb(file.thumb),name);
      $('proof').append(figure);
    }
  } else if (item && cell.type!=='multiple') {
    const image = thumb(item.thumb);
    image.alt = item.file.name;
    $('proof').append(image);
  }
  $('proof').hidden = !$('proof').childElementCount;
  const info = $('description');
  info.replaceChildren();
  if (cell.type==='multiple') {
    for (const file of cell.files) {
      const choice = button(file.file.name,()=>{dialog.close();focusEntry(file);},null,'file-choice');
      choice.prepend(thumb(file.thumb));
      info.append(choice);
    }
  } else if (item) {
    info.append(el('strong',item.file.name),el('span',description(cell)+' px · '+bytes(item.file.size)));
  }
  info.append(el('span',goal.caption+' · '+goal.ppi+' PPI · '+t('至少 ','Min. ')+need));
  if (cell.type === 'missing') {
    const suffix = goal.code==='ISO' ? goal.caption : goal.code;
    info.append(el('span',t('建议文件名 ','Suggested filename ')+group+'_'+suffix+'.jpg','problem'));
    if (real && state.items.length >= Printset.MAX_FILES) info.append(el('span',fileLimitNote()));
  } else if (cell.type === 'small') {
    info.append(el('span',t('请换用更高分辨率的原图。','Use a higher-resolution original.'),'problem'));
  } else if (cell.type !== 'pass') info.append(el('span',issueDetail(cell),'problem'));
  const actions = $('tools');
  actions.replaceChildren();
  function action(name,run,style) {
    actions.append(button(name,()=>{dialog.close();run();},null,style));
  }
  if (real && cell.type==='multiple') {
    action(t('查看分组','Review groups'),()=>focusEntry(item),'primary');
  } else if (real && item) {
    action(t('调整分组','Edit group'),()=>focusEntry(item));
    action(t('替换图片','Replace image'),()=>choose(state.items.indexOf(item)),'primary');
  } else if (real && state.items.length >= Printset.MAX_FILES) {
    action(t('管理文件','Manage files'),()=>showSection('edit'),'primary');
  } else if (real) {
    action(t('补上这张图','Fill this slot'),()=>choose(cell),'primary');
  } else {
    const repair = sampleReplacement(cell);
    if (state.prior) action(t('回到我的图片','Back to my files'),restoreSet);
    if (repair) action(cell.item ? t('换成正确示例图','Replace sample image') : t('补上示例图','Add missing sample'),repair,'primary');
    else if (cell.type!=='pass') action(t('修复全部示例','Fix all sample issues'),()=>$('fix').click(),'primary');
    else if (!state.prior) action(t('选择自己的图片','Choose your images'),()=>choose('all'),'primary');
  }
  dialog.showModal();
  dialog.scrollTop=0;
}
function fileLimitNote() {
  return t('已选满 50 张。请先调整分组或移除多余文件，再补图。',
    'All 50 files are in use. Check groups or remove extra files before adding more.');
}
function issueAction(issue, real) {
  if (!real) {
    const repair = sampleReplacement(issue);
    if (repair && issue.type!=='duplicate') return [issue.item ? t('替换示例图','Replace sample') : t('补上示例图','Add sample'),repair];
    if (issue.type==='duplicate' && repair) return [t('比对文件','Compare'),()=>previewCell(issue,false)];
    return [t('恢复示例','Restore sample'),()=>$('fix').click()];
  }
  if (issue.type==='missing') return state.items.length >= Printset.MAX_FILES ?
    [t('管理文件','Manage files'),()=>showSection('edit')] : [t('补图','Add image'),()=>choose(issue)];
  if (issue.type==='small' || issue.type==='unreadable') return [t('替换','Replace'),()=>choose(state.items.indexOf(issue.item))];
  if (issue.type==='duplicate') return [t('比对文件','Compare'),()=>previewCell(issue,true)];
  if (issue.type==='ratio' || issue.type==='multiple') return [t('核对文件','Review'),()=>previewCell(issue,true)];
  if (issue.type==='unassigned') return [t('调整分组','Edit group'),()=>focusEntry(issue.item)];
  if (issue.type==='count') return [t('核对数量','Check count'),()=>showSection('settings',$('count'))];
  if (issue.type==='config') return [t('修改设置','Settings'),()=>showSection('settings')];
  return [t('管理文件','Manage files'),()=>showSection('edit')];
}
function issueRow(issue,real) {
  const li=el('li');
  const names={unassigned:t('比例未分配','Unassigned'), unreadable:t('无法读取','Unreadable'),
    count:t('数量不符','Count mismatch'), oversize:t('压缩包超限','ZIP too large'),
    rawsize:t('原图超限','Files too large'),config:t('检查设置','Check settings')};
  const title=issue.files ? issue.group+' · '+label(issue.goal.code) :
    issue.item?.file.name || issue.plan?.name || (issue.goal ? label(issue.goal.code) : t('打印设置','Print settings'));
  const [action,run]=issueAction(issue,real);
  const card=issue.files ? button(null,()=>previewCell(issue,real),describe(issue),'issue-link') : el('div',null,'issue-link');
  if (issue.files) card.setAttribute('aria-haspopup','dialog');
  const cover=issue.item?.thumb || state.result.rows.find(row=>row.group===issue.group)?.cover;
  const picture=el('span',null,'mini');
  picture.append(cover ? thumb(cover) : icon('issue'));
  const what=el('span',null,'issue-info');
  const headline=el('span',null,'issue-title');
  headline.append(el('b',title),el('span',statusName(issue.type)||names[issue.type],'problem'));
  const instruction=issue.files ? issueDetail(issue) : issue.type==='unreadable' ?
    t('请换用可打开的 JPG 或 PNG。','Choose a readable JPG or PNG.') : describe(issue);
  what.append(headline,el('span',instruction,'instruction'));
  card.append(picture,what);
  const direct=button(action,run,action+' · '+title,'issue-action');
  if (['duplicate','ratio','multiple'].includes(issue.type) && (real || sampleReplacement(issue))) direct.setAttribute('aria-haspopup','dialog');
  li.append(card,direct);
  return li;
}
function updateSettingSummary(result) {
  const count = result.targets.length;
  const tier = $('tier').closest('label').hidden ? t('自定义','Custom') : $('tier').selectedOptions[0].textContent;
  $('settingSummary').textContent = [tier,$('ppi').value+' PPI',t(count+' 种比例',count+(count===1?' ratio':' ratios'))].join('  ·  ');
}
function paintSettings(result) {
  const specs=$('specs');
  specs.replaceChildren();
  // These are visual size references only. Original files are never cropped.
  for (const target of result.targets) {
    const item=el('div',null,'spec');
    const proof=el('div',null,'cut ratio-'+target.code);
    proof.append(thumb($('coast').src));
    const text=el('div');
    text.append(el('b',label(target.code)),el('span',target.caption),el('small',dim(target.w,target.h)+' px'));
    item.append(proof,text);
    specs.append(item);
  }
}
function paintResult(result,real) {
  const box=$('issues'), count=result.plans.length, n=result.issues.length;
  box.replaceChildren();
  if (!state.items.length) return;
  $('results').classList.toggle('ready',result.ready);
  document.querySelector('.outcome use').setAttribute('href',result.ready?'#i-check':'#i-issue');
  const outcome=$('outcome-title');
  if (result.ready) {
    outcome.textContent=t('全部通过，可以下载了','All checks passed');
    $('reason').textContent=t('解压一次，得到 '+count+' 个按比例整理的 ZIP。','Unzip once to get '+count+(count===1?' ZIP. ':' ZIPs grouped by ratio. '))+edition.guideNote();
    box.append(el('h2',t('每包均在 20 MB 以内','Each ZIP is within 20 MB'),'pack-heading'));
    const list=el('div',null,'pack-row');
    for (const plan of result.plans) {
      const item=el('div',null,'pack');
      const text=el('span',label(plan.goal.code));
      text.append(el('small',bytes(plan.size)));
      item.append(icon('file'),text);
      item.title=plan.name+' · '+plan.size.toLocaleString('en-US')+' bytes';
      list.append(item);
    }
    box.append(list);
    edition.showPlans?.(box,result,real);
  } else {
    if (real && result.rows.length>10) {
      outcome.textContent=t('先核对作品分组','Check artwork names first');
      $('reason').textContent=t('识别到 '+result.rows.length+' 个作品名，每套最多 10 幅。同一幅画请用同名，或移除多余文件。',
        'Found '+result.rows.length+' names. Each set supports up to 10 artworks. Give all sizes of the same artwork one name or remove extra files.');
      const line=el('div',null,'group-action');
      line.append(button(t('调整作品分组','Edit artwork groups'),()=>showSection('edit'),null,'primary issue-action'));
      box.append(line);
      return;
    }
    outcome.textContent=t(n+' 项需要处理',n+(n===1?' issue to fix':' issues to fix'));
    const full=real && state.items.length >= Printset.MAX_FILES && result.issues.some(issue=>issue.type==='missing');
    $('reason').textContent=full ? fileLimitNote() : real ?
      t('修改后会自动复查，全部通过即可下载。','Changes are checked automatically. Resolve all issues to download.') :
      t('试着逐项处理，或一次修复全部示例图。','Try each repair or fix the entire sample in one click.');
    if (real) offerShortcut(box,result);
    const list=el('ol');
    if (n>5) {
      list.tabIndex=0;
      list.className='long-list';
      list.setAttribute('aria-labelledby','outcome-title');
    }
    for (const issue of result.issues) list.append(issueRow(issue,real));
    box.append(list);
  }
}
// Offer an explicit shortcut for five differently named crops, never change
// the seller's grouping or promised ratios without their action.
function offerShortcut(box,result) {
  const items=state.items;
  if (items.some(item=>item.bad || !item.slot || item.actual!==item.slot)) return;
  const slots=new Set(items.map(item=>item.slot));
  const current=result.targets.map(goal=>goal.code);
  const fits=values=>values.length===slots.size && values.every(code=>slots.has(code));
  let note,caption,apply;
  if (fits(current) && items.length===slots.size && result.rows.length>1 && Number($('count').value)<=1) {
    note=t('每种比例恰好一张，但文件名不同。它们是同一幅画吗？',
      'One file per ratio with different names. Are these all the same artwork?');
    caption=t('合为一幅画','Group as one');
    apply=()=>{
      const before=items.map(x=>x.group);
      for (const item of items) item.group=before[0];
      render();
      const undo=button(t('撤销合并','Undo grouping'),()=>{
        items.forEach((x,i)=>x.group=before[i]);
        render();
        focusResult();
      },null,'text');
      $('notice').className='good';
      $('notice').append(t('已合为一幅画。','Grouped as one artwork. '),undo);
      undo.focus({preventScroll:true});
    };
  } else if (result.issues.some(x=>x.type==='unassigned') && !$('last').closest('label').hidden) {
    const index=Printset.presets.findIndex(fits);
    if (index<0) return;
    const pair=$('last').options[index].textContent;
    note=t('图片比例与当前设置不同。后两种比例要改为 '+pair+' 吗？',
      'Your images use a different set. Switch the last two ratios to '+pair+'?');
    caption=t('采用这组比例','Use these ratios');
    apply=()=>{
      $('last').value=String(index);
      $('last').dispatchEvent(new Event('change'));
      focusResult();
    };
  } else return;
  const hint=el('div',null,'shortcut');
  hint.append(el('p',note),button(caption,apply));
  box.append(hint);
}
function paintEditor(result) {
  const list = $('list');
  list.replaceChildren();
  if (state.mode!=='files') return;
  state.items.forEach((item,i) => {
    const filename = item.file.name;
    const line = el('div',null,'edit'+(item.bad?' invalid':''));
    const name = el('span',null,'name');
    if (item.thumb) name.append(thumb(item.thumb));
    const info = el('span',filename);
    const size = !item.bad ? dim(item.w,item.h)+' px · '+(item.actual?label(item.actual):t('其他比例','Other ratio'))+' · ' : '';
    info.append(el('small',size+bytes(item.file.size)));
    name.append(info);
    line.append(name);
    if (!item.bad) {
      const group = el('input');
      group.value = item.group;
      group.maxLength = 150;
      group.autocomplete = 'off';
      group.setAttribute('aria-label',filename+t(' 所属作品',' artwork'));
      group.onchange = () => {
        item.group = group.value.trim().normalize('NFC') || 'Print';
        group.value = item.group;
        render(false);
      };
      const select = el('select');
      select.setAttribute('aria-label',filename+t(' 文件比例',' ratio'));
      select.add(new Option(t('待分配','Unassigned'),''));
      for (const goal of result.targets) select.add(new Option(label(goal.code),goal.code));
      select.value = result.targets.some(x=>x.code===item.slot) ? item.slot : '';
      select.onchange = () => {item.slot=select.value||null;render(false);};
      line.append(group,select);
    }
    line.append(button(t('替换','Replace'),()=>choose(i),t('替换 ','Replace ')+filename),
      button(t('移除','Remove'),()=>removeItem(i),t('移除 ','Remove ')+filename,'text'));
    list.append(line);
  });
}
function focusEntry(item) {
  const row = $('list').children[state.items.indexOf(item)];
  if (row) showSection('edit',row.querySelector('input,button'));
}
