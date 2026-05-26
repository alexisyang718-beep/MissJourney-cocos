import { GameSnapshot } from '../game/flow/GameSession';

export class TestBridge {
    static lastSnapshot: GameSnapshot | null = null;

    static updateSnapshot(snapshot: GameSnapshot): void {
        this.lastSnapshot = snapshot;
    }
}
