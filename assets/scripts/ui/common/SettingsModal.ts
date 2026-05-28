import { _decorator, Button, Component, Node, tween, Vec3 } from 'cc';
import { GAME_CONFIG } from '../../core/Constants';
import {
    bindPressScale,
    colorFromHex,
    createLabel,
    createNode,
    drawCircle,
    drawRect,
} from './UiFactory';

const { ccclass } = _decorator;

const SETTINGS_KEY = 'tile-explorer:settings:v1';
const APP_VERSION = '1.5.0';

export interface SettingsState {
    music: boolean;
    sfx: boolean;
    voice: boolean;
    vibrate: boolean;
}

const DEFAULT_SETTINGS: SettingsState = {
    music: true,
    sfx: true,
    voice: false,
    vibrate: true,
};

export class SettingsStore {
    private static cache: SettingsState | null = null;

    static load(): SettingsState {
        if (this.cache) return this.cache;
        try {
            const g = globalThis as unknown as { localStorage?: Storage };
            const raw = g.localStorage?.getItem(SETTINGS_KEY);
            if (raw) {
                const parsed = JSON.parse(raw) as Partial<SettingsState>;
                this.cache = { ...DEFAULT_SETTINGS, ...parsed };
                return this.cache;
            }
        } catch (_e) {
            // ignore
        }
        this.cache = { ...DEFAULT_SETTINGS };
        return this.cache;
    }

    static save(state: SettingsState): void {
        this.cache = { ...state };
        try {
            const g = globalThis as unknown as { localStorage?: Storage };
            g.localStorage?.setItem(SETTINGS_KEY, JSON.stringify(state));
        } catch (_e) {
            // ignore
        }
    }
}

export interface SettingsModalHandlers {
    onClose: () => void;
}

interface ToggleButtonRefs {
    bg: Node;
    glyphLabel: import('cc').Label;
    /** 状态字段名 */
    field: keyof SettingsState;
}

/**
 * 设置弹窗（v1.5）。
 * 视觉：奶油色圆角弹窗，顶部蓝色"设置"标题胶囊，5 个开关按钮（音乐/音效/语音/震动/通知占位），
 * 下方语言/客服按钮，最底部隐私政策/服务条款 + 版本号。
 *
 * 真实工作：音乐/音效/震动开关存 localStorage（暂未接入 AudioFeedback，先做 UI）。
 * 占位：语言/客服/通知 toast。
 */
@ccclass('SettingsModal')
export class SettingsModal extends Component {
    private handlers: SettingsModalHandlers | null = null;
    private state: SettingsState = SettingsStore.load();
    private toggleRefs: ToggleButtonRefs[] = [];

    show(handlers: SettingsModalHandlers): void {
        this.handlers = handlers;
        this.state = SettingsStore.load();
        this.node.active = true;
        this.node.removeAllChildren();
        this.toggleRefs = [];
        this.buildMask();
        this.buildPanel();

        // 弹出动画
        this.node.setScale(new Vec3(0.6, 0.6, 1));
        tween(this.node)
            .to(0.18, { scale: new Vec3(1.05, 1.05, 1) })
            .to(0.08, { scale: new Vec3(1, 1, 1) })
            .start();
    }

    hide(): void {
        this.node.active = false;
        this.node.removeAllChildren();
    }

    private buildMask(): void {
        const mask = createNode(this.node, 'SettingsMask', 0, 0, GAME_CONFIG.designWidth, GAME_CONFIG.designHeight);
        drawRect(mask, GAME_CONFIG.designWidth, GAME_CONFIG.designHeight, colorFromHex('#000000', 150), undefined, 0, 0);
        // 点击遮罩 = 关闭
        mask.addComponent(Button);
        mask.on(Node.EventType.TOUCH_END, () => this.handlers?.onClose());
    }

    private buildPanel(): void {
        const w = 880;
        const h = 1200;
        const panel = createNode(this.node, 'SettingsPanel', 0, 0, w, h);
        // 拦截透传：阻止点击穿到 mask
        panel.addComponent(Button);
        panel.on(Node.EventType.TOUCH_END, () => { /* swallow */ });

        // 主体：奶油色背景
        drawRect(panel, w, h, colorFromHex('#FFF6E5'), colorFromHex('#A57833'), 4, 36);

        // 顶部蓝色标题胶囊
        const titleCap = createNode(panel, 'TitleCap', 0, h / 2 - 30, 360, 110);
        drawRect(titleCap, 360, 110, colorFromHex('#4A82CC'), colorFromHex('#FFFFFF', 220), 4, 50);
        createLabel(titleCap, 'TitleText', '设  置', 0, 0, 48, colorFromHex('#FFFFFF'), 360, 110);

        // 关闭按钮（右上红圆 X）
        const close = createNode(panel, 'CloseBtn', w / 2 - 50, h / 2 - 30, 80, 80);
        close.addComponent(Button);
        bindPressScale(close, 0.9);
        close.on(Node.EventType.TOUCH_END, () => this.handlers?.onClose());
        drawCircle(createNode(close, 'Shadow', 0, -3), 36, colorFromHex('#7B2430', 180));
        drawCircle(close, 36, colorFromHex('#E94457'), colorFromHex('#FFFFFF', 220), 3);
        createLabel(close, 'X', '✕', 0, 0, 44, colorFromHex('#FFFFFF'), 80, 80);

        // 第 1 块：5 个开关按钮（音乐/音效/语音/震动/通知）
        const togglesY = h / 2 - 220;
        this.buildToggleRow(panel, 0, togglesY);

        // 第 2 块：加入我们（FB / 朋友）
        const socialY = togglesY - 250;
        this.buildSocialRow(panel, 0, socialY);

        // 第 3 块：语言 / 客户支持
        const langY = socialY - 260;
        this.buildLanguageRow(panel, 0, langY);

        // 第 4 块：底部链接
        const linkY = -h / 2 + 130;
        createLabel(panel, 'PrivacyLink', '[ 隐私政策 ]', -160, linkY, 26, colorFromHex('#7A4A1E', 200), 240, 48);
        createLabel(panel, 'TermsLink', '[ 服务条款 ]', 160, linkY, 26, colorFromHex('#7A4A1E', 200), 240, 48);

        // 版本号
        createLabel(panel, 'Version', `版本 ${APP_VERSION}`, 0, -h / 2 + 60, 24, colorFromHex('#A57833'), 400, 40);
    }

    private buildToggleRow(parent: Node, x: number, y: number): void {
        const items: Array<{ field: keyof SettingsState | null; glyph: string; tip?: string }> = [
            { field: 'music', glyph: '♪' },
            { field: 'sfx', glyph: '🔊' },
            { field: 'voice', glyph: '🗣' },
            { field: 'vibrate', glyph: '📳' },
            { field: null, glyph: '🔔', tip: '通知功能敬请期待' }, // 通知占位
        ];
        const btnSize = 130;
        const gap = 18;
        const totalW = items.length * btnSize + (items.length - 1) * gap;
        const startX = x - totalW / 2 + btnSize / 2;
        items.forEach((item, idx) => {
            const bx = startX + idx * (btnSize + gap);
            const node = createNode(parent, `Toggle_${item.field ?? `n${idx}`}`, bx, y, btnSize, btnSize);
            node.addComponent(Button);
            bindPressScale(node, 0.92);
            const isOn = item.field ? this.state[item.field] : true;
            this.drawToggleButton(node, btnSize / 2 - 8, isOn);
            const label = createLabel(node, 'Glyph', item.glyph, 0, 4, 56, colorFromHex('#FFFFFF'), btnSize, btnSize);

            if (item.field) {
                const ref: ToggleButtonRefs = { bg: node, glyphLabel: label, field: item.field };
                this.toggleRefs.push(ref);
                const fieldName = item.field;
                node.on(Node.EventType.TOUCH_END, () => {
                    this.state[fieldName] = !this.state[fieldName];
                    SettingsStore.save(this.state);
                    this.refreshToggle(ref);
                });
            } else {
                node.on(Node.EventType.TOUCH_END, () => this.toast(item.tip ?? ''));
                // 红色角标 ×50
                const badge = createNode(node, 'Badge', btnSize / 2 - 14, btnSize / 2 - 14, 56, 36);
                drawRect(badge, 56, 36, colorFromHex('#E94457'), colorFromHex('#FFFFFF'), 2, 18);
                createLabel(badge, 'BadgeText', '×50', 0, 0, 22, colorFromHex('#FFFFFF'), 56, 36);
            }
        });
    }

    private drawToggleButton(node: Node, radius: number, isOn: boolean): void {
        // clear 之前的 graphics 重画
        const fill = isOn ? colorFromHex('#5DBE3F') : colorFromHex('#7C8A99');
        const stroke = isOn ? colorFromHex('#2D7916') : colorFromHex('#566573');
        drawCircle(node, radius, fill, stroke, 4);
    }

    private refreshToggle(ref: ToggleButtonRefs): void {
        const isOn = this.state[ref.field];
        this.drawToggleButton(ref.bg, 65 - 8, isOn);
        // 文字颜色保持白；isOn=false 时淡化
        ref.glyphLabel.color = colorFromHex('#FFFFFF', isOn ? 255 : 180);
    }

    private buildSocialRow(parent: Node, x: number, y: number): void {
        const w = 700;
        const h = 180;
        const card = createNode(parent, 'SocialCard', x, y, w, h);
        drawRect(card, w, h, colorFromHex('#FFFFFF', 230), colorFromHex('#A57833', 180), 2, 24);
        createLabel(card, 'SocialTitle', '加入我们！', -240, 50, 30, colorFromHex('#7A4A1E'), 200, 50);

        // FB 按钮
        const fb = createNode(card, 'FbBtn', 110, 0, 140, 110);
        fb.addComponent(Button);
        bindPressScale(fb, 0.92);
        drawRect(fb, 140, 110, colorFromHex('#1877F2'), colorFromHex('#FFFFFF'), 2, 22);
        createLabel(fb, 'FbText', 'F', 0, 4, 64, colorFromHex('#FFFFFF'), 140, 110);
        fb.on(Node.EventType.TOUCH_END, () => this.toast('Facebook 分享功能敬请期待'));

        // 朋友邀请
        const friend = createNode(card, 'FriendBtn', 270, 0, 140, 110);
        friend.addComponent(Button);
        bindPressScale(friend, 0.92);
        drawRect(friend, 140, 110, colorFromHex('#3D89F5'), colorFromHex('#FFFFFF'), 2, 22);
        createLabel(friend, 'FriendIcon', '👥', 0, 4, 56, colorFromHex('#FFFFFF'), 140, 110);
        friend.on(Node.EventType.TOUCH_END, () => this.toast('朋友邀请功能敬请期待'));
    }

    private buildLanguageRow(parent: Node, x: number, y: number): void {
        // 语言（橙色长按钮）
        const langBtn = createNode(parent, 'LangBtn', x, y + 60, 600, 100);
        langBtn.addComponent(Button);
        bindPressScale(langBtn, 0.95);
        drawRect(langBtn, 600, 100, colorFromHex('#FF8B3F'), colorFromHex('#B85819'), 3, 28);
        createLabel(langBtn, 'LangText', '语 言', 0, 4, 38, colorFromHex('#FFFFFF'), 600, 100);
        langBtn.on(Node.EventType.TOUCH_END, () => this.toast('多语言切换敬请期待'));

        // 客户支持（蓝色长按钮）
        const supportBtn = createNode(parent, 'SupportBtn', x, y - 60, 600, 100);
        supportBtn.addComponent(Button);
        bindPressScale(supportBtn, 0.95);
        drawRect(supportBtn, 600, 100, colorFromHex('#4A82CC'), colorFromHex('#244F8B'), 3, 28);
        createLabel(supportBtn, 'SupportText', '客户支持', 0, 4, 38, colorFromHex('#FFFFFF'), 600, 100);
        supportBtn.on(Node.EventType.TOUCH_END, () => this.toast('客服功能敬请期待'));
    }

    private toast(text: string): void {
        if (!text) return;
        const node = createNode(this.node, 'SettingsToast', 0, 700, 600, 100);
        drawRect(node, 600, 100, colorFromHex('#1F2A50', 220), colorFromHex('#FFFFFF', 200), 2, 24);
        createLabel(node, 'Text', text, 0, 0, 32, colorFromHex('#FFFFFF'), 600, 100);
        setTimeout(() => {
            if (node.isValid) node.destroy();
        }, 1500);
    }
}
