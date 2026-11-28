import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  dismissBootLoader,
  renderBootError,
  type BootErrorElement,
  type BootErrorRoot,
} from "../../src/shell/lifecycle";

type TestNode = BootErrorElement & {
  tag: string;
  id: string;
  attributes: Record<string, string>;
  children: BootErrorElement[];
  removed: boolean;
  replaceChildren(...nodes: BootErrorElement[]): void;
  remove(): void;
};

function makeNode(tag: string, id = ""): TestNode {
  const node: TestNode = {
    tag,
    id,
    className: "",
    textContent: null,
    style: { cssText: "" },
    attributes: {},
    children: [],
    removed: false,
    setAttribute(name, value) {
      node.attributes[name] = value;
    },
    addEventListener() {
      return undefined;
    },
    append(...nodes) {
      node.children.push(...nodes);
    },
    replaceChildren(...nodes) {
      node.children = [...nodes];
    },
    remove() {
      node.removed = true;
    },
  };
  return node;
}

function lineCount(path: string): number {
  return readFileSync(path, "utf8").trimEnd().split("\n").length;
}

describe("boot loader & zero-flash boot gating", () => {
  it("dismissBootLoader removes #boot-loader cleanly and is idempotent", () => {
    let loader: TestNode | null = makeNode("div", "boot-loader");
    let removeCalls = 0;
    loader.remove = () => {
      removeCalls += 1;
      loader = null;
    };
    const doc = {
      getElementById: (id: string) => (id === "boot-loader" ? loader : null),
    };

    dismissBootLoader(doc);
    expect(loader).toBeNull();
    expect(removeCalls).toBe(1);

    // Second call when #boot-loader is already absent must be a safe no-op.
    expect(() => dismissBootLoader(doc)).not.toThrow();
    expect(removeCalls).toBe(1);
    expect(() => dismissBootLoader(null)).not.toThrow();
    expect(() => dismissBootLoader(undefined)).not.toThrow();
  });

  it("renderBootError dismisses #boot-loader before mounting .boot-error-wrap", () => {
    const events: string[] = [];
    let loaderPresent = true;
    const loader = makeNode("div", "boot-loader");
    loader.remove = () => {
      loaderPresent = false;
      events.push("dismiss-loader");
    };
    const app = makeNode("div", "app");
    app.replaceChildren = (...nodes) => {
      expect(loaderPresent).toBe(false);
      events.push("mount-error");
      app.children = [...nodes];
    };

    const created: TestNode[] = [];
    const ownerDocument: BootErrorRoot["ownerDocument"] = {
      getElementById: (id) => (id === "boot-loader" && loaderPresent ? loader : null),
      createElement: (tag: string) => {
        const node = makeNode(tag);
        created.push(node);
        return node;
      },
    };
    const root: BootErrorRoot = {
      ownerDocument,
      replaceChildren: app.replaceChildren,
    };

    renderBootError(root, new Error("Atlas decode failed"));
    expect(loaderPresent).toBe(false);
    expect(events).toEqual(["dismiss-loader", "mount-error"]);
    expect(app.children).toHaveLength(1);
    const wrap = created[0];
    expect(app.children[0]).toBe(wrap);
    expect(wrap?.className).toBe("boot-error-wrap");
    expect(wrap?.attributes.role).toBe("alert");
  });

  it("index.html includes accessible Fae #boot-loader and prefers-reduced-motion fallback", () => {
    const html = readFileSync("index.html", "utf8");
    expect(html).toContain('id="boot-loader"');
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("./assets/characters/fae/fae.webp");
    expect(html).toContain("background-size: 500% 500%");
    expect(html).toContain("prefers-reduced-motion: reduce");
    expect(html).toContain("background-position: 0% 0%");
    expect(html).toContain("Loading...");
  });

  it("keeps src/main.ts strictly under 880 lines and gates uiRoot until first render", () => {
    expect(lineCount("src/main.ts")).toBeLessThan(880);
    expect(lineCount("src/ui/sticker.ts")).toBeLessThan(600);
    expect(lineCount("src/ui/battle-checks.ts")).toBeLessThan(600);

    const mainSrc = readFileSync("src/main.ts", "utf8");
    expect(mainSrc).toContain("uiRoot.hidden = true");
    expect(mainSrc).toContain("render(); app.render(); uiRoot.hidden = false;");
    expect(mainSrc).toContain("dismissBootLoader(document);");
  });
});
