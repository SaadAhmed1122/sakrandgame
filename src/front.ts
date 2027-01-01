import { events, intents } from './core/bus';
import type { StateMachine } from './engine/stateMachine';
import type { Game } from './game';
import { createUi } from './ui';
import type { UiDeps } from './ui/core/types';
import { playFullscreen } from './ui/screens/fullscreen';
import { preparePhoto } from './ui/screens/loading';

/** Share of the loading bar that belongs to downloading; the rest is starting the game, see Game.begin. */
const DOWNLOAD = 0.65;

/**
 * The menu, open while the town is still on its way: on a phone line that takes half a minute. Whoever presses Start
 * before it has arrived waits on the loading screen, and the game begins by itself when everything is there.
 */
export class Front {
  readonly ui: ReturnType<typeof createUi>;
  private game: Game | null = null;
  /** What the player chose before the game was there. */
  private wish: (() => void) | null = null;
  private off: (() => void)[] = [];
  private ratio = 0; private last = 0;

  constructor(deps: Omit<UiDeps, 'sim' | 'overHead'>, private readonly state: StateMachine) {
    this.ui = createUi({ ...deps, sim: () => this.game?.sim ?? null, overHead: (id) => this.game?.overHead(id) ?? null });
    this.off = [
      intents.on('newGame', (p) => this.wait(() => intents.emit('newGame', p))),
      intents.on('continueGame', (p) => this.wait(() => intents.emit('continueGame', p))),
      intents.on('startBattle', (p) => this.wait(() => intents.emit('startBattle', p))),
    ];
  }

  open(): void { preparePhoto(); this.state.go('MENU'); this.last = performance.now(); requestAnimationFrame(this.frame); }

  /** From 0 to 1, how much of the town has arrived. */
  progress(ratio: number): void {
    this.ratio = ratio;
    if (this.state.state === 'LOADING') events.emit('loading', { ratio: ratio * DOWNLOAD, label: 'loading.city' });
  }

  /** The town is there: the game takes over, and does at once what the player chose meanwhile. */
  join(game: Game): void {
    this.game = game;
    for (const off of this.off) off();
    game.start();
    this.wish?.(); this.wish = null;
  }

  private wait(wish: () => void): void {
    void playFullscreen(); // browsers allow it only during the tap itself
    if (!this.state.go('LOADING')) return;
    this.wish = wish; this.progress(this.ratio);
  }

  private readonly frame = (now: number): void => {
    if (this.game) return;
    requestAnimationFrame(this.frame);
    this.ui.update(Math.min(0.1, (now - this.last) / 1000), 0); this.last = now;
  };
}
