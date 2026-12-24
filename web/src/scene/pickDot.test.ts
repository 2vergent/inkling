import { Matrix4, PerspectiveCamera } from "three";
import { expect, test } from "vitest";
import { pickDot } from "./pickDot";

const camera = new PerspectiveCamera(45, 2, 0.05, 50);
camera.position.set(0, 0, 5);
camera.updateMatrixWorld();
const view = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
const at = (x: number, y: number) => ({ x, y, width: 800, height: 400 });

test("picks the dot under the pointer", () => {
  expect(pickDot([-1, 0, 0, 0, 0, 0], view, at(400, 200))).toBe(1);
});

test("up in the scene is up on the screen", () => {
  expect(pickDot([0, 1, 0, 0, -1, 0], view, at(400, 103))).toBe(0);
});

test("picks nothing in empty space", () => {
  expect(pickDot([0, 0, 0], view, at(700, 50))).toBeNull();
});

test("prefers the dot in front of one behind it", () => {
  expect(pickDot([0, 0, -1, 0, 0, 1], view, at(400, 200))).toBe(1);
});

test("ignores dots behind the camera", () => {
  expect(pickDot([0, 0, 9], view, at(400, 200))).toBeNull();
});
