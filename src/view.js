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
}
function showSection(id, target) {
  const panel = $(id);
  panel.open = true;
  const focus = target || panel.querySelector('summary');
  focus.focus({preventScroll:true});
  focus.scrollIntoView({block:'center'});
}
function copyLanguage() {
  document.documentElement.lang = t('zh-CN','en');
  document.title = $('title').dataset[english ? 'e' : 'z'] + ' | ' + document.querySelector('.brand').innerText;
  for (const node of document.querySelectorAll('[data-z]')) {
    node.textContent = english ? node.dataset.e : node.dataset.z;
  }
  $('lang').textContent = t('English','中文');
  $('lang').lang = t('en','zh-CN');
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
    case 'missing': return t('补一张至少 '+need+' 的图片。','Add an image of at least '+need+'.');
    case 'multiple': return t('同一位置有 '+issue.files.length+' 张图，请改分组或移除多余文件。','Reassign or remove extra files in this slot.');
    case 'ratio': return item.file.name+t(' 实际为 ',' is ')+(item.actual ? label(item.actual) : dim(item.w,item.h)+' px')+t('，请核对文件名和裁切。','. Check the name and crop.');
    case 'small': return dim(item.w,item.h)+' px'+t('，至少需要 '+need+'。','. Minimum '+need+'.');
    case 'duplicate': return t('与 '+item.twin.file.name+' 内容完全相同。','Identical to '+item.twin.file.name+'.');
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
  if (item && cell.type!=='multiple') {
    const image = thumb(item.thumb);
    image.alt = item.file.name;
    $('proof').append(image);
  }
  $('proof').hidden = !$('proof').childElementCount;
  const info = $('description');
  info.replaceChildren();
  if (cell.type==='multiple') {
    for (const file of cell.files) info.append(button(file.file.name,()=>{dialog.close();focusEntry(file);},null,'file-choice'));
  } else if (item) {
    info.append(el('strong',item.file.name),el('span',description(cell)+' px · '+bytes(item.file.size)));
  }
  info.append(el('span',goal.caption+' · '+goal.ppi+' PPI · '+t('至少 ','Min. ')+need));
  if (cell.type === 'missing') {
    const suffix = goal.code==='ISO' ? goal.caption : goal.code;
    info.append(el('span',t('建议文件名 ','Suggested filename ')+group+'_'+suffix+'.jpg','problem'));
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
  } else if (real) {
    action(t('补上这张图','Fill this slot'),()=>choose(cell),'primary');
  } else {
    const repair = sampleReplacement(cell);
    if (state.prior) action(t('回到我的图片','Back to my files'),restoreSet);
    if (repair) action(cell.item ? t('换成正确示例图','Replace sample image') : t('补上示例图','Add missing sample'),repair,'primary');
    else if (cell.type!=='pass') action(t('换成完整示例','Load corrected sample'),()=>$('fix').click(),'primary');
    else if (!state.prior) action(t('选择自己的图片','Choose your images'),()=>choose('all'),'primary');
  }
  dialog.showModal();
  dialog.scrollTop=0;
}
function paintResult(result, real) {
  const box = $('issues');
  box.hidden = !state.items.length;
  box.className = 'issues' + (result.ready ? ' ok' : '');
  box.replaceChildren();
  const count = result.plans.length;
  const n = result.issues.length;
  if (result.ready) {
    box.append(el('h2',t('检查通过，'+count+' 个 ZIP 均未超出 20 MB','All checks passed. '+count+' ZIPs within 20 MB each.')));
    const list = el('div',null,'pack-row');
    for (const plan of result.plans) {
      const item = el('span',label(plan.goal.code)+' · '+bytes(plan.size));
      item.title = plan.name+' · '+plan.size.toLocaleString('en-US')+' bytes';
      list.append(item);
    }
    box.append(list);
    edition.showPlans?.(box,result,real);
  } else if (n) {
    box.append(el('h2',t(n+' 项需要处理',n+(n===1?' item to review':' items to review'))));
    const list = el('ol');
    if (n>4) list.tabIndex = 0;
    for (const issue of result.issues) {
      const li = el('li');
      const note = describe(issue);
      if (issue.files) {
        const link = button(null,()=>previewCell(issue,real),note,'issue-link slot-link');
        link.setAttribute('aria-haspopup','dialog');
        link.append(el('b',issue.group+' · '+label(issue.goal.code)),el('span',statusName(issue.type),'problem'),el('span',issueDetail(issue),'instruction'));
        li.append(link);
      }
      else if (real && issue.item) li.append(button(note,()=>focusEntry(issue.item),null,'issue-link'));
      else li.textContent = note;
      list.append(li);
    }
    box.append(list);
  }
  $('reason').textContent = result.ready ?
    t('只解压外层一次，再分别上传里面的 '+count+' 个 ZIP。','Unzip once, then upload the '+count+' inner ZIPs separately. ')+edition.guideNote() :
    !state.items.length ? t('先选择图片，每幅使用相同的比例组合。','Choose the same set of ratios for every artwork.') :
    real ? t('点问题项查看处理方法，全部通过后即可下载。','Select an issue for details. Resolve all issues to download.') :
      t('点标出问题的格子，试着逐张修复。','Open a highlighted cell to fix the sample.');
}
function paintEditor(result) {
  const list = $('list');
  list.replaceChildren();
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
