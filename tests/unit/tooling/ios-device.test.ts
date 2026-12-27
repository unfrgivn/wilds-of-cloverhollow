import { describe, expect, it } from "vitest";
import {
  type Device,
  devicePlan,
  deviceReach,
  pickDevice,
  signingTeamId,
} from "../../../tools/ios/device";

const production = {
  mode: "production",
  install: false,
  webDir: "dist",
  viteArgs: ["build"],
  checkDistArgs: [],
};

describe("iOS device build plan", () => {
  it("builds the production bundle unsigned by default", () => {
    expect(devicePlan([])).toEqual(production);
  });

  it("keeps production installs on the production bundle", () => {
    expect(devicePlan(["--install"])).toEqual({ ...production, install: true });
  });

  it("builds and checks the harness bundle with --harness", () => {
    expect(devicePlan(["--harness"])).toEqual({
      mode: "harness",
      install: false,
      webDir: "dist-harness",
      viteArgs: ["build", "--mode", "harness"],
      checkDistArgs: ["--harness"],
    });
  });

  it("combines the harness bundle with an install, ignoring argv[0] and the script", () => {
    expect(devicePlan(["bun", "tools/ios/device.ts", "--install", "--harness"])).toEqual({
      mode: "harness",
      install: true,
      webDir: "dist-harness",
      viteArgs: ["build", "--mode", "harness"],
      checkDistArgs: ["--harness"],
    });
  });
});

describe("iOS device signing", () => {
  it("keeps production builds unsigned even when .env.ios supplies a team", () => {
    expect(signingTeamId(devicePlan(["--harness"]), "TEAM123456")).toBeUndefined();
    expect(signingTeamId(devicePlan([]), "TEAM123456")).toBeUndefined();
  });

  it("signs installs with the team from .env.ios", () => {
    expect(signingTeamId(devicePlan(["--install"]), "TEAM123456")).toBe("TEAM123456");
    expect(signingTeamId(devicePlan(["--install", "--harness"]), "TEAM123456")).toBe(
      "TEAM123456",
    );
  });

  it("leaves installs unsigned when no team is available", () => {
    expect(signingTeamId(devicePlan(["--install"]), undefined)).toBeUndefined();
  });
});

describe("iOS device choice", () => {
  const phone: Device = { name: "Phone", udid: "P1", reach: "connected" };
  const tablet: Device = { name: "Tablet", udid: "T1", reach: "idle" };
  const away: Device = { name: "Away", udid: "A1", reach: "unavailable" };

  it("reads a closed tunnel as idle, not as a missing device", () => {
    expect(deviceReach("connected")).toBe("connected");
    expect(deviceReach("disconnected")).toBe("idle");
    expect(deviceReach("unavailable")).toBe("unavailable");
    expect(deviceReach(undefined)).toBe("unavailable");
  });

  it("picks the named device while it is idle, by name or UDID", () => {
    expect(pickDevice([phone, tablet], "Tablet")).toBe(tablet);
    expect(pickDevice([phone, tablet], "T1")).toBe(tablet);
  });

  it("prefers an open connection when no device is named", () => {
    expect(pickDevice([away, tablet, phone], undefined)).toBe(phone);
    expect(pickDevice([away, tablet], undefined)).toBe(tablet);
  });

  it("never swaps in another device for a named one it can't reach", () => {
    expect(() => pickDevice([phone, away], "Away"))
      .toThrow(/matching "Away".*Away \(unavailable\)/);
  });
});
