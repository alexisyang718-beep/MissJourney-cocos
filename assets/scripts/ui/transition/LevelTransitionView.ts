import { _decorator, Button, Component, Label, Node, Sprite, tween, Vec3 } from 'cc';
import { LevelModel } from '../../data/models/LevelModel';
import { ScreenAdapter } from '../common/ScreenAdapter';
import { UI_LAYOUT } from '../common/UILayoutConfig';
import { bindPressScale, colorFromHex, createLabel, createNode, drawRect, loadSpriteFrameFromResources } from '../common/UiFactory';

const { ccclass } = _decorator;

const TRANSITION_FONT_FAMILY = 'Arial Rounded MT Bold';

interface LandmarkInfo {
    title: string;
    description: string;
}

const LEVEL_LANDMARKS: Record<number, LandmarkInfo> = {
    1: {
        title: 'Provence Lavender',
        description: 'Walk through purple fields and warm French sunlight before your journey begins.',
    },
    2: {
        title: 'Eiffel Tower',
        description: 'A Paris landmark rises above the river as the next puzzle opens in the city of lights.',
    },
    3: {
        title: 'Palace of Versailles',
        description: 'Explore royal gardens and golden halls inspired by one of France\'s most famous palaces.',
    },
    4: {
        title: 'Iguazu Falls',
        description: 'Step into roaring waterfalls and tropical mist on the border of Argentina.',
    },
    5: {
        title: 'Perito Moreno Glacier',
        description: 'A wall of blue ice sets the scene for a crisp new challenge in Patagonia.',
    },
    6: {
        title: 'Los Glaciares National Park',
        description: 'Snowy peaks and glacier valleys guide you deeper into Argentina\'s wild south.',
    },
    7: {
        title: 'Talampaya National Park',
        description: 'Red cliffs and desert canyons bring a warm, rugged stage to the next level.',
    },
    8: {
        title: 'Monte Leon National Park',
        description: 'Coastal cliffs and open sea winds create a calm but tricky stop on the route.',
    },
    9: {
        title: 'Stockholm Old Town',
        description: 'Colorful streets and Nordic charm welcome you to Sweden\'s historic heart.',
    },
    10: {
        title: 'Abisko Northern Lights',
        description: 'A glowing Arctic sky lights up the board with a cold and magical atmosphere.',
    },
    11: {
        title: 'Icehotel',
        description: 'Frozen rooms and crystal-blue ice make this level feel quiet, sharp, and bright.',
    },
    12: {
        title: 'Gothenburg Archipelago',
        description: 'Islands, sea air, and gentle waves shape the next Scandinavian puzzle.',
    },
    13: {
        title: 'Vasa Museum',
        description: 'Step inside Sweden\'s maritime history and uncover a new set of layered tiles.',
    },
    14: {
        title: 'Kiruna Iron Mine',
        description: 'A northern mining town brings deep colors and a tougher challenge ahead.',
    },
    15: {
        title: 'Statue of Liberty',
        description: 'Begin the American chapter with a bright harbor and an iconic symbol of freedom.',
    },
    16: {
        title: 'Grand Canyon',
        description: 'Vast cliffs and deep shadows frame the next puzzle across the desert canyon.',
    },
    17: {
        title: 'Yellowstone National Park',
        description: 'Geysers, forests, and wild nature set the scene for a lively new board.',
    },
    18: {
        title: 'Times Square',
        description: 'Neon lights and city energy bring a fast, dazzling stop to your journey.',
    },
    19: {
        title: 'Golden Gate Bridge',
        description: 'Cross a red bridge above the bay and prepare for the next strategic puzzle.',
    },
    20: {
        title: 'Statue of Liberty',
        description: 'Return to the harbor for the final stop in this first travel collection.',
    },
};

export interface LevelTransitionHandlers {
    onContinue: () => void;
}

@ccclass('LevelTransitionView')
export class LevelTransitionView extends Component {
    show(level: LevelModel, handlers: LevelTransitionHandlers): void {
        this.node.active = true;
        this.node.removeAllChildren();
        ScreenAdapter.applyFullscreen(this.node);

        const cfg = UI_LAYOUT.transition;
        const size = ScreenAdapter.fullSize();
        const bg = createNode(this.node, 'TransitionBg', 0, 0, size.width, size.height);
        const bgSprite = bg.addComponent(Sprite);
        bgSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources(level.background ?? 'art/bg/levelbg_france_49_v2', (frame) => {
            if (frame) bgSprite.spriteFrame = frame;
        });

        const blueOverlay = createNode(this.node, 'BlueOverlay', 0, 0, size.width, size.height);
        drawRect(blueOverlay, size.width, size.height, colorFromHex('#2F6BFF', cfg.overlayAlpha), undefined, 0, 0);

        const info = LEVEL_LANDMARKS[level.id] ?? {
            title: level.name,
            description: 'A new destination is ready. Clear the board and continue your journey.',
        };

        const titleLines = this.formatTitle(info.title, cfg.longTitleWordThreshold).split('\n');
        const titleLineHeight = Math.round(cfg.titleFontSize * cfg.titleLineHeightRatio);
        const firstTitleLineY = cfg.titleY + (titleLines.length - 1) * titleLineHeight / 2;
        titleLines.forEach((line, index) => {
            const title = createLabel(this.node, `LandmarkTitle_${index}`, line, 0, firstTitleLineY - index * titleLineHeight, cfg.titleFontSize, colorFromHex('#FFFFFF'), size.width * cfg.titleWidthRatio, titleLineHeight);
            title.fontFamily = TRANSITION_FONT_FAMILY;
            title.lineHeight = titleLineHeight;
            title.overflow = Label.Overflow.SHRINK;
        });
        const lastTitleLineY = firstTitleLineY - (titleLines.length - 1) * titleLineHeight;
        const titleToLevelGap = cfg.titleY - cfg.levelY;
        const levelToDescGap = cfg.levelY - cfg.descY;
        const levelY = lastTitleLineY - titleToLevelGap;
        const descY = levelY - levelToDescGap;

        const levelLabel = createLabel(this.node, 'LevelLabel', `LEVEL ${level.id}`, 0, levelY, cfg.levelFontSize, colorFromHex('#FFE8A4'), cfg.levelWidth, cfg.levelHeight);
        levelLabel.fontFamily = TRANSITION_FONT_FAMILY;

        const desc = createLabel(this.node, 'Description', info.description, 0, descY, cfg.descFontSize, colorFromHex('#EAF3FF'), size.width * cfg.descWidthRatio, cfg.descHeight);
        desc.fontFamily = TRANSITION_FONT_FAMILY;
        desc.lineHeight = Math.round(cfg.descFontSize * 1.25);
        desc.overflow = Label.Overflow.SHRINK;

        const buttonW = ScreenAdapter.responsiveWidth(cfg.buttonWidth, cfg.buttonHorizontalPadding, cfg.buttonMinWidth);
        const button = createNode(this.node, 'ContinueButton', 0, cfg.buttonY, buttonW, cfg.buttonHeight);
        button.setScale(new Vec3(cfg.buttonScale, cfg.buttonScale, 1));
        const buttonBg = createNode(button, 'ContinueBg', 0, 0, buttonW, cfg.buttonHeight);
        const buttonSprite = buttonBg.addComponent(Sprite);
        buttonSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        loadSpriteFrameFromResources(cfg.buttonPath, (frame) => {
            if (frame) buttonSprite.spriteFrame = frame;
        });
        const btnText = createLabel(button, 'ContinueText', 'CONTINUE', 0, Math.round(cfg.buttonHeight * cfg.buttonTextYRatio), Math.round(cfg.buttonHeight * cfg.buttonFontSizeRatio), colorFromHex('#FFFFFF'), buttonW, cfg.buttonHeight);
        btnText.fontFamily = TRANSITION_FONT_FAMILY;
        button.addComponent(Button);
        bindPressScale(button, 0.95);
        button.on(Node.EventType.TOUCH_END, handlers.onContinue);

        this.node.setScale(new Vec3(1.02, 1.02, 1));
        tween(this.node)
            .to(0.22, { scale: new Vec3(1, 1, 1) })
            .start();
    }

    private formatTitle(title: string, threshold: number): string {
        const words = title.trim().split(/\s+/).filter(Boolean);
        if (words.length <= 1 || title.length <= threshold) return title;
        if (words.length >= 3 && words.slice(-2).join(' ') === 'National Park') {
            return `${words.slice(0, -2).join(' ')}\nNational Park`;
        }
        const splitIndex = Math.ceil(words.length / 2);
        return `${words.slice(0, splitIndex).join(' ')}\n${words.slice(splitIndex).join(' ')}`;
    }

    hide(): void {
        this.node.active = false;
        this.node.removeAllChildren();
    }
}
