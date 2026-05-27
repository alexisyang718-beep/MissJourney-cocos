import { _decorator, Component, Sprite, tween, Vec3 } from 'cc';
import { colorFromHex, createButton, createLabel, createNode, drawRect, loadSpriteFrameFromResources } from '../common/UiFactory';

const { ccclass } = _decorator;

@ccclass('ResultView')
export class ResultView extends Component {
    show(win: boolean, handlers: { onNext: () => void; onRetry: () => void; onHome: () => void }): void {
        this.node.active = true;
        this.node.removeAllChildren();
        this.node.setScale(new Vec3(0.6, 0.6, 1));

        // 主面板
        drawRect(this.node, 760, 560, colorFromHex('#162044', 240), colorFromHex('#FFFFFF', 180), 3, 36);

        // 顶部装饰: win 用 deco_rainbow + deco_medal, lose 用 deco_ribbon
        const decoNode = createNode(this.node, 'TopDeco', 0, 210, 320, 110);
        const decoSprite = decoNode.addComponent(Sprite);
        decoSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        const decoPath = win ? 'art/ui/deco_rainbow' : 'art/ui/deco_ribbon';
        loadSpriteFrameFromResources(decoPath, (frame) => { if (frame) decoSprite.spriteFrame = frame; });

        if (win) {
            const medalNode = createNode(this.node, 'Medal', 0, 200, 140, 140);
            const medalSprite = medalNode.addComponent(Sprite);
            medalSprite.sizeMode = Sprite.SizeMode.CUSTOM;
            loadSpriteFrameFromResources('art/ui/deco_medal', (frame) => { if (frame) medalSprite.spriteFrame = frame; });
        }

        // 标题 + 副标题
        createLabel(this.node, 'Title', win ? 'LEVEL CLEAR' : 'GAME OVER', 0, 90, 56, colorFromHex(win ? '#6AFF8A' : '#FF6A6A'), 620, 86);
        createLabel(this.node, 'Tip', win ? 'All tiles matched!' : 'Tray is full.', 0, 20, 30, colorFromHex('#FFFFFF'), 620, 54);

        // 奖励行: win 时显示星星 + 奖杯
        if (win) {
            this.createRewardIcon(-120, -40, 'art/ui/icon_star');
            this.createRewardIcon(0, -40, 'art/ui/icon_trophy');
            this.createRewardIcon(120, -40, 'art/ui/icon_star');
        }

        createButton(this.node, 'RetryButton', 'Retry', -150, -160, 220, 78, handlers.onRetry);
        createButton(this.node, 'NextButton', win ? 'Next' : 'Restart', 150, -160, 220, 78, win ? handlers.onNext : handlers.onRetry);

        tween(this.node)
            .to(0.22, { scale: new Vec3(1.08, 1.08, 1) })
            .to(0.1, { scale: new Vec3(1, 1, 1) })
            .start();
    }

    hide(): void {
        this.node.active = false;
        this.node.removeAllChildren();
    }

    private createRewardIcon(x: number, y: number, iconPath: string): void {
        const node = createNode(this.node, `Reward_${iconPath.split('/').pop()}`, x, y, 80, 80);
        const sprite = node.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources(iconPath, (frame) => { if (frame) sprite.spriteFrame = frame; });
        node.setScale(new Vec3(0.2, 0.2, 1));
        tween(node)
            .delay(0.15)
            .to(0.18, { scale: new Vec3(1.15, 1.15, 1) })
            .to(0.1, { scale: new Vec3(1, 1, 1) })
            .start();
    }
}
