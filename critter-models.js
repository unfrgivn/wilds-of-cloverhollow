import * as T from 'three';
import {fizzyFrog} from './frog.js';
import {woodlandFoe} from './chimes.js';
import {makePerson} from './scene-kit.js';
import {createSmallCritter} from './small-critters.js';

// One place that decides what a critter species looks like, shared by the
// overworld field critters and the real-time arena. Never substitute another
// species for a missing model: every known kind gets its own silhouette and
// costume, so a hidden battle never turns into the wrong animal.
const PERSON_SPECIES = new Set([
  'arcade-keeper', 'principal', 'art-teacher', 'taco-chef', 'lifeguard', 'lodge-keeper',
  'custodian', 'mill-keeper', 'glass-sculptor', 'harbor-master', 'hooded-kid',
]);

export function critterKind(species) {
  if (species === 'frog') return 'frog';
  if (species === 'raccoon' || species === 'pup') return 'woodland';
  if (PERSON_SPECIES.has(species)) return 'person';
  return 'small';
}

export function createCritterModel(species, scene) {
  const kind = critterKind(species);
  if (kind === 'frog') {
    const frog = fizzyFrog(scene);
    return {
      root: frog.root,
      kind,
      draw(t, calm, opts = {}) {
        const dx = opts.x ?? 0, dz = opts.z ?? 1;
        if (Math.hypot(dx, dz) > .001) frog.root.rotation.y = Math.atan2(dx, dz);
        frog.update(t, Math.max(0, Math.min(1, calm ?? 0)), opts.gulp, opts.swoon);
      },
    };
  }
  if (kind === 'woodland') {
    const root = new T.Group();
    scene.add(root);
    const draw = woodlandFoe(root, species, {x: 0, z: 0});
    return {
      root,
      kind,
      draw(t, calm, opts = {}) {
        const value = Math.max(0, Math.min(1, calm ?? 0));
        const home = value >= .999;
        draw(t, {
          phase: home ? 'home' : 'calm',
          calm: value * 100,
          pulse: home ? null : opts.pulse,
          specialPose: opts.specialPose ?? 0,
        }, {x: opts.x ?? 0, z: opts.z ?? 1});
      },
    };
  }
  if (kind === 'person') {
    const person = makePerson({id: species, critter: true});
    const root = new T.Group();
    root.add(person);
    scene.add(root);
    return {
      root,
      kind,
      draw(t, calm, opts = {}) {
        const dx = opts.x ?? 0, dz = opts.z ?? 1;
        if (Math.hypot(dx, dz) > .001) person.rotation.y = Math.atan2(dx, dz);
        const fizzied = (calm ?? 0) < .999;
        person.userData.setChaos?.(fizzied);
        person.userData.animate?.(t, opts.stride ?? 0, {
          calm: calm ?? 0,
          pulse: fizzied ? opts.pulse : null,
          specialPose: fizzied ? (opts.specialPose ?? 0) : 0,
        });
      },
    };
  }
  return createSmallCritter(species, scene);
}
