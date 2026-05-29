"""
按 20关设计-part1.xlsx 生成 20 关 level JSON。

【关键映射】
- Excel 层 0 = 最表面 → 代码里 layer = (layers - 1)（数值最大者渲染在最上层）
- Excel 层 (layers-1) = 最底 → 代码里 layer = 0
- 上层只压下层 25%（半格错位）或 50%（全错位）—— 这里统一用项目现有 stagger=半格 = 25%

【棋盘形状】
- 正方形 5*5 / 6*6
- 6*6 去四角
- 6*7 去四角共 8 格（去四角 + 边缘 4 格）
- 爱心形 6 行 × 7 列（mask 上方挖出心形凹槽 + 下方收尖）
- 菱形 7 行 × 7 列（外圈四角全屏蔽）

【折叠规则】
- 原逻辑：上层 layer + 1 → 视觉上向右上偏 (tileSize/2, tileSize/2)
- 上层 tile 占住下层 tile 的右上 1/4 → 25% 遮挡
- 50% 遮挡 = 错半格 + 半格（两个上层 tile 联手压满 1/2）
"""
import csv
import hashlib
import json
import math
import random
import re
import uuid
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
XLSX_PATH = ROOT / '20关设计-part1.xlsx'
LEVELS_DIR = ROOT / 'assets' / 'resources' / 'config' / 'levels'
TILE_TYPES_PATH = ROOT / 'assets' / 'resources' / 'config' / 'game' / 'tile-types.json'
CHAPTERS_PATH = ROOT / 'assets' / 'resources' / 'config' / 'game' / 'chapters.json'

# ---------------------------------------------------------------- tile pool
with open(TILE_TYPES_PATH, 'r', encoding='utf-8') as f:
    ALL_TYPES = [t['id'] for t in json.load(f)]

# v7.4：视觉相似的 tile 组（同组内只允许选 1 个，避免玩家肉眼分不清）
# 例如 flower_orange / flower_yellow 都是橙黄色万寿菊，几乎一模一样
VISUALLY_SIMILAR_GROUPS = [
    {'flower_orange', 'flower_yellow'},   # 两种都是橙黄色万寿菊
]


def chapter_tile_pool(country: str, n_types: int) -> list:
    seed = sum(ord(c) for c in country) * 7 + 11
    rng = random.Random(seed)
    pool = ALL_TYPES[:]
    rng.shuffle(pool)
    # v7.4：保证 pool 前 n_types 不出现视觉相似冲突
    chosen = []
    used_groups = set()
    for t in pool:
        # 检查 t 是否属于已被使用的相似组
        in_group = None
        for i, group in enumerate(VISUALLY_SIMILAR_GROUPS):
            if t in group:
                in_group = i
                break
        if in_group is not None and in_group in used_groups:
            continue  # 该相似组已有代表，跳过
        chosen.append(t)
        if in_group is not None:
            used_groups.add(in_group)
        if len(chosen) >= n_types:
            break
    return chosen


# ---------------------------------------------------------------- 棋盘形状

def shape_mask(rows: int, cols: int, kind: str) -> set:
    """返回屏蔽格子集合 {(r,c)}。"""
    masked = set()
    if kind == 'square':
        return masked
    if kind == 'square_no_corner':
        return {(0, 0), (0, cols - 1), (rows - 1, 0), (rows - 1, cols - 1)}
    if kind == 'rect_no_corner_8':
        # 6×7：去四角 + 顶边/底边各去 2 个边缘
        return {
            (0, 0), (0, 1), (0, cols - 2), (0, cols - 1),
            (rows - 1, 0), (rows - 1, 1), (rows - 1, cols - 2), (rows - 1, cols - 1),
        }
    if kind == 'heart':
        # 爱心形：rows=6, cols=7 => 顶部中央留缺口形成心瓣
        # 实际我们用 7 行 × 7 列空间去布心形
        return _heart_mask(rows, cols)
    if kind == 'diamond':
        return _diamond_mask(rows, cols)
    if kind == 'butterfly':
        return _butterfly_mask(rows, cols)
    if kind == 'sun':            # 日字形（双框上下叠）
        return _sun_mask(rows, cols)
    if kind == 'flower':         # 花型（梅花五瓣）
        return _flower_mask(rows, cols)
    if kind == 'regular':        # 常规形（圆角矩形：去四角）
        return _regular_mask(rows, cols)
    return masked


def _heart_mask(rows: int, cols: int) -> set:
    """爱心形（v7 严格照参考图重做）：
    参考图: 顶部双瓣 + V凹中央 + 整体收尖到 1 格底
    
    设计 6×7（左右严格轴对称）：
      0: ·■■·■■·   ← 双心瓣（中央 1 格 V 凹）
      1: ■■■■■■■   ← 心瓣最宽
      2: ■■■■■■■   ← 中段
      3: ·■■■■■·   ← 收尖第 1 步
      4: ··■■■··   ← 收尖第 2 步
      5: ···■···   ← 心尖（1 格）
    可用格 = 5+7+7+5+3+1 = 28
    """
    if rows == 6 and cols == 7:
        grid = [
            "0110110",
            "1111111",
            "1111111",
            "0111110",
            "0011100",
            "0001000",
        ]
    elif rows == 7 and cols == 7:
        grid = [
            "0110110",
            "1111111",
            "1111111",
            "1111111",
            "0111110",
            "0011100",
            "0001000",
        ]
    else:
        # 通用降级
        masked = set()
        cx = (cols - 1) / 2
        for r in range(rows):
            for c in range(cols):
                if r < rows / 2:
                    rl = (r - rows * 0.3) ** 2 + (c - cols * 0.27) ** 2
                    rr = (r - rows * 0.3) ** 2 + (c - cols * 0.73) ** 2
                    if min(rl, rr) > (min(rows, cols) * 0.32) ** 2:
                        masked.add((r, c))
                else:
                    width = (rows - r) / (rows / 2) * cols / 2
                    if abs(c - cx) > width:
                        masked.add((r, c))
        return masked

    masked = set()
    for r, line in enumerate(grid):
        for c, ch in enumerate(line):
            if ch == '0':
                masked.add((r, c))
    return masked


def _diamond_mask(rows: int, cols: int) -> set:
    """菱形/钻石（v7 照图修正）：
    参考图: 上下对称的钻石，最宽中间 7 格，向上下各收 3 步到 1 格尖
    
    设计 7×7（左右严格轴对称）：
      0: ···■···   ← 上尖
      1: ··■■■··
      2: ·■■■■■·
      3: ■■■■■■■   ← 最宽（中央）
      4: ·■■■■■·
      5: ··■■■··
      6: ···■···   ← 下尖
    可用格 = 1+3+5+7+5+3+1 = 25
    """
    if rows == 7 and cols == 7:
        grid = [
            "0001000",
            "0011100",
            "0111110",
            "1111111",
            "0111110",
            "0011100",
            "0001000",
        ]
        masked = set()
        for r, line in enumerate(grid):
            for c, ch in enumerate(line):
                if ch == '0':
                    masked.add((r, c))
        return masked
    # 通用降级（曼哈顿距离）
    cy, cx = (rows - 1) / 2, (cols - 1) / 2
    radius = min(rows, cols) / 2 + 0.6
    masked = set()
    for r in range(rows):
        for c in range(cols):
            if abs(r - cy) + abs(c - cx) > radius:
                masked.add((r, c))
    return masked


def _butterfly_mask(rows: int, cols: int) -> set:
    """蝴蝶形/王冠形（v7 照图修正）：
    参考图实际是 W 形 / 王冠形：4 根上凸柱 + 中央稍低柱 + 中段凹下连通
    
    设计 7×7（左右严格轴对称）：
      0: ■·■·■·■   ← 王冠尖
      1: ■■■·■■■
      2: ■■■■■■■   ← 上半部相连
      3: ·■■■■■·   ← 腰
      4: ■■■■■■■
      5: ■■■■■■■   ← 下半部稳定
      6: ■·■·■·■   ← 下尖（对称）
    可用格 = 4+6+7+5+7+7+4 = 40
    """
    if rows == 7 and cols == 7:
        grid = [
            "1010101",
            "1110111",
            "1111111",
            "0111110",
            "1111111",
            "1110111",
            "1010101",
        ]
        masked = set()
        for r, line in enumerate(grid):
            for c, ch in enumerate(line):
                if ch == '0':
                    masked.add((r, c))
        return masked
    # 通用降级
    masked = set()
    cy = (rows - 1) / 2
    wing_r = min(rows, cols) / 3.2
    for r in range(rows):
        for c in range(cols):
            lc = cols * 0.27
            rc = cols * 0.73
            d_left = abs(r - cy) + abs(c - lc)
            d_right = abs(r - cy) + abs(c - rc)
            in_body = abs(c - (cols - 1) / 2) <= 0.5 and 1 <= r <= rows - 2
            if not in_body and min(d_left, d_right) > wing_r:
                masked.add((r, c))
    return masked


def _sun_mask(rows: int, cols: int) -> set:
    """日字形/工字形（v7 照图修正）：
    参考图实际是工字形/哑铃形：上下两个粗矩形 + 中间细颈连接
    
    设计 7×7（左右严格轴对称）：
      0: ■■■■■■■   ← 上盘
      1: ■■■■■■■
      2: ··■■■··   ← 颈部上
      3: ··■■■··   ← 颈部
      4: ··■■■··   ← 颈部下
      5: ■■■■■■■
      6: ■■■■■■■   ← 下盘
    可用格 = 7+7+3+3+3+7+7 = 37
    """
    if rows == 7 and cols == 7:
        grid = [
            "1111111",
            "1111111",
            "0011100",
            "0011100",
            "0011100",
            "1111111",
            "1111111",
        ]
        masked = set()
        for r, line in enumerate(grid):
            for c, ch in enumerate(line):
                if ch == '0':
                    masked.add((r, c))
        return masked
    # 通用降级：上下盘 + 中颈
    masked = set()
    mid_top = rows // 2 - 1
    mid_bot = rows // 2 + 1
    pad = cols // 3
    for r in range(rows):
        for c in range(cols):
            if mid_top <= r <= mid_bot:
                # 颈部：只留中央 pad 范围
                if c < pad or c >= cols - pad:
                    masked.add((r, c))
    return masked


def _flower_mask(rows: int, cols: int) -> set:
    """花型/方钻形（v7 照图修正）：
    参考图实际是 45° 方钻 / 八边形（不是花瓣！）：
    四角去掉，中央菱形扩展成八边形
    
    设计 7×7（左右严格轴对称）：
      0: ··■■■··   ← 顶 3
      1: ·■■■■■·
      2: ■■■■■■■   ← 中央 7
      3: ■■■■■■■
      4: ■■■■■■■
      5: ·■■■■■·
      6: ··■■■··   ← 底 3
    可用格 = 3+5+7+7+7+5+3 = 37（八边形）
    """
    if rows == 7 and cols == 7:
        grid = [
            "0011100",
            "0111110",
            "1111111",
            "1111111",
            "1111111",
            "0111110",
            "0011100",
        ]
        masked = set()
        for r, line in enumerate(grid):
            for c, ch in enumerate(line):
                if ch == '0':
                    masked.add((r, c))
        return masked
    # 通用降级：圆形
    masked = set()
    cy, cx = (rows - 1) / 2, (cols - 1) / 2
    radius = min(rows, cols) / 2 + 0.3
    for r in range(rows):
        for c in range(cols):
            if (r - cy) ** 2 + (c - cx) ** 2 > radius ** 2:
                masked.add((r, c))
    return masked


def _regular_mask(rows: int, cols: int) -> set:
    """常规形/不规则圆角块（v7 照图修正）：
    参考图实际是接近满铺 + 边缘有几个凹凸（不规则但仍轴对称）
    
    设计 7×7（左右严格轴对称）：
      0: ·■■■■■·   ← 顶部去左右角
      1: ■■■■■■■
      2: ■■■■■■■
      3: ■■■■■■■   ← 中央满铺
      4: ■■■■■■■
      5: ■■■■■■■
      6: ·■■■■■·   ← 底部去左右角
    可用格 = 5+7+7+7+7+7+5 = 45
    """
    if rows == 7 and cols == 7:
        return {
            (0, 0), (0, cols - 1),
            (rows - 1, 0), (rows - 1, cols - 1),
        }
    return {(0, 0), (0, cols - 1), (rows - 1, 0), (rows - 1, cols - 1)}


# ---------------------------------------------------------------- 形状解析

def parse_board_spec(text: str):
    """解析 Excel 棋盘描述文字，返回 (rows, cols, shape_kind)

    形状关键词识别 → 默认尺寸：
      正方形5*5             → (5, 5, 'square')
      正方形6*6 + 去掉四角   → (6, 6, 'square_no_corner')
      正方形6*6             → (6, 6, 'square')
      长方形6*7             → (6, 7, 'rect_no_corner_8')
      爱心形                → (6, 7, 'heart')      ※ 兼容历史
      菱形                 → (7, 7, 'diamond')
      蝴蝶形                → (7, 7, 'butterfly')
      日字形                → (7, 7, 'sun')
      花型                 → (7, 7, 'flower')
      常规形                → (7, 7, 'regular')   ※ 圆角矩形（去四角）
    """
    if '正方形' in text and '5*5' in text:
        return (5, 5, 'square')
    if '正方形' in text and '6*6' in text and '去掉' in text:
        return (6, 6, 'square_no_corner')
    if '正方形' in text and '6*6' in text:
        return (6, 6, 'square')
    if '长方形' in text and ('6*7' in text or '6×7' in text):
        return (6, 7, 'rect_no_corner_8')
    if '爱心' in text:
        return (6, 7, 'heart')   # 6×7 心形（顶部双瓣 → 心尖）
    if '菱形' in text:
        return (7, 7, 'diamond')
    if '蝴蝶' in text:
        return (7, 7, 'butterfly')
    if '日字' in text:
        return (7, 7, 'sun')
    if '花型' in text or '花形' in text:
        return (7, 7, 'flower')
    if '常规' in text:
        return (7, 7, 'regular')
    raise ValueError(f'未识别的棋盘描述：{text}')


# ---------------------------------------------------------------- 解析数字单元格

def parse_count(s):
    """从 '叼走2个' / '遮挡3个' / '锁死最右1个' / '1个' 之类的文字提取数字。NaN 返回 0"""
    if pd.isna(s):
        return 0
    m = re.search(r'(\d+)', str(s))
    return int(m.group(1)) if m else 0


# ---------------------------------------------------------------- 国家 → 章节 / bg

# v7.6：每关精细背景图（基于 main 引入的章节资源）
#   - 阿根廷 5 张 argentina_01~05 完美对应关 4-8（5 关 5 图）
#   - 法国 3 关：每关分配一张 france_*.png，通用兜底 levelbg_france
#   - 瑞典/美国资源较少：循环 + 主题图（圣诞/印度/巴西/集市/中国新年）
LEVEL_BG = {
    # 法国 (关 1-3) ─ 凡尔赛宫 / 普罗旺斯薰衣草 / 埃菲尔铁塔
    1:  'art/bg/levelbg_france',           # 普罗旺斯薰衣草 → 通用法国大图（薰衣草 + 城堡）
    2:  'art/bg/levelbg_france_04',        # 埃菲尔铁塔 → france_04（按 main 命名习惯）
    3:  'art/bg/levelbg_france_50',        # 凡尔赛宫 → france_50（宫殿风）
    # 阿根廷 (关 4-8) ─ 5 张关卡专属图 1:1 对应 ⭐
    4:  'art/bg/levelbg_argentina_01',     # 伊瓜苏瀑布
    5:  'art/bg/levelbg_argentina_02',     # 佩里托莫雷诺冰川
    6:  'art/bg/levelbg_argentina_03',     # 洛斯冰川国家公园
    7:  'art/bg/levelbg_argentina_04',     # 塔兰帕雅国家公园
    8:  'art/bg/levelbg_argentina_05',     # 蒙特莱昂国家公园
    # 瑞典 (关 9-14) ─ 2 张专属 + 通用循环
    9:  'art/bg/levelbg_sweden_01',
    10: 'art/bg/levelbg_sweden_02',
    11: 'art/bg/levelbg_sweden',           # 通用瑞典 jpg
    12: 'art/bg/levelbg_sweden_01',
    13: 'art/bg/levelbg_sweden_02',
    14: 'art/bg/levelbg_sweden',
    # 美国 (关 15-20) ─ 没有 usa 专属图，复用 main 引入的"世界主题"图
    15: 'art/bg/levelbg_brazil',           # 巴西足球（暖色调）
    16: 'art/bg/levelbg_india',            # 印度排灯节
    17: 'art/bg/levelbg_china_ny',         # 中国新年
    18: 'art/bg/levelbg_christmas',        # 圣诞节
    19: 'art/bg/levelbg_bazaar',           # 中东大集市
    20: 'art/bg/levelbg_brazil',           # 兜底
}

# 国家 → 通用兜底背景（兼容旧逻辑）
COUNTRY_BG = {
    '法国': 'art/bg/levelbg_france',
    '阿根廷': 'art/bg/levelbg_argentina',
    '瑞典': 'art/bg/levelbg_sweden',
    '美国': 'art/bg/levelbg_brazil',  # 美国没有专属，用巴西兜底
}
COUNTRY_CHAPTER = {
    '法国': ('france', '法国', '欧洲风情'),
    '阿根廷': ('argentina', '阿根廷', '南美探索'),
    '瑞典': ('sweden', '瑞典', '北欧之光'),
    '美国': ('usa', '美国', '北美风采'),
}


# ---------------------------------------------------------------- 主算法：层位摆放

def place_tiles_by_layer(available: list, per_layer_count: dict, total_layers: int,
                          rng: random.Random) -> list:
    """
    按 Excel 层数语义分配位置：
    - Excel layer 0 = 最表面 → 代码 layer = total_layers - 1（最上层）
    - Excel layer i → 代码 layer = total_layers - 1 - i
    - 每层从 available 中选 per_layer_count[i] 个格子（同层内不能重复格子）
    - 上层位置应该是下层的子集（保证消除完上层就能露出下层）

    返回：[(row, col, code_layer), ...]
    """
    placements = []
    cells = len(available)

    # 先决定每层用哪些格子
    # 策略：从底层开始，越底层格子越多；上层从下层格子集中抽取（且向中心倾斜）
    # 下层 layer (Excel layers-1) = 最底铺最多
    # 实际从 Excel 索引 0..(layers-1) 倒序处理（先放最底层，再往上）

    # 先求中心，用于上层向中心收拢
    cx = sum(c for _, c in available) / cells
    cy = sum(r for r, _ in available) / cells

    by_center = sorted(available, key=lambda rc: ((rc[0] - cy) ** 2 + (rc[1] - cx) ** 2))
    last_layer_cells = None  # 上一层（更底层的代码 layer）使用的格子集

    # 处理顺序：Excel layer 由大到小（底→上）
    # → 代码 layer 由小到大（0→layers-1）
    for excel_layer in range(total_layers - 1, -1, -1):
        code_layer = total_layers - 1 - excel_layer
        n = per_layer_count.get(excel_layer, 0)
        if n == 0:
            last_layer_cells = []
            continue

        if excel_layer == total_layers - 1:
            # 最底层：从全部 available 中随机选 n 个，但优先散布
            candidates = available[:]
            rng.shuffle(candidates)
            chosen = candidates[:n]
        else:
            # 上层：从下层格子中向中心收拢（保证 cover 关系合理）
            # 但允许扩散——为视觉多样，70% 取下层格子，30% 取相邻格子
            base = last_layer_cells or available
            base_sorted = sorted(base, key=lambda rc: ((rc[0] - cy) ** 2 + (rc[1] - cx) ** 2))
            chosen = base_sorted[:n] if n <= len(base_sorted) else base_sorted[:]
            # 不够则补
            if len(chosen) < n:
                rest = [rc for rc in available if rc not in set(chosen)]
                rng.shuffle(rest)
                chosen += rest[: n - len(chosen)]

        for r, c in chosen:
            placements.append((r, c, code_layer))
        last_layer_cells = chosen

    return placements


# ---------------------------------------------------------------- 牌类型分配

def assign_types(total: int, n_types: int, pool: list, rng: random.Random) -> list:
    """生成长度=total 的 type 序列，每种数量是 3 的倍数，total % 3 == 0"""
    assert total % 3 == 0
    n_groups = total // 3
    base = n_groups // n_types
    extra = n_groups - base * n_types
    counts = [base] * n_types
    extra_idx = list(range(n_types))
    rng.shuffle(extra_idx)
    for i in range(extra):
        counts[extra_idx[i]] += 1
    seq = []
    for i, cnt in enumerate(counts):
        seq.extend([pool[i]] * (cnt * 3))
    rng.shuffle(seq)
    return seq


# ---------------------------------------------------------------- 前 3 步保证可消除

def ensure_first_match_solvable(tiles: list, rng: random.Random) -> list:
    """
    保证开局至少有 1 组（3 张同色）可立即点击消除。
    实现：找到 layer 最高（顶层）的若干 tile，挑 3 张改成同一种 type。
    tiles 已经是 (row, col, layer, type) 形式。
    """
    if len(tiles) < 3:
        return tiles
    # 找 layer 最高 = code layer 最大值的所有 tile
    max_layer = max(t[2] for t in tiles)
    top = [i for i, t in enumerate(tiles) if t[2] == max_layer]
    if len(top) < 3:
        # 加入次顶层
        next_layer = max_layer - 1
        top += [i for i, t in enumerate(tiles) if t[2] == next_layer]
    if len(top) < 3:
        return tiles
    rng.shuffle(top)
    chosen_idx = top[:3]
    # 挑选一个常见 type（统计频次最高者），把这 3 张改成它
    from collections import Counter
    cnt = Counter(t[3] for t in tiles)
    target_type = cnt.most_common(1)[0][0]
    # 改 type，但要先把它们原有 type 数量调整使之仍然 % 3 == 0
    # 简单做法：将 3 张同时改成 target_type，并从其他位置中各挑一张原 target_type 的牌改成它们之前的 type
    old_types = [tiles[i][3] for i in chosen_idx]
    # 找 3 个非 chosen 且 type==target 的位置
    swap_pool = [i for i, t in enumerate(tiles)
                 if i not in chosen_idx and t[3] == target_type]
    rng.shuffle(swap_pool)
    if len(swap_pool) >= 3:
        for k in range(3):
            tiles[swap_pool[k]] = (*tiles[swap_pool[k]][:3], old_types[k])
        for i in chosen_idx:
            tiles[i] = (*tiles[i][:3], target_type)
    return tiles


# ---------------------------------------------------------------- 单关生成

def gen_level(row: dict, idx: int) -> dict:
    level_id = int(row['lvl'])
    rng = random.Random(level_id * 1009 + 17)

    # 棋盘
    board_text = str(row['board'])
    rows, cols, kind = parse_board_spec(board_text)
    masked = shape_mask(rows, cols, kind)
    available = [(r, c) for r in range(rows) for c in range(cols) if (r, c) not in masked]

    # 牌
    total = int(row['total'])
    n_types = int(row['types'])
    layers = int(row['layers'])
    per_layer = {i: int(row[f'l{i}']) for i in range(4)}

    # 玩法机制
    crow = parse_count(row['crow'])
    cover = parse_count(row['cover'])
    # v7.11：取消「难度3-范围遮挡」（小猪），所有关卡均不再生成 piggies
    #        Excel 的 piggy 列保留以便日后回溯，但生成器忽略它。
    piggy = 0
    lock = parse_count(row['lock'])
    golden = parse_count(row['golden'])

    # v6.2: 小猪位于「第 1 层 - 第 2 层」之间。
    #   - 第 1 层 = Excel l0 = 最顶 = 代码 layer (layers-1)
    #   - 第 2 层 = Excel l1 = 代码 layer (layers-2)
    # 含义：小猪占据第 2 层（代码 layer = layers-2）的某 2×2 区域；
    #        第 1 层（代码 layer = layers-1）必须有 ≥ 2 张 tile 落在 quad 内压着小猪。
    piggies_data = []
    piggy_quads = set()
    if piggy > 0:
        piggies_data = generate_piggies_v2(piggy, rows, cols, masked, rng)
        # 设置 coverLayer = 代码 layer (layers-2)，运行时 BoardManager 用它定位
        for pg in piggies_data:
            pg['coverLayer'] = max(0, layers - 2)
            r, c = pg['row'], pg['col']
            piggy_quads |= {(r, c), (r, c + 1), (r + 1, c), (r + 1, c + 1)}

    # 哪些代码 layer 不允许放 tile 在 piggy_quads 上？答案：layers-2（小猪占着）
    piggy_blocked_layer = max(0, layers - 2) if piggy > 0 else None

    pool = chapter_tile_pool(str(row['country']), n_types)
    type_seq = assign_types(total, n_types, pool, rng)

    placements = place_tiles_by_layer_v2(
        available, piggy_quads, piggy_blocked_layer, per_layer, layers, rng,
        piggies_data=piggies_data,
    )
    assert len(placements) == total, \
        f'L{level_id}: placements={len(placements)} expected total={total}'

    tiles_data = [(r, c, l, t) for (r, c, l), t in zip(placements, type_seq)]
    tiles_data = ensure_first_match_solvable(tiles_data, rng)

    pad = str(level_id).zfill(3)
    tiles = []
    for i, (r, c, l, t) in enumerate(tiles_data, start=1):
        tiles.append({
            'id': f'L{pad}_T{i:03d}',
            'type': t,
            'row': r,
            'col': c,
            'layer': l,
        })

    # 国家 → 章节 / 背景
    country = str(row['country'])
    chapter_id = COUNTRY_CHAPTER.get(country, ('unknown', country, country))[0]
    # v7.6：优先用按关 ID 的精细背景，兜底用国家通用 bg
    background = LEVEL_BG.get(level_id, COUNTRY_BG.get(country, 'art/bg/levelbg_france'))

    mechanics = {}
    if crow > 0:
        mechanics['crowSnatchCount'] = crow
    if cover > 0:
        mechanics['coverTileCount'] = cover
    if piggy > 0:
        mechanics['piggies'] = piggies_data
    if lock > 0:
        mechanics['slotLockRight'] = lock
    if golden > 0:
        mechanics['goldenTileCount'] = golden

    slot_capacity = int(row['slot'])

    level = {
        'id': level_id,
        'name': f'第{level_id}关 · {country}',
        'difficulty': min(5, max(1, math.ceil(level_id / 4))),
        'chapterId': chapter_id,
        'rows': rows,
        'cols': cols,
        'layers': layers,
        'background': background,
        'tileBase': 'art/tile_base/base_white' if level_id <= 5 else (
            'art/tile_base/base_marble' if level_id <= 12 else 'art/tile_base/base_fluff'),
        'slotCapacity': slot_capacity,
        'masked': sorted([list(m) for m in masked]),
        'allowedBoosters': ['hint', 'shuffle', 'undo'],
        'boosters': {
            'unlocked': ['hint', 'shuffle', 'undo'],
            'grantTo': {'hint': 2, 'shuffle': 1, 'undo': 2},
        },
        'goal': {'type': 'clearAll'},
        'tiles': tiles,
    }
    if mechanics:
        level['mechanics'] = mechanics

    return level


def generate_piggies(count: int, rows: int, cols: int, masked: set,
                      rng: random.Random) -> list:
    """旧版：在棋盘上随机放 2×2 小猪。保留兼容。"""
    return generate_piggies_v2(count, rows, cols, masked, rng)


def generate_piggies_v2(count: int, rows: int, cols: int, masked: set,
                         rng: random.Random) -> list:
    """v6.1: 在棋盘上放 count 个 2×2 小猪（避开 masked 格、避开棋盘边缘）。
    优先轴对称放置：靠近棋盘中线两侧。
    """
    valid_anchors = []
    cx = (cols - 1) / 2
    for r in range(rows - 1):
        for c in range(cols - 1):
            quad = {(r, c), (r, c + 1), (r + 1, c), (r + 1, c + 1)}
            if quad & masked:
                continue
            valid_anchors.append((r, c))
    # 排序：以中线对称偏好（distance to center 小者优先）
    valid_anchors.sort(key=lambda rc: (
        abs((rc[1] + 0.5) - cx),  # 离中线越近越好
        rc[0],  # 上面优先
    ))
    # 取前若干，再用 rng 微抖动
    head = valid_anchors[:max(count * 4, 8)]
    rng.shuffle(head)
    chosen = []
    used = set()
    for r, c in head:
        quad = {(r, c), (r, c + 1), (r + 1, c), (r + 1, c + 1)}
        if quad & used:
            continue
        chosen.append({'id': f'piggy_{len(chosen) + 1}', 'row': r, 'col': c, 'coverLayer': 0})
        used |= quad
        if len(chosen) >= count:
            break
    return chosen


def place_tiles_by_layer(available, per_layer_count, total_layers, rng):
    """旧 API 入口（无小猪）"""
    return place_tiles_by_layer_v2(
        available, set(), None, per_layer_count, total_layers, rng,
    )


def place_tiles_by_layer_with_piggy(available, layer0_available, piggy_quads,
                                      per_layer_count, total_layers, rng):
    """旧 API 入口（小猪在 layer 0）：保持兼容；新版调用方应用 v2"""
    blocked_layer = 0 if piggy_quads else None
    return place_tiles_by_layer_v2(
        available, piggy_quads, blocked_layer, per_layer_count, total_layers, rng,
    )


def place_tiles_by_layer_v2(available, piggy_quads, piggy_blocked_layer,
                             per_layer_count, total_layers, rng,
                             piggies_data=None):
    """
    v6.3 layer 摆放策略：
    - 代码 layer 0..(total_layers-1)：从 0（最底）到 (layers-1)（最顶）
    - per_layer_count 是 Excel 索引（0=最表面/数量少, layers-1=最底/铺满）
    - Excel layer i ↔ 代码 layer = total_layers - 1 - i

    小猪规则（v6.3）：
    - 占据 piggy_blocked_layer 的 piggy_quads 上的 4 格（不放 tile）
    - 上一层（piggy_blocked_layer + 1）每只小猪上压 4 张 tile，**完全重叠**在小猪
      正中心：row = piggy.row + 0.5, col = piggy.col + 0.5（小数坐标）
      这 4 张 tile 视觉重叠（位置完全相同），玩家逐张点掉后小猪自动移除。
    """
    placements = []
    cells = len(available)
    if cells == 0:
        return placements

    cx_avg = sum(c for _, c in available) / cells
    cy_avg = sum(r for r, _ in available) / cells

    code_layer_count = {}
    for excel_layer in range(total_layers):
        code_layer = total_layers - 1 - excel_layer
        code_layer_count[code_layer] = per_layer_count.get(excel_layer, 0)

    # spillover：piggy_blocked_layer 的可用格子不够则溢出到上一层
    if piggy_blocked_layer is not None and piggy_quads:
        avail_for_blocked = cells - len(piggy_quads & set(available))
        target_at_blocked = code_layer_count.get(piggy_blocked_layer, 0)
        overflow = max(0, target_at_blocked - avail_for_blocked)
        if overflow > 0:
            code_layer_count[piggy_blocked_layer] = avail_for_blocked
            next_layer = piggy_blocked_layer + 1
            if next_layer < total_layers:
                code_layer_count[next_layer] = code_layer_count.get(next_layer, 0) + overflow

    # v6.3 通用 spillover：任何 layer 的目标数 > available 也要往上溢出
    # （比如关 6 心形 cells=28，但 Excel layer 1 = 32 张）
    for code_layer in range(total_layers):
        target = code_layer_count.get(code_layer, 0)
        max_capacity = cells
        # 小猪占据层容量更小
        if piggy_blocked_layer == code_layer and piggy_quads:
            max_capacity -= len(piggy_quads & set(available))
        if target > max_capacity:
            overflow = target - max_capacity
            code_layer_count[code_layer] = max_capacity
            next_layer = code_layer + 1
            if next_layer < total_layers:
                code_layer_count[next_layer] = code_layer_count.get(next_layer, 0) + overflow

    # v7.12：金字塔化—— 强制 code_layer_count 单调递减（底大顶小）
    #   Excel 设计数字 l0..l3 物理意义"每层 tile 数"，但 Excel 经常给出
    #   底层 < 中层（如 L11: 底10, 中32, 顶8），导致中层 tile 上方无下层支撑 → 悬空。
    #   解决：保持各层数字总和不变，但**把数字降序重排**，让底层永远 ≥ 上层。
    #   语义变化：Excel 原 [底, 中下, 中上, 顶] → 排序后变成 [max, ..., min]。
    #   保留总 tile 数 = total，保留每层"具体数字"（只是分层归属换了）。
    counts_pyramid = sorted(
        [code_layer_count.get(i, 0) for i in range(total_layers)],
        reverse=True,  # 大→小：code_layer 0(底) 拿最大数字
    )
    for code_layer in range(total_layers):
        code_layer_count[code_layer] = counts_pyramid[code_layer]

    layer_cells = {}

    for code_layer in range(total_layers):
        n = code_layer_count.get(code_layer, 0)
        if n == 0:
            layer_cells[code_layer] = []
            continue

        # ---- v6.3 关键：压小猪层 = 4 张 tile 完全重叠到小猪正中心 ----
        # v7.10：改为 4 张分散到 piggy 2×2 quad 的 4 个整数格
        #   旧版：4 张全 (piggy.row+0.5, piggy.col+0.5) 重叠 → 视觉堆叠（用户截图问题）
        #   新版：4 张分别放在 (r,c)(r,c+1)(r+1,c)(r+1,c+1)，正好覆盖小猪 2×2 区域
        if (piggy_blocked_layer is not None
                and code_layer == piggy_blocked_layer + 1
                and piggies_data):
            chosen_special = []  # (row, col)
            for piggy in piggies_data:
                pr, pc = piggy['row'], piggy['col']
                # 4 张 tile 分散到 2×2 quad 的 4 个整数格
                for dr, dc in ((0, 0), (0, 1), (1, 0), (1, 1)):
                    chosen_special.append((pr + dr, pc + dc))
            # 总数应该 = piggies * 4，余下名额从普通格子取
            remaining = n - len(chosen_special)
            if remaining > 0:
                # v7.10：当压小猪层同时是最表面层时，余下名额改为「全 available 中央紧凑取」
                #         排除 piggy_quads（4 个 quad 格已被 chosen_special 占用，避免重复 stack）
                is_also_top = (code_layer == total_layers - 1)
                already_used = set(chosen_special)
                if is_also_top:
                    base_pool = [rc for rc in available if rc not in already_used]
                    base_pool.sort(key=lambda rc: (
                        abs(rc[1] - cx_avg) + abs(rc[0] - cy_avg),
                    ))
                else:
                    # 候选：上一层用过的格子（向中心收拢）
                    below = layer_cells.get(code_layer - 1, [])
                    base_pool = [rc for rc in below if rc not in already_used]
                    base_pool.sort(key=lambda rc: (
                        abs(rc[1] - cx_avg) + abs(rc[0] - cy_avg) * 0.5,
                    ))
                used = set(already_used)
                for rc in base_pool:
                    if remaining <= 0:
                        break
                    if rc in used:
                        continue
                    chosen_special.append(rc)
                    used.add(rc)
                    remaining -= 1
                if remaining > 0:
                    rest = [rc for rc in available if rc not in used]
                    rng.shuffle(rest)
                    for rc in rest[:remaining]:
                        chosen_special.append(rc)

            for r, c in chosen_special[:n]:
                placements.append((r, c, code_layer))
            layer_cells[code_layer] = chosen_special[:n]
            continue

        # 普通 layer 处理
        # v7.12：保证「上层 cells ⊆ 下层 cells」，杜绝悬空 tile。
        #   旧逻辑 v7.4：最表面层和 code_layer 0 都直接从 available 取，
        #     当 target[0] (Excel l3, 最底)  <  target[layers-1] (Excel l0, 最顶) 时，
        #     上层位置可能落在下层未占用的格子 → tile 视觉悬空。
        #   新逻辑：先推算每层「最少占位 cells 数」needed[i] = max(target[i:])，
        #     这样自动保证「上层 cells ⊆ 下层 cells」(即每个上层格必有下层支撑)。
        #     - 数量上仍按原 target 放 tile（设计意图保留）
        #     - 占位上扩展到 needed，但只在该层 layer_cells 标记 "支撑可用"（不真放 tile）
        #   注：layer_cells[code_layer] 现在表示「该层及以下的 cells 集合」（即"楼层地基"）
        is_top_layer = (code_layer == total_layers - 1)
        if code_layer == 0:
            # 最底层：作为整栋楼的地基，cells 数 = max(所有层 target)
            # 这样上方任何一层都不会落到地基外
            max_target = max(code_layer_count.get(L, 0) for L in range(total_layers))
            base_pool = available[:]
            target_cells = max_target
        else:
            # 上层：从下层 cells 中取（保证 ⊆ 关系）
            below = layer_cells.get(code_layer - 1, [])
            base_pool = list({rc for rc in below if isinstance(rc[0], int)} | piggy_quads)
            if not base_pool:
                base_pool = available[:]
            # 该层 cells 数 = max(本层及以上所有 target)，保证更上层也 ⊆ 本层
            target_cells = max(code_layer_count.get(L, 0) for L in range(code_layer, total_layers))

        if piggy_blocked_layer == code_layer and piggy_quads:
            base_pool = [rc for rc in base_pool if rc not in piggy_quads]

        # v7.4 排序策略分两类：
        #   - 最表面层（code_layer = total_layers - 1）：按距棋盘几何中心 紧凑排序
        #     让玩家最先看到的那层 tile 集中在中央，可点性更强
        #   - 其他中间/底层：按"形状保持式排序"——优先选 mask 边缘格子，撑起整体轮廓
        available_set = set(available)
        if is_top_layer:
            # 表面层：曼哈顿距离最小者优先（紧凑围中心）
            base_pool.sort(key=lambda rc: (
                abs(rc[1] - cx_avg) + abs(rc[0] - cy_avg),
            ))
        else:
            # 中间/底层：形状保持式（边缘格优先），排序规则（升序，越前越优先）：
            #   1) 是否是 mask 边缘格子（边缘=0 优先, 内部=1）
            #   2) 离棋盘几何中心的距离（次要：内部时向中心收拢）
            def _shape_score(rc):
                r, c = rc
                is_edge = 0
                for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nr, nc = r + dr, c + dc
                    if (nr, nc) not in available_set:
                        is_edge = 1
                        break
                return (
                    -is_edge,  # 边缘格优先（值越小越前）
                    abs(c - cx_avg) + abs(r - cy_avg) * 0.5,
                )
            base_pool.sort(key=_shape_score)

        # v7.12：先选 target_cells 个 "支撑用" cells（保证 ⊆ 关系），
        #         再从中取 n 个放 tile（按对称性靠中心优先）
        chosen_cells = []
        for rc in base_pool:
            if len(chosen_cells) >= target_cells:
                break
            if rc in chosen_cells:
                continue
            chosen_cells.append(rc)

        # 如果 base_pool 不够 target_cells，从 available 兜底
        if len(chosen_cells) < target_cells:
            chosen_set = set(chosen_cells)
            rest = [rc for rc in available if rc not in chosen_set]
            if piggy_blocked_layer == code_layer and piggy_quads:
                rest = [rc for rc in rest if rc not in piggy_quads]
            # 兜底也按"形状保持 + 中心收拢"排序（与上方 base_pool 排序一致）
            if is_top_layer:
                rest.sort(key=lambda rc: (
                    abs(rc[1] - cx_avg) + abs(rc[0] - cy_avg),
                ))
            else:
                def _shape_score_rest(rc):
                    r, c = rc
                    is_edge = 0
                    for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        nr, nc = r + dr, c + dc
                        if (nr, nc) not in available_set:
                            is_edge = 1
                            break
                    return (-is_edge, abs(c - cx_avg) + abs(r - cy_avg) * 0.5)
                rest.sort(key=_shape_score_rest)
            for rc in rest:
                if len(chosen_cells) >= target_cells:
                    break
                chosen_cells.append(rc)

        chosen_cells = chosen_cells[:target_cells]
        # 该层「楼层 cells 集合」记录下来（用于上层 ⊆ 检查）
        layer_cells[code_layer] = chosen_cells

        # 从 chosen_cells 中取 n 个放 tile（靠中心优先，保证对称美观）
        tiles_pool = sorted(chosen_cells, key=lambda rc: (
            abs(rc[1] - cx_avg) + abs(rc[0] - cy_avg),
        ))
        chosen = tiles_pool[:n]
        for r, c in chosen:
            placements.append((r, c, code_layer))

    return placements


def group_piggy_quads(piggy_quads_flat: set):
    """把扁平的 piggy_quads 集合按连通的 2×2 分组。
    简化做法：以左上角 (r, c) 为锚，每个锚生成 4 格组。
    传入的 piggy_quads_flat 来自 generate_piggies 的 quad 并集，无法直接还原锚点 →
    我们重新扫描：找所有 (r, c) 满足 (r,c)、(r,c+1)、(r+1,c)、(r+1,c+1) 都在集合里的"。
    """
    groups = []
    seen = set()
    for r, c in sorted(piggy_quads_flat):
        if (r, c) in seen:
            continue
        quad = {(r, c), (r, c + 1), (r + 1, c), (r + 1, c + 1)}
        if quad <= piggy_quads_flat and not (quad & seen):
            groups.append(quad)
            seen |= quad
    return groups



# ---------------------------------------------------------------- meta

def make_meta_uuid(level_id: int) -> str:
    h = hashlib.md5(f'tile-explorer-part1-level-{level_id}'.encode()).digest()
    return str(uuid.UUID(bytes=h, version=4))


def write_meta(json_path: Path, level_id: int):
    meta_path = json_path.with_suffix('.json.meta')
    if meta_path.exists():
        return
    meta = {
        'ver': '2.0.1',
        'importer': 'json',
        'imported': True,
        'uuid': make_meta_uuid(level_id),
        'files': ['.json'],
        'subMetas': {},
        'userData': {},
    }
    with open(meta_path, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(meta, f, indent=2, ensure_ascii=False)
        f.write('\n')


# ---------------------------------------------------------------- chapters.json

def write_chapters_json():
    # v7.6：按 main 版字段结构（id 用国名英文 + flagEmoji + mapThumbnail）
    chapters = [
        {
            'id': 'france', 'name': '法国', 'landmarkName': '埃菲尔铁塔',
            'description': '巴黎，浪漫之都的薰衣草与铁塔黄昏。',
            'backgroundImage': 'art/bg/levelbg_france',
            'mapThumbnail': 'art/bg/levelbg_france',
            'flagEmoji': '🇫🇷',
            'levelRange': [1, 3], 'unlockAfterLevel': None, 'order': 1,
        },
        {
            'id': 'argentina', 'name': '阿根廷', 'landmarkName': '巴塔哥尼亚',
            'description': '南美草原与冰川的交响。',
            'backgroundImage': 'art/bg/levelbg_argentina',
            'mapThumbnail': 'art/bg/levelbg_argentina',
            'flagEmoji': '🇦🇷',
            'levelRange': [4, 8], 'unlockAfterLevel': 3, 'order': 2,
        },
        {
            'id': 'sweden', 'name': '瑞典', 'landmarkName': '斯德哥尔摩',
            'description': '北欧极光与中世纪城堡。',
            'backgroundImage': 'art/bg/levelbg_sweden',
            'mapThumbnail': 'art/bg/levelbg_sweden',
            'flagEmoji': '🇸🇪',
            'levelRange': [9, 14], 'unlockAfterLevel': 8, 'order': 3,
        },
        {
            'id': 'usa', 'name': '美国', 'landmarkName': '自由女神像',
            'description': '北美都会与自然奇景的对话。',
            'backgroundImage': 'art/bg/levelbg_usa',
            'mapThumbnail': 'art/bg/levelbg_usa',
            'flagEmoji': '🇺🇸',
            'levelRange': [15, 20], 'unlockAfterLevel': 14, 'order': 4,
        },
    ]
    if CHAPTERS_PATH.exists():
        bak = CHAPTERS_PATH.with_suffix('.json.bak')
        if not bak.exists():
            bak.write_text(CHAPTERS_PATH.read_text(encoding='utf-8'), encoding='utf-8')
    with open(CHAPTERS_PATH, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(chapters, f, indent=2, ensure_ascii=False)
        f.write('\n')
    print(f'已写入 {len(chapters)} 个章节到 {CHAPTERS_PATH}')


# ---------------------------------------------------------------- 主流程

def main():
    LEVELS_DIR.mkdir(parents=True, exist_ok=True)

    # 1) 清理旧的 level-006..2000（保留前 5 关原版）
    cleared = 0
    for i in range(6, 2001):
        for ext in ('.json', '.json.meta'):
            p = LEVELS_DIR / f'level-{i:03d}{ext}'
            if p.exists():
                p.unlink()
                cleared += 1
    print(f'已清理旧关卡文件：{cleared} 个（保留 1-5 关原版）')

    # 2) 写 chapters.json
    write_chapters_json()

    # 3) 读 Excel
    df = pd.read_excel(XLSX_PATH)
    df.columns = ['lvl', 'country', 'bg_name', 'bg_png', 'slot', 'board',
                  'board_img', 'total', 'types', 'layers', 'l0', 'l1', 'l2', 'l3',
                  'crow', 'cover', 'piggy', 'lock', 'golden']
    df = df.iloc[1:].reset_index(drop=True)
    df = df[df['lvl'].notna()].copy()
    for c in ['lvl', 'slot', 'total', 'types', 'layers', 'l0', 'l1', 'l2', 'l3']:
        df[c] = df[c].fillna(0).astype(int)

    # 4) 生成 20 关 JSON（关 1-5 是受控关，仍要按 Excel 重写——因为本次需求是
    # "整套 20 关重新按表生成"。但为了不污染 git 主干（HudView/chapters 用 skip-worktree
    # 已经处理了），我们也对 level-001..005 采用 skip-worktree 保护本地修改）
    PROTECTED = set()  # 这次不保护任何关，按 Excel 全量重写
    written = 0
    for _, row in df.iterrows():
        level_id = int(row['lvl'])
        if level_id in PROTECTED:
            continue
        level = gen_level(row.to_dict(), idx=level_id)
        pad = str(level_id).zfill(3)
        json_path = LEVELS_DIR / f'level-{pad}.json'
        with open(json_path, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(level, f, indent=2, ensure_ascii=False)
            f.write('\n')
        write_meta(json_path, level_id)
        written += 1

    print(f'\n已写入 {written} 个关卡 JSON')

    # ---- 自检 ----
    print('\n=== 抽样自检 ===')
    for s in [1, 2, 3, 4, 5, 6, 7, 8, 10, 16, 17, 20]:
        path = LEVELS_DIR / f'level-{s:03d}.json'
        with open(path, 'r', encoding='utf-8') as f:
            lv = json.load(f)
        n = len(lv['tiles'])
        layers_used = sorted({t['layer'] for t in lv['tiles']})
        per_layer_count = {l: sum(1 for t in lv['tiles'] if t['layer'] == l) for l in layers_used}
        slot = lv.get('slotCapacity')
        mech = lv.get('mechanics', {})
        print(f"  L{s:>2}: {lv['rows']}×{lv['cols']} layers={lv['layers']} "
              f"tiles={n} (%3={n%3}) slot={slot} per_layer={per_layer_count} "
              f"mechanics={list(mech.keys())}")


if __name__ == '__main__':
    main()
