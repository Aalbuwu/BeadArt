import { BeadColor, ProcessedPixel } from '../types';
import { TRANSPARENT_BEAD_CODE } from '../constants';

export const floodFill = (
  grid: ProcessedPixel[][],
  startX: number,
  startY: number,
  newColor: BeadColor,
  counts: Record<string, number>
): { newGrid: ProcessedPixel[][], newCounts: Record<string, number> } => {
  const height = grid.length;
  const width = grid[0].length;
  
  // Clone grid and counts to maintain immutability
  const newGrid = grid.map(row => row.map(cell => ({ ...cell })));
  const newCounts = { ...counts };

  const targetColorCode = newGrid[startY][startX].color.code;
  
  // If target same as new, do nothing
  if (targetColorCode === newColor.code) return { newGrid, newCounts };

  const queue: [number, number][] = [[startX, startY]];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const [x, y] = queue.pop()!;
    const key = `${x},${y}`;

    if (visited.has(key)) continue;
    
    // Boundary checks
    if (x < 0 || x >= width || y < 0 || y >= height) continue;

    // Color match check
    if (newGrid[y][x].color.code !== targetColorCode) continue;

    // Apply change
    // Update counts
    if (targetColorCode !== TRANSPARENT_BEAD_CODE) {
        newCounts[targetColorCode] = (newCounts[targetColorCode] || 1) - 1;
        if (newCounts[targetColorCode] <= 0) delete newCounts[targetColorCode];
    }
    if (newColor.code !== TRANSPARENT_BEAD_CODE) {
        newCounts[newColor.code] = (newCounts[newColor.code] || 0) + 1;
    }

    newGrid[y][x].color = newColor;
    visited.add(key);

    // Add neighbors
    queue.push([x + 1, y]);
    queue.push([x - 1, y]);
    queue.push([x, y + 1]);
    queue.push([x, y - 1]);
  }

  return { newGrid, newCounts };
};