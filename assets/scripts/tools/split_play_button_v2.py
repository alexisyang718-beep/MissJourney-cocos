#!/usr/bin/env python3
"""
v1.5.4 首页关卡按钮 - 拆图脚本（v2 修订）
输入：  /Users/allenzqwei/Desktop/Tile explorer/003aaf7e6a5b5af74fe74d046ee9206b.png
输出：  resources/art/ui/home/
        - btn_play_green_v2.png     绿胶囊本体（无文字、无标签）
        - tag_first_clear.png       右侧"$X2 首通"标签

修订点（vs v1）：
  1. 灰色棋盘格阈值放宽 + 邻域柔化，去黑边锯齿
  2. 胶囊上"关卡 41"白文字按白色检测抠掉再绿色 inpaint
  3. 标签 bbox 上下 padding 各 +20，避免截断"首通"挂牌底部
  4. 胶囊"标签缺口"用绿色填充而不是直接透明（保留胶囊完整外形）
"""

import os
import sys
from collections import deque
from typing import Optional, Tuple
import numpy as np
from PIL import Image, ImageFilter

SRC = "/Users/allenzqwei/Desktop/Tile explorer/003aaf7e6a5b5af74fe74d046ee9206b.png"
OUT_DIR = "/Users/allenzqwei/Desktop/Tile explorer/tile-explorer-cocos/assets/resources/art/ui/home"


def load_rgba(path: str) -> np.ndarray:
    return np.array(Image.open(path).convert("RGBA"))


def remove_checker_bg(rgba: np.ndarray) -> np.ndarray:
    """灰色棋盘格：浅灰 ~RGB(85,85,85)、深灰 ~RGB(60,60,60)。
    放宽：通道差<=18，亮度 [40, 130]。
    """
    r = rgba[..., 0].astype(np.int32)
    g = rgba[..., 1].astype(np.int32)
    b = rgba[..., 2].astype(np.int32)
    chroma = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    is_gray = chroma <= 18
    in_range = (r >= 35) & (r <= 130) & (g >= 35) & (g <= 130) & (b >= 35) & (b <= 130)
    bg_mask = is_gray & in_range
    out = rgba.copy()
    out[bg_mask] = [0, 0, 0, 0]
    return out


def keep_largest_component(rgba: np.ndarray) -> np.ndarray:
    """保留最大不透明连通分量（去孤立棋盘格残留）"""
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
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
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


def detect_orange_blue_tag(rgba: np.ndarray) -> Optional[Tuple[int, int, int, int]]:
    """找右侧"$X2 首通"橙+蓝 标签 bbox"""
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


def detect_white_text_mask(rgba: np.ndarray, capsule_bbox: Tuple[int, int, int, int]) -> np.ndarray:
    """检测"关卡 41"白色文字 + 深绿/黑色描边像素，仅在胶囊上半部 + 左 60% 范围。"""
    h, w = rgba.shape[:2]
    mask = np.zeros((h, w), dtype=bool)
    x0, y0, x1, y1 = capsule_bbox
    # 文字所在区域：胶囊整个高度 + x 在左侧到 60% 之间（避开右侧标签那块）
    sx1 = x0 + int((x1 - x0) * 0.65)
    sub = rgba[y0:y1, x0:sx1]
    r = sub[..., 0].astype(np.int32)
    g = sub[..., 1].astype(np.int32)
    b = sub[..., 2].astype(np.int32)
    a = sub[..., 3]

    # 1) 纯白文字本体
    white = (r > 215) & (g > 215) & (b > 195) & (a > 0)
    # 2) 文字描边：偏暗黄绿（R 100-200, G 130-220, B 30-150，且明显比胶囊主绿"暗"或"偏黄"）
    #    胶囊主绿 ~ (109, 196, 41)，描边比主绿更暗或更黄
    edge_dark = (a > 0) & (g > 100) & (g < 220) & (r > 80) & (r < 220) & (b < 130) & (
        # 跟主绿(109,196,41)的差异：偏暗（亮度低）或偏黄（R 接近 G）
        ((r.astype(np.int32) + g + b) < 350) | (np.abs(r - g) < 40)
    )
    # 3) 真正的黑色/深色描边
    very_dark = (r < 100) & (g < 130) & (b < 80) & (a > 0)

    sub_mask = white | very_dark
    mask[y0:y1, x0:sx1] = sub_mask
    return mask


def detect_text_glow_mask(rgba: np.ndarray, capsule_bbox: Tuple[int, int, int, int],
                          green: np.ndarray, exclude_right_frac: float = 0.65) -> np.ndarray:
    """文字外晕/描边检测：在胶囊文字区，凡"明显偏离主绿色"的非透明像素都视为残留，涂绿。
    通过与主绿的欧氏距离判定。
    """
    h, w = rgba.shape[:2]
    mask = np.zeros((h, w), dtype=bool)
    x0, y0, x1, y1 = capsule_bbox
    sx1 = x0 + int((x1 - x0) * exclude_right_frac)

    # 仅文字所在矩形（避开胶囊上下白色描边和左右弧形描边）
    margin_y = int((y1 - y0) * 0.12)
    margin_x = int((x1 - x0) * 0.05)
    rx0 = x0 + margin_x
    rx1 = sx1
    ry0 = y0 + margin_y
    ry1 = y1 - margin_y

    sub = rgba[ry0:ry1, rx0:rx1]
    a = sub[..., 3]
    rgb = sub[..., :3].astype(np.int32)
    diff = rgb - green[:3].astype(np.int32)
    dist = np.sqrt((diff ** 2).sum(axis=-1))
    # 距离主绿 > 60 就当残影涂绿
    sub_mask = (a > 0) & (dist > 60)
    mask[ry0:ry1, rx0:rx1] = sub_mask
    return mask


def get_capsule_main_green(rgba: np.ndarray, capsule_bbox: Tuple[int, int, int, int]) -> np.ndarray:
    """采样胶囊主绿色（取胶囊左半中部一片绿色像素的中值）"""
    x0, y0, x1, y1 = capsule_bbox
    cx0, cx1 = x0 + (x1 - x0) // 6, x0 + (x1 - x0) // 3
    cy0, cy1 = y0 + (y1 - y0) // 3, y0 + 2 * (y1 - y0) // 3
    sub = rgba[cy0:cy1, cx0:cx1]
    r, g, b, a = sub[..., 0], sub[..., 1], sub[..., 2], sub[..., 3]
    green_mask = (g > 150) & (r < 180) & (b < 120) & (a > 0)
    if green_mask.sum() < 10:
        return np.array([122, 200, 60, 255], dtype=np.uint8)
    rs = np.median(r[green_mask])
    gs = np.median(g[green_mask])
    bs = np.median(b[green_mask])
    return np.array([rs, gs, bs, 255], dtype=np.uint8)


def fill_with_green(rgba: np.ndarray, mask: np.ndarray, green: np.ndarray) -> np.ndarray:
    """把 mask 区域涂主绿色"""
    out = rgba.copy()
    out[mask] = green
    return out


def get_capsule_bbox(rgba: np.ndarray) -> Tuple[int, int, int, int]:
    """胶囊体 bbox = 全图非透明 bbox"""
    alpha = rgba[..., 3] > 0
    ys, xs = np.where(alpha)
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def alpha_polish(rgba: np.ndarray) -> np.ndarray:
    """边缘 alpha 柔化"""
    img = Image.fromarray(rgba)
    a = img.split()[3]
    a = a.filter(ImageFilter.GaussianBlur(radius=0.8))
    img.putalpha(a)
    return np.array(img)


def save(rgba: np.ndarray, name: str):
    os.makedirs(OUT_DIR, exist_ok=True)
    path = os.path.join(OUT_DIR, name)
    Image.fromarray(rgba).save(path, optimize=True)
    print(f"  -> {path}  ({rgba.shape[1]}x{rgba.shape[0]})")


def fill_tag_bbox_with_green(rgba: np.ndarray, tag_bbox: Tuple[int, int, int, int],
                             capsule_bbox: Tuple[int, int, int, int], green: np.ndarray) -> np.ndarray:
    """擦除标签区域。bbox 上下左右各外扩 12px 以包住挂绳/钉。
    胶囊垂直范围内的非绿像素涂绿；垂直范围外（标签上下溢出）抠透明。
    """
    out = rgba.copy()
    pad = 12
    tx0 = max(tag_bbox[0] - pad, 0)
    ty0 = max(tag_bbox[1] - pad, 0)
    tx1 = min(tag_bbox[2] + pad, rgba.shape[1])
    ty1 = min(tag_bbox[3] + pad, rgba.shape[0])
    cx0, cy0, cx1, cy1 = capsule_bbox

    # 胶囊垂直范围内：非绿涂绿
    x0, x1 = tx0, tx1
    y0, y1 = max(ty0, cy0), min(ty1, cy1)
    if x0 < x1 and y0 < y1:
        sub = out[y0:y1, x0:x1]
        a = sub[..., 3]
        r = sub[..., 0].astype(np.int32)
        g = sub[..., 1].astype(np.int32)
        b = sub[..., 2].astype(np.int32)
        is_green = (g > 140) & (r < 200) & (b < 130)
        is_visible = a > 0
        paint = is_visible & ~is_green
        sub[paint] = green
        out[y0:y1, x0:x1] = sub

    # 胶囊体外溢出：抠透明
    if ty0 < cy0:
        out[ty0:cy0, tx0:tx1] = [0, 0, 0, 0]
    if ty1 > cy1:
        out[cy1:ty1, tx0:tx1] = [0, 0, 0, 0]
    return out


def main():
    print(f"[load] {SRC}")
    rgba = load_rgba(SRC)
    print(f"  origin: {rgba.shape[1]}x{rgba.shape[0]}")

    print("[1] 抠透明（放宽阈值）")
    rgba = remove_checker_bg(rgba)

    print("[2] 保留最大连通分量")
    rgba = keep_largest_component(rgba)

    print("[3] 找标签 bbox + 胶囊 bbox")
    tag_bbox = detect_orange_blue_tag(rgba)
    if tag_bbox is None:
        print("  WARN: 没找到标签！")
        sys.exit(1)
    print(f"  tag bbox: {tag_bbox}")
    capsule_bbox = get_capsule_bbox(rgba)
    print(f"  capsule bbox: {capsule_bbox}")

    print("[4] 抠标签 -> tag_first_clear.png（外扩 padding=20）")
    h, w = rgba.shape[:2]
    pad = 20
    tx0 = max(tag_bbox[0] - pad, 0)
    ty0 = max(tag_bbox[1] - pad, 0)
    tx1 = min(tag_bbox[2] + pad, w)
    ty1 = min(tag_bbox[3] + pad, h)
    tag = rgba[ty0:ty1, tx0:tx1].copy()
    tag = alpha_polish(tag)
    tag = crop_to_content(tag, padding=2)
    save(tag, "tag_first_clear.png")

    print("[5] 胶囊：擦除标签区域 + 抠白色文字 + 抠文字描边残影 + 涂绿")
    green = get_capsule_main_green(rgba, capsule_bbox)
    print(f"  main green: {green[:3].tolist()}")
    capsule = fill_tag_bbox_with_green(rgba, tag_bbox, capsule_bbox, green)
    # 5.1 抠白色文字本体 + 黑色描边
    text_mask = detect_white_text_mask(capsule, capsule_bbox)
    print(f"  white-text pixels: {int(text_mask.sum())}")
    capsule = fill_with_green(capsule, text_mask, green)
    # 5.2 再扫一遍文字残影（与主绿距离 > 60 的全部涂绿）
    glow_mask = detect_text_glow_mask(capsule, capsule_bbox, green)
    print(f"  glow pixels: {int(glow_mask.sum())}")
    capsule = fill_with_green(capsule, glow_mask, green)
    # 5.3 alpha < 50 的边缘碎屑彻底清零
    a = capsule[..., 3]
    capsule[a < 50] = [0, 0, 0, 0]
    capsule = alpha_polish(capsule)
    capsule = crop_to_content(capsule, padding=4)
    save(capsule, "btn_play_green_v2.png")

    print("\n完成。")


if __name__ == "__main__":
    main()
