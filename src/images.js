async function decodeImage(file) {
  let url, image;
  try {
    const signature = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    let kind;
    if (signature[0] === 255 && signature[1] === 216 && signature[2] === 255) kind = 'jpg';
    else if (signature.join(',') === '137,80,78,71,13,10,26,10') kind = 'png';
    else throw Error('Unsupported image');
    url = URL.createObjectURL(file);
    image = new Image();
    image.src = url;
    await image.decode();
    const w = image.naturalWidth, h = image.naturalHeight;
    if (!w || !h) throw Error('Missing dimensions');
    const actual = Printset.match(w, h);
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 320 / Math.max(w, h));
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const thumb = canvas.toDataURL('image/jpeg', 0.9);
    return {file,kind,w,h,actual,thumb,...Printset.infer(file.name,actual)};
  } catch {
    return {file,bad:true,w:0,h:0,slot:null,group:''};
  } finally {
    if (image) image.removeAttribute('src');
    if (url) URL.revokeObjectURL(url);
  }
}

function sampleFiles(correct, onlyName) {
  const files = [];
  for (const [name, ratio, small, original] of SAMPLES) {
    if (onlyName && name+'_'+ratio+'.png' !== onlyName) continue;
    if (name === 'Tide' && ratio === '4x5' ? small === correct : small) continue;
    if (!correct && name === 'Dune' && ratio === '3x4') continue;
    const copy = !correct && name === 'Mesa' && ratio === '11x14';
    const source = copy ? SAMPLES.find(row => row[0] === 'Dune' && row[1] === ratio)[3] : original;
    const bytes = Uint8Array.from(atob(source), c => c.charCodeAt(0));
    files.push(new File([bytes], name + '_' + ratio + '.png', {type:'image/png'}));
  }
  return files;
}
