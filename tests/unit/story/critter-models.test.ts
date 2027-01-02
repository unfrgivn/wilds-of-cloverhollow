import { readdirSync, readFileSync } from "node:fs";
import { Group, Mesh, PerspectiveCamera, Scene, type Object3D } from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { Batch, ball, thin } from "../../../src/wool/knit.js";
import { createCritterModel, critterKind } from "../../../src/wool/players.js";

const HUMAN_SPECIES = [
  "arcade-keeper", "principal", "art-teacher", "taco-chef", "lifeguard", "lodge-keeper",
  "custodian", "mill-keeper", "glass-sculptor", "harbor-master", "hooded-kid",
];
const SMALL_SPECIES = [
  "bluebird", "gull", "owl", "moon-owl", "penguin", "bat", "pelican", "ski-captain",
  "squirrel", "pup", "bunny", "hedgehog", "lamb", "hamster", "otter", "echo-fox",
  "quartz-badger", "crystal-mole", "dream-stag", "quartz-guardian", "crab", "star-moth",
];

function installFakeDocument(): void {
  const context = new Proxy<Record<string, unknown>>(
    {},
    {
      get(target, key) {
        if (key === "createRadialGradient" || key === "createLinearGradient") {
          return () => ({ addColorStop() {} });
        }
        if (key === "measureText") return () => ({ width: 10 });
        const value: unknown = Reflect.get(target, key);
        return value === undefined ? () => {} : value;
      },
      set(target, key, value: unknown) {
        return Reflect.set(target, key, value);
      },
    },
  );
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    writable: true,
    value: {
      createElement() {
        return { width: 0, height: 0, getContext: () => context };
      },
    },
  });
}

function contentSpecies(): string[] {
  const dir = "content/critters";
  return readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .map((name) => {
      const critter: unknown = JSON.parse(readFileSync(`${dir}/${name}`, "utf8"));
      if (typeof critter === "object" && critter !== null && "species" in critter
        && typeof critter.species === "string") {
        return critter.species;
      }
      throw new Error(`${name} has no critter species`);
    });
}

beforeAll(installFakeDocument);

describe("critter models", () => {
  it("never falls back to a raccoon for people or other species", () => {
    expect(critterKind("frog")).toBe("frog");
    expect(critterKind("raccoon")).toBe("pet");
    expect(critterKind("cat")).toBe("pet");
    for (const species of HUMAN_SPECIES) expect(critterKind(species)).toBe("person");
    for (const species of SMALL_SPECIES) expect(critterKind(species)).toBe("small");
    expect(critterKind("some-future-species")).toBe("small");
  });

  it("builds and animates a real model for every content species", () => {
    const species = contentSpecies();
    expect(species.length).toBeGreaterThanOrEqual(36);
    for (const kind of species) {
      const scene = new Group();
      const model = createCritterModel(kind, scene);
      expect(scene.children.length, kind).toBeGreaterThan(0);
      let meshes = 0;
      model.root.traverse((node) => {
        if (node instanceof Mesh) meshes += 1;
      });
      expect(meshes, `${kind} should have a real body`).toBeGreaterThan(5);
      expect(() => model.draw(0.4, 0, { x: 1, z: 2, dt: 0.016 }), kind).not.toThrow();
      expect(() => model.draw(1.4, 1, { x: 1, z: 2, dt: 0.016 }), kind).not.toThrow();
      if (kind === "frog") expect(model.kind).toBe("frog");
      else if (kind === "raccoon" || kind === "cat") expect(model.kind).toBe("pet");
      else if (HUMAN_SPECIES.includes(kind)) expect(model.kind).toBe("person");
      else expect(model.kind).toBe("small");
    }
  });

  it("keeps the curl in every character's fibres, however far off, but not in scenery's", () => {
    const corners = (root: Object3D): Set<number> => {
      const found = new Set<number>();
      root.traverse((part) => {
        if (part instanceof Mesh && part.name === "fibres") {
          found.add(part.geometry.drawRange.count);
        }
      });
      return found;
    };
    const scene = new Scene();
    const bush = new Batch().add(ball(0.5), { hair: 400 }).mesh(scene);
    const cast = ["frog", "raccoon", "principal", "bunny"].map((species) =>
      createCritterModel(species, scene).root);
    const camera = new PerspectiveCamera(38, 1, 0.1, 100);
    const from = (metres: number, plainPast?: number): number => {
      camera.position.set(0, 0, metres);
      scene.updateMatrixWorld(true);
      return thin(scene, camera, 1, plainPast);
    };
    expect(from(20, 14)).toBeGreaterThan(0);
    expect(corners(bush)).toEqual(new Set([6]));
    for (const root of cast) expect(corners(root)).toEqual(new Set([18]));
    from(8, 14);
    expect(corners(bush)).toEqual(new Set([18]));
    from(20);
    expect(corners(bush)).toEqual(new Set([18]));
  });
});
