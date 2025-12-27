export interface BeadColor {
  code: string;
  hex: string;
  name?: string;
}

// Base size of a single board (Midi or Mini)
export type BaseBoardSize = 27 | 50;

// New type for bead size, independent of board
export type BeadType = 'midi' | 'mini'; 

export type PaletteType = 'artkal' | 'hama' | 'perler';

export type ToolType = 'brush' | 'bucket' | 'eraser';

export type MobileTab = 'settings' | 'workspace' | 'materials';

export type GridSize = number;

export interface ImageSettings {
  brightness: number; // Percentage, default 100
  contrast: number;   // Percentage, default 100
  saturation: number; // Percentage, default 100
  transparencyThreshold: number; // 0-255, default 128
  
  smartMatching: boolean; // Enable palette optimization (averaging)
  colorSimilarity: number; // 0-50, How aggressive the color merging is
  dithering: boolean; // Floyd-Steinberg dithering
  selectedPalette: PaletteType; 

  excludedColors: string[]; // List of bead codes to ignore/replace (Find closest match)
  transparentColors: string[]; // List of bead codes to force to transparent (Remove)
  
  colorDepth: number; // Number of levels per channel (0 = unlimited/32-bit)
  
  removeBackground: boolean; // Auto-detect and remove solid background color
  backgroundColor: string; // Hex color for background removal reference
  autoCenter: boolean; // Crop to content and center on grid (Sprite Mode)
  
  // Transforms
  scale: number; // 0.1 to 3.0, default 1
  offsetX: number; // Pixels relative to grid, default 0
  offsetY: number; // Pixels relative to grid, default 0
}

export interface ProcessedPixel {
  x: number;
  y: number;
  color: BeadColor;
}

export interface ProcessingResult {
  grid: ProcessedPixel[][];
  counts: Record<string, number>;
  width: number;
  height: number;
  previewImage: string; // Base64 of the processed source image (aligned with grid)
}

export type ThemeColor = 'indigo' | 'blue' | 'violet' | 'emerald' | 'rose' | 'orange' | 'cyan' | 'fuchsia' | string;