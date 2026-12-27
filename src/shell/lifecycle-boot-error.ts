export type BootLoaderDocument = {
  getElementById: (id: string) => { remove: () => void } | null;
};

/**
 * Removes the static `#boot-loader` splash element if present in `doc`.
 * Safe and idempotent when called multiple times or when `#boot-loader` is absent.
 */
export function dismissBootLoader(doc: BootLoaderDocument | null | undefined): void {
  doc?.getElementById("boot-loader")?.remove();
}

/**
 * Lets the loader melt into the first picture. It stops taking taps at once, and is
 * removed when the fade ends, or shortly after if no fade ran.
 */
export function fadeBootLoader(doc: Document): void {
  const loader = doc.getElementById("boot-loader");
  if (loader === null) return;
  loader.classList.add("is-leaving"); loader.setAttribute("aria-hidden", "true");
  loader.addEventListener("transitionend", (event) => {
    if (event.target === loader) loader.remove();
  });
  window.setTimeout(() => loader.remove(), 600);
}

type BootErrorNodeBase = {
  id?: string;
  className: string;
  textContent: string | null;
  style: { cssText: string };
  type?: string;
  setAttribute(name: string, value: string): void;
  addEventListener(type: string, listener: () => void): void;
};

type BootErrorSurface<N extends BootErrorNodeBase> = {
  ownerDocument: BootLoaderDocument & {
    createElement(tag: string): N & { append(...nodes: N[]): void };
  };
  replaceChildren(...nodes: N[]): void;
};

export type BootErrorElement = BootErrorNodeBase & {
  append(...nodes: BootErrorElement[]): void;
};

export type BootErrorRoot = BootErrorSurface<BootErrorElement>;

export function summarizeBootError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const trimmed = raw.replace(/\s+/g, " ").trim();
  if (trimmed.length === 0) return "Something went sideways while opening the game.";
  return trimmed.length > 200 ? `${trimmed.slice(0, 197)}...` : trimmed;
}

function mountBootErrorCard<N extends BootErrorNodeBase>(
  root: BootErrorSurface<N>,
  error: unknown,
): void {
  const doc = root.ownerDocument;
  dismissBootLoader(doc);
  const wrap = doc.createElement("div");
  wrap.className = "boot-error-wrap"; wrap.setAttribute("role", "alert");
  wrap.style.cssText = [
    "display:flex", "align-items:center", "justify-content:center", "width:100%", "height:100%",
    "padding:24px", "box-sizing:border-box", "background:#3b2a63", "color:#2b1b3d",
    "font-family:Figtree,'Trebuchet MS',system-ui,sans-serif",
  ].join(";");
  const card = doc.createElement("div"); card.className = "boot-error-card";
  card.setAttribute("role", "alertdialog"); card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-labelledby", "boot-error-heading");
  card.style.cssText = [
    "max-width:420px", "width:100%", "padding:26px 30px", "background:#fffaf0",
    "border-radius:2px", "box-shadow:0 7px 0 #2b1b3d57",
    "text-align:center",
  ].join(";");

  const heading = doc.createElement("h1");
  heading.id = "boot-error-heading";
  heading.setAttribute("id", "boot-error-heading");
  heading.textContent = "Cloverhollow hit a bump!";
  heading.style.cssText =
    "margin:0 0 10px;font:400 28px/1.15 'Lilita One','Trebuchet MS',sans-serif;color:#2b1b3d;";

  const summary = doc.createElement("p");
  summary.className = "boot-error-detail";
  summary.textContent = summarizeBootError(error);
  summary.style.cssText = [
    "margin:0 0 18px",
    "font-size:15px",
    "line-height:1.45",
    "color:#54436a",
    "word-break:break-word",
  ].join(";");

  const button = doc.createElement("button");
  button.type = "button";
  button.setAttribute("type", "button");
  button.className = "boot-error-reload";
  button.textContent = "Reload";
  button.style.cssText = [
    "min-height:44px;min-width:44px",
    "padding:10px 24px",
    "font:inherit",
    "font-size:16px",
    "font-weight:700",
    "color:#fff",
    "background:#cf3a56",
    "border:0",
    "border-radius:2px",
    "box-shadow:0 4px 0 #8f2038",
    "cursor:pointer",
  ].join(";");
  button.addEventListener("click", () => {
    if (typeof window !== "undefined") window.location.reload();
  });

  card.append(heading, summary, button);
  wrap.append(card);
  root.replaceChildren(wrap);
}

function isDomElement(root: HTMLElement | BootErrorRoot): root is HTMLElement {
  return typeof HTMLElement !== "undefined" && root instanceof HTMLElement;
}

/**
 * Renders a self-contained recovery card inside `root`
 * when `boot()` rejects, with zero runtime cost on normal boot.
 */
export function renderBootError(root: HTMLElement | BootErrorRoot | null, error: unknown): void {
  if (root === null) return;
  if (isDomElement(root)) {
    mountBootErrorCard<HTMLElement>(root, error);
    return;
  }
  mountBootErrorCard<BootErrorElement>(root, error);
}

/** Logs a boot rejection (visible in Capacitor/iOS native logs) and renders the recovery card. */
export function reportBootFailure(error: unknown): void {
  const detail = error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : String(error);
  console.error(`[cloverhollow] boot failed: ${detail}`);
  renderBootError(document.querySelector<HTMLElement>("#app"), error);
}
