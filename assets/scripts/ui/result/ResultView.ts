import { _decorator, Button, Component, EventTouch, Node, Sprite, UITransform, Vec3 } from 'cc';
import { ScreenAdapter } from '../common/ScreenAdapter';
import { bindPressScale, colorFromHex, createNode, drawRect, loadSpriteFrameFromResources } from '../common/UiFactory';

const { ccclass } = _decorator;

export interface ResultWinData {
    levelId?: number;
    nextLevelId?: number;
    chestProgress?: number;
    chestTarget?: number;
    title?: string;
    message?: string;
    backgroundPath?: string;
}

export interface ResultHandlers {
    onNext: () => void;
    onRetry: () => void;
    onHome: () => void;
    /** 复活: 不重启关卡, 只清空槽位继续游戏 */
    onRevive?: () => void;
    /** 胜利页展示数据: 第一版允许使用默认值 */
    winData?: ResultWinData;
}

const POPUP_WIDTH = 800;
const POPUP_HEIGHT = 1200;
const SUCCESS_BUTTON = { x: 0, y: -404, width: 392, height: 132 };
const FAIL_REVIVE_BUTTON = { x: -196, y: -404, width: 300, height: 132 };
const FAIL_RESTART_BUTTON = { x: 196, y: -404, width: 300, height: 132 };

@ccclass('ResultView')
export class ResultView extends Component {
    show(win: boolean, handlers: ResultHandlers): void {
        this.node.active = true;
        ScreenAdapter.applyFullscreen(this.node);
        this.node.setScale(new Vec3(1, 1, 1));

        if (this.hasAuthoredLayout()) {
            this.showAuthored(win, handlers);
            return;
        }

        this.node.removeAllChildren();
        this.renderFallback(win, handlers);
    }

    hide(): void {
        this.node.active = false;
        if (this.hasAuthoredLayout()) {
            this.setAuthoredVisible(false, false);
            return;
        }
        this.node.removeAllChildren();
    }

    private hasAuthoredLayout(): boolean {
        return !!this.node.getChildByName('SuccessPopup') && !!this.node.getChildByName('FailPopup');
    }

    private showAuthored(win: boolean, handlers: ResultHandlers): void {
        this.ensureOverlay(true);
        this.setAuthoredVisible(win, !win);
        if (win) {
            const popup = this.node.getChildByName('SuccessPopup');
            this.bindSceneButton(popup, handlers.onNext, 0.98);
            this.bindSceneButton(popup?.getChildByName('SuccessNextButton') ?? null, handlers.onNext, 0.94);
            return;
        }
        const failPopup = this.node.getChildByName('FailPopup');
        this.bindFailPopupFallback(failPopup, handlers);
        this.bindReviveButton(failPopup?.getChildByName('FailReviveButton') ?? null, handlers);
        this.bindSceneButton(failPopup?.getChildByName('FailRestartButton') ?? null, handlers.onRetry, 0.94);
    }

    private setAuthoredVisible(success: boolean, fail: boolean): void {
        const overlay = this.node.getChildByName('ResultOverlay');
        const successPopup = this.node.getChildByName('SuccessPopup');
        const failPopup = this.node.getChildByName('FailPopup');
        if (overlay) overlay.active = success || fail;
        if (successPopup) successPopup.active = success;
        if (failPopup) failPopup.active = fail;
    }

    private ensureOverlay(active: boolean): Node {
        const size = ScreenAdapter.fullSize();
        const overlay = this.node.getChildByName('ResultOverlay') ?? createNode(this.node, 'ResultOverlay', 0, 0, size.width, size.height);
        const transform = overlay.getComponent(UITransform) ?? overlay.addComponent(UITransform);
        transform.setContentSize(size.width, size.height);
        overlay.setSiblingIndex(0);
        overlay.active = active;
        drawRect(overlay, size.width, size.height, colorFromHex('#000000', 180), undefined, 0, 0);
        return overlay;
    }

    private renderFallback(win: boolean, handlers: ResultHandlers): void {
        this.ensureOverlay(true);

        const popup = createNode(this.node, win ? 'SuccessPopup' : 'FailPopup', 0, 0, POPUP_WIDTH, POPUP_HEIGHT);
        const sprite = popup.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources(win ? 'newtheme/popup_success' : 'newtheme/popup_fail', (frame) => {
            if (frame && sprite.isValid) sprite.spriteFrame = frame;
        });

        if (win) {
            const btn = this.createHotspot(popup, 'SuccessNextButton', SUCCESS_BUTTON);
            this.bindSceneButton(popup, handlers.onNext, 0.98);
            this.bindSceneButton(btn, handlers.onNext, 0.94);
            return;
        }
        const revive = this.createHotspot(popup, 'FailReviveButton', FAIL_REVIVE_BUTTON);
        const restart = this.createHotspot(popup, 'FailRestartButton', FAIL_RESTART_BUTTON);
        this.bindFailPopupFallback(popup, handlers);
        this.bindReviveButton(revive, handlers);
        this.bindSceneButton(restart, handlers.onRetry, 0.94);
    }

    private createHotspot(parent: Node, name: string, cfg: { x: number; y: number; width: number; height: number }): Node {
        return createNode(parent, name, cfg.x, cfg.y, cfg.width, cfg.height);
    }

    private bindFailPopupFallback(node: Node | null, handlers: ResultHandlers): void {
        if (!node) return;
        node.off(Node.EventType.TOUCH_END);
        node.on(Node.EventType.TOUCH_END, (event: EventTouch) => {
            const transform = node.getComponent(UITransform);
            if (!transform) return;
            const loc = event.getUILocation();
            const local = transform.convertToNodeSpaceAR(new Vec3(loc.x, loc.y, 0));
            if (local.y < -540 || local.y > -260) return;
            event.propagationStopped = true;
            if (local.x < 0) this.runRevive(node.getChildByName('FailReviveButton'), handlers);
            else handlers.onRetry();
        });
    }

    private runRevive(node: Node | null, handlers: ResultHandlers): void {
        const button = node?.getComponent(Button);
        if (button) button.interactable = false;
        import('../../core/AdManager').then(({ Ad }) => {
            Ad.showRewarded({
                onReward: () => (handlers.onRevive ?? handlers.onRetry)(),
                onClose: () => {},
                onError: () => {
                    if (button?.isValid) button.interactable = true;
                },
            });
        });
    }

    private bindReviveButton(node: Node | null, handlers: ResultHandlers): void {
        if (!node) return;
        this.bindSceneButton(node, () => this.runRevive(node, handlers), 0.94);
    }

    private bindSceneButton(node: Node | null, onClick: () => void, pressedScale: number): void {
        if (!node) return;
        let transform = node.getComponent(UITransform);
        if (!transform) transform = node.addComponent(UITransform);
        if (transform.contentSize.width <= 0 || transform.contentSize.height <= 0) {
            transform.setContentSize(180, 120);
        }
        let button = node.getComponent(Button);
        if (!button) button = node.addComponent(Button);
        button.interactable = true;
        node.off(Node.EventType.TOUCH_END);
        bindPressScale(node, pressedScale);
        node.on(Node.EventType.TOUCH_END, (event: EventTouch) => {
            event.propagationStopped = true;
            onClick();
        });
    }
}
