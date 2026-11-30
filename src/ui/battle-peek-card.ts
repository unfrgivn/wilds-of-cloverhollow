import type { BattlePeekData } from "./battle-peek";
import { element, setAttribute, setText } from "./dom";
import { createPortraitMedallion, encoreBossPortraitCast,
  preloadPortraitMedallions } from "./portrait-medallion";

/**
 * Compact warm-paper Battle Field Guide Peek card (spec 8.1, Milestones 110, 232 & 233).
 * Shows active targeted foe metadata, optional multi-foe flipper pager, optional live Next Move
 * intent row, optional Boss Phase-2 badge, feelings/treats, and input-adapted tactical tip.
 */
export function createBattlePeekCard(root: HTMLElement): {
  render: (peek: BattlePeekData | null, battleVisible: boolean) => void;
  onClose: (callback: () => void) => void;
  onStepTarget: (callback: (delta: -1 | 1) => void) => void;
} {
  let closeHandler: () => void = () => undefined;
  let stepTargetHandler: (delta: -1 | 1) => void = () => undefined;
  const peekCard = element("section", "battle-peek-card");
  peekCard.tabIndex = -1;
  peekCard.setAttribute("role", "region");
  peekCard.setAttribute("aria-label", "Critter field guide");
  peekCard.hidden = true;

  const peekHead = element("div", "battle-peek-head");
  const peekAvatar = element("div", "battle-peek-avatar"); peekAvatar.hidden = true;
  const peekTitleRow = element("div", "battle-peek-title-row");
  const peekName = element("span", "battle-peek-name");
  const peekLevel = element("span", "battle-peek-level");
  const peekFam = element("span", "battle-peek-fam");
  peekTitleRow.append(peekName, peekLevel, peekFam);
  const peekPager = element("div", "battle-peek-pager");
  peekPager.setAttribute("role", "group");
  peekPager.setAttribute("aria-label", "Switch critter target"); peekPager.hidden = true;
  const prevBtn = element("button", "battle-peek-step");
  prevBtn.type = "button"; prevBtn.textContent = "‹";
  prevBtn.setAttribute("aria-label", "Previous foe");
  prevBtn.addEventListener("click", () => stepTargetHandler(-1));
  const countSpan = element("span", "battle-peek-count");
  const nextBtn = element("button", "battle-peek-step");
  nextBtn.type = "button"; nextBtn.textContent = "›";
  nextBtn.setAttribute("aria-label", "Next foe");
  nextBtn.addEventListener("click", () => stepTargetHandler(1));
  peekPager.append(prevBtn, countSpan, nextBtn);
  const close = element("button", "battle-peek-close");
  close.type = "button"; close.textContent = "×";
  close.setAttribute("aria-label", "Close critter field guide");
  close.title = "Close Field Guide (Esc / I)";
  close.addEventListener("click", () => closeHandler());
  peekHead.append(peekAvatar, peekTitleRow, peekPager, close);

  const peekMeta = element("div", "battle-peek-meta");
  const peekLand = element("span", "battle-peek-badge is-land");
  const peekCheck = element("span", "battle-peek-badge is-check");
  const peekPhase2 = element("span", "battle-peek-badge battle-peek-phase2");
  peekPhase2.hidden = true;
  peekMeta.append(peekLand, peekCheck, peekPhase2);

  const makePeekRow = (
    rowClass: string, labelText: string, textClass: string,
  ): { row: HTMLDivElement; text: HTMLSpanElement } => {
    const row = element("div", rowClass); row.hidden = true;
    const tag = element("span", "battle-peek-label"); tag.textContent = labelText;
    const body = element("div", "battle-peek-body");
    const text = element("span", textClass); body.append(text);
    row.append(tag, body);
    return { row, text };
  };
  const fillDotList = (target: HTMLElement, text: string, itemClass: string): void => {
    const nodes: HTMLSpanElement[] = [];
    text.split(" · ").forEach((part, index) => {
      if (index > 0) {
        const sep = element("span", "battle-peek-pin-sep"); sep.textContent = " · ";
        nodes.push(sep);
      }
      const item = element("span", itemClass); item.textContent = part;
      nodes.push(item);
    });
    target.replaceChildren(...nodes);
  };

  const peekIntent = makePeekRow(
    "battle-peek-row battle-peek-intent", "NEXT MOVE", "battle-peek-intent-text",
  );
  const { row: peekStatusRow, text: peekStatusText } = makePeekRow(
    "battle-peek-row battle-peek-status", "STATUS", "battle-peek-status-text",
  );
  const peekOdds = makePeekRow("battle-peek-row is-odds", "ODDS", "battle-peek-odds-text");
  const skyRow = makePeekRow("battle-peek-row is-sky", "SKY", "battle-peek-sky-text");
  const peekPins = makePeekRow("battle-peek-row is-pins", "PINS", "battle-peek-pins-text");
  const peekBlessings = makePeekRow(
    "battle-peek-row is-blessings", "BLESSINGS", "battle-peek-blessings-text",
  );
  const encoreRow = makePeekRow("battle-peek-row is-encore", "ENCORE", "battle-peek-encore-text");

  const peekFeelingsRow = element("div", "battle-peek-row");
  element("span", "battle-peek-label", peekFeelingsRow).textContent = "Feelings";
  const peekFeelingsBody = element("div", "battle-peek-body", peekFeelingsRow);
  const peekTreatsRow = element("div", "battle-peek-row");
  element("span", "battle-peek-label", peekTreatsRow).textContent = "Treats";
  const peekTreatsBody = element("div", "battle-peek-body", peekTreatsRow);

  const peekTip = element("div", "battle-peek-tip");
  peekCard.append(
    peekHead, peekMeta, peekIntent.row, peekStatusRow, peekOdds.row, skyRow.row,
    peekPins.row, peekBlessings.row, encoreRow.row, peekFeelingsRow, peekTreatsRow, peekTip,
  );
  root.append(peekCard);

  let lastPeekSig = "";
  let prevPeekOpen = false;
  let peekReturnFocusEl: HTMLElement | null = null;

  return {
    onClose: (callback) => { closeHandler = callback; },
    onStepTarget: (callback) => { stepTargetHandler = callback; },
    render: (peek, battleVisible) => {
      const nextPeekOpen = peek !== null;
      peekCard.hidden = !nextPeekOpen;
      if (nextPeekOpen && !prevPeekOpen) {
        peekReturnFocusEl =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
        peekCard.focus({ preventScroll: true });
      } else if (!nextPeekOpen && prevPeekOpen) {
        const returnTarget = peekReturnFocusEl;
        peekReturnFocusEl = null;
        if (battleVisible && returnTarget !== null && returnTarget.isConnected &&
            returnTarget.closest("[hidden]") === null) {
          returnTarget.focus({ preventScroll: true });
        }
      }
      prevPeekOpen = nextPeekOpen;
      if (peek === null) return;
      const revealed = peek.critterId !== "hooded-kid" || peek.calmedCount > 0;
      const castId = encoreBossPortraitCast(peek.critterId, revealed);
      const intentNote = peek.intentNote ?? null;
      const statusNote = peek.statusNote ?? null;
      const oddsNote = peek.oddsNote ?? null;
      const weatherNote = peek.weatherNote ?? null;
      const pinsNote = peek.pinsNote ?? null;
      const blessingsNote = peek.blessingsNote ?? null;
      const encoreNote = peek.encoreNote ?? null;
      const phase2Note = peek.phase2Note ?? null;
      const pager = peek.formationPager ?? null;
      const sig = [
        peek.critterId, castId ?? "", peek.name, peek.level, peek.landName, peek.familiarity,
        peek.familiarityLabel, peek.checkLabel, peek.favouriteTreats.join(","),
        peek.knownFeelings === null ? "hidden" : peek.knownFeelings.join(","), peek.tip,
        intentNote ?? "", statusNote ?? "", oddsNote ?? "", weatherNote ?? "", pinsNote ?? "",
        blessingsNote ?? "", encoreNote ?? "", phase2Note ?? "",
        pager === null ? "" : `${pager.index}/${pager.total}`,
      ].join("|");
      if (sig === lastPeekSig) return;
      lastPeekSig = sig;
      setAttribute(peekCard, "data-critter", peek.critterId);
      if (castId !== null) {
        void preloadPortraitMedallions();
        peekAvatar.hidden = false;
        peekAvatar.replaceChildren(
          createPortraitMedallion(castId, "determined", {
            size: 38, className: "battle-peek-portrait",
          }),
        );
      } else { peekAvatar.hidden = true; peekAvatar.replaceChildren(); }
      setText(peekName, peek.name);
      setText(peekLevel, `Lv ${peek.level}`);
      setText(peekFam, peek.familiarityLabel);
      setAttribute(peekFam, "data-familiarity", peek.familiarity);
      peekPager.hidden = pager === null;
      if (pager !== null) setText(countSpan, `${pager.index} / ${pager.total}`);
      setText(peekLand, peek.landName);
      setText(peekCheck, peek.checkLabel);
      peekPhase2.hidden = phase2Note === null;
      if (phase2Note !== null) setText(peekPhase2, phase2Note);
      peekIntent.row.hidden = intentNote === null;
      if (intentNote !== null) setText(peekIntent.text, intentNote);
      peekStatusRow.hidden = statusNote === null;
      if (statusNote !== null) setText(peekStatusText, statusNote);
      peekOdds.row.hidden = oddsNote === null;
      if (oddsNote !== null) setText(peekOdds.text, oddsNote);
      skyRow.row.hidden = weatherNote === null || weatherNote === "";
      if (weatherNote !== null && weatherNote !== "") setText(skyRow.text, weatherNote);
      peekPins.row.hidden = pinsNote === null;
      if (pinsNote !== null) fillDotList(peekPins.text, pinsNote, "battle-peek-pin-item");
      peekBlessings.row.hidden = blessingsNote === null;
      if (blessingsNote !== null) {
        fillDotList(peekBlessings.text, blessingsNote, "battle-peek-blessing-item");
      }
      encoreRow.row.hidden = encoreNote === null || encoreNote === "";
      if (encoreNote !== null && encoreNote !== "") {
        fillDotList(encoreRow.text, encoreNote, "battle-peek-encore-item");
      }
      if (peek.knownFeelings !== null && peek.knownFeelings.length > 0) {
        const pills = peek.knownFeelings.map((feelingLabel) => {
          const pill = element("span", "battle-peek-feeling");
          pill.textContent = feelingLabel;
          return pill;
        });
        peekFeelingsBody.replaceChildren(...pills);
      } else {
        const hint = element("span", "battle-peek-hint");
        hint.textContent = "Calm once or carry the lantern to spot feelings.";
        peekFeelingsBody.replaceChildren(hint);
      }
      if (peek.favouriteTreats.length > 0) {
        const pills = peek.favouriteTreats.map((treatName) => {
          const pill = element("span", "battle-peek-treat");
          pill.textContent = `♥ Fav: ${treatName}`;
          return pill;
        });
        peekTreatsBody.replaceChildren(...pills);
      } else {
        const hint = element("span", "battle-peek-hint");
        hint.textContent = "Try treats in battle to discover favourites!";
        peekTreatsBody.replaceChildren(hint);
      }
      setText(peekTip, peek.tip);
    },
  };
}
