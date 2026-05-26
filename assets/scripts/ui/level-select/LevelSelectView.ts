import { _decorator, Component } from 'cc';
import { LevelId } from '../../core/Types';

const { ccclass } = _decorator;

@ccclass('LevelSelectView')
export class LevelSelectView extends Component {
    bind(_handlers: { onSelectLevel: (levelId: LevelId) => void }): void {}
    setLevels(_levelIds: LevelId[]): void {}
}
