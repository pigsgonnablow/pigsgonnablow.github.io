#!/usr/bin/env python3
"""Recompute the CSP sha256 hashes in Driftspan's <meta> security policy after editing its inline <script> or <style>.

Usage:
  python3 .github/scripts/rehash-driftspan-csp.py driftspan/index.html          rewrite the hashes
  python3 .github/scripts/rehash-driftspan-csp.py --check driftspan/index.html  exit 1 if they are stale (used by CI)

Every inline <script> and <style> element is found with Python's HTML parser, so text that only
mentions a tag (in a comment or a string) is ignored. Each directive's old 'sha256-...' sources are
replaced and any other sources in it are kept. Line endings and everything else are left untouched.
"""
import base64, hashlib, re, sys
from html.parser import HTMLParser


def fail(msg):
    sys.exit('rehash-driftspan-csp: ' + msg)


class Inline(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.blocks = {'script': [], 'style': []}
        self.cur = None

    def handle_starttag(self, tag, attrs):
        if tag in self.blocks:
            a = dict(attrs)
            if tag == 'script' and 'src' in a:
                # only same-site scripts (the shared LMNOP Games bar and sign-in), which the policy allows as 'self'
                if not (a['src'] or '').startswith('/') or (a['src'] or '').startswith('//'):
                    fail('<script src=%s> is not allowed: only scripts from lmnop.games itself (src="/...") are.' % a['src'])
                return
            self.cur = (tag, [])

    def handle_data(self, data):
        if self.cur:
            self.cur[1].append(data)

    def handle_endtag(self, tag):
        if self.cur and tag == self.cur[0]:
            self.blocks[tag].append(''.join(self.cur[1]))
            self.cur = None


def sha(text):
    # browsers hash the element's text after the parser has turned CRLF / CR into LF
    text = text.replace('\r\n', '\n').replace('\r', '\n')
    return "'sha256-" + base64.b64encode(hashlib.sha256(text.encode('utf-8')).digest()).decode() + "'"


def main(argv):
    check = '--check' in argv
    paths = [a for a in argv if a != '--check']
    if len(paths) != 1:
        fail('usage: rehash-driftspan-csp.py [--check] path/to/index.html')
    path = paths[0]
    with open(path, encoding='utf-8', newline='') as f:  # newline='' keeps CRLF/LF exactly as they are
        s = f.read()

    p = Inline()
    p.feed(s)
    p.close()
    if p.cur:
        fail('unclosed <%s> element.' % p.cur[0])
    for tag in ('script', 'style'):
        if not p.blocks[tag]:
            fail('no inline <%s> found.' % tag)

    meta = re.search(r'<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"', s, re.I)
    if not meta:
        fail('no <meta http-equiv="Content-Security-Policy" content="..."> tag found.')
    policy = meta.group(1)

    def directive(pol, name, hashes):
        m = re.search(r'(^|;)\s*' + name + r'\s+([^;]*)', pol)
        if not m:
            fail('the policy has no %s directive.' % name)
        kept = [t for t in m.group(2).split() if not t.startswith("'sha256-")]
        new = ' '.join(kept + sorted(set(hashes), key=hashes.index))
        return pol[:m.start(2)] + new + pol[m.end(2):]

    new_policy = directive(policy, 'script-src', [sha(t) for t in p.blocks['script']])
    new_policy = directive(new_policy, 'style-src', [sha(t) for t in p.blocks['style']])

    if new_policy == policy:
        print('hashes up to date:', path)
        return 0
    if check:
        print('rehash-driftspan-csp: the CSP hashes in %s are stale. Run:\n  python3 .github/scripts/rehash-driftspan-csp.py %s' % (path, path), file=sys.stderr)
        return 1
    s = s[:meta.start(1)] + new_policy + s[meta.end(1):]
    with open(path, 'w', encoding='utf-8', newline='') as f:
        f.write(s)
    print('updated', path)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
