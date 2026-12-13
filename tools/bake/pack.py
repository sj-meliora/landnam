"""구운 PNG를 게임이 읽는 WebP로 바꿔서 public/art에 넣는다.

쓰는 법: python pack.py <구운 그림의 폴더> <public/art 폴더>
"""
import os
import shutil
import sys

from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)
total = 0
for name in sorted(os.listdir(src)):
    if not name.endswith('.png') or name.startswith('preview'):
        continue
    image = Image.open(os.path.join(src, name))
    out = os.path.join(dst, name[:-4] + '.webp')
    if name.startswith('bg_'):
        image.convert('RGB').save(out, 'WEBP', quality=84, method=6)
    else:
        image.save(out, 'WEBP', quality=90, alpha_quality=92, method=6)
    total += os.path.getsize(out)
shutil.copy(os.path.join(src, 'manifest.json'), os.path.join(dst, 'manifest.json'))
print(f'{total / 1e6:.1f} MB')
