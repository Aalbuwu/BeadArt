import { BeadColor, ProcessedPixel, ProcessingResult, ImageSettings } from '../types';
import { PALETTES, TRANSPARENT_BEAD_CODE } from '../constants';

// --- Color Space Helpers ---

interface RGB { r: number; g: number; b: number; }
interface Lab { l: number; a: number; b: number; }

const hexToRgb = (hex: string): RGB => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : { r: 0, g: 0, b: 0 };
};

const rgbToLab = (rgb: RGB): Lab => {
  let r = rgb.r / 255;
  let g = rgb.g / 255;
  let b = rgb.b / 255;

  r = (r > 0.04045) ? Math.pow((r + 0.055) / 1.055, 2.4) : r / 12.92;
  g = (g > 0.04045) ? Math.pow((g + 0.055) / 1.055, 2.4) : g / 12.92;
  b = (b > 0.04045) ? Math.pow((b + 0.055) / 1.055, 2.4) : b / 12.92;

  let x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  let y = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 1.00000;
  let z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;

  x = (x > 0.008856) ? Math.pow(x, 1/3) : (7.787 * x) + (16 / 116);
  y = (y > 0.008856) ? Math.pow(y, 1/3) : (7.787 * y) + (16 / 116);
  z = (z > 0.008856) ? Math.pow(z, 1/3) : (7.787 * z) + (16 / 116);

  return {
    l: (116 * y) - 16,
    a: 500 * (x - y),
    b: 200 * (y - z)
  };
};

const getLabDistance = (lab1: Lab, lab2: Lab) => {
  const dl = lab1.l - lab2.l;
  const da = lab1.a - lab2.a;
  const db = lab1.b - lab2.b;
  return Math.sqrt(dl * dl + da * da + db * db);
};

// Cache for Palettes
const PALETTE_LAB_CACHE = new Map<string, Map<string, Lab>>();

const ensurePaletteCache = (paletteName: string, palette: BeadColor[]) => {
    if (!PALETTE_LAB_CACHE.has(paletteName)) {
        const cache = new Map<string, Lab>();
        palette.forEach(bead => {
            cache.set(bead.code, rgbToLab(hexToRgb(bead.hex)));
        });
        PALETTE_LAB_CACHE.set(paletteName, cache);
    }
    return PALETTE_LAB_CACHE.get(paletteName)!;
};

const findClosestBead = (r: number, g: number, b: number, palette: BeadColor[], paletteName: string): BeadColor => {
  const targetLab = rgbToLab({ r, g, b });
  const cache = ensurePaletteCache(paletteName, palette);
  
  let closestBead = palette[0];
  let minDistance = Infinity;

  for (const bead of palette) {
    const beadLab = cache.get(bead.code);
    if (!beadLab) continue; 

    const distance = getLabDistance(targetLab, beadLab);
    if (distance < minDistance) {
      minDistance = distance;
      closestBead = bead;
    }
  }
  return closestBead;
};

const quantizeColor = (val: number, levels: number): number => {
  if (levels === 0) return val;
  const step = 255 / (levels - 1);
  return Math.round(Math.round(val / step) * step);
};

// --- Dithering Algorithm ---
const applyFloydSteinberg = (
    pixels: Uint8ClampedArray, 
    width: number, 
    height: number, 
    palette: BeadColor[],
    paletteName: string,
    transparencyThreshold: number
): BeadColor[] => {
    const data = new Float32Array(pixels);
    const beadMap: BeadColor[] = new Array(width * height);
    
    const paletteRgbCache = new Map<string, RGB>();
    palette.forEach(b => paletteRgbCache.set(b.code, hexToRgb(b.hex)));

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const i = (y * width + x) * 4;
            
            const oldR = data[i];
            const oldG = data[i+1];
            const oldB = data[i+2];
            const alpha = data[i+3];

            if (alpha < transparencyThreshold) {
                beadMap[y * width + x] = { code: TRANSPARENT_BEAD_CODE, hex: 'transparent' };
                continue;
            }

            const bead = findClosestBead(
                Math.max(0, Math.min(255, oldR)), 
                Math.max(0, Math.min(255, oldG)), 
                Math.max(0, Math.min(255, oldB)), 
                palette, 
                paletteName
            );
            
            beadMap[y * width + x] = bead;

            const beadRgb = paletteRgbCache.get(bead.code) || {r:0,g:0,b:0};
            const errR = oldR - beadRgb.r;
            const errG = oldG - beadRgb.g;
            const errB = oldB - beadRgb.b;

            const distribute = (dx: number, dy: number, factor: number) => {
                const nx = x + dx;
                const ny = y + dy;
                if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
                    const ni = (ny * width + nx) * 4;
                    if (data[ni+3] >= transparencyThreshold) {
                         data[ni] += errR * factor;
                         data[ni+1] += errG * factor;
                         data[ni+2] += errB * factor;
                    }
                }
            };

            distribute(1, 0, 7/16);
            distribute(-1, 1, 3/16);
            distribute(0, 1, 5/16);
            distribute(1, 1, 1/16);
        }
    }
    return beadMap;
};

// --- Clustering Logic (Smart Matching) ---
interface RawPixel { r: number; g: number; b: number; a: number; }
interface ColorCluster {
  rSum: number; gSum: number; bSum: number; count: number;
  pixels: number[]; matchedBead?: BeadColor;
}

const performSmartMatching = (
  rawGrid: RawPixel[], 
  similarityThreshold: number,
  palette: BeadColor[],
  paletteName: string
): BeadColor[] => {
  const clusters: ColorCluster[] = [];
  const pixelToClusterMap: number[] = new Array(rawGrid.length).fill(-1);

  for (let i = 0; i < rawGrid.length; i++) {
    const p = rawGrid[i];
    if (p.a < 128) continue;

    let foundClusterIndex = -1;
    let minDist = Infinity;
    const threshold = 10 + (similarityThreshold * 1.8); 

    for (let cIdx = 0; cIdx < clusters.length; cIdx++) {
      const cluster = clusters[cIdx];
      const avgR = cluster.rSum / cluster.count;
      const avgG = cluster.gSum / cluster.count;
      const avgB = cluster.bSum / cluster.count;
      const dist = Math.sqrt(Math.pow(p.r - avgR, 2) + Math.pow(p.g - avgG, 2) + Math.pow(p.b - avgB, 2));
      if (dist < threshold && dist < minDist) {
        minDist = dist;
        foundClusterIndex = cIdx;
      }
    }

    if (foundClusterIndex !== -1) {
      const cluster = clusters[foundClusterIndex];
      cluster.rSum += p.r; cluster.gSum += p.g; cluster.bSum += p.b;
      cluster.count++;
      cluster.pixels.push(i);
      pixelToClusterMap[i] = foundClusterIndex;
    } else {
      clusters.push({
        rSum: p.r, gSum: p.g, bSum: p.b, count: 1, pixels: [i],
      });
      pixelToClusterMap[i] = clusters.length - 1;
    }
  }

  clusters.forEach(cluster => {
    const avgR = Math.round(cluster.rSum / cluster.count);
    const avgG = Math.round(cluster.gSum / cluster.count);
    const avgB = Math.round(cluster.bSum / cluster.count);
    cluster.matchedBead = findClosestBead(avgR, avgG, avgB, palette, paletteName);
  });

  const resultBeads: BeadColor[] = [];
  const transparentBead = { code: TRANSPARENT_BEAD_CODE, hex: 'transparent', name: 'No Bead' };

  for (let i = 0; i < rawGrid.length; i++) {
    const clusterIdx = pixelToClusterMap[i];
    if (clusterIdx !== -1 && clusters[clusterIdx]?.matchedBead) {
      resultBeads.push(clusters[clusterIdx].matchedBead!);
    } else {
       if (rawGrid[i].a < 128) resultBeads.push(transparentBead);
       else resultBeads.push(findClosestBead(rawGrid[i].r, rawGrid[i].g, rawGrid[i].b, palette, paletteName));
    }
  }
  return resultBeads;
};


// --- Main Process Function ---

const removeBackgroundFloodFill = (data: Uint8ClampedArray, width: number, height: number, targetHex: string, threshold: number = 20) => {
    const targetRgb = hexToRgb(targetHex);
    const visited = new Uint8Array(width * height);
    const queue = [0, width - 1, (height - 1) * width, (height - 1) * width + width - 1];
    while (queue.length > 0) {
      const idx = queue.pop()!;
      if (visited[idx]) continue;
      const i = idx * 4;
      if (Math.sqrt(Math.pow(data[i] - targetRgb.r, 2) + Math.pow(data[i+1] - targetRgb.g, 2) + Math.pow(data[i+2] - targetRgb.b, 2)) <= threshold) {
          data[i + 3] = 0;
          visited[idx] = 1;
          const x = idx % width, y = Math.floor(idx / width);
          if (x > 0) queue.push(idx - 1);
          if (x < width - 1) queue.push(idx + 1);
          if (y > 0) queue.push(idx - width);
          if (y < height - 1) queue.push(idx + width);
      }
    }
};

const getBoundingBox = (data: Uint8ClampedArray, width: number, height: number, alphaThreshold: number) => {
    let minX = width, minY = height, maxX = 0, maxY = 0, hasContent = false;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] > alphaThreshold) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          hasContent = true;
        }
      }
    }
    return hasContent ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } : null;
};

export const processImage = (
  source: string | HTMLImageElement,
  width: number,
  height: number,
  settings: ImageSettings
): Promise<ProcessingResult> => {
  return new Promise((resolve, reject) => {
    
    // Select Palette
    const fullPalette = PALETTES[settings.selectedPalette] || PALETTES['artkal'];

    const runProcessing = (img: HTMLImageElement) => {
      try {
        const tempCanvas = document.createElement('canvas');
        const tempCtx = tempCanvas.getContext('2d');
        if (!tempCtx) { reject(new Error('Could not get canvas context')); return; }

        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        tempCanvas.width = srcW; tempCanvas.height = srcH;
        
        // Filters
        tempCtx.filter = `brightness(${settings.brightness}%) contrast(${settings.contrast}%) saturate(${settings.saturation}%)`;
        tempCtx.drawImage(img, 0, 0, srcW, srcH);
        let imageData = tempCtx.getImageData(0, 0, srcW, srcH);
        
        // Remove Bg
        if (settings.removeBackground) {
           removeBackgroundFloodFill(imageData.data, srcW, srcH, settings.backgroundColor);
           tempCtx.putImageData(imageData, 0, 0); 
        }

        // Crop
        let sourceRect = { x: 0, y: 0, w: srcW, h: srcH };
        if (settings.autoCenter) {
           const bbox = getBoundingBox(imageData.data, srcW, srcH, settings.transparencyThreshold);
           if (bbox) sourceRect = bbox;
        }

        // Grid Canvas
        const finalCanvas = document.createElement('canvas');
        finalCanvas.width = width; finalCanvas.height = height;
        const finalCtx = finalCanvas.getContext('2d');
        if (!finalCtx) throw new Error("No Context");
        finalCtx.imageSmoothingEnabled = false; 

        // Scale fit logic considering aspect ratio of destination
        const scaleFit = Math.min(width / sourceRect.w, height / sourceRect.h);
        const finalScale = scaleFit * settings.scale;
        
        const dstW = Math.floor(sourceRect.w * finalScale);
        const dstH = Math.floor(sourceRect.h * finalScale);
        
        // Center in the full multi-board grid
        const dstX = Math.floor((width - dstW) / 2) + settings.offsetX;
        const dstY = Math.floor((height - dstH) / 2) + settings.offsetY;

        finalCtx.drawImage(tempCanvas, sourceRect.x, sourceRect.y, sourceRect.w, sourceRect.h, dstX, dstY, dstW, dstH);
        const previewImage = finalCanvas.toDataURL('image/png');
        const finalData = finalCtx.getImageData(0, 0, width, height);
        const pixels = finalData.data;

        // Filter Palette
        const excludedSet = new Set(settings.excludedColors);
        const transparentSet = new Set(settings.transparentColors);
        let activePalette = fullPalette.filter(b => !excludedSet.has(b.code));
        if (activePalette.length === 0) activePalette = fullPalette;

        let beadMap: BeadColor[] = [];

        // Logic Branch: Dithering vs Smart Matching vs Standard
        if (settings.dithering) {
            beadMap = applyFloydSteinberg(
                pixels, 
                width, 
                height, 
                activePalette, 
                settings.selectedPalette, 
                settings.transparencyThreshold
            );
        } else if (settings.smartMatching) {
            const rawGrid: RawPixel[] = [];
            for (let i = 0; i < pixels.length; i += 4) {
                rawGrid.push({ 
                    r: quantizeColor(pixels[i], settings.colorDepth), 
                    g: quantizeColor(pixels[i + 1], settings.colorDepth), 
                    b: quantizeColor(pixels[i + 2], settings.colorDepth), 
                    a: pixels[i + 3] 
                });
            }
            beadMap = performSmartMatching(rawGrid, settings.colorSimilarity, activePalette, settings.selectedPalette);
        } else {
             const rawGrid: RawPixel[] = [];
             for (let i = 0; i < pixels.length; i += 4) {
                 rawGrid.push({
                     r: quantizeColor(pixels[i], settings.colorDepth), 
                     g: quantizeColor(pixels[i + 1], settings.colorDepth), 
                     b: quantizeColor(pixels[i + 2], settings.colorDepth), 
                     a: pixels[i + 3]
                 });
             }
             beadMap = rawGrid.map(p => {
                 if (p.a < settings.transparencyThreshold) return { code: TRANSPARENT_BEAD_CODE, hex: 'transparent' };
                 return findClosestBead(p.r, p.g, p.b, activePalette, settings.selectedPalette);
             });
        }
        
        // Transparency Exclusions
        beadMap = beadMap.map(bead => {
            if (transparentSet.has(bead.code)) return { code: TRANSPARENT_BEAD_CODE, hex: 'transparent', name: 'No Bead' };
            return bead;
        });

        // Build Result
        const grid: ProcessedPixel[][] = [];
        const counts: Record<string, number> = {};
        let idx = 0;
        for (let y = 0; y < height; y++) {
          const row: ProcessedPixel[] = [];
          for (let x = 0; x < width; x++) {
            const bead = beadMap[idx];
            row.push({ x, y, color: bead });
            if (bead.code !== TRANSPARENT_BEAD_CODE) counts[bead.code] = (counts[bead.code] || 0) + 1;
            idx++;
          }
          grid.push(row);
        }

        resolve({ grid, counts, width, height, previewImage });

      } catch (e) { reject(e); }
    };

    if (source instanceof HTMLImageElement) {
        if (source.complete && source.naturalWidth !== 0) runProcessing(source);
        else source.onload = () => runProcessing(source);
        return;
    }
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.src = source;
    img.onload = () => runProcessing(img);
    img.onerror = (err) => reject(err);
  });
};