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
  const head = issue.group+' · '+label(goal.code)+' · '+statusName(type)+' · ';
  const need = dim(goal.w,goal.h)+' px';
  switch (type) {
    case 'missing': return head+t('补一张至少 '+need+' 的图片。','Add an image of at least '+need+'.');
    case 'multiple': return head+t('同一位置有 '+issue.files.length+' 张图，请改分组或移除多余文件。','Reassign or remove extra files in this slot.');
    case 'ratio': return head+item.file.name+t(' 实际为 ',' is ')+(item.actual ? label(item.actual) : dim(item.w,item.h)+' px')+t('，请核对文件名和裁切。','. Check the name and crop.');
    case 'small': return head+dim(item.w,item.h)+' px'+t('，至少需要 '+need+'。','. Minimum '+need+'.');
    case 'duplicate': return head+item.file.name+t(' 与 ',' is identical to ')+item.twin.file.name+t(' 内容完全相同。','.');
  }
}
function description(cell) {
  if (!cell.item) return dim(cell.goal.w,cell.goal.h)+' px';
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
    art.append(el('b',row.group));
    heading.append(art);
    tr.append(heading);
    for (const cell of row.cells) {
      const td = tr.insertCell();
      const goal = label(cell.goal.code)+' · '+cell.goal.caption;
      const info = statusName(cell.type)+' '+description(cell);
      const actionName = cell.item ? t('核对文件 ','Review ')+cell.item.file.name : t('追加图片','Add image');
      const action = () => cell.item ? focusEntry(cell.item) : choose('add');
      const box = real ? button(null, action, [row.group,goal,info,actionName].join(', '),'cell') : el('div',null,'cell');
      td.className = cell.type === 'pass' ? 'pass' : 'fail';
      box.dataset.label = goal;
      box.title = cell.files.map(x=>x.file.name).join(' / ') || goal;
      if (cell.item) box.append(thumb(cell.item.thumb));
      const meta = el('span');
      meta.append(el('b',statusName(cell.type)),el('small',description(cell)));
      box.append(meta);
      td.append(box);
    }
  }
}
function paintResult(result, real) {
  const box = $('issues');
  box.hidden = !state.items.length;
  box.className = 'issues' + (result.ready ? ' ok' : '');
  box.replaceChildren();
  const count = result.plans.length;
  const n = result.issues.length;
  if (result.ready) {
    box.append(el('h2',t('检查通过，已核对 '+count+' 个 ZIP 的大小。','All checks passed. '+count+' ZIP sizes verified.')));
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
    result.issues.forEach(issue=>list.append(el('li',describe(issue))));
    box.append(list);
  }
  $('reason').textContent = result.ready ?
    t('只解压外层一次，再分别上传里面的 '+count+' 个 ZIP。','Unzip once, then upload the '+count+' inner ZIPs separately. ')+edition.guideNote() :
    !state.items.length ? t('先选择图片，每幅使用相同的比例组合。','Choose the same set of ratios for every artwork.') :
    real ? t('点击表格中的文件可以定位并替换。处理完所有问题后即可下载。','Select a file in the table to fix it. Resolve all issues to download.') :
      t('这是演示文件。选择自己的图片即可开始检查。','These are sample files. Choose your images to check your own set.');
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
