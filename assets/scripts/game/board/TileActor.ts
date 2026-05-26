import { _decorator, Component } from 'cc';
import { TileRuntimeModel } from '../../data/models/TileModel';

const { ccclass } = _decorator;

@ccclass('TileActor')
export class TileActor extends Component {
    setup(_tile: TileRuntimeModel, _onClick: (tile: TileRuntimeModel) => void): void {}
    setClickable(_clickable: boolean): void {}
}
