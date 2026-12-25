"""Assemble the app without fetching dependencies or exposing user files."""
import argparse
import base64
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
VERSION = (ROOT / 'VERSION').read_text().strip()
ASSETS = ['privacy.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png']


def load(name):
    return (SRC / name).read_text(encoding='utf8')


def sha(script):
    return base64.b64encode(hashlib.sha256(script.encode('utf8')).digest()).decode('ascii')


def bundle(portable=False, edition=None):
    settings = edition or {}
    title = settings.get('title', 'Printset')
    css = load('printset.css') + settings.get('css', '')
    scripts = [(ROOT / 'vendor/jszip.min.js').read_text(), load('samples.js'),
               load('model.js'), load('images.js'), load('view.js'),
               settings.get('js', load('standard.js')),
               load('portable.js' if portable else 'web.js'), load('app.js')]
    policy = [
        "default-src 'none'", "base-uri 'none'", "form-action 'none'",
        "object-src 'none'", "connect-src 'none'",
        "style-src 'sha256-" + sha(css) + "'",
        "script-src " + " ".join("'sha256-" + sha(script) + "'" for script in scripts),
        "img-src blob: data:" + ("" if portable else " 'self'"),
    ]
    if not portable:
        policy.extend(["worker-src 'self'", "manifest-src 'self'"])
    links = '' if portable else (
        '<link rel="manifest" href="./manifest.webmanifest">\n'
        '  <link rel="icon" type="image/svg+xml" href="./icon.svg">\n'
        '  <link rel="apple-touch-icon" href="./icon-192.png">')
    if portable:
        privacy = '<p data-z="离线包无需联网。使用前请将 HTML 从下载包解压到本机，双击打开。" data-e="This copy works offline. Extract the HTML file and open it directly in your browser."></p>'
        footer = ''
    else:
        privacy = ('<p data-z="首次联网访问后，当浏览器完成缓存时可离线重开。托管方 GitHub 会收到普通网页访问请求。" '
                   'data-e="After the browser caches the app it can reopen offline. GitHub receives standard website requests."></p>'
                   '<a href="./privacy.html" target="_blank" rel="noopener noreferrer" data-z="完整隐私说明" data-e="Full privacy notice"></a>')
        footer = ('<a href="https://github.com/ayuxinyi/printset-beta/releases/latest/download/Printset-Offline.zip" rel="noreferrer" '
                  'data-z="下载离线版" data-e="Download offline edition"></a>'
                  '<a href="https://github.com/ayuxinyi/printset-beta/issues" target="_blank" rel="noopener noreferrer" '
                  'data-z="反馈问题" data-e="Report an issue"></a>')
    replacements = {
        'NAME':title,'VERSION':VERSION,'POLICY':'; '.join(policy),'CSS':css,'WEB_LINKS':links,
        'OPTIONS':settings.get('html',''),'PRIVACY':privacy,'FOOTER':footer,
        'ICON':'data:image/svg+xml;base64,' + base64.b64encode((ROOT / 'icon.svg').read_bytes()).decode(),
        'SCRIPTS':'\n'.join('<script>'+script+'</script>' for script in scripts)
    }
    return re.sub(r'@@([A-Z_]+)@@',lambda m:replacements[m[1]],load('template.html'))


def files():
    html = bundle().encode()
    stamp = hashlib.sha256(html + b''.join((ROOT / x).read_bytes() for x in ASSETS)
                           + load('worker.js').encode()).hexdigest()[:12]
    worker = load('worker.js').replace('@@ID@@',VERSION + '-' + stamp).encode()
    yield 'index.html',html
    yield 'sw.js',worker
    yield 'app/index.html',html
    yield 'app/sw.js',worker
    for item in ASSETS:
        yield 'app/'+item,(ROOT / item).read_bytes()


def build(check=False):
    for path,content in files():
        dest = ROOT / path
        if check:
            if not dest.is_file() or dest.read_bytes()!=content:
                raise SystemExit('Rebuild required for '+path)
        else:
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_bytes(content)
    if not check:
        out = ROOT / 'dist'
        out.mkdir(exist_ok=True)
        (out / 'Printset.html').write_text(bundle(portable=True),encoding='utf8')
    print(f'Printset {VERSION} ' + ('is in sync' if check else 'built'))


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--check',action='store_true')
    build(parser.parse_args().check)
