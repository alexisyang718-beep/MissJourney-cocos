import { _decorator, Component, tween, Vec3 } from 'cc';
import { colorFromHex, createButton, createLabel, drawRect } from '../common/UiFactory';

const { ccclass } = _decorator;

@ccclass('ResultView')
export class ResultView extends Component {
    show(win: boolean, handlers: { onNext: () => void; onRetry: () => void; onHome: () => void }): void {
        this.node.active = true;
        this.node.removeAllChildren();
        this.node.setScale(new Vec3(0.72, 0.72, 1));
        drawRect(this.node, 760, 520, colorFromHex('#162044', 240), colorFromHex('#FFFFFF', 180), 3, 36);
        createLabel(this.node, 'Title', win ? 'LEVEL CLEAR' : 'GAME OVER', 0, 150, 56, colorFromHex(win ? '#6AFF8A' : '#FF6A6A'), 620, 86);
        createLabel(this.node, 'Tip', win ? 'All tiles matched.' : 'Tray is full.', 0, 72, 30, colorFromHex('#FFFFFF'), 620, 54);
        createButton(this.node, 'RetryButton', 'Retry', -150, -110, 220, 78, handlers.onRetry);
        createButton(this.node, 'NextButton', win ? 'Next' : 'Restart', 150, -110, 220, 78, win ? handlers.onNext : handlers.onRetry);
        tween(this.node).to(0.18, { scale: new Vec3(1.04, 1.04, 1) }).to(0.08, { scale: new Vec3(1, 1, 1) }).start();
    }

    hide(): void {
        this.node.active = false;
        this.node.removeAllChildren();
    }
}
