"""
通用图集切图工具（numpy 版）：
- 输入一张原版图集 PNG（透明背景，多个独立子图）
- 用 4-邻接 BFS 检测连通分量
- 过滤太小的（噪点）
- 按面积降序输出，便于人工挑选
- 输出到 out_dir/<prefix>_<idx>.png

用法：
    python3 assets/scripts/tools/split_atlas.py <atlas_path> <out_dir> [prefix] [alpha_thresh] [min_pixels]

示例：
    python3 assets/scripts/tools/split_atlas.py \
        /path/to/home__sactx-1-1024x1024-ASTC6x6-Home-232926ed.png \
        assets/scripts/tools/_atlas_out/home1 \
        home1 128 200
"""
from __future__ import annotations
import os
import sys
import numpy as np
from PIL import Image


def split_atlas(
    src: str,
    out_dir: str,
    prefix: str = "icon",
    alpha_threshold: int = 128,
    min_pixels: int = 200,
    min_size: int = 20,
) -> int:
    os.makedirs(out_dir, exist_ok=True)
    img = Image.open(src).convert("RGBA")
    arr = np.array(img)
    alpha = arr[:, :, 3]
    mask = (alpha >= alpha_threshold).astype(np.uint8)
    H, W = mask.shape

    visited = np.zeros_like(mask, dtype=bool)
    boxes: list[tuple[int, int, int, int, int]] = []

    for sy in range(H):
        for sx in range(W):
            if not mask[sy, sx] or visited[sy, sx]:
                continue
            stack = [(sy, sx)]
            visited[sy, sx] = True
            x0 = x1 = sx
            y0 = y1 = sy
            cnt = 0
            while stack:
                cy, cx = stack.pop()
                cnt += 1
                if cx < x0:
                    x0 = cx
                if cx > x1:
                    x1 = cx
                if cy < y0:
                    y0 = cy
                if cy > y1:
                    y1 = cy
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < H and 0 <= nx < W and mask[ny, nx] and not visited[ny, nx]:
                        visited[ny, nx] = True
                        stack.append((ny, nx))
            if cnt >= min_pixels and (x1 - x0) >= min_size and (y1 - y0) >= min_size:
                boxes.append((x0, y0, x1, y1, cnt))

    # 按面积降序，便于人工挑大图标
    boxes.sort(key=lambda b: -b[4])

    print(f"Found {len(boxes)} components in {os.path.basename(src)} (alpha>={alpha_threshold}, min_pixels={min_pixels})")
    for idx, (x0, y0, x1, y1, cnt) in enumerate(boxes):
        # 多裁 1 像素 padding 以保留描边
        cx0 = max(0, x0 - 1)
        cy0 = max(0, y0 - 1)
        cx1 = min(W, x1 + 2)
        cy1 = min(H, y1 + 2)
        crop = img.crop((cx0, cy0, cx1, cy1))
        # 用更低 alpha 阈值的 bbox 裁透明边（保留描边）
        bbox = crop.getbbox()
        if bbox:
            crop = crop.crop(bbox)
        out = os.path.join(out_dir, f"{prefix}_{idx:03d}.png")
        crop.save(out)
        print(f"  {prefix}_{idx:03d}.png  ({x0},{y0})-({x1},{y1})  area={cnt}  size={crop.size[0]}x{crop.size[1]}")

    return len(boxes)


def split_grid(src: str, out_dir: str, prefix: str, cols: int, rows: int) -> int:
    """按等分网格切图。用于 chaptersmall 这种规整布局。"""
    os.makedirs(out_dir, exist_ok=True)
    img = Image.open(src).convert("RGBA")
    W, H = img.size
    cw, ch = W // cols, H // rows
    print(f"Grid split {os.path.basename(src)}: {cols}x{rows}, cell={cw}x{ch}")
    saved = 0
    for r in range(rows):
        for c in range(cols):
            crop = img.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
            bbox = crop.getbbox()
            if bbox is None:
                continue
            crop = crop.crop(bbox)
            idx = r * cols + c
            out = os.path.join(out_dir, f"{prefix}_{idx:03d}.png")
            crop.save(out)
            saved += 1
    print(f"Done. {saved} tiles saved to {out_dir}/")
    return saved


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)
    src = sys.argv[1]
    out_dir = sys.argv[2]
    prefix = sys.argv[3] if len(sys.argv) >= 4 else "icon"
    alpha = int(sys.argv[4]) if len(sys.argv) >= 5 else 128
    minpx = int(sys.argv[5]) if len(sys.argv) >= 6 else 200
    split_atlas(src, out_dir, prefix, alpha, minpx)
