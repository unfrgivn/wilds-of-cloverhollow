import { Container, Graphics, Text } from "pixi.js";
import type { PathwayVisual } from "./exit-markers";
import { BIOME_PALETTES, arrowBoardPoints, clamp } from "./nav-signposts-ground";

export { arrowBoardPoints, drawPathwayGround, pathwaySignature } from "./nav-signposts-ground";

export function buildSignpost(pathway: PathwayVisual): Container {
  const root = new Container();
  root.label = `pathway-sign-${pathway.id}`;
  root.position.set(pathway.signPos.x, pathway.signPos.y);

  const palette = BIOME_PALETTES[pathway.biome];
  const postGfx = new Graphics();

  // Soft watercolor ground shadow beneath the wooden post.
  postGfx.ellipse(0, 1.5, 14, 5).fill({ color: 0x47321f, alpha: 0.16 });

  // Tapered cedar wooden post with warm left highlight and right shade.
  const postBody = [-4.6, 1.5, -3.5, -40, 3.5, -40, 4.6, 1.5];
  postGfx.poly(postBody, true).fill({ color: 0xa67a50 });
  postGfx.ellipse(0, -40, 3.5, 1.7).fill({ color: 0xbd9063 });
  postGfx
    .poly([-4.3, 1.0, -3.3, -39.5, -0.7, -39.5, -1.1, 1.0], true)
    .fill({ color: 0xc69b6f, alpha: 0.65 });
  postGfx
    .poly([1.4, 1.0, 1.0, -39.5, 3.3, -39.5, 4.3, 1.0], true)
    .fill({ color: 0x7b5636, alpha: 0.74 });
  postGfx
    .moveTo(-0.4, -36)
    .lineTo(-0.9, -4)
    .stroke({ width: 0.85, color: 0x6b4a2e, alpha: 0.36 });
  postGfx.poly(postBody, true).stroke({ width: 1.5, color: 0x47321f, alpha: 0.9, join: "round" });
  postGfx.ellipse(0, -40, 3.5, 1.7).stroke({ width: 1.3, color: 0x47321f, alpha: 0.85 });

  // Tiny hand-inked grass tufts hugging the post base.
  const tufts: readonly (readonly number[])[] = [
    [-8.5, 2.0, -10.5, -4.0, -5.2, 1.8],
    [-4.8, 2.6, -5.6, -5.0, -1.6, 2.3],
    [4.4, 2.3, 7.6, -4.4, 8.8, 2.0],
  ];
  for (const blade of tufts) {
    postGfx
      .poly([...blade], true)
      .fill({ color: palette.grass, alpha: 0.88 })
      .stroke({ width: 0.95, color: 0x47321f, alpha: 0.56, join: "round" });
  }
  root.addChild(postGfx);

  // Pointed wooden arrow plank angled gently along the pathway direction.
  const board = new Container();
  board.position.set(0, -27);
  const pointsLeft = pathway.dirX < 0;
  board.rotation = (pointsLeft ? -1 : 1) * clamp(pathway.dirY * 0.12, -0.14, 0.14);

  const labelText = new Text({
    text: pathway.label,
    style: {
      fontFamily: "Nunito, Trebuchet MS, sans-serif",
      fontSize: 11,
      fontWeight: "800",
      fill: pathway.unlocked ? 0x47321f : 0x5c5064,
    },
    resolution: 2,
  });

  const tipLen = 11;
  const halfH = 10;
  const bodyW = Math.max(58, Math.ceil(labelText.width) + 22);
  const halfW = (bodyW + tipLen) / 2;
  const plankFill = pathway.unlocked ? 0xdab683 : 0xc9bdd0;
  const plankHi = pathway.unlocked ? 0xe9cc9f : 0xdcd3e2;
  const plankShade = pathway.unlocked ? 0xb9905c : 0xa99cb3;

  const boardGfx = new Graphics();
  const shadowPts = arrowBoardPoints(halfW, halfH, tipLen, pointsLeft).map((v, idx) =>
    idx % 2 === 0 ? v + 0.8 : v + 2.0,
  );
  boardGfx.poly(shadowPts, true).fill({ color: 0x47321f, alpha: 0.18 });

  const pts = arrowBoardPoints(halfW, halfH, tipLen, pointsLeft);
  boardGfx.poly(pts, true).fill({ color: plankFill, alpha: 0.98 });

  // Soft upper bevel highlight and lower bevel shade for hand-painted wood thickness.
  const bevelLeft = pointsLeft ? -halfW + tipLen + 1 : -halfW + 1.5;
  const bevelRight = pointsLeft ? halfW - 1.5 : halfW - tipLen - 1;
  boardGfx
    .moveTo(bevelLeft, -halfH + 1.6)
    .lineTo(bevelRight, -halfH + 1.6)
    .stroke({ width: 1.6, color: plankHi, alpha: 0.65 });
  boardGfx
    .moveTo(bevelLeft, halfH - 1.6)
    .lineTo(bevelRight, halfH - 1.6)
    .stroke({ width: 1.6, color: plankShade, alpha: 0.6 });

  boardGfx.poly(pts, true).stroke({ width: 1.5, color: 0x47321f, alpha: 0.9, join: "round" });

  // Two tiny hand-inked nail dots near the blunt end of the plank.
  const nailX = pointsLeft ? halfW - 5.2 : -halfW + 5.2;
  boardGfx.circle(nailX, -4.2, 1.15).fill({ color: 0x47321f, alpha: 0.72 });
  boardGfx.circle(nailX, 4.2, 1.15).fill({ color: 0x47321f, alpha: 0.72 });

  const textX = pointsLeft ? (tipLen - 8) / 2 : (8 - tipLen) / 2;
  labelText.anchor.set(0.5, 0.5);
  labelText.position.set(textX, -0.5);

  board.addChild(boardGfx, labelText);
  root.addChild(board);
  return root;
}
