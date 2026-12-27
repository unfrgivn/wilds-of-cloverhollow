import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Builds the game for a real iOS device and, with --install, puts it on the
// first reachable device, open connections first (or the one named by CLOVERHOLLOW_DEVICE).
//
// The default build is production: the web bundle in `dist`, checked for a
// leaked harness hook. `--harness` builds the dev/QA harness into
// `dist-harness` instead, checked for the hook, QA save library, and
// QA console. `just ios-device*` add --install.
//
// Signing is free personal-team signing (spec 3.2.1): the owner's Apple ID is
// signed in to Xcode, and CLOVERHOLLOW_TEAM_ID names that personal team. The
// team id never lives in the repo. Without a team id the build is unsigned,
// which still proves the arm64 app compiles and is the `just ios-device-build`
// / `just ios-device-dev-build` gate.

export const bundleId = "com.unfrgivn.cloverhollow";
const app = ".derived-data/Build/Products/Release-iphoneos/App.app";

/**
 * devicectl opens tunnels on demand: "idle" is a reachable device with no tunnel
 * open yet, and installing to it connects it.
 */
export type Reach = "connected" | "idle" | "unavailable";
export type Device = { name: string; udid: string; reach: Reach };

export function deviceReach(tunnelState: unknown): Reach {
  if (tunnelState === "connected") return "connected";
  if (tunnelState === "disconnected" || tunnelState === "connecting") return "idle";
  return "unavailable";
}

export interface DevicePlan {
  mode: "production" | "harness";
  install: boolean;
  /** Capacitor's web directory, matching the Vite outDir for the mode. */
  webDir: "dist" | "dist-harness";
  viteArgs: string[];
  checkDistArgs: string[];
}

export function devicePlan(argv: ReadonlyArray<string>): DevicePlan {
  const harness = argv.includes("--harness");
  return {
    mode: harness ? "harness" : "production",
    install: argv.includes("--install"),
    webDir: harness ? "dist-harness" : "dist",
    viteArgs: harness ? ["build", "--mode", "harness"] : ["build"],
    checkDistArgs: harness ? ["--harness"] : [],
  };
}

// `just` exports .env.ios to every recipe, so build-only tasks would otherwise
// sign with the owner's team and contradict their unsigned gate. Only an
// install uses the team id; build-only is always unsigned.
export function signingTeamId(
  plan: DevicePlan,
  teamId: string | undefined,
): string | undefined {
  return plan.install ? teamId : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function run(command: string, args: string[], env: Record<string, string> = {}): string {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    env: { ...process.env, ...env },
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed:\n${result.stderr || result.stdout}`);
  }
  return result.stdout;
}

export function devices(): Device[] {
  const dir = mkdtempSync(join(tmpdir(), "cloverhollow-devicectl-"));
  const file = join(dir, "devices.json");
  try {
    run("xcrun", ["devicectl", "list", "devices", "--json-output", file]);
    const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
    if (!isRecord(parsed) || !isRecord(parsed.result) || !Array.isArray(parsed.result.devices))
      throw new Error("devicectl returned an invalid device list");
    const found: Device[] = [];
    for (const device of parsed.result.devices) {
      if (!isRecord(device)) continue;
      const hardware = device.hardwareProperties;
      const properties = device.deviceProperties;
      const connection = device.connectionProperties;
      if (!isRecord(hardware) || !isRecord(properties) || !isRecord(connection)) continue;
      if (hardware.reality !== "physical" || hardware.platform !== "iOS") continue;
      if (typeof hardware.udid !== "string" || typeof properties.name !== "string") continue;
      found.push({
        name: properties.name,
        udid: hardware.udid,
        reach: deviceReach(connection.tunnelState),
      });
    }
    return found;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function pickDevice(all: ReadonlyArray<Device>, wanted: string | undefined): Device {
  const candidates = wanted === undefined
    ? all
    : all.filter((device) => device.name === wanted || device.udid === wanted);
  const device = candidates.find((candidate) => candidate.reach === "connected") ??
    candidates.find((candidate) => candidate.reach === "idle");
  if (device !== undefined) return device;
  const paired = all
    .map((d) => `${d.name} (${d.reach})`)
    .join(", ");
  const seen = all.length === 0 ? "no iOS device is paired with this Mac" : `paired: ${paired}`;
  const matching = wanted === undefined ? "" : ` matching "${wanted}"`;
  throw new Error(
    `No reachable iOS device${matching}; ${seen}.\n` +
      "Plug the device in over USB, unlock it, tap Trust, and turn on " +
      "Settings > Privacy & Security > Developer Mode.",
  );
}

function buildWeb(plan: DevicePlan): void {
  run("bunx", ["vite", ...plan.viteArgs]);
  run("bun", ["tools/check-dist.ts", ...plan.checkDistArgs]);
  run("bunx", ["cap", "sync", "ios"], { CLOVERHOLLOW_WEB_DIR: plan.webDir });
}

function buildApp(teamId: string | undefined): void {
  const signing = teamId === undefined
    ? ["CODE_SIGNING_ALLOWED=NO"]
    : [
        "-allowProvisioningUpdates",
        "-allowProvisioningDeviceRegistration",
        `DEVELOPMENT_TEAM=${teamId}`,
        "CODE_SIGN_STYLE=Automatic",
      ];
  run("xcodebuild", [
    "-quiet", "-project", "ios/App/App.xcodeproj", "-scheme", "App",
    "-configuration", "Release", "-destination", "generic/platform=iOS",
    "-derivedDataPath", ".derived-data", "build", ...signing,
  ]);
}

function main(): void {
  const plan = devicePlan(process.argv);
  const requestedTeamId = process.env.CLOVERHOLLOW_TEAM_ID;
  if (plan.install && requestedTeamId === undefined) {
    throw new Error(
      "CLOVERHOLLOW_TEAM_ID is not set. Sign in to Xcode > Settings > Accounts with your " +
        "Apple ID, then put your personal team id (the 10-character id next to Personal " +
        "Team) in .env.ios; see .env.ios.example.",
    );
  }
  const teamId = signingTeamId(plan, requestedTeamId);
  const device = plan.install ? pickDevice(devices(), process.env.CLOVERHOLLOW_DEVICE) : null;

  buildWeb(plan);
  buildApp(teamId);
  const signing = teamId === undefined ? "unsigned" : `team ${teamId}`;
  console.log(`built ${app} (${plan.mode}, ${signing})`);

  if (device === null) return;
  run("xcrun", ["devicectl", "device", "install", "app", "--device", device.udid, app]);
  console.log(`installed on ${device.name}`);
  console.log(run("xcrun", [
    "devicectl", "device", "process", "launch", "--terminate-existing",
    "--device", device.udid, bundleId,
  ]));
  const refresh = plan.mode === "harness" ? "just ios-device-dev" : "just ios-device";
  const restore = plan.mode === "harness"
    ? " This build shares the production bundle id, so it replaced any production " +
      "install; rerun `just ios-device` to restore it."
    : "";
  console.log(
    "If iOS refuses to open it: Settings > General > VPN & Device Management > trust the " +
      `developer app. Free profiles expire after 7 days; rerun \`${refresh}\` to refresh.` +
      restore,
  );
}

if (import.meta.main) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
