"""Check the built website and the portable HTML with no network dependencies."""
from collections import Counter
from html.parser import HTMLParser
import json
import re
import struct
import subprocess
from build import ROOT, VERSION, ASSETS, EXTENSION_FILES, build, bundle, sha


class Markup(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.attributes = []
        self.feed(html)

    def handle_starttag(self, name, attributes):
        self.attributes.append((name,dict(attributes)))

    def get(self, tag):
        return [attrs for name,attrs in self.attributes if name == tag]


def inspect(page, portable):
    dom = Markup(page)
    ids = Counter(attrs.get('id') for _,attrs in dom.attributes if 'id' in attrs)
    assert all(n==1 for n in ids.values())
    core = {'pick','ppi','count','last','tier','files','lang','edit','export','grid','privacy','guide'}
    assert not (core - ids.keys()), core-ids.keys()
    assert '<!doctype html>' in page and '@@' not in page and VERSION in page
    assert '<title>' in page and 'name="viewport"' in page
    assert any(i.get('type')=='file' and 'image/jpeg' in i['accept'] and 'image/png' in i['accept'] for i in dom.get('input'))
    assert all('data-e' in attrs and attrs['data-z'] and attrs['data-e'] for _,attrs in dom.attributes if 'data-z' in attrs)
    assert all('src' not in script for script in dom.get('script'))
    assert all(img['src'].startswith('data:') for img in dom.get('img'))
    assert all(not k.startswith('on') for _,attrs in dom.attributes for k in attrs)
    csp = next(m['content'] for m in dom.get('meta') if m.get('http-equiv')=='Content-Security-Policy')
    for requirement in ["default-src 'none'","connect-src 'none'","base-uri 'none'","form-action 'none'"]:
        assert requirement in csp, requirement
    for tag in ['style','script']:
        for block in re.findall('<'+tag+'>(.*?)</'+tag+'>',page,re.S):
            assert sha(block) in csp, 'Content hash does not match'
            if tag=='script':
                subprocess.run(['node','--check','-'],input=block.encode(),check=True)
    assert "unsafe-inline" not in csp
    assert "JSZip v3.10.1" in page and "The MIT License" in page
    assert "20 MB" in page and "150 MB" in page
    assert "Download bundle" in page and 'generateAsync' in page
    if portable:
        assert 'serviceWorker.register' not in page
        assert not dom.get('link')
        assert not [i for i in dom.get('a') if not i.get('href','').startswith('#')]
    else:
        assert "worker-src 'self'" in csp and "manifest-src 'self'" in csp
        assert 'serviceWorker.register' in page
        assert any(el.get('href')=='./privacy.html' for el in dom.get('a'))
        assert any(el.get('href')=='./manifest.webmanifest' for el in dom.get('link'))
    return len(ids)


def check_extension():
    folder = ROOT/'extension'
    manifest = json.loads((folder/'manifest.json').read_bytes())
    assert manifest['version'] == VERSION and manifest['manifest_version'] == 3
    assert not set(manifest).intersection({'permissions', 'host_permissions', 'content_scripts',
        'optional_permissions', 'optional_host_permissions', 'web_accessible_resources'})
    assert manifest['background'] == {'service_worker':'action.js'}
    assert 'default_popup' not in manifest['action']
    for path in EXTENSION_FILES:
        assert (folder/path).is_file(), path
    for size, path in manifest['icons'].items():
        raw = (folder/path).read_bytes()
        assert path in EXTENSION_FILES and struct.unpack('>II',raw[16:24])==(int(size),int(size))
    for lang in ('en','zh_CN'):
        messages = json.loads((folder/'_locales'/lang/'messages.json').read_bytes())
        for name in re.findall(r'__MSG_(\w+?)__',json.dumps(manifest)):
            assert messages[name]['message']
        assert len(messages['description']['message']) <= 132
    html = (folder/'workbench.html').read_text()
    dom = Markup(html)
    assert dom.get('script') == [{'src':'workbench.js'}] and '</style>' not in html
    assert not [a for a in dom.get('a') if not a.get('href','').startswith('#')]
    assert all(not k.startswith('on') for _,attrs in dom.attributes for k in attrs)
    assert all(el['href'] in EXTENSION_FILES for el in dom.get('link'))
    policy = manifest['content_security_policy']['extension_pages']
    assert policy in html and "connect-src 'none'" in policy and "script-src 'self'" in policy
    assert 'unsafe-' not in policy
    for name in ['workbench.js','action.js']:
        js = (folder/name).read_text()
        assert not any(term in js for term in ['new Function(', 'eval(', 'serviceWorker.register', 'fetch('])
        subprocess.run(['node','--check',str(folder/name)],check=True)
    print('Validated packaged extension, local scripts, icons and both locales.')


if __name__=='__main__':
    build(check=True)
    html=(ROOT / 'index.html').read_text()
    manifest=json.loads((ROOT/'manifest.webmanifest').read_bytes())
    assert manifest['id']==manifest['scope']==manifest['start_url']=='./'
    for icon in manifest['icons']:
        raw=(ROOT/icon['src']).read_bytes()
        if icon['type']=='image/png':
            w,h=struct.unpack('>II',raw[16:24])
            assert raw.startswith(b'\x89PNG') and str(w)+'x'+str(h)==icon['sizes']
    for asset in ASSETS:
        assert asset in (ROOT/'sw.js').read_text()
    assert '隐私' in (ROOT/'privacy.html').read_text()
    assert 'serviceWorker' in html
    print('Web and offline markup validated.', inspect(html, False), inspect(bundle(True),True), 'unique IDs')
    check_extension()
