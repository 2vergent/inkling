import * as THREE from "three";

export interface RegionBounds {
  centre: THREE.Vector3;
  /** Half the region's longest side, so the camera can frame all of it. */
  radius: number;
  /** Lowest point, where the region's name goes. */
  bottom: number;
}

/** The box around each region's dots, in region order. */
export function regionBounds(
  concepts: readonly { region: number; at: [number, number, number] }[],
  regionCount: number,
): RegionBounds[] {
  const boxes = Array.from({ length: regionCount }, () => new THREE.Box3());
  for (const { region, at } of concepts) boxes[region]?.expandByPoint(new THREE.Vector3(...at));
  return boxes.map((box) => {
    const size = box.getSize(new THREE.Vector3());
    return {
      centre: box.getCenter(new THREE.Vector3()),
      radius: Math.max(size.x, size.y, size.z) / 2,
      bottom: box.min.y,
    };
  });
}
