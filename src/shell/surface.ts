import { Application } from "pixi.js";
import type { ActionFrame, SoundCue, State, step, World } from "../core";
import { GameView } from "../render/view";
import type { DialogueView } from "../ui/sticker";
import { mountPixiSurface } from "./lifecycle";

/** Everything the shell asks of a renderer, whichever library draws it. */
export type GameViewLike = Pick<GameView, Exclude<keyof GameView, "root">> & {
  /** Puts the dialogue box beside its speaker, for a view that knows where everybody stands. */
  placeDialogue?: (box: HTMLElement, view: DialogueView, state: State) => void;
};

export type GameViewOptions = { debugLabel: boolean; onAssetReady: () => void };

/** One canvas plus the frame loop, view and optional rules hooks that go with it. */
export type GameSurface = {
  canvas: HTMLCanvasElement;
  ticker: { add: (fn: () => void) => void };
  render: () => void;
  resolution: () => number;
  /** Copies the current picture for a postcard. Call right after `render()`. */
  snapshot: () => HTMLCanvasElement;
  createView: (world: World, options: GameViewOptions) => GameViewLike;
  /** Stands in for the core step, for a surface that plays battles in real time. */
  step?: typeof step;
  /** Turns screen-relative input into world axes when the camera can orbit. */
  steer?: (frame: ActionFrame, state: State) => ActionFrame;
  /** Hands over the sound player, for moments the core rules never see. */
  listen?: (play: (cue: SoundCue, tick: number) => void) => void;
  /** Advice for the rest screen when battles have their own rules. */
  defeatTip?: (world: World, critterId: string | null) => string;
};

export type MountSurface = () => Promise<GameSurface>;

/** Mounts the PixiJS storybook renderer that `classic.html` plays on. */
export async function mountPixiGame(): Promise<GameSurface> {
  const app = new Application();
  await mountPixiSurface(app);
  return {
    canvas: app.canvas, ticker: app.ticker, render: () => app.render(),
    resolution: () => app.renderer.resolution,
    snapshot: () => {
      const { canvas, renderer, screen, stage } = app;
      const copy = renderer.extract.canvas({
        target: stage, frame: screen.clone(),
        resolution: renderer.resolution, clearColor: 0xf8edcf,
      });
      return copy instanceof HTMLCanvasElement ? copy : canvas;
    },
    createView: (world, options) => {
      const view = new GameView(world, { ...options, renderer: app.renderer });
      app.stage.addChild(view.root);
      return view;
    },
  };
}
