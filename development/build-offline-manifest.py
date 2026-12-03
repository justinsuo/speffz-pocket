"""Version HTML dependencies, then build the content-verified offline publication list."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode, unquote
import hashlib
import html
import json
import re
import subprocess
ROOT=Path(__file__).resolve().parents[1]


def version_html(source, page):
    """Give same-origin JS/CSS dependencies stable content URLs without changing their files."""
    class Versioner(HTMLParser):
        def __init__(self):
            super().__init__(convert_charrefs=False)
            self.offsets=[0]
            for line in source.splitlines(keepends=True):
                self.offsets.append(self.offsets[-1]+len(line))
            self.edits=[]

        def handle_startendtag(self, tag, attrs):
            self.handle_starttag(tag, attrs)

        def handle_starttag(self, tag, attrs):
            attrs=dict(attrs)
            attribute='src' if tag=='script' else 'href' if tag=='link' and 'stylesheet' in (attrs.get('rel') or '').lower().split() else None
            if not attribute or not attrs.get(attribute):
                return
            url=urlsplit(attrs[attribute])
            if url.scheme or url.netloc or not url.path or url.path.startswith('/'):
                return
            target=(page.parent/unquote(url.path)).resolve()
            if not target.is_relative_to(ROOT) or not target.is_file() or target.suffix not in ('.js','.css'):
                return
            revision=hashlib.sha256(target.read_bytes()).hexdigest()[:12]
            query=[(key,value) for key,value in parse_qsl(url.query,keep_blank_values=True) if key!='v']
            query.append(('v',revision))
            updated=urlunsplit((url.scheme,url.netloc,url.path,urlencode(query),url.fragment))
            raw=self.get_starttag_text()
            pattern=r'(?<![-:\w])('+attribute+r'\s*=\s*)(?:"([^"]*)"|\'([^\']*)\'|([^\s>]+))'
            match=re.search(pattern,raw,re.I)
            if not match:
                raise ValueError('Could not version HTML dependency: '+str(page)+' '+attribute)
            quote="'" if match.group(3) is not None else '"'
            escaped=html.escape(updated,quote=True)
            replacement=match.group(1)+quote+escaped+quote
            changed=raw[:match.start()]+replacement+raw[match.end():]
            line,column=self.getpos()
            start=self.offsets[line-1]+column
            if changed!=raw:self.edits.append((start,start+len(raw),changed))
    parser=Versioner();parser.feed(source);parser.close()
    for start,end,replacement in reversed(parser.edits):
        source=source[:start]+replacement+source[end:]
    return source


def build():
    names=json.loads(subprocess.check_output(['node','-e',"process.stdout.write(JSON.stringify(require('./development/test-pages-package.cjs').publishFiles()))"],cwd=ROOT,text=True))
    changed=0
    # JS/CSS bytes do not depend on HTML, so this pass has no manifest/hash cycle.
    for name in names:
        if not name.endswith('.html'):continue
        page=ROOT/name
        original=page.read_text()
        updated=version_html(original,page)
        if updated!=original:page.write_text(updated);changed+=1
    # Some embedded browsers transform network text/html responses. The JSON envelope
    # preserves exact document bytes; the worker verifies both envelope and each HTML.
    documents={name:(ROOT/name).read_bytes().decode('utf-8') for name in names if name.endswith('.html')}
    envelope=json.dumps({'format':'cube-pocket-offline-documents','version':1,'documents':documents},ensure_ascii=False,separators=(',',':'))+'\n'
    envelope_path=ROOT/'offline-documents.json'
    if not envelope_path.exists() or envelope_path.read_text()!=envelope:envelope_path.write_text(envelope)
    resources=[]
    for name in names:
        if name in ('offline-manifest.json','.nojekyll'):continue
        data=(ROOT/name).read_bytes()
        resources.append({'path':name,'size':len(data),'sha256':hashlib.sha256(data).hexdigest()})
    payload=json.dumps(resources,sort_keys=True,separators=(',',':')).encode()
    manifest={'format':'cube-pocket-offline','version':1,'revision':hashlib.sha256(payload).hexdigest()[:20],'bytes':sum(r['size'] for r in resources),'resources':resources}
    text=json.dumps(manifest,indent=2)+'\n'
    destination=ROOT/'offline-manifest.json'
    if not destination.exists() or destination.read_text()!=text:destination.write_text(text)
    print(f"Offline library {manifest['revision']}: {len(resources)} files, {manifest['bytes']/1024/1024:.1f} MB; versioned {changed} HTML pages")


if __name__=='__main__':build()
