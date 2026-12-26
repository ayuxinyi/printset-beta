const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Printset = require('../src/model.js');
const source = file => fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');
const sampleFiles = vm.runInNewContext([source('samples.js'), source('images.js'), 'sampleFiles'].join('\n'),
  {File, Uint8Array, atob});
const targets = Printset.presets[0].map(code => Printset.target(code, 1, 150));

async function inspectSample(files) {
  const items = await Promise.all(files.map(async file => {
    const bytes = Buffer.from(await file.arrayBuffer());
    assert.equal(bytes.subarray(0,8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(bytes.toString('ascii',12,16), 'IHDR');
    assert.equal(bytes.toString('ascii',bytes.length-8,bytes.length-4), 'IEND');
    const w = bytes.readUInt32BE(16), h = bytes.readUInt32BE(20);
    const actual = Printset.match(w,h);
    return {file, w, h, actual, kind:'png', ...Printset.infer(file.name,actual)};
  }));
  return Printset.inspect(await Printset.duplicates(items), {targets, expected:3});
}

test('complete sample has 15 different full-size prints in five valid ZIP plans', async () => {
  const files = sampleFiles(true);
  assert.equal(new Set(files.map(file => file.name)).size, 15);
  const result = await inspectSample(files);
  assert.ok(result.ready);
  assert.equal(result.passed,15);
  assert.equal(result.plans.length,5);
  for (const plan of result.plans) {
    assert.equal(plan.entries.filter(entry => entry.file).length,3);
    assert.ok(plan.size<=Printset.MAX_BYTES);
  }
});

test('targeted repairs fix exactly one practice issue each', async () => {
  const files = sampleFiles(false);
  assert.equal(files.length,14);
  const repairs = [
    ['Dune_3x4.png','missing'], ['Tide_4x5.png','small'], ['Mesa_11x14.png','duplicate']
  ];
  for (const [i,[name,type]] of repairs.entries()) {
    const result = await inspectSample(files);
    assert.equal(result.ready,false);
    assert.equal(result.passed,12+i);
    assert.equal(result.issues.length,3-i);
    const issue = result.issues.find(issue => issue.type===type);
    assert.equal(issue.group+'_'+issue.goal.code+'.png', name);
    if (issue.item) assert.equal(issue.item.file.name, name);
    if (type==='duplicate') assert.equal(issue.item.twin.file.name, 'Dune_11x14.png');
    const replacement = sampleFiles(true,name);
    assert.equal(replacement.length,1);
    if (issue.item) files.splice(files.indexOf(issue.item.file),1,replacement[0]);
    else files.push(replacement[0]);
  }
  const result = await inspectSample(files);
  assert.equal(result.passed,15);
  assert.equal(result.ready,true);
});
