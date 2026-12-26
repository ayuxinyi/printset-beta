"""Produce a deterministic end-user ZIP, separate from the source snapshot."""
import base64
import hashlib
import json
import re
import zipfile
from pathlib import Path
from build import ROOT, EXTENSION_FILES, load, bundle, build
from check_build import check_extension

def samples():
    rows=json.loads(re.search(r'const SAMPLES\s*=\s*(\[.*?\]);',load('samples.js'),re.S)[1])
    result={f'Examples/{name}_{ratio}.png':base64.b64decode(data)
            for name,ratio,small,data in rows if not small}
    assert len(result)==15
    return result

def package(path,entries):
    path.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for name,data in entries.items():
            info=zipfile.ZipInfo(name,(2026,12,25,0,0,0))
            info.compress_type=zipfile.ZIP_DEFLATED
            info.external_attr=0o100644 << 16
            z.writestr(info,data)
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None and len(z.namelist())==len(entries)
        assert all(z.read(name)==value for name,value in entries.items())
    digest=hashlib.sha256(path.read_bytes()).hexdigest()
    path.with_suffix('.sha256').write_text(f'{digest}  {path.name}\n')
    print(path.name,path.stat().st_size,digest)

if __name__=='__main__':
    build(check=True)
    base=ROOT/'dist'
    html=bundle(portable=True).encode()
    assert (base/'Printset.html').read_bytes()==html
    package(base/'Printset-Offline.zip',{
        'Printset.html':html, 'START-HERE.txt':(ROOT/'docs/START.txt').read_bytes(),
        **samples()
    })
    check_extension()
    # Only allowlisted extension files enter the upload. The user-facing
    # archive retains the original extension/ directory and installation guide.
    assets={name:(ROOT/'extension'/name).read_bytes() for name in EXTENSION_FILES}
    package(base/'Printset-Web-Store.zip',assets)
    public=base/'Printset-Chrome-Extension.zip'
    package(public,{
        **{'extension/'+name:data for name,data in assets.items()},
        'docs/CHROME-EXTENSION.md':(ROOT/'docs/CHROME-EXTENSION.md').read_bytes()
    })
    (ROOT/'docs'/public.name).write_bytes(public.read_bytes())
