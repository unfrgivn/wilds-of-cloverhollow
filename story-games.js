import {arcadeView, openArcade} from './src/core/index.ts';
import {createMoleHoleHandler, createShellAssets, createTacoToppingHandler} from './src/shell/assets.ts';
import './src/ui/sticker.css';

const CONFIRM = ['KeyF', 'KeyZ', 'Space', 'Enter'], CANCEL = ['Escape', 'KeyX'];

// The arcade machines, the microwave, the fishing dock and the taco truck take over
// the keys while they are open. This draws the open game and reads its input.
export function createGames(world, keys) {
  const root = document.createElement('div'); document.body.append(root);
  let open = false, held = false, arrow = null, taps = {}, stale = new Set();
  const touch = {
    setButton: (_name, down) => { held = down; },
    tapButton: name => { taps[name] = true; },
    holdArrow: way => { arrow = way; },
    tapArrow: way => { taps.arrow = way; },
    releaseArrow: () => { arrow = null; },
  };
  const assets = createShellAssets({world, uiRoot: root, invalidate() {},
    onConfirmHold: down => { held = down; if (down) taps.confirm = true; },
    onHole: createMoleHoleHandler(touch), onPickTopping: createTacoToppingHandler(touch),
    onLaneStep: x => touch.tapArrow({x, y: 0}), onCancel: () => touch.tapButton('cancel')});
  const down = codes => codes.some(code => keys.has(code) && !stale.has(code));
  return {
    open: (state, game) => openArcade(world, state, game, 0),
    warm: areaId => assets.warmAreaOverlays(areaId),
    // A tap shorter than one step still counts.
    press(code) {
      stale.delete(code);
      if (CONFIRM.includes(code)) taps.confirm = true;
      if (CANCEL.includes(code)) taps.cancel = true;
    },
    // The press that paid for the game must be let go before it counts again.
    begin() { stale = new Set(keys); taps = {}; held = false; arrow = null; },
    input(dx, dy) {
      for (const code of stale) if (!keys.has(code)) stale.delete(code);
      const way = taps.arrow ?? arrow ?? {x: dx, y: dy};
      const frame = {move: way, confirm: held || !!taps.confirm || down(CONFIRM), cancel: !!taps.cancel || down(CANCEL)};
      taps = {};
      return frame;
    },
    render(state) {
      const view = arcadeView(world, state);
      if (view === null && !open) return;
      open = view !== null;
      document.body.classList.toggle('in-game', open);
      assets.renderOverlays(view);
    },
  };
}
