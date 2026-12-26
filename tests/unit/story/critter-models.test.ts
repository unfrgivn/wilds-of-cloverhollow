import { readdirSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

type CritterKind = "frog" | "woodland" | "person" | "small";
type CritterNode = {
  isMesh?: boolean;
  children?: CritterNode[];
  userData?: Record<string, unknown>;
  traverse(visitor: (node: CritterNode) => void): void;
};
type CritterScene = { children: CritterNode[]; add(...objects: CritterNode[]): void };
type CritterModel = {
  root: CritterNode;
  kind: CritterKind;
  draw(t: number, calm: number, opts?: Record<string, unknown>): void;
};
type CritterModule = {
  critterKind(species: string): CritterKind;
  createCritterModel(species: string, scene: CritterScene): CritterModel;
};

let critterKind: CritterModule["critterKind"];
let createCritterModel: CritterModule["createCritterModel"];

const HUMAN_SPECIES = [
  "arcade-keeper", "principal", "art-teacher", "taco-chef", "lifeguard", "lodge-keeper",
  "custodian", "mill-keeper", "glass-sculptor", "harbor-master", "hooded-kid",
];
const SMALL_SPECIES = [
  "bluebird", "gull", "owl", "moon-owl", "penguin", "bat", "pelican", "ski-captain",
  "squirrel", "cat", "bunny", "hedgehog", "lamb", "hamster", "otter", "echo-fox",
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

function fakeScene(): CritterScene {
  const children: CritterNode[] = [];
  return {
    children,
    add(...objects) {
      children.push(...objects);
    },
  };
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

beforeAll(async () => {
  installFakeDocument();
  // @ts-expect-error the critter model factory is plain JavaScript with no declarations
  const mod: CritterModule = await import("../../../critter-models.js");
  critterKind = mod.critterKind;
  createCritterModel = mod.createCritterModel;
});

describe("critter models", () => {
  it("never falls back to a raccoon for people or other species", () => {
    expect(critterKind("frog")).toBe("frog");
    expect(critterKind("raccoon")).toBe("woodland");
    expect(critterKind("pup")).toBe("woodland");
    for (const species of HUMAN_SPECIES) expect(critterKind(species)).toBe("person");
    for (const species of SMALL_SPECIES) expect(critterKind(species)).toBe("small");
    expect(critterKind("arcade-keeper")).toBe("person");
    expect(critterKind("arcade-keeper")).not.toBe("woodland");
    expect(critterKind("some-future-species")).toBe("small");
  });

  it("builds and animates a real model for every content species", () => {
    const species = contentSpecies();
    expect(species.length).toBeGreaterThanOrEqual(36);
    for (const kind of species) {
      const scene = fakeScene();
      const model = createCritterModel(kind, scene);
      expect(scene.children.length, kind).toBeGreaterThan(0);
      let meshes = 0;
      model.root.traverse((node) => {
        if (node.isMesh) meshes += 1;
      });
      expect(meshes, `${kind} should have a real body`).toBeGreaterThan(5);
      expect(() => model.draw(0.4, 0, { x: 1, z: 2, dt: 0.016 }), kind).not.toThrow();
      expect(() => model.draw(1.4, 1, { x: 1, z: 2, dt: 0.016 }), kind).not.toThrow();
      if (kind === "frog") expect(model.kind).toBe("frog");
      else if (kind === "raccoon" || kind === "pup") expect(model.kind).toBe("woodland");
      else if (HUMAN_SPECIES.includes(kind)) expect(model.kind).toBe("person");
      else expect(model.kind).toBe("small");
    }
  });

  it("keeps Mr. Pip's person controls for the fizz and calm states", () => {
    const scene = fakeScene();
    const model = createCritterModel("arcade-keeper", scene);
    expect(model.kind).toBe("person");
    const person = model.root.children?.[0];
    expect(typeof person?.userData?.setChaos).toBe("function");
    expect(typeof person?.userData?.animate).toBe("function");
    model.draw(0.1, 0, { x: 0, z: 1, dt: 0.016 });
    model.draw(1.1, 1, { x: 0, z: 1, dt: 0.016 });
  });
});
