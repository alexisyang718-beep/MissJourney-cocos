import { _decorator, Component } from 'cc';

const { ccclass } = _decorator;

@ccclass('ResultView')
export class ResultView extends Component {
    show(_win: boolean, _handlers: { onNext: () => void; onRetry: () => void; onHome: () => void }): void {}
    hide(): void {}
}
