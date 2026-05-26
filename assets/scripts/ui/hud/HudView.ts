import { _decorator, Component, Label, Sprite } from 'cc';
import { BoosterType, TileId } from '../../core/Types';
import { GameSnapshot } from '../../game/flow/GameSession';
import { colorFromHex, createLabel, createNode, createRoundButton, drawCircle, drawRect, loadSpriteFrameFromResources } from '../common/UiFactory';

const { ccclass } = _decorator;

const BOOSTER_ICON_PATHS: Record<BoosterType | 'lightning', string> = {
    undo: 'art/ui/booster_undo',
    hint: 'art/ui/booster_hint',
    shuffle: 'art/ui/booster_shuffle',
    lightning: 'art/ui/booster_rocket',
};

@ccclass('HudView')
export class HudView extends Component {
    private titleLabel: Label | null = null;
    private boosterLabels: Partial<Record<BoosterType, Label>> = {};

    bind(handlers: { onBack: () => void; onRestart: () => void; onTileDebugSelect?: (tileId: TileId) => void; onBooster: (type: BoosterType) => void }): void {
        this.node.removeAllChildren();
        this.createTopBar(handlers.onRestart);
        this.createBottomBoosters(handlers.onBooster);
    }

    updateSnapshot(snapshot: GameSnapshot): void {
        if (this.titleLabel) this.titleLabel.string = `关卡 ${snapshot.levelId ?? 1}`;
        (Object.keys(snapshot.boosters) as BoosterType[]).forEach((type) => {
            const label = this.boosterLabels[type];
            if (label) label.string = String(snapshot.boosters[type]);
        });
    }

    private createTopBar(onRestart: () => void): void {
        const back = createRoundButton(this.node, 'BackButton', '‹', -455, 840, 44, onRestart);
        drawCircle(back, 44, colorFromHex('#315E9D', 180), colorFromHex('#FFFFFF', 150), 2);
        this.titleLabel = createLabel(this.node, 'Title', '关卡 1', 0, 842, 42, colorFromHex('#FFFFFF'), 360, 70);
    }

    private createBottomBoosters(onBooster: (type: BoosterType) => void): void {
        this.createBoosterButton('undo', -330, -792, onBooster);
        this.createBoosterButton('hint', -110, -792, onBooster);
        this.createBoosterButton('shuffle', 110, -792, onBooster);
        const lightning = this.createCircleIconButton('LightningButton', BOOSTER_ICON_PATHS.lightning, 330, -792, 72, () => onBooster('shuffle'));
        const lock = createLabel(lightning, 'Lock', '🔒', 0, -54, 24, colorFromHex('#FFFFFF'), 72, 34);
        lock.node.setSiblingIndex(99);
    }

    private createBoosterButton(type: BoosterType, x: number, y: number, onBooster: (type: BoosterType) => void): void {
        const button = this.createCircleIconButton(`${type}Button`, BOOSTER_ICON_PATHS[type], x, y, 72, () => onBooster(type));
        const lock = createLabel(button, `${type}Lock`, '🔒', 0, -54, 24, colorFromHex('#FFFFFF'), 72, 34);
        lock.node.setSiblingIndex(98);
        const badge = createNode(button, `${type}Badge`, 48, 48, 40, 32);
        drawRect(badge, 40, 32, colorFromHex('#FF6B35'), colorFromHex('#FFFFFF'), 2, 16);
        this.boosterLabels[type] = createLabel(badge, 'Count', '0', 0, 0, 20, colorFromHex('#FFFFFF'), 40, 32);
    }

    private createCircleIconButton(name: string, iconPath: string, x: number, y: number, radius: number, onClick: () => void) {
        const node = createRoundButton(this.node, name, '', x, y, radius, onClick);
        const iconNode = createNode(node, `${name}IconSprite`, 0, 6, 78, 78);
        const sprite = iconNode.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources(iconPath, (frame) => {
            if (frame) sprite.spriteFrame = frame;
        });
        return node;
    }
}
