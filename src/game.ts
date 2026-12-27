import { boot } from "./main";
import { reportBootFailure } from "./shell/lifecycle";

boot().catch(reportBootFailure);
