#!/usr/bin/env python3
"""
v1.5.4 首页关卡按钮 - 仅抠右侧"$X2 首通"标签
输入：  原图（1024x1024 灰棋盘格）
输出：  resources/art/ui/home/tag_first_clear.png

要点：
  - 仅按"非灰色"像素抠出标签
  - 左缘要把蹭进去的胶囊绿色去掉（按主体连通分量保留）
  - 结果干净无锯齿
"""

import os
import sys
from collections import deque
from typing import Optional, Tuple
import numpy as np
from PIL import Image, ImageFilter

SRC = "/Users/allenzqwei/Desktop/Tile explorer/003aaf7e6a5b5af74fe74d046ee9206b.png"
OUT_PATH = "/Users/allenzqwei/Desktop/Tile explorer/tile-explorer-cocos/assets/resources/art/ui/home/tag_first_clear.png"


def remove_checker_bg(rgba: np.ndarray) -> np.ndarray:
    r = rgba[..., 0].astype(np.int32)
    g = rgba[..., 1].astype(np.int32)
    b = rgba[..., 2].astype(np.int32)
    chroma = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    is_gray = chroma <= 22
    in_range = (r >= 30) & (r <= 135) & (g >= 30) & (g <= 135) & (b >= 30) & (b <= 135)
    bg_mask = is_gray & in_range
    out = rgba.copy()
    out[bg_mask] = [0, 0, 0, 0]
    return out


def remove_pure_green(rgba: np.ndarray) -> np.ndarray:
    """把胶囊主绿色像素抠透明，保留橙/蓝/白等标签像素"""
    r = rgba[..., 0].astype(np.int32)
    g = rgba[..., 1].astype(np.int32)
    b = rgba[..., 2].astype(np.int32)
    a = rgba[..., 3]
    is_capsule_green = (a > 0) & (g > 130) & (r < 200) & (b < 130) & (g - b > 50)
    out = rgba.copy()
    out[is_capsule_green] = [0, 0, 0, 0]
    return out


def keep_largest_component(rgba: np.ndarray) -> np.ndarray:
    h, w = rgba.shape[:2]
    alpha = (rgba[..., 3] > 0).astype(np.uint8)
    visited = np.zeros((h, w), dtype=bool)
    best_size = 0
    best_mask: Optional[list] = None
    for y in range(h):
        for x in range(w):
            if alpha[y, x] == 1 and not visited[y, x]:
                q = deque()
                q.append((y, x))
                visited[y, x] = True
                comp = []
                while q:
                    cy, cx = q.popleft()
                    comp.append((cy, cx))
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1),
                                   (-1, -1), (-1, 1), (1, -1), (1, 1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and alpha[ny, nx] == 1:
                            visited[ny, nx] = True
                            q.append((ny, nx))
                if len(comp) > best_size:
                    best_size = len(comp)
                    best_mask = comp
    if not best_mask:
        return rgba
    keep = np.zeros((h, w), dtype=bool)
    for cy, cx in best_mask:
        keep[cy, cx] = True
    out = rgba.copy()
    out[~keep] = [0, 0, 0, 0]
    return out


def crop_to_content(rgba: np.ndarray, padding: int = 4) -> np.ndarray:
    alpha = rgba[..., 3] > 0
    ys, xs = np.where(alpha)
    if len(ys) == 0:
        return rgba
    y0, y1 = max(int(ys.min()) - padding, 0), min(int(ys.max()) + padding + 1, rgba.shape[0])
    x0, x1 = max(int(xs.min()) - padding, 0), min(int(xs.max()) + padding + 1, rgba.shape[1])
    return rgba[y0:y1, x0:x1]


def detect_tag_bbox(rgba: np.ndarray) -> Optional[Tuple[int, int, int, int]]:
    r = rgba[..., 0].astype(np.int32)
    g = rgba[..., 1].astype(np.int32)
    b = rgba[..., 2].astype(np.int32)
    a = rgba[..., 3]
    orange = (r > 200) & (g > 80) & (g < 200) & (b < 100) & (a > 0)
    blue = (r < 110) & (g > 120) & (b > 170) & (a > 0)
    mask = orange | blue
    ys, xs = np.where(mask)
    if len(ys) == 0:
        return None
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def alpha_polish(rgba: np.ndarray) -> np.ndarray:
    img = Image.fromarray(rgba)
    a = img.split()[3]
    a = a.filter(ImageFilter.GaussianBlur(radius=0.6))
    img.putalpha(a)
    return np.array(img)


def main():
    rgba = np.array(Image.open(SRC).convert("RGBA"))
    print(f"[load] {rgba.shape[1]}x{rgba.shape[0]}")

    print("[1] 去棋盘格")
    rgba = remove_checker_bg(rgba)

    print("[2] 找标签 bbox + 外扩 padding=24")
    bbox = detect_tag_bbox(rgba)
    if bbox is None:
        sys.exit("没找到标签！")
    print(f"  bbox: {bbox}")
    pad = 24
    h, w = rgba.shape[:2]
    x0 = max(bbox[0] - pad, 0)
    y0 = max(bbox[1] - pad, 0)
    x1 = min(bbox[2] + pad, w)
    y1 = min(bbox[3] + pad, h)
    sub = rgba[y0:y1, x0:x1].copy()

    print("[3] 在子图里去掉胶囊主绿色（蹭进来的左缘）")
    sub = remove_pure_green(sub)

    print("[4] 保留最大连通分量（去散点）")
    sub = keep_largest_component(sub)

    print("[5] alpha 边缘柔化")
    sub = alpha_polish(sub)
    a = sub[..., 3]
    sub[a < 40] = [0, 0, 0, 0]

    print("[6] crop")
    sub = crop_to_content(sub, padding=2)

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    Image.fromarray(sub).save(OUT_PATH, optimize=True)
    print(f"  -> {OUT_PATH}  ({sub.shape[1]}x{sub.shape[0]})")


if __name__ == "__main__":
    main()
