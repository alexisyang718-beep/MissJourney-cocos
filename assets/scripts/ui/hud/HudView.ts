import { _decorator, Button, Component, Graphics, Label, Node, Sprite } from 'cc';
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

export interface HudHandlers {
    onBack: () => void;
    onRestart: () => void;
    onTileDebugSelect?: (tileId: TileId) => void;
    onBooster: (type: BoosterType) => void;
    /** 调试：跳到指定关卡（DEBUG_LEVEL_SWITCHER=true 时使用） */
    onGotoLevel?: (levelId: number) => void;
}

@ccclass('HudView')
export class HudView extends Component {
    private titleLabel: Label | null = null;
    private comboLabel: Label | null = null;
    private boosterLabels: Partial<Record<BoosterType, Label>> = {};
    private handlers: HudHandlers | null = null;
    private currentLevelId = 1;

    bind(handlers: HudHandlers): void {
        this.handlers = handlers;
        this.node.removeAllChildren();
        this.boosterLabels = {};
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
    }

    /** 屏幕中央 Combo 弹幕 */
    showCombo(text: string): void {
        if (this.comboLabel) playComboLabel(this.comboLabel, text);
    }

    // ----------------- 顶部 HUD -----------------

    private createTopBar(handlers: HudHandlers): void {
        const topY = 842;

        // 左侧两个圆形按钮：返回 + 设置
        this.createIconCircleButton('BackButton', -455, topY, '‹', handlers.onBack);
        this.createIconCircleButton('SettingsButton', -370, topY, '⚙', () => {
            // 占位：等 C 接入设置面板
            console.log('[HUD] settings clicked (todo)');
        });

        // 中间关卡文字
        this.titleLabel = createLabel(this.node, 'Title', 'Level 1', 0, topY + 2, 44, colorFromHex('#FFFFFF'), 360, 70);

        // 调试用左右跳关箭头
        if (DEBUG_LEVEL_SWITCHER) {
            this.createDebugArrow('LevelPrev', -120, topY, '◀', () => this.handlers?.onGotoLevel?.(Math.max(1, this.currentLevelId - 1)));
            this.createDebugArrow('LevelNext', 120, topY, '▶', () => this.handlers?.onGotoLevel?.(this.currentLevelId + 1));
        }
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
        this.createBoosterButton('undo', -360, -792, onBooster);
        this.createBoosterButton('hint', -120, -792, onBooster);
        this.createBoosterButton('shuffle', 120, -792, onBooster);
        this.createLightningButton(360, -792, () => onBooster('shuffle'));
    }

    private createBoosterButton(type: BoosterType, x: number, y: number, onBooster: (type: BoosterType) => void): void {
        const button = this.createOriginalBoosterButton(`${type}Button`, x, y, () => onBooster(type));
        this.createSpriteIcon(button, `${type}Icon`, BOOSTER_ICON_PATHS[type]);
        this.boosterLabels[type] = this.createBadge(button, `${type}Badge`, '0');
    }

    private createLightningButton(x: number, y: number, onClick: () => void): void {
        const button = this.createOriginalBoosterButton('LightningButton', x, y, onClick);
        this.createBoltIcon(button);
        this.createBadge(button, 'LightningBadge', '1');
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
