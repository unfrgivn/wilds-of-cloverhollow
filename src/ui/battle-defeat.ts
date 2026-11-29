import "./battle-defeat.css";
import { element, setAttribute, setText } from "./dom";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";

export type DefeatChoiceId = "resume" | "title";

export type BattleDefeatView = {
  visible: boolean;
  message: string;
  selected: DefeatChoiceId;
  resumeDetail: string;
};

export type BattleDefeatOverlay = {
  render: (view: BattleDefeatView) => void;
  onChoose: (callback: (id: DefeatChoiceId) => void) => void;
};

function createOption(
  id: DefeatChoiceId,
  label: string,
  detailText: string,
  choose: (id: DefeatChoiceId) => void,
): { button: HTMLButtonElement; detail: HTMLElement } {
  const button = element("button", "battle-defeat-option");
  button.type = "button";
  button.dataset.id = id;
  button.setAttribute("role", "option");
  const labelNode = element("span", "battle-defeat-option-label");
  labelNode.textContent = label;
  const detail = element("small", "battle-defeat-option-detail");
  detail.textContent = detailText;
  button.append(labelNode, detail);
  button.addEventListener("click", () => choose(id));
  return { button, detail };
}

export function createBattleDefeat(root: HTMLElement): BattleDefeatOverlay {
  let choose: (id: DefeatChoiceId) => void = () => undefined;
  const chooseLater = (id: DefeatChoiceId): void => choose(id);

  const section = element("section", "battle-defeat");
  section.hidden = true;
  section.setAttribute("role", "dialog");
  section.setAttribute("aria-modal", "true");
  section.setAttribute("aria-label", "Battle ended");

  const panel = element("div", "battle-defeat-panel");
  panel.tabIndex = -1;
  const header = element("div", "battle-defeat-header");
  const portrait = createPortraitMedallion("fae", "worried", {
    size: 42,
    className: "battle-defeat-portrait",
  });
  const message = element("p", "battle-defeat-message");
  message.setAttribute("role", "status");
  message.setAttribute("aria-live", "polite");
  message.setAttribute("aria-atomic", "true");
  header.append(portrait, message);
  const options = element("div", "battle-defeat-options");
  options.setAttribute("role", "listbox");
  options.setAttribute("aria-label", "Options");

  const resume = createOption("resume", "Resume from last save", "", chooseLater);
  resume.button.setAttribute("aria-label", "Resume from last save");
  const title = createOption("title", "Main menu", "Return to title screen", chooseLater);
  title.button.setAttribute("aria-label", "Main menu: Return to title screen");

  options.append(resume.button, title.button);
  panel.append(header, options);
  section.append(panel);
  root.append(section);

  return {
    onChoose: (callback) => {
      choose = callback;
    },
    render: (view) => {
      const wasVisible = !section.hidden;
      section.hidden = !view.visible;
      setText(message, view.message);
      setText(resume.detail, view.resumeDetail);
      setAttribute(
        resume.button,
        "aria-label",
        view.resumeDetail
          ? `Resume from last save: ${view.resumeDetail}`
          : "Resume from last save",
      );
      setAttribute(title.button, "aria-label", "Main menu: Return to title screen");
      setAttribute(resume.button, "aria-selected", String(view.selected === "resume"));
      setAttribute(title.button, "aria-selected", String(view.selected === "title"));
      if (!wasVisible && view.visible) {
        void preloadPortraitMedallions();
        panel.focus({ preventScroll: true });
      }
    },
  };
}
