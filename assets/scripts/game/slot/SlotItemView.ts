import { _decorator, Component } from 'cc';
import { TileRuntimeModel } from '../../data/models/TileModel';

const { ccclass } = _decorator;

@ccclass('SlotItemView')
export class SlotItemView extends Component {
    setup(_tile: TileRuntimeModel): void {}
}
