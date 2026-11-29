import type { CheckSpec } from "./types";

/**
 * Widens any battle check spec by fractional great/good bonuses while keeping
 * every timing invariant valid. Returns `spec` unchanged when both bonuses are
 * zero or less.
 */
export function widenCheckSpec(
  spec: CheckSpec,
  greatBonus: number,
  goodBonus: number,
): CheckSpec {
  if (greatBonus <= 0 && goodBonus <= 0) return spec;
  const greatScale = Math.max(0, greatBonus);
  const goodScale = Math.max(0, goodBonus);
  const scale = Math.max(greatScale, goodScale);

  if (spec.kind === "ring") {
    const maxWin = Math.max(
      1,
      Math.min(spec.targetTick - 1, spec.ticks - 1 - spec.targetTick),
    );
    const greatWindow = greatScale > 0
      ? Math.min(
          maxWin,
          Math.max(spec.greatWindow + 1, Math.round(spec.greatWindow * (1 + greatScale))),
        )
      : spec.greatWindow;
    const goodWindow = goodScale > 0
      ? Math.min(
          maxWin,
          Math.max(
            greatWindow,
            spec.goodWindow + 1,
            Math.round(spec.goodWindow * (1 + goodScale)),
          ),
        )
      : Math.min(maxWin, Math.max(greatWindow, spec.goodWindow));
    return { ...spec, greatWindow, goodWindow };
  }

  if (spec.kind === "charge") {
    const maxWin = Math.max(
      1,
      Math.min(spec.targetTick - 1, spec.maxTicks - 1 - spec.targetTick),
    );
    const greatWindow = greatScale > 0
      ? Math.min(
          maxWin,
          Math.max(spec.greatWindow + 1, Math.round(spec.greatWindow * (1 + greatScale))),
        )
      : spec.greatWindow;
    const goodWindow = goodScale > 0
      ? Math.min(
          maxWin,
          Math.max(
            greatWindow,
            spec.goodWindow + 1,
            Math.round(spec.goodWindow * (1 + goodScale)),
          ),
        )
      : Math.min(maxWin, Math.max(greatWindow, spec.goodWindow));
    return { ...spec, greatWindow, goodWindow };
  }

  if (spec.kind === "chain") {
    let minGap = Infinity;
    for (let index = 1; index < spec.arrivals.length; index += 1) {
      const previous = spec.arrivals[index - 1];
      const current = spec.arrivals[index];
      if (previous !== undefined && current !== undefined) {
        minGap = Math.min(minGap, current - previous);
      }
    }
    const maxHit = minGap === Infinity
      ? Math.max(spec.hitWindow + 1, Math.round(spec.hitWindow * (1 + scale)) + 1)
      : Math.max(spec.hitWindow, Math.floor((minGap - 2) / 2));
    const hitWindow = Math.min(
      maxHit,
      Math.max(spec.hitWindow + 1, Math.round(spec.hitWindow * (1 + scale))),
    );
    return { ...spec, arrivals: [...spec.arrivals], hitWindow };
  }

  if (spec.kind === "catch") {
    const factor = Math.min(0.4, scale * 0.5);
    const travelTicks = Math.max(
      spec.travelTicks + 1,
      Math.round(spec.travelTicks * (1 + factor)),
    );
    const shift = travelTicks - spec.travelTicks;
    const extraGap = Math.max(1, Math.round(scale * 6));
    const arrivals: number[] = [];
    spec.arrivals.forEach((arrival, index) => {
      if (index === 0) {
        arrivals.push(Math.max(travelTicks, arrival + shift));
      } else {
        const prevOrig = spec.arrivals[index - 1] ?? arrival;
        const prevNew = arrivals[index - 1] ?? travelTicks;
        arrivals.push(prevNew + (arrival - prevOrig) + extraGap);
      }
    });
    return { ...spec, travelTicks, arrivals, toys: [...spec.toys] };
  }

  if (spec.kind === "lean") {
    const steerBoost = Math.max(1, Math.round(scale * 3));
    const springBoost = Math.max(1, Math.round(scale * 2));
    const forceDrop = scale >= 0.2 ? 1 : 0;
    return {
      ...spec,
      starts: [...spec.starts],
      forces: spec.forces.map((force) => Math.max(1, force - forceDrop)),
      steer: spec.steer + steerBoost,
      spring: spec.spring + springBoost,
    };
  }

  if (spec.kind === "peekaboo") {
    const reduction = Math.min(0.35, scale * 0.45);
    const goal = Math.max(1, Math.min(spec.goal, Math.round(spec.goal * (1 - reduction))));
    const warningTicks = Math.min(28, spec.warningTicks + Math.max(1, Math.round(scale * 8)));
    const graceTicks = Math.min(10, spec.graceTicks + Math.max(1, Math.round(scale * 6)));
    return {
      ...spec,
      goal,
      warningTicks,
      graceTicks,
      peeks: spec.peeks.map((peek) => ({ ...peek })),
    };
  }

  if (spec.kind === "echo") {
    return {
      ...spec,
      demoTicks: spec.demoTicks + Math.max(1, Math.round(scale * 6)),
      inputTicks: spec.inputTicks + Math.max(6, Math.round(spec.inputTicks * scale * 0.5)),
    };
  }

  if (spec.kind === "which-one") {
    return {
      ...spec,
      showTicks: spec.showTicks + Math.max(2, Math.round(scale * 12)),
      swapTicks: spec.swapTicks + Math.max(2, Math.round(scale * 12)),
      pickTicks: spec.pickTicks + Math.max(10, Math.round(spec.pickTicks * scale * 0.5)),
    };
  }

  if (spec.kind === "whack") {
    return {
      ...spec,
      stayTicks: spec.stayTicks + Math.max(2, Math.round(spec.stayTicks * scale * 0.5)),
      gapTicks: spec.gapTicks + Math.max(1, Math.round(scale * 6)),
    };
  }

  if (spec.kind === "spin-snag") {
    const maxWin = Math.max(
      1,
      Math.min(spec.targetTick - 1, spec.snagTicks - 1 - spec.targetTick),
    );
    const greatWindow = greatScale > 0
      ? Math.min(
          maxWin,
          Math.max(spec.greatWindow + 1, Math.round(spec.greatWindow * (1 + greatScale))),
        )
      : spec.greatWindow;
    const goodWindow = goodScale > 0
      ? Math.min(
          maxWin,
          Math.max(
            greatWindow,
            spec.goodWindow + 1,
            Math.round(spec.goodWindow * (1 + goodScale)),
          ),
        )
      : Math.min(maxWin, Math.max(greatWindow, spec.goodWindow));
    return {
      ...spec,
      spinTicks: spec.spinTicks + Math.max(6, Math.round(spec.spinTicks * scale * 0.4)),
      greatWindow,
      goodWindow,
    };
  }

  // Trace: preserve segment >= 2 * reachRadius and dryTicks <= 180.
  let minSegment = Infinity;
  for (const path of spec.paths) {
    for (let index = 1; index < path.points.length; index += 1) {
      const prev = path.points[index - 1];
      const curr = path.points[index];
      if (prev === undefined || curr === undefined) continue;
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      minSegment = Math.min(minSegment, Math.sqrt(dx * dx + dy * dy));
    }
  }
  const maxReach = minSegment === Infinity ? spec.reachRadius * 2 : Math.floor(minSegment / 2);
  const reachRadius = Math.max(
    spec.reachRadius,
    Math.min(maxReach, Math.round(spec.reachRadius * (1 + scale * 0.5))),
  );
  const brushSpeed = Math.max(
    spec.brushSpeed,
    Math.round(spec.brushSpeed * (1 + scale * 0.4)),
  );
  const dryTicks = Math.min(
    180,
    Math.max(spec.dryTicks, Math.round(spec.dryTicks * (1 + scale * 0.5))),
  );
  return {
    ...spec,
    reachRadius,
    brushSpeed,
    dryTicks,
    paths: spec.paths.map((item) => ({ ...item, points: [...item.points] })),
  };
}
