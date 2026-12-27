import { describe, expect, it } from "vitest";
import { devicePlan, signingTeamId } from "../../../tools/ios/device";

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
