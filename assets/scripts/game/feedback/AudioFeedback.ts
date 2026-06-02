import { AudioClip, AudioSource, Node, resources } from 'cc';
import { FeedbackSound, LevelAudioTheme } from '../../data/models/LevelThemeModel';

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

export { FeedbackSound };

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
