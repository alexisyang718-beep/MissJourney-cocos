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
        const back = createRoundButton(this.node, 'BackButton', '‹', -455, 840, 44, onRestart);
        drawCircle(back, 44, colorFromHex('#315E9D', 180), colorFromHex('#FFFFFF', 150), 2);
        this.titleLabel = createLabel(this.node, 'Title', '关卡 1', 0, 842, 42, colorFromHex('#FFFFFF'), 360, 70);
    }

    private createScorePanel(): void {
        // 顶部右侧: 剩余牌数 (用 icon_flag 装饰)
        const remainNode = createNode(this.node, 'RemainPanel', 360, 842, 220, 64);
        drawRect(remainNode, 220, 64, colorFromHex('#1F2A50', 220), colorFromHex('#FFFFFF', 150), 2, 18);
        const flagNode = createNode(remainNode, 'FlagIcon', -76, 0, 44, 44);
        const flagSprite = flagNode.addComponent(Sprite);
        flagSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/ui/icon_flag', (frame) => { if (frame) flagSprite.spriteFrame = frame; });
        this.remainLabel = createLabel(remainNode, 'RemainText', '剩余 0', 18, 0, 26, colorFromHex('#FFFFFF'), 160, 60);

        // 顶部左下: Moves (用 icon_coin 装饰)
        const scoreNode = createNode(this.node, 'ScorePanel', -360, 842, 220, 64);
        drawRect(scoreNode, 220, 64, colorFromHex('#1F2A50', 220), colorFromHex('#FFFFFF', 150), 2, 18);
        const coinNode = createNode(scoreNode, 'CoinIcon', -76, 0, 44, 44);
        const coinSprite = coinNode.addComponent(Sprite);
        coinSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources('art/ui/icon_coin', (frame) => { if (frame) coinSprite.spriteFrame = frame; });
        this.scoreLabel = createLabel(scoreNode, 'ScoreText', 'Moves 0', 18, 0, 26, colorFromHex('#FFFFFF'), 160, 60);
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
