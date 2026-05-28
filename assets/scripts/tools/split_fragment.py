"""
把原版 eff_fragment0.png 9 宫格碎片图切成 9 张子图。
用法: python3 assets/scripts/tools/split_fragment.py
"""
from PIL import Image
import os

SRC = '/Users/allenzqwei/Desktop/Tile explorer/tile-explorer-analysis/exported/textures/739ae8977278ca460163e5593c272414__eff_fragment0.png'
DST_DIR = 'assets/resources/art/effects/match_shards'

os.makedirs(DST_DIR, exist_ok=True)
img = Image.open(SRC)
W, H = img.size
cw, ch = W // 3, H // 3

for row in range(3):
    for col in range(3):
        idx = row * 3 + col
        crop = img.crop((col * cw, row * ch, (col + 1) * cw, (row + 1) * ch))
        # 自动裁掉透明边以减小尺寸
        bbox = crop.getbbox()
        if bbox:
            crop = crop.crop(bbox)
        out = f'{DST_DIR}/shard_{idx}.png'
        crop.save(out)
        print(f'shard_{idx}.png  {crop.size[0]}x{crop.size[1]}')

print(f'\nDone. 9 shards saved to {DST_DIR}/')
