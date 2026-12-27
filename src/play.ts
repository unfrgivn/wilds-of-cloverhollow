import "./view3d/play.css";
import { boot } from "./main";
import { reportBootFailure } from "./shell/lifecycle";
import { mountThreeGame } from "./view3d/surface";

boot(mountThreeGame).catch(reportBootFailure);
