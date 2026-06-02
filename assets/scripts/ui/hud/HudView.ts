import { _decorator, Button, Component, Graphics, Label, Node, Sprite, Vec3 } from 'cc';
import { BoosterType, TileId } from '../../core/Types';
import { GameSnapshot } from '../../game/flow/GameSession';
import { ScreenAdapter } from '../common/ScreenAdapter';
import { UI_LAYOUT } from '../common/UILayoutConfig';
import { bindPressScale, colorFromHex, createLabel, createNode, drawCircle, drawRect, loadSpriteFrameFromResources, playComboLabel } from '../common/UiFactory';

const { ccclass } = _decorator;

const HUD_FONT_FAMILY = 'Arial Rounded MT Bold';

const BOOSTER_ICON_PATHS: Record<BoosterType, string> = {
    undo: 'art/ui/game/booster_undo_custom',
    hint: 'art/ui/game/booster_hint_custom',
    shuffle: 'art/ui/game/booster_shuffle_custom',
};

/**
 * 调试用关卡跳转开关。上线前置 false。
 * true 时，HUD 关卡文字两侧显示 ◀ ▶ 按钮，可快速切换关卡查看效果。
 */
const DEBUG_LEVEL_SWITCHER = true;
/** 调试跳关上界（v1.5.5 当前有效关卡 1-20） */
const DEBUG_LEVEL_MAX = 20;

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
    private handlers: HudHandlers | null = null;
    private currentLevelId = 1;
    private prevArrow: Node | null = null;
    private nextArrow: Node | null = null;
    private lastSnapshot: GameSnapshot | null = null;

    protected onEnable(): void {
        ScreenAdapter.onResize(this.handleResize, this);
    }

    protected onDisable(): void {
        ScreenAdapter.offResize(this.handleResize, this);
    }

    bind(handlers: HudHandlers): void {
        this.handlers = handlers;
        this.rebuild(handlers);
    }

    private handleResize = (): void => {
        if (!this.handlers || !this.node.activeInHierarchy) return;
        this.rebuild(this.handlers);
        if (this.lastSnapshot) this.updateSnapshot(this.lastSnapshot);
    };

    private rebuild(handlers: HudHandlers): void {
        this.node.removeAllChildren();
        this.boosterLabels = {};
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
            const label = this.boosterLabels[type];
            if (label) label.string = String(snapshot.boosters[type]);
        });
        // 边界保护：到关 1 时隐藏 ◀，到关 MAX 时隐藏 ▶
        if (this.prevArrow) this.prevArrow.active = this.currentLevelId > 1;
        if (this.nextArrow) this.nextArrow.active = this.currentLevelId < DEBUG_LEVEL_MAX;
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

        this.createHudIconButton('BackBtn', backX, topY, 'art/ui/home/icon_back_crisp_128', () => handlers.onBack(), cfg.iconScale);
        this.createHudIconButton('SettingBtn', backX + cfg.gap, topY, 'art/ui/home/icon_settings_crisp_128',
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
        const label = createLabel(node, 'ToastText', text, 0, 0, 36, colorFromHex('#FFFFFF'), 600, 100);
        // 简单淡入淡出：直接用 setTimeout 模拟（HudView 不引入 tween 复杂逻辑）
        setTimeout(() => {
            if (node.isValid) node.destroy();
        }, 1500);
    }

    private createIconCircleButton(name: string, x: number, y: number, glyph: string, onClick: () => void): Node {
        const node = createNode(this.node, name, x, y, 76, 76);
        node.addComponent(Button);
        bindPressScale(node, 0.92);
        node.on(Node.EventType.TOUCH_END, onClick);
        drawCircle(createNode(node, 'Shadow', 0, -3), 36, colorFromHex('#1F2A50', 130));
        drawCircle(node, 36, colorFromHex('#FFFFFF', 240), colorFromHex('#A6B4D6'), 2);
        createLabel(node, 'Glyph', glyph, 0, 2, 36, colorFromHex('#3D4E78'), 60, 60);
        return node;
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
        this.createSpriteIcon(button, `${type}Icon`, BOOSTER_ICON_PATHS[type]);
        this.boosterLabels[type] = this.createBadge(button, `${type}Badge`, '0');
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

    private createSpriteIcon(parent: Node, name: string, iconPath: string): void {
        const size = UI_LAYOUT.hud.boosters.buttonSize;
        const iconNode = createNode(parent, name, 0, 0, size, size);
        const sprite = iconNode.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources(iconPath, (frame) => {
            if (frame) sprite.spriteFrame = frame;
        });
    }

    private createBoltIcon(parent: Node): void {
        const iconNode = createNode(parent, 'LightningIcon', 0, 8, 82, 92);
        const graphics = iconNode.addComponent(Graphics);
        graphics.fillColor = colorFromHex('#FFFFFF');
        graphics.moveTo(14, 46);
        graphics.lineTo(-24, 2);
        graphics.lineTo(-4, 2);
        graphics.lineTo(-16, -44);
        graphics.lineTo(28, 10);
        graphics.lineTo(6, 10);
        graphics.close();
        graphics.fill();
    }

    private createBadge(parent: Node, name: string, text: string): Label {
        const cfg = UI_LAYOUT.hud.boosters.badge;
        const label = createLabel(parent, name, text, cfg.x, cfg.y, cfg.fontSize, colorFromHex('#FFFFFF'), cfg.width, cfg.height);
        label.fontFamily = HUD_FONT_FAMILY;
        label.lineHeight = Math.round(cfg.height * 0.9);
        return label;
    }
}
