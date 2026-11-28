export const DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export function manhattan(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function reachableTiles(
  startX: number,
  startY: number,
  moveRange: number,
  costAt: (x: number, y: number) => number,
  occupied: (x: number, y: number) => boolean,
): Map<string, number> {
  const costs = new Map<string, number>([[`${startX},${startY}`, 0]]);
  const queue: Array<[number, number, number]> = [[startX, startY, 0]];
  while (queue.length > 0) {
    let bestIndex = 0;
    for (let i = 1; i < queue.length; i++) {
      if (queue[i][2] < queue[bestIndex][2]) bestIndex = i;
    }
    const [x, y, cost] = queue.splice(bestIndex, 1)[0];
    for (const [dx, dy] of DIRECTIONS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx === startX && ny === startY) continue;
      const stepCost = costAt(nx, ny);
      if (stepCost <= 0) continue;
      const nextCost = cost + stepCost;
      if (nextCost > moveRange) continue;
      const key = `${nx},${ny}`;
      const known = costs.get(key);
      if (known !== undefined && known <= nextCost) continue;
      if (occupied(nx, ny)) continue;
      costs.set(key, nextCost);
      queue.push([nx, ny, nextCost]);
    }
  }
  return costs;
}
