"""Check local runtime paths and Markdown links with Linux case sensitivity."""
from pathlib import Path
import re
ROOT = Path(__file__).resolve().parents[1]

def check(base, value):
    if '://' in value or value.startswith(('#', 'mailto:')): return
    value = value.split('#')[0]
    target = (base / value).resolve()
    if not target.is_relative_to(ROOT): raise AssertionError('Outside repository: ' + value)
    relative = target.relative_to(ROOT)
    cursor = ROOT
    for part in relative.parts:
        assert part in [p.name for p in cursor.iterdir()], 'Missing/case mismatch: ' + str(relative)
        cursor /= part

count = 0
for p in ROOT.rglob('*'):
    if not p.is_file() or '.git' in p.parts or 'data' in p.relative_to(ROOT).parts: continue
    if p.suffix not in ('.html','.css','.js','.md'): continue
    text = p.read_text(encoding='utf-8')
    paths = []
    if p.suffix == '.html': paths = re.findall(r'(?:src|href)=[\'"]([^\'"]+)[\'"]', text)
    elif p.suffix == '.css': paths = re.findall(r'url\([\'"]?([^\'")]+)', text)
    elif p.suffix == '.md': paths = re.findall(r'\]\(([^)]+)\)', text)
    elif p.parent.name == 'js':
        for value in re.findall(r'''["\']((?:assets|audio)/[^"\']+)["\']''', text):
            check(ROOT, value);count += 1
    for value in paths: check(p.parent, value);count += 1
print('PASS', count, 'local paths/links, exact case and containment')
