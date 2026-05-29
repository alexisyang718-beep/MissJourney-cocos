import { _decorator, Button, Component, Graphics, Label, Node, Sprite, view } from 'cc';
import { BoosterType, TileId } from '../../core/Types';
import { GameSnapshot } from '../../game/flow/GameSession';
import { bindPressScale, colorFromHex, createLabel, createNode, createRoundButton, drawCircle, drawRect, loadSpriteFrameFromResources, playComboLabel } from '../common/UiFactory';

const { ccclass } = _decorator;

const BOOSTER_ICON_PATHS: Record<BoosterType, string> = {
    undo: 'art/ui/booster_undo',
    hint: 'art/ui/booster_hint',
    shuffle: 'art/ui/booster_shuffle',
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

    bind(handlers: HudHandlers): void {
        this.handlers = handlers;
        this.node.removeAllChildren();
        this.boosterLabels = {};
        this.prevArrow = null;
        this.nextArrow = null;
        this.createTopBar(handlers);
        this.createComboLabel();
        this.createBottomBoosters(handlers.onBooster);
    }

    updateSnapshot(snapshot: GameSnapshot): void {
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
        const topY = view.getVisibleSize().height / 2 - 150;   // v1.5.7：安全缝 120→150 进一步避让刘海
        const edgeX = view.getVisibleSize().width / 2 - 70;   // 适配窄屏

        this.createHudIconButton('BackBtn', -edgeX, topY, 'art/ui/hud_back', () => handlers.onBack());
        this.createHudIconButton('SettingBtn', -edgeX + 100, topY, 'art/ui/hud_setting',
            () => handlers.onSetting ? handlers.onSetting() : this.showToast('设置功能敬请期待'));

        // 中间关卡文字
        this.titleLabel = createLabel(this.node, 'Title', 'Level 1', 0, topY + 2, 44, colorFromHex('#FFFFFF'), 360, 70);

        // 调试用左右跳关箭头（边界保护：updateSnapshot 时按 currentLevelId 切显隐）
        if (DEBUG_LEVEL_SWITCHER) {
            this.prevArrow = this.createDebugArrow('LevelPrev', -120, topY, '◀', () => {
                if (this.currentLevelId > 1) this.handlers?.onGotoLevel?.(this.currentLevelId - 1);
            });
            this.nextArrow = this.createDebugArrow('LevelNext', 120, topY, '▶', () => {
                if (this.currentLevelId < DEBUG_LEVEL_MAX) this.handlers?.onGotoLevel?.(this.currentLevelId + 1);
            });
        }
    }

    /**
     * v1.5：HUD 通用圆形图标按钮（返回 / 设置等）
     * 深色半透明圆底 + 中间放白色 PNG 图标
     */
    private createHudIconButton(name: string, x: number, y: number, iconPath: string, onClick: () => void): Node {
        const radius = 38;
        const node = createNode(this.node, name, x, y, radius * 2 + 12, radius * 2 + 12);
        node.addComponent(Button);
        bindPressScale(node, 0.9);
        node.on(Node.EventType.TOUCH_END, onClick);
        // 阴影
        drawCircle(createNode(node, 'Shadow', 0, -3), radius, colorFromHex('#1F2A50', 130));
        // 圆底（深蓝灰半透明，与原版一致）
        drawCircle(node, radius, colorFromHex('#3D4E78', 230), colorFromHex('#FFFFFF', 200), 2);
        // 图标 sprite（白色 PNG，44×44）
        const iconNode = createNode(node, 'Icon', 0, 2, 44, 44);
        const sprite = iconNode.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.color = colorFromHex('#FFFFFF');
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

    private createDebugArrow(name: string, x: number, y: number, glyph: string, onClick: () => void): Node {
        const node = createNode(this.node, name, x, y, 60, 60);
        node.addComponent(Button);
        bindPressScale(node, 0.9);
        node.on(Node.EventType.TOUCH_END, onClick);
        drawCircle(node, 26, colorFromHex('#FFFFFF', 90), colorFromHex('#FFFFFF', 180), 2);
        createLabel(node, 'Glyph', glyph, 0, 0, 24, colorFromHex('#FFFFFF', 230), 50, 50);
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
        // 3 个道具等距分布；v1.5.7：y -792 → -752 上移 40，与棋盘留出更大间距
        this.createBoosterButton('undo', -300, -752, onBooster);
        this.createBoosterButton('hint', 0, -752, onBooster);
        this.createBoosterButton('shuffle', 300, -752, onBooster);
    }

    private createBoosterButton(type: BoosterType, x: number, y: number, onBooster: (type: BoosterType) => void): void {
        const button = this.createOriginalBoosterButton(`${type}Button`, x, y, () => onBooster(type));
        this.createSpriteIcon(button, `${type}Icon`, BOOSTER_ICON_PATHS[type]);
        this.boosterLabels[type] = this.createBadge(button, `${type}Badge`, '0');
    }

    private createOriginalBoosterButton(name: string, x: number, y: number, onClick: () => void): Node {
        const radius = 76;
        const node = createNode(this.node, name, x, y, radius * 2 + 24, radius * 2 + 30);
        node.addComponent(Button);
        bindPressScale(node, 0.9);
        node.on(Node.EventType.TOUCH_END, onClick);

        drawCircle(createNode(node, 'Shadow', 0, -6), radius + 8, colorFromHex('#29334E', 130));
        drawCircle(createNode(node, 'OuterWhiteRing', 0, 1), radius + 6, colorFromHex('#F4F8FF'));
        drawCircle(createNode(node, 'OuterPurpleRing', 0, -1), radius + 2, colorFromHex('#8B8DAC'));
        drawCircle(createNode(node, 'InnerWhiteRing', 0, 2), radius - 3, colorFromHex('#EEF4F9'));
        drawCircle(createNode(node, 'InnerFace', 0, 0), radius - 10, colorFromHex('#536B6D'));
        drawCircle(createNode(node, 'InnerShade', 0, -4), radius - 14, colorFromHex('#40565A', 210));

        return node;
    }

    private createSpriteIcon(parent: Node, name: string, iconPath: string): void {
        const iconNode = createNode(parent, name, 0, 6, 90, 90);
        const sprite = iconNode.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.color = colorFromHex('#FFFFFF');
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
        const badge = createNode(parent, name, 36, -66, 58, 48);
        drawRect(createNode(badge, 'BadgeShadow', 0, -4, 58, 48), 58, 48, colorFromHex('#7B2430', 150), undefined, 0, 16);
        drawRect(badge, 58, 48, colorFromHex('#D94352'), colorFromHex('#8B2530'), 3, 16);
        return createLabel(badge, 'Count', text, 0, 0, 31, colorFromHex('#FFFFFF'), 58, 48);
    }
}
