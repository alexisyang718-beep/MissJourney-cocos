import { AudioClip, AudioSource, Node, resources } from 'cc';
import type { FeedbackSound, LevelAudioTheme } from '../../data/models/LevelThemeModel';
import { Haptic } from '../../core/HapticManager';

const DEFAULT_SOUND_PATHS: Record<FeedbackSound, string> = {
    click: 'audio/sfx/tile_click',
    match: 'audio/sfx/match',
    hint: 'audio/sfx/hint',
    shuffle: 'audio/sfx/shuffle',
    undo: 'audio/sfx/undo',
    win: 'audio/sfx/win',
    fail: 'audio/sfx/fail',
};

const DEFAULT_BGM_PATH = 'audio/bgm/bgm_game';
const DEFAULT_BGM_VOLUME = 0.25;

export type { FeedbackSound };

export class AudioFeedback {
    private sfxSource: AudioSource;
    private bgmSource: AudioSource;
    private cache = new Map<string, AudioClip>();
    private theme: LevelAudioTheme = {};
    private currentBgmPath = '';

    constructor(host: Node) {
        this.sfxSource = host.getComponent(AudioSource) ?? host.addComponent(AudioSource);
        const bgmNode = new Node('BGMSource');
        bgmNode.layer = host.layer;
        host.addChild(bgmNode);
        this.bgmSource = bgmNode.addComponent(AudioSource);
    }

    configure(theme?: LevelAudioTheme): void {
        this.theme = theme ?? {};
    }

    play(sound: FeedbackSound, volume = 1): void {
        const cfg = this.theme.sfx?.[sound];
        if (cfg?.enabled === false) return;
        // 瓷砖消除统一震动：所有消除路径（普通三消 + 各种 golden 消除）都会播 'match' 音效，
        // 挂在这里可一处覆盖全部消除，且与 combo 动画的脉冲自然叠加。
        // click（点击）不震，避免每点一下都震得太吵；按钮的释放震动另由 UI 层处理。
        if (sound === 'match') {
            Haptic.pulse(0.18);
        }
        const path = cfg?.path ?? DEFAULT_SOUND_PATHS[sound];
        const finalVolume = volume * (cfg?.volume ?? 1);
        const cached = this.cache.get(path);
        if (cached) {
            this.sfxSource.playOneShot(cached, finalVolume);
            return;
        }
        resources.load(path, AudioClip, (error, clip) => {
            if (error || !clip) return;
            this.cache.set(path, clip);
            this.sfxSource.playOneShot(clip, finalVolume);
        });
    }

    playBgm(volume?: number): void {
        const cfg = this.theme.bgm;
        if (cfg?.enabled === false) {
            this.stopBgm();
            return;
        }
        const path = cfg?.path ?? DEFAULT_BGM_PATH;
        const finalVolume = volume ?? cfg?.volume ?? DEFAULT_BGM_VOLUME;
        if (this.currentBgmPath === path && this.bgmSource.clip) {
            this.bgmSource.volume = finalVolume;
            if (!this.bgmSource.playing) this.bgmSource.play();
            return;
        }
        resources.load(path, AudioClip, (error, clip) => {
            if (error || !clip) return;
            this.currentBgmPath = path;
            this.bgmSource.clip = clip;
            this.bgmSource.loop = true;
            this.bgmSource.volume = finalVolume;
            this.bgmSource.play();
        });
    }

    stopBgm(): void {
        this.bgmSource.stop();
        this.currentBgmPath = '';
    }
}
