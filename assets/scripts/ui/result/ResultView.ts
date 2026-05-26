import { _decorator, Component } from 'cc';
import { colorFromHex, createButton, createLabel, drawRect } from '../common/UiFactory';

const { ccclass } = _decorator;

@ccclass('ResultView')
export class ResultView extends Component {
    show(win: boolean, handlers: { onNext: () => void; onRetry: () => void; onHome: () => void }): void {
        this.node.active = true;
        this.node.removeAllChildren();
        drawRect(this.node, 760, 520, colorFromHex('#162044', 240), colorFromHex('#FFFFFF', 180), 3, 36);
        createLabel(this.node, 'Title', win ? 'LEVEL CLEAR' : 'GAME OVER', 0, 150, 56, colorFromHex(win ? '#6AFF8A' : '#FF6A6A'), 620, 86);
        createLabel(this.node, 'Tip', win ? 'All tiles matched.' : 'Tray is full.', 0, 72, 30, colorFromHex('#FFFFFF'), 620, 54);
        createButton(this.node, 'RetryButton', 'Retry', -150, -110, 220, 78, handlers.onRetry);
        createButton(this.node, 'NextButton', win ? 'Next' : 'Restart', 150, -110, 220, 78, win ? handlers.onNext : handlers.onRetry);
    }

    hide(): void {
        this.node.active = false;
        this.node.removeAllChildren();
    }
}
