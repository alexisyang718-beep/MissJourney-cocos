# Tile Explorer 砖块点击→消除 时序配置表

> v1.9 | 2026-06-04

## 核心流程

| # | 阶段 | 操作 | 同步/异步 | 延迟 | 模块 | 关键状态变更 |
|---|------|------|-----------|------|------|-------------|
| 1 | 点击判定 | 状态检查（Playing？） | 同步 | 0ms | LevelFlowController | — |
| 2 | 点击判定 | covered 揭开判定 | 同步 | 0ms | BoardManager | — |
| 3 | 点击判定 | golden 特殊标记 | 同步 | 0ms | LevelFlowController | — |
| 4 | 点击判定 | collectTile 标记 selected+removed | 同步 | 0ms | BoardManager | board 移除砖块 |
| 5 | 点击判定 | 播放点击音效 | 同步 | 0ms | Audio | — |
| 6 | 点击判定 | 记录操作步数 | 同步 | 0ms | Session | steps++ |
| 7 | 数据入槽 | 计算飞入目标槽位 | 同步 | 0ms | SlotManager | count+pendingFlyCount |
| 8 | 数据入槽 | addTileEager 数据入槽 | 同步 | 0ms | SlotManager | tiles[] 新增 |
| 8a | 数据入槽 | 同类聚拢插入 | 同步 | 0ms | SlotManager | tiles[] 重排 |
| 8b | 数据入槽 | 匹配判定（同类≥3，排除 pendingRemoveIds） | 同步 | 0ms | SlotManager | matched=true/false |
| 9 | 数据入槽 | markFlying(tileId) | 同步 | 0ms | SlotManager | flyingTileIds.add |
| 10 | 数据入槽 | pendingFlyCount++ | 同步 | 0ms | LevelFlowController | pendingFlyCount+1 |
| 11 | 数据入槽 | golden 特殊逻辑 | 同步 | 0ms | LevelFlowController | — |
| 12 | 飞入动画 | playFlyToSlot 贝塞尔飞行 | **异步** | ~300ms | BoardManager | 飞行中… |
| 13 | 飞入完成 | pendingFlyCount-- | 异步回调 | — | LevelFlowController | pendingFlyCount-1 |
| 14 | 飞入完成 | 状态检查（Playing？） | 异步回调 | — | LevelFlowController | — |
| 15 | 飞入完成 | clearFlying(tileId) | 异步回调 | — | SlotManager | flyingTileIds.delete |
| 16 | 飞入完成 | commitRender→render（跳过 flying+pendingRemove） | 异步回调 | — | SlotManager | 托盘视觉更新 |

## 分支A：未匹配

| # | 操作 | 同步/异步 | 模块 |
|---|------|-----------|------|
| A1 | 抖动判定（HubShake） | 同步 | LevelFlowController |
| A2 | 同步快照（slotTileIds / remainingTiles） | 同步 | LevelFlowController |
| A3 | finishOrSyncAfterSlotChange → 通关/死亡/继续 | 同步 | LevelFlowController |

## 分支B：已匹配（3消消除序列）

| # | 操作 | 同步/异步 | 延迟 | 模块 | 关键状态变更 |
|---|------|-----------|------|------|-------------|
| B1 | markPendingRemove(count, tileIds) | 同步 | 0ms | SlotManager | pendingRemoveCount++, pendingRemoveIds.add |
| B2 | 播放消除音效 | 同步 | 0ms | Audio | — |
| B3 | hideTileVisual ×3 逐个隐藏 | **异步** | +40/+80/+120ms | SlotManager | 节点销毁 |
| B4 | MatchEffect.playAt ×3 逐个碎片特效 | **异步** | +40/+80/+120ms | MatchEffect | — |
| B5 | finalizeMatchedTiles 移除+清除+重排 | **异步** | +440ms | SlotManager | tiles[] 移除, pendingRemoveIds.delete, render |
| B6 | board.markMatched+refreshCover | 同步 | 0ms | BoardManager | 棋盘更新遮挡 |
| B7 | Combo 判定+HubShake | 同步 | 0ms | LevelFlowController | — |
| B8 | finishOrSyncAfterSlotChange → 通关/死亡/继续 | **异步** | +440ms | LevelFlowController | — |

## 异步间隙（快速点击bug温床）

| 间隙 | 范围 | 持续时间 | 风险 |
|------|------|----------|------|
| 飞入动画期 | #12 → #13 | ~300ms | 其他砖块可被点击，render 提前显示 |
| 消除动画期 | #B3 → #B5 | ~440ms | 其他砖块可被点击，匹配判定误算 |
| 叠加期 | 飞入未完成 + 消除未 finalize | 最长 ~740ms | 两类问题同时发生 |

## 防护集合

| 集合 | 作用 | 生命周期 | 影响范围 |
|------|------|----------|----------|
| `flyingTileIds` | render 跳过飞行中砖块，不提前创建节点 | #9 markFlying → #15 clearFlying | render() |
| `pendingRemoveIds` | 匹配判定排除 + render 跳过待消除砖块 | #B1 markPendingRemove → #B5 finalize | addTileInternal / render() |
| `pendingRemoveCount` | full/死亡判定扣除，避免动画期间误判死亡 | #B1 markPendingRemove → #B5 finalize | isFull() / getActiveCount() |
