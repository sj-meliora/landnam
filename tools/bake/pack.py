"""구운 PNG를 게임이 읽는 WebP로 바꿔서 public/art에 넣는다.

쓰는 법: python pack.py <구운 그림의 폴더> <public/art 폴더>
"""
import os
import shutil
import sys

import numpy as np
from PIL import Image



# 배경에 이미 들어 있는 물건(덕장, 돼지우리의 울타리)을 다시 구운 조각 그림들.
TWICE_BAKED = ('fish_', 'pen_front')


def drop_shadow(image):
    """조각 그림에서 그림자만 있는 화소를 지운다.

    물건의 그림자가 배경에도 들어 있어서, 그대로 겹치면 그림자가 두 번 져서 네모난 테두리가 보인다.
    그림자를 받는 바닥은 검은색에 불투명도만 있으므로, 검고 반투명한 화소가 그림자다.
    """
    pixels = np.asarray(image).copy()
    shadow = (pixels[..., :3].max(axis=2) < 14) & (pixels[..., 3] < 250)
    pixels[shadow, 3] = 0
    return Image.fromarray(pixels, 'RGBA')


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
        image = image.convert('RGBA')
        if name.startswith(TWICE_BAKED):
            image = drop_shadow(image)
        image.save(out, 'WEBP', quality=90, alpha_quality=92, method=6)
    total += os.path.getsize(out)
shutil.copy(os.path.join(src, 'manifest.json'), os.path.join(dst, 'manifest.json'))
print(f'{total / 1e6:.1f} MB')
