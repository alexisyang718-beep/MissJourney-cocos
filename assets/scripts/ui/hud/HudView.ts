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

@ccclass('HudView')
export class HudView extends Component {
    private titleLabel: Label | null = null;
    private scoreLabel: Label | null = null;
    private remainLabel: Label | null = null;
    private comboLabel: Label | null = null;
    private boosterLabels: Partial<Record<BoosterType, Label>> = {};

    bind(handlers: { onBack: () => void; onRestart: () => void; onTileDebugSelect?: (tileId: TileId) => void; onBooster: (type: BoosterType) => void }): void {
        this.node.removeAllChildren();
        this.boosterLabels = {};
        this.createTopBar(handlers.onRestart);
        this.createScorePanel();
        this.createComboLabel();
        this.createBottomBoosters(handlers.onBooster);
    }

    updateSnapshot(snapshot: GameSnapshot): void {
        if (this.titleLabel) this.titleLabel.string = `关卡 ${snapshot.levelId ?? 1}`;
        if (this.remainLabel) this.remainLabel.string = `剩余 ${snapshot.remainingTiles}`;
        if (this.scoreLabel) this.scoreLabel.string = `Moves ${snapshot.moves}`;
        (Object.keys(snapshot.boosters) as BoosterType[]).forEach((type) => {
            const label = this.boosterLabels[type];
            if (label) label.string = String(snapshot.boosters[type]);
        });
    }

    /**
     * 显示一个 Combo 提示 (例: "MATCH!" "COMBO x2")。
     * 由 LevelFlowController 在三消时调用即可。
     */
    showCombo(text: string): void {
        if (this.comboLabel) playComboLabel(this.comboLabel, text);
    }

    private createTopBar(onRestart: () => void): void {
        // Back 按钮放在最左 (x=-490 r=44, 不与 Score 重叠)
        const back = createRoundButton(this.node, 'BackButton', '‹', -490, 842, 44, onRestart);
        drawCircle(back, 44, colorFromHex('#FFFFFF', 255), colorFromHex('#1F2A50', 200), 3);
        // 中间「关卡 N」白色胶囊 (居中)
        this.titleLabel = this.createCapsulePanel({
            name: 'TitlePanel', x: 0, y: 842, width: 220, height: 86,
            iconHex: '#5B7DBF', iconSymbol: '★',
            text: '关卡 1', textHex: '#1A2A4F',
        });
    }

    private createScorePanel(): void {
        // 顶部左侧: Moves (x=-280, 半宽 130, 左边 -410, 与 Back x=-490 半径 44 不重叠)
        this.scoreLabel = this.createCapsulePanel({
            name: 'ScorePanel', x: -280, y: 842, width: 260, height: 86,
            iconHex: '#F4B33A', iconSymbol: '$',
            text: 'Moves 0', textHex: '#1A2A4F',
        });
        // 顶部右侧: 剩余 (x=280)
        this.remainLabel = this.createCapsulePanel({
            name: 'RemainPanel', x: 280, y: 842, width: 260, height: 86,
            iconHex: '#E25C7A', iconSymbol: '⏱',
            text: '剩余 0', textHex: '#1A2A4F',
        });
    }

    /**
     * 原版风格白色胶囊: 白底 + 深蓝细边 + 内嵌彩色圆形徽章 + 文字
     * 参考截图 IMG_4553: 顶部 3 个胶囊布局
     */
    private createCapsulePanel(opts: {
        name: string; x: number; y: number; width: number; height: number;
        iconHex: string; iconSymbol: string;
        text: string; textHex: string;
    }): Label {
        const { name, x, y, width, height, iconHex, iconSymbol, text, textHex } = opts;
        const node = createNode(this.node, name, x, y, width, height);
        // 底层阴影
        const shadow = createNode(node, 'Shadow', 0, -4, width, height);
        drawRect(shadow, width, height, colorFromHex('#1A2A4F', 80), undefined, 0, height / 2);
        // 主体: 白底 + 深蓝细描边
        drawRect(node, width, height, colorFromHex('#FFFFFF'), colorFromHex('#3A4D7A', 220), 3, height / 2);
        // 顶部高光弧
        const hi = createNode(node, 'Highlight', 0, height / 4, width - 30, height / 5);
        drawRect(hi, width - 30, height / 5, colorFromHex('#FFFFFF', 180), undefined, 0, height / 8);
        // 左侧彩色圆形徽章
        const iconR = (height - 16) / 2;
        const iconNode = createNode(node, 'Icon', -width / 2 + iconR + 6, 0);
        drawCircle(iconNode, iconR, colorFromHex(iconHex), colorFromHex('#FFFFFF'), 3);
        createLabel(iconNode, 'IconText', iconSymbol, 0, 4, Math.round(iconR * 1.1), colorFromHex('#FFFFFF'), iconR * 2, iconR * 2);
        // 文字 (右侧偏中)
        const textOffsetX = iconR + 8;
        return createLabel(node, 'Text', text, textOffsetX, 0, 28, colorFromHex(textHex), width - textOffsetX * 2 - 16, height - 12);
    }

    private createComboLabel(): void {
        // 屏幕中央偏上的 Combo 弹幕,默认隐藏
        const node = createNode(this.node, 'ComboFx', 0, 380, 420, 120);
        this.comboLabel = createLabel(node, 'ComboText', '', 0, 0, 72, colorFromHex('#FFD93D'), 420, 120);
        node.active = false;
    }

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
