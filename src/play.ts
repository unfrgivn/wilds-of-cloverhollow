import "./view3d/play.css";
import "./view3d/pop.css";
import "./view3d/pop-menus.css";
import { boot } from "./main";
import { reportBootFailure } from "./shell/lifecycle";
import { mountThreeGame } from "./view3d/surface";

boot(mountThreeGame).catch(reportBootFailure);
