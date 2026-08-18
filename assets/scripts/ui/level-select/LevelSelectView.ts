import { _decorator, Component } from 'cc';

const { ccclass } = _decorator;

/**
 * 纯净版不提供关卡选择页。
 * 保留空组件是为了兼容 Cocos 场景中可能残留的脚本引用，避免 Missing Script。
 */
@ccclass('LevelSelectView')
export class LevelSelectView extends Component {}
