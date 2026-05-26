import { _decorator, Component } from 'cc';

const { ccclass } = _decorator;

@ccclass('HomeView')
export class HomeView extends Component {
    bind(_handlers: { onPlay: () => void }): void {}
}
