"""Bundle the local game and its illustrations into one offline HTML file."""
import base64
import re
from pathlib import Path

root = Path(__file__).resolve().parent
html = (root / 'index.html').read_text()
css = (root / 'style.css').read_text()

def inline_plate(match):
    data = (root / match[1]).read_bytes()
    encoded = base64.b64encode(data).decode('ascii')
    return f'url("data:image/webp;base64,{encoded}")'

css = re.sub(r'url\("(art/[^"]+\.webp)"\)', inline_plate, css)
html = html.replace('<link rel="stylesheet" href="style.css">', f'<style>{css}</style>')
tip_style = (root / 'tip.css').read_text()
html = html.replace('<link rel="stylesheet" href="tip.css">', f'<style>{tip_style}</style>')
for module in ('engine', 'odds', 'tip', 'app'):
    code = (root / f'{module}.js').read_text()
    html = html.replace(f'<script src="{module}.js"></script>', f'<script>{code}</script>')
(root / 'Hundred-Play-Redux-Standalone.html').write_text(html)
