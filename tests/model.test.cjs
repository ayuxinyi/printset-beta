const {test} = require('node:test');
const assert = require('node:assert/strict');
const M = require('../src/model.js');
const Zip = require('../vendor/jszip.min.js');
const makeTargets = (index=0,tier=0,ppi=150) => M.presets[index].map(code => M.target(code,tier,ppi));
function makeItem(goal, index=1, group='Hills', length=24, landscape=false) {
  const [w,h] = landscape ? [goal.h,goal.w] : [goal.w,goal.h];
  const file = new File([new Uint8Array(length).fill(index)], group+'_'+goal.code+'.jpg');
  return {group, file, w, h, kind:'jpg', slot:goal.code, actual:M.match(w,h)};
}
test('assign the filename claim independently from image geometry', () => {
  for(const [name, group, code] of [
    ['Coast_3x4.jpg','Coast','3x4'], ['海岸_12×18.png','海岸','2x3'],
    ['Sky_ratio-11x14in.JPG','Sky','11x14'], ['Dune-ISO A3.jpg','Dune','ISO'],
    ['Sea_5x7_300dpi.jpg','Sea','5x7'], ['雪山_30x30.jpg','雪山','1x1'],
    ['Pic 900x1200px.jpg','Pic','3x4'], ['test_a4.jpeg','test','ISO'],
    ['A_B.png','A_B','4x5'], ['12x18.png','Print','2x3']]) {
    assert.deepEqual(M.infer(name, '4x5'),{group,slot:code});
  }
});
test('use actual short and long edges with a 0.6% tolerance',()=>{
  assert.equal(M.match(1000,1000),'1x1');
  assert.equal(M.match(1800,1200),'2x3');
  assert.equal(M.match(993,1000),null);
  assert.equal(M.match(994,1000),'1x1');
  assert.equal(M.match(0,0),null);
  assert.equal(M.match(1754,2481),'ISO');
  assert.equal(M.match(1500,2100),'5x7');
});
test('all 6 combinations, 3 physical sizes, 4 resolutions and both orientations',()=>{
  for(let profile=0;profile<6;profile++)for(let tier=0;tier<3;tier++)for(const ppi of [150,200,240,300]){
    const targets=makeTargets(profile,tier,ppi);
    const items=targets.flatMap((goal,i)=>[makeItem(goal,i+1),makeItem(goal,i+6,'Sky',12,true)]);
    const result=M.inspect(items,{targets,expected:2});
    assert.equal(result.plans.length,5);
    assert.equal(result.passed,10);
    assert.equal(result.ready,true);
  }
});
test('no export on incomplete, undecodable, multiple, mislabeled or undersized images',()=>{
  const targets=makeTargets(),items=targets.map((g,i)=>makeItem(g,i));
  const check=(list,type,expected=1)=>{
    const result=M.inspect(list,{targets,expected});
    assert.equal(result.ready,false);
    assert.ok(result.issues.some(x=>x.type===type),type);
  };
  assert.equal(M.inspect([],{targets}).ready,false);
  check(items,'count',2);
  check(items.slice(1),'missing');
  check([...items,items[0]],'multiple');
  check([...items,{bad:true}],'unreadable');
  for(const [patch, problem] of [[{actual:'4x5'},'ratio'],[{w:599},'small'],[{twin:items[4]},'duplicate'],[{slot:'5x7'},'unassigned']]){
    check([{...items[0],...patch},...items.slice(1)],problem);
  }
});
test('same size is not an exact copy, removal updates twins',async()=>{
  const [goal]=makeTargets();
  const results=await M.duplicates([makeItem(goal,2),makeItem(goal,1,'Mountain'),makeItem(goal,2,'Copy')]);
  assert.equal(results[1].twin,null);
  assert.equal(results[2].twin,results[0]);
  assert.equal((await M.duplicates(results.slice(1)))[1].twin,null);
});
test('input count and total bytes are inclusive, including existing files',()=>{
  assert.ok(M.fits(Array(50).fill({size:3_000_000})));
  assert.equal(M.fits(Array(51).fill({size:1})),false);
  assert.equal(M.fits([{size:100_000_000},{size:50_000_001}]),false);
});
test('zip planning agrees byte-for-byte with stored files and UTF-8 instructions',async()=>{
  const targets=makeTargets(),names=['日出','../','one name with spaces','same # 1','same % 1'];
  const items=names.flatMap((n,j)=>targets.map((g,i)=>makeItem(g,1+i+5*j,n)));
  const result=M.inspect(items,{targets,expected:names.length});
  for(const plan of result.plans){
    const buffer=await M.pack(plan,Zip);
    assert.equal(buffer.length,plan.size);
    const z=await Zip.loadAsync(buffer,{checkCRC32:true});
    const list=Object.keys(z.files);
    assert.equal(list.length,6);
    assert.ok(list.every(x=>!x.includes('/')&&!x.includes('..')));
    const guide=await z.file('PRINT-GUIDE.txt').async('string');
    for(const e of plan.entries.filter(x=>x.file)) {
      assert.ok(guide.includes(e.name));
      assert.deepEqual(await z.file(e.name).async('uint8array'),new Uint8Array(await e.file.arrayBuffer()));
    }
  }
});
test('exactly 20,000,000 passes and 20,000,001 fails before packing',async()=>{
  const targets=makeTargets(),items=targets.map((g,i)=>makeItem(g,i));
  const overhead=M.inspect(items,{targets}).plans[0].size-items[0].file.size;
  for(const delta of [0,1]){
    items[0]=makeItem(targets[0],1,'Hills',M.MAX_BYTES-overhead+delta);
    const a=M.inspect(items,{targets});
    assert.equal(a.plans[0].size,M.MAX_BYTES+delta);
    assert.equal(a.ready,!delta);
    if(!delta)assert.equal((await M.pack(a.plans[0],Zip)).length,M.MAX_BYTES);
    else {assert.equal(a.issues[0].type,'oversize');await assert.rejects(M.pack(a.plans[0],Zip));}
  }
});
test('versioned ratio choices do not silently move files to the same column',()=>{
  const original=makeTargets(0).map((g,i)=>makeItem(g,i));
  const a=M.inspect(original,{targets:makeTargets(1)});
  assert.ok(a.issues.some(x=>x.type==='unassigned'&&x.item.slot==='ISO'));
  assert.ok(a.issues.some(x=>x.type==='missing'&&x.goal.code==='5x7'));
  assert.equal(a.ready,false);
  assert.equal(M.inspect(original,{targets:makeTargets()}).ready,true);
});
