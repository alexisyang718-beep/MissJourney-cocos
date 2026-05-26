import { _decorator, Component } from 'cc';

const { ccclass } = _decorator;

@ccclass('DebugPanel')
export class DebugPanel extends Component {
    bind(_handlers: { onWin?: () => void; onLose?: () => void; onRestart?: () => void }): void {}
}
