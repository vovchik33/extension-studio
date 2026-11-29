"""Run after npm run build; writes an isolated local store preview under work/."""
from pathlib import Path
import shutil
source=Path(__file__).resolve().parent
repo=source.parents[2]
preview=repo/'work/store-preview'
shutil.copytree(repo/'dist',preview,dirs_exist_ok=True)
for name in ['1.html','3.html','4.html','small.html','marquee.html','store.css','mock.js']:
    shutil.copy2(source/name,preview/name)
(preview/'assets/icons').mkdir(parents=True,exist_ok=True)
shutil.copy2(repo/'assets/icons/tabs-groups-pro-folder-source.png',preview/'assets/icons/tabs-groups-pro-folder-source.png')
for page in (preview/'src').rglob('*.html'):
    text=page.read_text()
    if '<script src="/mock.js"></script>' not in text:
        page.write_text(text.replace('<head>','<head><script src="/mock.js"></script>'))
print(f'Serve {preview} locally. Do not load this preview as an extension.')
