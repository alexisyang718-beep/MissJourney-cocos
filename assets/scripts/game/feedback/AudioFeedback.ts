import { AudioClip, AudioSource, Node, resources } from 'cc';

export type FeedbackSound = 'click' | 'match' | 'hint' | 'shuffle' | 'undo' | 'win' | 'fail';

const SOUND_PATHS: Record<FeedbackSound, string> = {
    click: 'audio/sfx/tile_click',
    match: 'audio/sfx/match',
    hint: 'audio/sfx/hint',
    shuffle: 'audio/sfx/shuffle',
    undo: 'audio/sfx/undo',
    win: 'audio/sfx/win',
    fail: 'audio/sfx/fail',
};

export class AudioFeedback {
    private sfxSource: AudioSource;
    private bgmSource: AudioSource;
    private cache = new Map<FeedbackSound, AudioClip>();

    constructor(host: Node) {
        this.sfxSource = host.getComponent(AudioSource) ?? host.addComponent(AudioSource);
        const bgmNode = new Node('BGMSource');
        bgmNode.layer = host.layer;
        host.addChild(bgmNode);
        this.bgmSource = bgmNode.addComponent(AudioSource);
    }

    play(sound: FeedbackSound, volume = 1): void {
        const cached = this.cache.get(sound);
        if (cached) {
            this.sfxSource.playOneShot(cached, volume);
            return;
        }
        resources.load(SOUND_PATHS[sound], AudioClip, (error, clip) => {
            if (error || !clip) return;
            this.cache.set(sound, clip);
            this.sfxSource.playOneShot(clip, volume);
        });
    }

    playBgm(volume = 0.25): void {
        resources.load('audio/bgm/bgm_game', AudioClip, (error, clip) => {
            if (error || !clip) return;
            this.bgmSource.clip = clip;
            this.bgmSource.loop = true;
            this.bgmSource.volume = volume;
            this.bgmSource.play();
        });
    }

    stopBgm(): void {
        this.bgmSource.stop();
    }
}
