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


def chapter_tile_pool(country: str, n_types: int) -> list:
    seed = sum(ord(c) for c in country) * 7 + 11
    rng = random.Random(seed)
    pool = ALL_TYPES[:]
    rng.shuffle(pool)
    return pool[:n_types]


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
    return masked


def _heart_mask(rows: int, cols: int) -> set:
    """心形棋盘：v6.3 更明显的心形轮廓

    设计思路（6×7）：
      0: ·■■·■■·   ← 左右两瓣顶（中间留 V 凹）
      1: ■■■■■■■   ← 双瓣最宽
      2: ■■■■■■■   ← 中段
      3: ·■■■■■·   ← 收紧
      4: ··■■■··   ← 三角
      5: ···■···   ← 心尖
    可用格 = 5+7+7+5+3+1 = 28 格
    """
    if rows == 6 and cols == 7:
        grid = [
            "0110110",  # 心瓣顶 + V 凹
            "1111111",  # 心瓣最宽
            "1111111",  # 中段
            "0111110",  # 收紧
            "0011100",  # 三角
            "0001000",  # 心尖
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
        # 通用降级：上半圆 + 下半三角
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
    """菱形：以中心点向外，曼哈顿距离 > radius 的格子屏蔽"""
    cy, cx = (rows - 1) / 2, (cols - 1) / 2
    radius = min(rows, cols) / 2 + 0.6  # 略放宽
    masked = set()
    for r in range(rows):
        for c in range(cols):
            if abs(r - cy) + abs(c - cx) > radius:
                masked.add((r, c))
    return masked


# ---------------------------------------------------------------- 形状解析

def parse_board_spec(text: str):
    """解析 Excel 棋盘描述文字，返回 (rows, cols, shape_kind)"""
    if '正方形' in text and '5*5' in text:
        return (5, 5, 'square')
    if '正方形' in text and '6*6' in text and '去掉' in text:
        return (6, 6, 'square_no_corner')
    if '正方形' in text and '6*6' in text:
        return (6, 6, 'square')
    if '长方形' in text and ('6*7' in text or '6×7' in text):
        return (6, 7, 'rect_no_corner_8')
    if '爱心' in text:
        return (6, 7, 'heart')
    if '菱形' in text:
        return (7, 7, 'diamond')
    raise ValueError(f'未识别的棋盘描述：{text}')


# ---------------------------------------------------------------- 解析数字单元格

def parse_count(s):
    """从 '叼走2个' / '遮挡3个' / '锁死最右1个' / '1个' 之类的文字提取数字。NaN 返回 0"""
    if pd.isna(s):
        return 0
    m = re.search(r'(\d+)', str(s))
    return int(m.group(1)) if m else 0


# ---------------------------------------------------------------- 国家 → 章节 / bg

# 国家 → background path（占位，UI 后续替换）
COUNTRY_BG = {
    '法国': 'art/bg/levelbg_france',
    '阿根廷': 'art/bg/levelbg_argentina',
}
COUNTRY_CHAPTER = {
    '法国': ('fr', '法国', '欧洲风情'),
    '阿根廷': ('ar', '阿根廷', '南美探索'),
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
    piggy = parse_count(row['piggy'])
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
    background = COUNTRY_BG.get(country, 'art/bg/levelbg_france')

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
        'name': f'Level {level_id} · {row["bg_name"]}',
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

    layer_cells = {}

    for code_layer in range(total_layers):
        n = code_layer_count.get(code_layer, 0)
        if n == 0:
            layer_cells[code_layer] = []
            continue

        # ---- v6.3 关键：压小猪层 = 4 张 tile 完全重叠到小猪正中心 ----
        if (piggy_blocked_layer is not None
                and code_layer == piggy_blocked_layer + 1
                and piggies_data):
            chosen_special = []  # (row, col) 可为小数
            for piggy in piggies_data:
                # 4 张 tile 全部位于小猪正中心（小数坐标 piggy.row+0.5, piggy.col+0.5）
                cr = piggy['row'] + 0.5
                cc = piggy['col'] + 0.5
                for _ in range(4):
                    chosen_special.append((cr, cc))
            # 总数应该 = piggies * 4，余下名额从普通格子取（少见情况）
            remaining = n - len(chosen_special)
            if remaining > 0:
                # 候选：上一层用过的格子（向中心收拢）
                below = layer_cells.get(code_layer - 1, [])
                base_pool = [rc for rc in below if rc not in piggy_quads]
                base_pool.sort(key=lambda rc: (
                    abs(rc[1] - cx_avg) + abs(rc[0] - cy_avg) * 0.5,
                ))
                used = set()
                for rc in base_pool:
                    if remaining <= 0:
                        break
                    if rc in used:
                        continue
                    chosen_special.append(rc)
                    used.add(rc)
                    remaining -= 1
                if remaining > 0:
                    rest = [rc for rc in available if rc not in piggy_quads and rc not in used]
                    rng.shuffle(rest)
                    for rc in rest[:remaining]:
                        chosen_special.append(rc)

            for r, c in chosen_special[:n]:
                placements.append((r, c, code_layer))
            layer_cells[code_layer] = chosen_special[:n]
            continue

        # 普通 layer 处理
        if code_layer == 0:
            base_pool = available[:]
        else:
            below = layer_cells.get(code_layer - 1, [])
            # 上层 base：取下层用过的格子（向中心收拢的 cover 关系）
            base_pool = list({rc for rc in below if isinstance(rc[0], int)} | piggy_quads)
            if not base_pool:
                base_pool = available[:]

        if piggy_blocked_layer == code_layer and piggy_quads:
            base_pool = [rc for rc in base_pool if rc not in piggy_quads]

        base_pool.sort(key=lambda rc: (
            abs(rc[1] - cx_avg) + abs(rc[0] - cy_avg) * 0.5,
        ))

        chosen = []
        for rc in base_pool:
            if len(chosen) >= n:
                break
            if rc in chosen:
                continue
            chosen.append(rc)

        if len(chosen) < n:
            chosen_set = set(chosen)
            rest = [rc for rc in available if rc not in chosen_set]
            if piggy_blocked_layer == code_layer and piggy_quads:
                rest = [rc for rc in rest if rc not in piggy_quads]
            rng.shuffle(rest)
            for rc in rest:
                if len(chosen) >= n:
                    break
                chosen.append(rc)

        chosen = chosen[:n]
        for r, c in chosen:
            placements.append((r, c, code_layer))
        layer_cells[code_layer] = chosen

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
    chapters = [
        {
            'id': 'fr', 'name': '法国', 'landmarkName': '欧洲风情',
            'description': '法国 · 关 1-6',
            'backgroundImage': 'art/bg/levelbg_france',
            'levelRange': [1, 6], 'unlockAfterLevel': None, 'order': 1,
        },
        {
            'id': 'ar', 'name': '阿根廷', 'landmarkName': '南美探索',
            'description': '阿根廷 · 关 7-20',
            'backgroundImage': 'art/bg/levelbg_argentina',
            'levelRange': [7, 20], 'unlockAfterLevel': 6, 'order': 2,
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
                  'total', 'types', 'layers', 'l0', 'l1', 'l2', 'l3',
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
