import { _decorator, Button, Component, Label, Node, Sprite, UITransform, Vec3 } from 'cc';
import { BoosterType, TileId } from '../../core/Types';
import { getLevelThemeColorKey } from '../../config/level-themes/levelIconThemes';
import { ProgressRepository } from '../../data/repositories/ProgressRepository';
import { GameSnapshot } from '../../game/flow/GameSession';
import { ScreenAdapter } from '../common/ScreenAdapter';
import { UI_LAYOUT } from '../common/UILayoutConfig';
import { bindPressScale, colorFromHex, createLabel, createNode, drawCircle, drawRect, loadSpriteFrameFromResources, playComboLabel } from '../common/UiFactory';

const { ccclass } = _decorator;

const HUD_FONT_FAMILY = 'Comic Sans MS';
const NEW_THEME_BACK_ICON = 'newtheme/back';
const NEW_THEME_SETTINGS_ICON = 'newtheme/settings';

const BOOSTER_ICON_NAMES: Record<BoosterType, string> = {
    undo: 'undo',
    hint: 'hint',
    shuffle: 'shuffle',
};

/**
 * 调试用关卡跳转开关。上线前置 false。
 * true 时，HUD 关卡文字两侧显示 ◀ ▶ 按钮，可快速切换关卡查看效果。
 */
const DEBUG_LEVEL_SWITCHER = true;
/** 调试跳关上界（v1.5.5 当前有效关卡 1-20） */
const DEBUG_LEVEL_MAX = 100;

export interface HudHandlers {
    onBack: () => void;
    onRestart: () => void;
    onTileDebugSelect?: (tileId: TileId) => void;
    onBooster: (type: BoosterType) => void;
    /** 调试：跳到指定关卡（DEBUG_LEVEL_SWITCHER=true 时使用） */
    onGotoLevel?: (levelId: number) => void;
    /** v1.5：点击设置齿轮（暂占位，弹"敬请期待"提示） */
    onSetting?: () => void;
}

@ccclass('HudView')
export class HudView extends Component {
    private titleLabel: Label | null = null;
    private comboLabel: Label | null = null;
    private boosterLabels: Partial<Record<BoosterType, Label>> = {};
    private boosterBadgeNodes: Partial<Record<BoosterType, Node>> = {};
    private boosterBadgeModes: Partial<Record<BoosterType, 'count' | 'price'>> = {};
    private boosterButtons: Partial<Record<BoosterType, Node>> = {};
    private boosterIconPaths: Partial<Record<BoosterType, string>> = {};
    private handlers: HudHandlers | null = null;
    private currentLevelId = 1;
    private prevArrow: Node | null = null;
    private nextArrow: Node | null = null;
    private lastSnapshot: GameSnapshot | null = null;
    private editableLayoutBound = false;

    protected onEnable(): void {
        ScreenAdapter.onResize(this.handleResize, this);
    }

    protected onDisable(): void {
        ScreenAdapter.offResize(this.handleResize, this);
    }

    bind(handlers: HudHandlers): void {
        this.handlers = handlers;
        if (this.hasEditableLayout()) {
            this.bindEditableLayout(handlers);
            return;
        }
        this.rebuild(handlers);
    }

    private handleResize = (): void => {
        if (!this.handlers || !this.node.activeInHierarchy) return;
        if (!this.hasEditableLayout()) {
            this.rebuild(this.handlers);
        }
        if (this.lastSnapshot) this.updateSnapshot(this.lastSnapshot);
    };

    private rebuild(handlers: HudHandlers): void {
        this.node.removeAllChildren();
        this.boosterLabels = {};
        this.boosterBadgeNodes = {};
        this.boosterBadgeModes = {};
        this.boosterButtons = {};
        this.boosterIconPaths = {};
        this.prevArrow = null;
        this.nextArrow = null;
        this.createTopBar(handlers);
        this.createComboLabel();
        this.createBottomBoosters(handlers.onBooster);
    }

    updateSnapshot(snapshot: GameSnapshot): void {
        this.lastSnapshot = snapshot;
        this.currentLevelId = snapshot.levelId ?? 1;
        if (this.titleLabel) this.titleLabel.string = `Level ${this.currentLevelId}`;
        (Object.keys(snapshot.boosters) as BoosterType[]).forEach((type) => {
            const count = snapshot.boosters[type] ?? 0;
            const mode = this.boosterBadgeModes[type];
            const label = this.boosterLabels[type];
            this.updateBoosterIcon(type, count);
            if (count > 0 && mode === 'count' && label) {
                label.string = String(count);
            } else if (count <= 0 && mode === 'price') {
                // 库存为0时保持价格角标，不用每次刷新
            } else {
                this.refreshBoosterBadge(type, count);
            }
        });
        // 边界保护：到关 1 时隐藏 ◀，到关 MAX 时隐藏 ▶
        if (this.prevArrow) this.prevArrow.active = this.currentLevelId > 1;
        if (this.nextArrow) this.nextArrow.active = this.currentLevelId < DEBUG_LEVEL_MAX;
    }

    private hasEditableLayout(): boolean {
        return !!this.node.getChildByName('BackBtn')
            && !!this.node.getChildByName('undoButton')
            && !!this.node.getChildByName('hintButton')
            && !!this.node.getChildByName('shuffleButton');
    }

    private findEditableNode(path: string): Node | null {
        return path.split('/').reduce<Node | null>((parent, name) => parent?.getChildByName(name) ?? null, this.node);
    }

    private bindEditableButton(path: string, onClick: () => void, pressedScale = 0.9): Node | null {
        const node = this.findEditableNode(path);
        if (!node) return null;
        if (!node.getComponent(Button)) node.addComponent(Button);
        if (!this.editableLayoutBound) {
            bindPressScale(node, pressedScale);
            node.on(Node.EventType.TOUCH_END, onClick);
        }
        return node;
    }

    private bindEditableLayout(handlers: HudHandlers): void {
        this.boosterLabels = {};
        this.boosterBadgeNodes = {};
        this.boosterBadgeModes = {};
        this.boosterButtons = {};
        this.boosterIconPaths = {};
        this.titleLabel = this.findEditableNode('Title')?.getComponent(Label) ?? null;
        this.comboLabel = this.findEditableNode('ComboFx/ComboText')?.getComponent(Label) ?? null;

        this.bindEditableButton('BackBtn', () => handlers.onBack(), 0.9);
        this.bindEditableButton('SettingBtn', () => handlers.onSetting ? handlers.onSetting() : this.showToast('设置功能敬请期待'), 0.9);
        this.prevArrow = this.bindEditableButton('LevelPrev', () => {
            if (this.currentLevelId > 1) this.handlers?.onGotoLevel?.(this.currentLevelId - 1);
        }, 0.9);
        this.nextArrow = this.bindEditableButton('LevelNext', () => {
            if (this.currentLevelId < DEBUG_LEVEL_MAX) this.handlers?.onGotoLevel?.(this.currentLevelId + 1);
        }, 0.9);

        (['undo', 'hint', 'shuffle'] as BoosterType[]).forEach((type) => {
            const button = this.bindEditableButton(`${type}Button`, () => handlers.onBooster(type), 0.9);
            if (button) {
                this.boosterButtons[type] = button;
                this.refreshBoosterBadge(type, this.getCurrentBoosterCount(type));
            }
        });
        this.editableLayoutBound = true;
    }

    /** 屏幕中央 Combo 弹幕 */
    showCombo(text: string): void {
        if (this.comboLabel) playComboLabel(this.comboLabel, text);
    }

    // ----------------- 顶部 HUD -----------------

    private createTopBar(handlers: HudHandlers): void {
        const cfg = UI_LAYOUT.hud.topBar;
        const switchCfg = UI_LAYOUT.hud.levelSwitch;
        const topY = ScreenAdapter.topY(cfg.topInset);
        const backX = ScreenAdapter.leftX(cfg.leftInset);

        this.createHudIconButton('BackBtn', backX, topY, NEW_THEME_BACK_ICON, () => handlers.onBack(), cfg.iconScale);
        this.createHudIconButton('SettingBtn', backX + cfg.gap, topY, NEW_THEME_SETTINGS_ICON,
            () => handlers.onSetting ? handlers.onSetting() : this.showToast('设置功能敬请期待'), cfg.iconScale);

        // 中间关卡文字
        this.titleLabel = createLabel(this.node, 'Title', 'Level 1', 0, topY + 2, cfg.titleFontSize, colorFromHex('#FFFFFF'), cfg.titleWidth, cfg.titleHeight);
        this.titleLabel.fontFamily = HUD_FONT_FAMILY;

        // 调试用左右跳关箭头（边界保护：updateSnapshot 时按 currentLevelId 切显隐）
        if (DEBUG_LEVEL_SWITCHER) {
            this.prevArrow = this.createDebugArrow('LevelPrev', switchCfg.prevX, topY, '◀', () => {
                if (this.currentLevelId > 1) this.handlers?.onGotoLevel?.(this.currentLevelId - 1);
            }, switchCfg.buttonSize, switchCfg.radius, switchCfg.fontSize);
            this.nextArrow = this.createDebugArrow('LevelNext', switchCfg.nextX, topY, '▶', () => {
                if (this.currentLevelId < DEBUG_LEVEL_MAX) this.handlers?.onGotoLevel?.(this.currentLevelId + 1);
            }, switchCfg.buttonSize, switchCfg.radius, switchCfg.fontSize);
        }
    }

    /** HUD 顶部图片按钮（返回 / 设置等） */
    private createHudIconButton(name: string, x: number, y: number, iconPath: string, onClick: () => void, scale = 1): Node {
        const size = UI_LAYOUT.hud.topBar.buttonSize;
        const node = createNode(this.node, name, x, y, size, size);
        node.setScale(new Vec3(scale, scale, 1));
        node.addComponent(Button);
        bindPressScale(node, 0.9);
        node.on(Node.EventType.TOUCH_END, onClick);

        const sprite = node.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources(iconPath, (frame) => {
            if (frame) sprite.spriteFrame = frame;
        });
        return node;
    }

    /**
     * v1.5：屏幕中央临时提示（用于"功能敬请期待"等占位）
     * 1.5s 后自动渐隐消失
     */
    private showToast(text: string): void {
        const node = createNode(this.node, 'Toast', 0, 200, 600, 100);
        drawRect(node, 600, 100, colorFromHex('#1F2A50', 220), colorFromHex('#FFFFFF', 200), 2, 24);
        createLabel(node, 'ToastText', text, 0, 0, 36, colorFromHex('#FFFFFF'), 600, 100);
        // 简单淡入淡出：直接用 setTimeout 模拟（HudView 不引入 tween 复杂逻辑）
        setTimeout(() => {
            if (node.isValid) node.destroy();
        }, 1500);
    }

    private createDebugArrow(name: string, x: number, y: number, glyph: string, onClick: () => void, size: number, radius: number, fontSize: number): Node {
        const node = createNode(this.node, name, x, y, size, size);
        node.addComponent(Button);
        bindPressScale(node, 0.9);
        node.on(Node.EventType.TOUCH_END, onClick);
        drawCircle(node, radius, colorFromHex('#FFFFFF', 90), colorFromHex('#FFFFFF', 180), 2);
        createLabel(node, 'Glyph', glyph, 0, 0, fontSize, colorFromHex('#FFFFFF', 230), size, size);
        return node;
    }

    // ----------------- Combo 弹幕 -----------------

    private createComboLabel(): void {
        const node = createNode(this.node, 'ComboFx', 0, 380, 420, 120);
        this.comboLabel = createLabel(node, 'ComboText', '', 0, 0, 72, colorFromHex('#FFD93D'), 420, 120);
        node.active = false;
    }

    // ----------------- 底部 Booster -----------------

    private createBottomBoosters(onBooster: (type: BoosterType) => void): void {
        const cfg = UI_LAYOUT.hud.boosters;
        const y = ScreenAdapter.bottomY(cfg.bottomInset);
        const [undoX, hintX, shuffleX] = ScreenAdapter.distributeCentered(3, cfg.span, cfg.sidePadding);
        this.createBoosterButton('undo', undoX, y, onBooster, cfg.scale);
        this.createBoosterButton('hint', hintX, y, onBooster, cfg.scale);
        this.createBoosterButton('shuffle', shuffleX, y, onBooster, cfg.scale);
    }

    private createBoosterButton(type: BoosterType, x: number, y: number, onBooster: (type: BoosterType) => void, scale = 1): void {
        const button = this.createOriginalBoosterButton(`${type}Button`, x, y, () => onBooster(type), scale);
        this.boosterButtons[type] = button;
        this.createSpriteIcon(button, `${type}Icon`, this.getBoosterIconPath(type, ProgressRepository.getBoosters()[type] ?? 0), () => {
            this.refreshBoosterBadge(type);
        });
    }

    private getCurrentBoosterCount(type: BoosterType): number {
        return this.lastSnapshot?.boosters[type] ?? ProgressRepository.getBoosters()[type] ?? 0;
    }

    private getBoosterIconPath(type: BoosterType, count: number): string {
        const color = count >= 1 ? getLevelThemeColorKey(this.currentLevelId) : 'grey';
        return `newtheme/special_items/${BOOSTER_ICON_NAMES[type]}_${color}`;
    }

    private updateBoosterIcon(type: BoosterType, count: number): void {
        const button = this.boosterButtons[type];
        if (!button || !button.isValid) return;
        const iconPath = this.getBoosterIconPath(type, count);
        if (this.boosterIconPaths[type] === iconPath) return;

        const iconNode = button.getChildByName(`${type}Icon`) ?? button.getChildByName(`${type.toLowerCase()}Icon`);
        const sprite = iconNode?.getComponent(Sprite) ?? button.getComponent(Sprite);
        if (!sprite) return;
        this.boosterIconPaths[type] = iconPath;
        loadSpriteFrameFromResources(iconPath, (frame) => {
            if (this.boosterIconPaths[type] !== iconPath) return;
            if (frame && sprite.isValid) sprite.spriteFrame = frame;
        });
    }

    private refreshBoosterBadge(type: BoosterType, countOverride?: number): void {
        const button = this.boosterButtons[type];
        if (!button || !button.isValid) return;

        const oldBadge = this.boosterBadgeNodes[type];
        if (oldBadge && oldBadge.isValid) oldBadge.destroy();
        this.boosterLabels[type] = undefined;

        const inventory = countOverride ?? this.getCurrentBoosterCount(type);
        this.updateBoosterIcon(type, inventory);

        const badge = this.createInventoryBadge(button, `${type}Badge`, inventory);
        this.boosterBadgeNodes[type] = badge;
        this.boosterBadgeModes[type] = 'count';

        const labelNode = badge.getChildByName('Count');
        if (labelNode) {
            this.boosterLabels[type] = labelNode.getComponent(Label) ?? undefined;
        }
    }

    private createInventoryBadge(parent: Node, name: string, count: number): Node {
        const cfg = UI_LAYOUT.hud.boosters.badge;
        const boosterName = parent.name.replace('Button', '');
        const anchor = parent.getChildByName(`${boosterName}BadgeAnchor`) ?? parent.getChildByName('BadgeAnchor');
        const anchorTransform = anchor?.getComponent(UITransform);
        const width = anchorTransform?.contentSize.width ?? cfg.width;
        const height = anchorTransform?.contentSize.height ?? cfg.height;
        const x = anchor?.position.x ?? cfg.x;
        const y = anchor?.position.y ?? cfg.y;
        const fontSize = Math.round(cfg.fontSize * 1.5);
        const badge = createNode(parent, name, x, y, width, height);
        const label = createLabel(badge, 'Count', String(count), 0, 1, fontSize, colorFromHex('#000000'), width, height);
        label.fontFamily = HUD_FONT_FAMILY;
        (label as unknown as { isBold?: boolean }).isBold = true;
        return badge;
    }

    private createOriginalBoosterButton(name: string, x: number, y: number, onClick: () => void, scale = 1): Node {
        const size = UI_LAYOUT.hud.boosters.buttonSize;
        const node = createNode(this.node, name, x, y, size, size);
        node.setScale(new Vec3(scale, scale, 1));
        node.addComponent(Button);
        bindPressScale(node, 0.9);
        node.on(Node.EventType.TOUCH_END, onClick);
        return node;
    }

    private createSpriteIcon(parent: Node, name: string, iconPath: string, onLoaded?: () => void): void {
        const size = UI_LAYOUT.hud.boosters.buttonSize;
        const iconNode = createNode(parent, name, 0, 0, size, size);
        const sprite = iconNode.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources(iconPath, (frame) => {
            if (frame) sprite.spriteFrame = frame;
            onLoaded?.();
        });
    }

}
