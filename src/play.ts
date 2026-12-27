import "./view3d/play.css";
import "./view3d/pop.css";
import "./view3d/pop-menus.css";
import { boot } from "./main";
import { reportBootFailure } from "./shell/lifecycle";
import { mountThreeGame } from "./view3d/surface";

async function play(): Promise<void> {
  if (import.meta.env.MODE === "harness")
    (await import("./dev/flight-recorder")).startFlightRecorder();
  await boot(mountThreeGame);
}

play().catch(reportBootFailure);
