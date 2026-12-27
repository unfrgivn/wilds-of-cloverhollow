// Types for contraptions.js, the clay pieces of the puzzles.
import type { Mesh, MeshLambertMaterial, Object3D } from "three";
type Piece = Mesh<MeshLambertMaterial>;
export function setGlow(piece: Piece, color: string, strength: number): void;
export function crateClay(at: Object3D, wide: number): Piece;
export function plateBase(at: Object3D, wide: number): Piece;
export function plateTop(at: Object3D, wide: number, color: string,
  mark: "paw" | "heart" | ""): Piece;
export function leverBase(at: Object3D): Piece;
export function leverArm(at: Object3D): Piece;
export function chimeFrame(at: Object3D): Piece;
export function bellClay(at: Object3D, name: string, size: number): Piece;
export function swingJib(at: Object3D): Piece;
export function barrierClay(at: Object3D, long: number): Piece;
