/* Printset works with pre-cropped files. A ratio is always a code, never a column index. */
const Printset = (() => {
  const MAX_BYTES = 20_000_000;
  const MAX_FILES = 50;
  const MAX_TOTAL = 150_000_000;
  const sizes = {
    '2x3':   [2 / 3, [[4,6], [12,18], [24,36]]],
    '3x4':   [3 / 4, [[6,8], [12,16], [18,24]]],
    '4x5':   [4 / 5, [[8,10], [16,20], [16,20]]],
    '11x14': [11 / 14, [[11,14], [11,14], [11,14]]],
    ISO:     [1 / Math.SQRT2, [[210,297,'A4'], [297,420,'A3'], [594,841,'A1']]],
    '5x7':   [5 / 7, [[5,7], [10,14], [20,28]]],
    '1x1':   [1, [[8,8], [12,12], [20,20]]],
  };
  const presets = [
    ['11x14', 'ISO'], ['11x14', '5x7'], ['11x14', '1x1'],
    ['1x1', 'ISO'], ['5x7', 'ISO'], ['1x1', '5x7']
  ].map(pair => ['2x3', '3x4', '4x5', ...pair]);
  const dim = (a, b) => a + ' × ' + b;
  const label = code => code === 'ISO' ? 'ISO A' : code?.replace('x', '∶') || '?';
  const bytes = n => (n / 1_000_000).toFixed(2) + ' MB';

  function target(code, tier, ppi, custom) {
    const [width, height, iso] = custom || sizes[code][1][tier];
    const scale = iso ? 25.4 : 1;
    const w = Math.round(width * ppi / scale);
    const h = Math.round(height * ppi / scale);
    return {code, w, h, ppi, caption: iso || dim(width,height) + ' in'};
  }

  // Resolve the closest supported ratio before checking whether it is in this set.
  // Otherwise removing ISO A can relabel an image as 5:7.
  function match(width, height) {
    const value = Math.min(width, height) / Math.max(width, height);
    let code = null;
    let best = Infinity;
    for (const [key, [ratio]] of Object.entries(sizes)) {
      const error = Math.abs(value / ratio - 1);
      if (error < best && error <= 0.006 + Number.EPSILON) {
        code = key;
        best = error;
      }
    }
    return code;
  }

  function infer(filename, actual) {
    let stem = filename.normalize('NFC').replace(/\.[^.]+$/, '').trim();
    const result = stem.match(/(?:^|[._\s-])(?:ratio[\s_-]*)?(?:(\d{1,5})\s*[x×:_-]\s*(\d{1,5})|(?:iso[ _-]*)?a[0-6]|iso)(?:[._\s-]*(?:in|inch|inches|cm|px))?(?:[._\s-]*\d{2,4}\s*(?:d|p)pi)?$/i);
    let slot = actual;
    if (result) {
      const parsed = result[1] ? match(+result[1], +result[2]) : 'ISO';
      if (parsed) {
        slot = parsed;
        stem = stem.slice(0, result.index).replace(/[._\s-]+$/, '');
      }
    }
    return {group: stem || 'Print', slot};
  }

  function fits(files) {
    return files.length <= MAX_FILES &&
      files.reduce((total, file) => total + file.size, 0) <= MAX_TOTAL;
  }

  async function duplicates(items) {
    const candidates = new Map();
    const result = [];
    for (const item of items) {
      const current = {...item, twin: null};
      result.push(current);
      if (item.bad) continue;
      const peers = candidates.get(item.file.size) || [];
      if (peers.length) {
        const a = new Uint8Array(await item.file.arrayBuffer());
        for (const peer of peers) {
          const b = new Uint8Array(await peer.file.arrayBuffer());
          let equal = true;
          for (let j = 0; j < a.length; j++) if (a[j] !== b[j]) { equal = false; break; }
          if (equal) { current.twin = peer; break; }
        }
      }
      if (!current.twin) peers.push(current);
      candidates.set(item.file.size, peers);
    }
    return result;
  }

  function checkCell(files, goal) {
    if (!files.length) return 'missing';
    if (files.length !== 1) return 'multiple';
    const [item] = files;
    if (item.actual !== goal.code) return 'ratio';
    if (item.twin) return 'duplicate';
    if (Math.min(item.w,item.h) < goal.w || Math.max(item.w,item.h) < goal.h) return 'small';
    return 'pass';
  }

  function filename(group, index, code, kind) {
    const slug = group.normalize('NFKC').replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '').slice(0, 36) || 'Artwork';
    return String(index+1).padStart(2,'0') + '_' + slug + '_' + code + '.' + kind;
  }

  const utf8 = text => new TextEncoder().encode(text);

  // Stored ZIP, flat ASCII names, no comments, extras, streaming descriptors or ZIP64.
  // The local header and the central directory both include the name. Check the
  // result against the actual library output before handing the archive to a user.
  function archiveSize(entries) {
    return entries.reduce((total, entry) => {
      if (!/^[a-zA-Z0-9_.-]+$/.test(entry.name)) throw Error('ZIP entry must have a portable filename');
      return total + 30 + 46 + 2 * entry.name.length + entry.size;
    }, 22);
  }

  function makePlan(rows, goal, extras) {
    const images = rows.map((row, index) => {
      const item = row.cells.find(cell => cell.goal.code === goal.code).files[0];
      const name = filename(row.group, index, goal.code, item.kind);
      return {name, size: item.file.size, file: item.file, item};
    });
    const guide = utf8([
      'PRINTING GUIDE', '', goal.code + '  /  ' + goal.caption,
      'Target resolution at this size is ' + goal.ppi + ' pixels per inch.',
      'Print in the orientation of your image. Keep its aspect ratio.',
      'Check your print preview for cropping. Ask your lab about margins.', '',
      ...images.map(({name, item}) => name + '   ' + dim(item.w, item.h) + ' px')
    ].join('\r\n'));
    const entries = [...images, {name: 'PRINT-GUIDE.txt', content: guide, size: guide.length}];
    if (extras) {
      for (const extra of extras(goal, images)) entries.push({...extra, size: extra.content.length});
    }
    return {goal, entries, name: 'Prints_' + goal.code + '.zip', size: archiveSize(entries)};
  }

  function inspect(items, {targets, expected = 0, extras, configError}) {
    const byGroup = new Map(), rows = [], issues = [], plans = [];
    let passed = 0;
    if (configError) issues.push({type: 'config', message: configError});
    for (const item of items) {
      if (item.bad) {
        issues.push({type: 'unreadable', item});
        continue;
      }
      const group = item.group.trim().normalize('NFC') || 'Print';
      if (!byGroup.has(group)) byGroup.set(group, []);
      byGroup.get(group).push(item);
      if (!targets.some(t => t.code === item.slot)) issues.push({type: 'unassigned', item});
    }
    const count = expected || byGroup.size;
    if (items.length && byGroup.size !== count) issues.push({type: 'count', count, found: byGroup.size});
    for (const [group, members] of byGroup) {
      const cells = targets.map(goal => {
        const files = members.filter(f => f.slot === goal.code);
        const type = checkCell(files, goal);
        const cell = {group, goal, files, type, item: files[0]};
        if (type === 'pass') passed++;
        else issues.push(cell);
        return cell;
      });
      rows.push({group, cells, cover: members[0].thumb});
    }
    if (rows.length && targets.length && !issues.length) {
      for (const goal of targets) {
        const plan = makePlan(rows, goal, extras);
        plans.push(plan);
        if (plan.size > MAX_BYTES) issues.push({type: 'oversize', plan});
      }
    } else {
      for (const goal of targets) {
        const size = items.filter(f => !f.bad && f.slot === goal.code)
          .reduce((sum, f) => sum + f.file.size, 0);
        if (size >= MAX_BYTES) issues.push({type: 'rawsize', goal, size});
      }
    }
    return {targets, rows, issues, passed, plans, count,
      ready: !issues.length && plans.length > 0 && plans.length === targets.length &&
        passed === count * targets.length};
  }

  async function pack(plan, Zip) {
    if (!plan || plan.size > MAX_BYTES) throw Error('Size limit exceeded');
    const archive = new Zip();
    for (const entry of plan.entries) {
      const data = entry.content || await entry.file.arrayBuffer();
      if (data.byteLength !== entry.size) throw Error('File changed');
      archive.file(entry.name, data);
    }
    const built = await archive.generateAsync({type: 'uint8array', compression: 'STORE', streamFiles: false});
    if (built.length !== plan.size || built.length > MAX_BYTES) throw Error('Unexpected archive size');
    return built;
  }

  return {MAX_BYTES, MAX_FILES, MAX_TOTAL, presets, sizes, dim, label, bytes, target,
    match, infer, fits, duplicates, archiveSize, inspect, pack};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Printset;
