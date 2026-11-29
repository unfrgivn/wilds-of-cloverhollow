import { gentleCheckSpec } from "./checks";
import type { EncoreModifierId } from "./encore-view";
import type { CheckSpec } from "./types";

function blendInt(base: number, target: number): number {
  return Math.round((base + target) / 2);
}

function briskCheckSpec(spec: CheckSpec): CheckSpec {
  if (spec.kind === "ring") {
    const greatWindow = Math.max(2, Math.round(spec.greatWindow * 0.72));
    const goodWindow = Math.max(greatWindow + 2, Math.round(spec.goodWindow * 0.78));
    return { ...spec, greatWindow, goodWindow };
  }
  if (spec.kind === "charge") {
    const greatWindow = Math.max(2, Math.round(spec.greatWindow * 0.72));
    const goodWindow = Math.max(greatWindow + 2, Math.round(spec.goodWindow * 0.78));
    return { ...spec, greatWindow, goodWindow };
  }
  if (spec.kind === "chain") {
    const hitWindow = Math.max(3, Math.round(spec.hitWindow * 0.75));
    return { ...spec, arrivals: [...spec.arrivals], hitWindow };
  }
  if (spec.kind === "catch") {
    const travelTicks = Math.max(28, Math.round(spec.travelTicks * 0.86));
    const arrivals: number[] = [];
    spec.arrivals.forEach((arrival, index) => {
      if (index === 0) {
        arrivals.push(Math.max(travelTicks, Math.round(arrival * 0.9)));
      } else {
        const previousOriginal = spec.arrivals[index - 1] ?? arrival;
        const previousBrisk = arrivals[index - 1] ?? travelTicks;
        const gap = Math.max(14, Math.round((arrival - previousOriginal) * 0.88));
        arrivals.push(previousBrisk + gap);
      }
    });
    return { ...spec, travelTicks, arrivals, toys: [...spec.toys] };
  }
  if (spec.kind === "lean") {
    return {
      ...spec,
      starts: [...spec.starts],
      puffTicks: Math.max(24, Math.round(spec.puffTicks * 0.88)),
      forces: spec.forces.map((force) => Math.min(5, force + 1)),
    };
  }
  if (spec.kind === "peekaboo") {
    const goal = Math.min(spec.ticks - 10, Math.round(spec.goal * 1.12));
    return {
      ...spec,
      warningTicks: Math.max(8, spec.warningTicks - 3),
      graceTicks: Math.max(2, spec.graceTicks - 1),
      goal: Math.max(spec.goal, goal),
      peeks: spec.peeks.map((peek) => ({ ...peek })),
    };
  }
  if (spec.kind === "echo") {
    return {
      ...spec,
      demoTicks: Math.max(10, spec.demoTicks - 2),
      inputTicks: Math.max(60, spec.inputTicks - 18),
    };
  }
  if (spec.kind === "which-one") {
    return {
      ...spec,
      swapTicks: Math.max(12, Math.round(spec.swapTicks * 0.85)),
      pickTicks: Math.max(60, spec.pickTicks - 20),
    };
  }
  if (spec.kind === "whack") {
    return {
      ...spec,
      stayTicks: Math.max(16, Math.round(spec.stayTicks * 0.84)),
    };
  }
  if (spec.kind === "spin-snag") {
    const greatWindow = Math.max(3, Math.round(spec.greatWindow * 0.8));
    const goodWindow = Math.max(greatWindow + 2, Math.round(spec.goodWindow * 0.8));
    return { ...spec, greatWindow, goodWindow };
  }
  return {
    ...spec,
    reachRadius: Math.max(68, Math.round(spec.reachRadius * 0.84)),
    dryTicks: Math.max(100, Math.round(spec.dryTicks * 0.85)),
    paths: spec.paths.map((item) => ({ ...item, points: [...item.points] })),
  };
}

/**
 * Resolves the effective battle check spec for Gentle Timing and Brisk Breeze.
 * When Gentle Timing is ON alongside Brisk Breeze, windows stay at least as
 * generous as standard (blended halfway between gentle and base) so Gentle
 * Timing accessibility is always respected.
 */
export function applyEncoreCheckSpec(
  baseSpec: CheckSpec,
  modifiers: readonly EncoreModifierId[],
  gentleTiming: boolean,
): CheckSpec {
  const brisk = modifiers.includes("brisk-breeze");
  if (!brisk) return gentleTiming ? gentleCheckSpec(baseSpec) : baseSpec;
  if (!gentleTiming) return briskCheckSpec(baseSpec);
  const gentle = gentleCheckSpec(baseSpec);
  if (baseSpec.kind === "ring" && gentle.kind === "ring") {
    const greatWindow = Math.max(
      baseSpec.greatWindow,
      blendInt(baseSpec.greatWindow, gentle.greatWindow),
    );
    const goodWindow = Math.max(
      greatWindow,
      baseSpec.goodWindow,
      blendInt(baseSpec.goodWindow, gentle.goodWindow),
    );
    return { ...baseSpec, greatWindow, goodWindow };
  }
  if (baseSpec.kind === "charge" && gentle.kind === "charge") {
    const greatWindow = Math.max(
      baseSpec.greatWindow,
      blendInt(baseSpec.greatWindow, gentle.greatWindow),
    );
    const goodWindow = Math.max(
      greatWindow,
      baseSpec.goodWindow,
      blendInt(baseSpec.goodWindow, gentle.goodWindow),
    );
    return { ...baseSpec, greatWindow, goodWindow };
  }
  if (baseSpec.kind === "chain" && gentle.kind === "chain") {
    return {
      ...baseSpec,
      arrivals: [...baseSpec.arrivals],
      hitWindow: Math.max(baseSpec.hitWindow, blendInt(baseSpec.hitWindow, gentle.hitWindow)),
    };
  }
  if (baseSpec.kind === "catch" && gentle.kind === "catch") {
    const travelTicks = Math.max(
      baseSpec.travelTicks,
      blendInt(baseSpec.travelTicks, gentle.travelTicks),
    );
    const arrivals = baseSpec.arrivals.map((arrival, index) =>
      Math.max(travelTicks, blendInt(arrival, gentle.arrivals[index] ?? arrival)),
    );
    return { ...baseSpec, travelTicks, arrivals, toys: [...baseSpec.toys] };
  }
  if (baseSpec.kind === "lean" && gentle.kind === "lean") {
    return {
      ...baseSpec,
      starts: [...baseSpec.starts],
      forces: [...baseSpec.forces],
      steer: Math.max(baseSpec.steer, blendInt(baseSpec.steer, gentle.steer)),
      spring: baseSpec.spring,
    };
  }
  if (baseSpec.kind === "peekaboo" && gentle.kind === "peekaboo") {
    return {
      ...baseSpec,
      warningTicks: Math.max(
        baseSpec.warningTicks,
        blendInt(baseSpec.warningTicks, gentle.warningTicks),
      ),
      graceTicks: Math.max(
        baseSpec.graceTicks,
        blendInt(baseSpec.graceTicks, gentle.graceTicks),
      ),
      goal: Math.min(baseSpec.goal, blendInt(baseSpec.goal, gentle.goal)),
      peeks: baseSpec.peeks.map((peek) => ({ ...peek })),
    };
  }
  if (baseSpec.kind === "echo" && gentle.kind === "echo") {
    return {
      ...baseSpec,
      demoTicks: Math.max(baseSpec.demoTicks, blendInt(baseSpec.demoTicks, gentle.demoTicks)),
      inputTicks: Math.max(baseSpec.inputTicks, blendInt(baseSpec.inputTicks, gentle.inputTicks)),
    };
  }
  if (baseSpec.kind === "trace" && gentle.kind === "trace") {
    return {
      ...baseSpec,
      reachRadius: Math.max(
        baseSpec.reachRadius,
        blendInt(baseSpec.reachRadius, gentle.reachRadius),
      ),
      brushSpeed: Math.max(
        baseSpec.brushSpeed,
        blendInt(baseSpec.brushSpeed, gentle.brushSpeed),
      ),
      dryTicks: Math.max(baseSpec.dryTicks, blendInt(baseSpec.dryTicks, gentle.dryTicks)),
      paths: baseSpec.paths.map((item) => ({ ...item, points: [...item.points] })),
    };
  }
  return baseSpec;
}
