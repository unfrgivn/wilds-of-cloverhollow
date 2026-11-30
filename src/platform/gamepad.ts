import type { ActionFrame } from "../core";
import type { JournalNavDirection } from "../ui/journal-nav";
import {
  gamepadBumpers, gamepadFrame, gamepadHasActivity, GamepadLatch, gamepadNavDirection,
  gamepadPhotoButtons, gamepadPhotoFramePressed, gamepadRightStickY, gamepadWayfinderPressed,
  type GamepadPhotoAction, type StandardGamepad,
} from "./gamepad-poll";

export {
  combineInputFrames, gamepadBumpers, gamepadFrame, gamepadHasActivity, GamepadLatch,
  gamepadNavDirection, gamepadPhotoButtons, gamepadPhotoFramePressed, gamepadRightStickY,
  gamepadSelectPressed, gamepadWayfinderPressed, type GamepadPhotoAction, type StandardGamepad,
} from "./gamepad-poll";

export class GamepadInput {
  private readonly latch = new GamepadLatch();
  private readonly getPads: () => readonly StandardGamepad[];
  private prevBumperLeft = false;
  private prevBumperRight = false;
  private pendingBumperStep: -1 | 0 | 1 = 0;
  private prevPhotoToggle = false;
  private prevPhotoSnap = false;
  private prevPhotoGrid = false;
  private prevPhotoFrame = false;
  private prevPhotoExit = false;
  private pendingPhotoAction: GamepadPhotoAction | null = null;
  private prevNavDirection: JournalNavDirection | null = null;
  private pendingNavStep: JournalNavDirection | null = null;
  private prevConfirm = false;
  private pendingConfirmEdge = false;
  private prevWayfinder = false;
  private pendingWayfinderEdge = false;
  private latestRightStickY = 0;
  private pendingActivity = false;

  constructor(getPads: () => readonly StandardGamepad[] = () => {
    const pads = navigator.getGamepads();
    return Array.from(pads).flatMap((pad) =>
      pad === null
        ? []
        : [{ mapping: pad.mapping, buttons: pad.buttons, axes: pad.axes }],
    );
  }) {
    this.getPads = getPads;
    window.addEventListener("blur", () => this.clearTaps());
  }

  poll(): readonly StandardGamepad[] {
    const pads = this.getPads();
    this.latch.update(gamepadFrame(pads));
    const bumpers = gamepadBumpers(pads);
    if (bumpers.left && !this.prevBumperLeft) this.pendingBumperStep = -1;
    else if (bumpers.right && !this.prevBumperRight) this.pendingBumperStep = 1;
    this.prevBumperLeft = bumpers.left;
    this.prevBumperRight = bumpers.right;
    const photo = gamepadPhotoButtons(pads);
    const photoFrame = gamepadPhotoFramePressed(pads);
    if (photo.toggle && !this.prevPhotoToggle) this.pendingPhotoAction = "toggle";
    else if (photo.snap && !this.prevPhotoSnap) this.pendingPhotoAction = "snap";
    else if (photo.grid && !this.prevPhotoGrid) this.pendingPhotoAction = "grid";
    else if (photoFrame && !this.prevPhotoFrame) this.pendingPhotoAction = "frame";
    else if (photo.exit && !this.prevPhotoExit) this.pendingPhotoAction = "exit";
    this.prevPhotoToggle = photo.toggle;
    this.prevPhotoSnap = photo.snap;
    this.prevPhotoGrid = photo.grid;
    this.prevPhotoFrame = photoFrame;
    this.prevPhotoExit = photo.exit;
    const navDir = gamepadNavDirection(pads);
    if (navDir !== null && navDir !== this.prevNavDirection) {
      this.pendingNavStep = navDir;
    }
    this.prevNavDirection = navDir;
    const confirmDown = photo.snap;
    if (confirmDown && !this.prevConfirm) {
      this.pendingConfirmEdge = true;
    }
    this.prevConfirm = confirmDown;
    const wayfinderDown = gamepadWayfinderPressed(pads);
    if (wayfinderDown && !this.prevWayfinder) {
      this.pendingWayfinderEdge = true;
    }
    this.prevWayfinder = wayfinderDown;
    this.latestRightStickY = gamepadRightStickY(pads);
    if (gamepadHasActivity(pads)) this.pendingActivity = true;
    return pads;
  }

  consumeBumperStep(): -1 | 0 | 1 {
    const step = this.pendingBumperStep;
    this.pendingBumperStep = 0;
    return step;
  }

  consumePhotoAction(): GamepadPhotoAction | null {
    const action = this.pendingPhotoAction;
    this.pendingPhotoAction = null;
    return action;
  }

  consumeNavStep(): JournalNavDirection | null {
    const step = this.pendingNavStep;
    this.pendingNavStep = null;
    return step;
  }

  consumeConfirmEdge(): boolean {
    const edge = this.pendingConfirmEdge;
    this.pendingConfirmEdge = false;
    return edge;
  }

  consumeWayfinderEdge(): boolean {
    const edge = this.pendingWayfinderEdge;
    this.pendingWayfinderEdge = false;
    return edge;
  }

  rightStickY(): number {
    return this.latestRightStickY;
  }

  consumeActivity(): boolean {
    const active = this.pendingActivity;
    this.pendingActivity = false;
    return active;
  }

  frame(): ActionFrame {
    return this.latch.frame();
  }

  clearTaps(): void {
    this.latch.clearTaps();
    this.pendingBumperStep = 0;
    this.pendingPhotoAction = null;
    this.pendingNavStep = null;
    this.pendingConfirmEdge = false;
    this.pendingWayfinderEdge = false;
    this.latestRightStickY = 0;
    this.pendingActivity = false;
  }
}
