import {mountTouchControls} from './src/ui/touch-controls.ts';
import './touch-3d.css';

// Reuse the campaign stick and route the 3D actions through the same bindings as keys.
export function mountPad(press, release, roam = false) {
  const input = mountTouchControls();
  const pad = document.querySelector('.touch-controls');
  if (!pad) return input;
  pad.replaceChildren(pad.querySelector('.touch-stick'));
  const actions = document.createElement('div');
  actions.className = 'pad-actions';
  pad.append(actions);
  const bindings = {KeyQ:'↶', KeyC:'View', KeyE:'↷',
    ...(roam ? {ShiftLeft:'Run'} : {}), KeyJ:'Attack', KeyK:'Special', Space:'Jump', KeyF:'Act'};
  for (const [code, label] of Object.entries(bindings)) {
    const button = document.createElement('button');
    if (!roam) button.className = ['KeyJ','KeyK'].includes(code) ? 'combat-only' : code === 'Space' ? '' : 'field-only';
    button.textContent = label;
    button.ariaLabel = ({KeyQ:'Orbit left', KeyE:'Orbit right'})[code] ?? label;
    button.onpointerdown = event => {
      button.setPointerCapture(event.pointerId);
      press(code);
    };
    button.onlostpointercapture = button.onpointercancel = button.onpointerup = () => release(code);
    actions.append(button);
  }
  document.querySelector('#prompt').onclick = () => { press('KeyF'); release('KeyF'); };
  return input;
}
