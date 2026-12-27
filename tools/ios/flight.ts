import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { bundleId, devices, pickDevice, run } from "./device";
import { findEndings, parseFlightLog, type FlightNote } from "./flight-log";

// Copies the test build's flight log off the iOS device and prints what led up to each crash.
const folder = ".derived-data/flight";

function describe({ at, launch: _, kind, ...values }: FlightNote): string {
  return `  ${at}  ${kind.padEnd(16)} ${JSON.stringify(values)}`;
}

function pull(udid: string, name: string): string {
  const to = `${folder}/${name}`;
  rmSync(to, { force: true });
  run("xcrun", ["devicectl", "device", "copy", "from", "--device", udid,
    "--domain-type", "appDataContainer", "--domain-identifier", bundleId,
    "--source", `Library/Application Support/${name}`, "--destination", to]);
  return existsSync(to) ? readFileSync(to, "utf8") : "";
}

function pullPrevious(udid: string): string {
  // Only there once the first log has filled up.
  try { return pull(udid, "flight-previous.jsonl"); }
  catch { return ""; }
}

function main(): void {
  const device = pickDevice(devices(), process.env.CLOVERHOLLOW_DEVICE);
  mkdirSync(folder, { recursive: true });
  const notes = parseFlightLog(pullPrevious(device.udid) + pull(device.udid, "flight.jsonl"));
  const endings = findEndings(notes);
  console.log(`${device.name}: ${notes.length} notes, ${endings.length} crash(es)`);
  console.log(`Logs are in ${folder}`);
  for (const { cause, last, before } of endings) {
    console.log(`\n${cause} after ${last.at}`);
    for (const note of before) console.log(describe(note));
  }
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  console.error("The log appears once the test build (`just ios-device-dev`) has been played.");
  process.exit(1);
}
