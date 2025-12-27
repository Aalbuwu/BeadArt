import React, { useRef, useEffect, useState } from 'react';
import { ProcessedPixel, GridSize } from '../types';
import { TRANSPARENT_BEAD_CODE } from '../constants';

interface BeadGridProps {
  grid: ProcessedPixel[][];
  size: GridSize;
  showGridLines: boolean;
  onPixelClick?: (x: number, y: number) => void;
  onPaintStart?: () => void;
  isInteractive?: boolean;
}

const BeadGrid: React.FC<BeadGridProps> = ({ 
    grid, 
    size, 
    showGridLines, 
    onPixelClick,
    onPaintStart,
    isInteractive = false 
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredPixel, setHoveredPixel] = useState<{x: number, y: number, colorName: string} | null>(null);

  // Determine grid dimensions based on actual data
  const gridHeight = grid.length;
  const gridWidth = grid[0]?.length || size;

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    // Use a fixed internal resolution for sharpness
    const pixelScale = 10;
    const cw = gridWidth * pixelScale;
    const ch = gridHeight * pixelScale;
    
    if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
    }

    ctx.clearRect(0, 0, cw, ch);

    // Draw Beads
    for (let y = 0; y < gridHeight; y++) {
        for (let x = 0; x < gridWidth; x++) {
            const pixel = grid[y][x];
            if (pixel.color.code !== TRANSPARENT_BEAD_CODE) {
                ctx.fillStyle = pixel.color.hex;
                // Draw circleish bead
                ctx.beginPath();
                const cx = x * pixelScale + pixelScale / 2;
                const cy = y * pixelScale + pixelScale / 2;
                const radius = (pixelScale / 2) * 0.85; // 85% fill
                ctx.arc(cx, cy, radius, 0, Math.PI * 2);
                ctx.fill();

                // Inner highlight/shadow for basic depth
                ctx.shadowColor = "rgba(0,0,0,0.1)";
                ctx.shadowBlur = 1;
            }
        }
    }

    // Draw Grid Lines (Overlay)
    const shouldDrawLines = showGridLines && gridWidth < 80;

    if (shouldDrawLines) {
        ctx.strokeStyle = "rgba(148, 163, 184, 0.4)"; // Slate-400 with opacity
        ctx.lineWidth = 1; // 1 logical px
        
        ctx.beginPath();
        // Verticals
        for (let x = 0; x <= gridWidth; x++) {
            ctx.moveTo(x * pixelScale, 0);
            ctx.lineTo(x * pixelScale, ch);
        }
        // Horizontals
        for (let y = 0; y <= gridHeight; y++) {
            ctx.moveTo(0, y * pixelScale);
            ctx.lineTo(cw, y * pixelScale);
        }
        ctx.stroke();
    }
  };

  useEffect(() => {
    draw();
  }, [grid, showGridLines, gridWidth, gridHeight]);

  // Handle Interactions via math (coordinate -> index)
  const getCoords = (e: React.MouseEvent | React.TouchEvent) => {
    if (!canvasRef.current) return null;
    const rect = canvasRef.current.getBoundingClientRect();
    
    let clientX, clientY;
    if ('touches' in e) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
    } else {
        clientX = (e as React.MouseEvent).clientX;
        clientY = (e as React.MouseEvent).clientY;
    }

    const x = Math.floor(((clientX - rect.left) / rect.width) * gridWidth);
    const y = Math.floor(((clientY - rect.top) / rect.height) * gridHeight);
    
    if (x < 0 || x >= gridWidth || y < 0 || y >= gridHeight) return null;
    return { x, y };
  };

  const handlePointerDown = (e: React.MouseEvent | React.TouchEvent) => {
      if (!isInteractive) return;
      if (onPaintStart) onPaintStart();
      
      const coords = getCoords(e);
      if (coords && onPixelClick) {
          onPixelClick(coords.x, coords.y);
      }
  };

  const handlePointerMove = (e: React.MouseEvent | React.TouchEvent) => {
      const coords = getCoords(e);
      
      // Update Hover tooltip state
      if (coords) {
         const bead = grid[coords.y]?.[coords.x];
         if (bead && bead.color.code !== TRANSPARENT_BEAD_CODE) {
             setHoveredPixel({ x: coords.x, y: coords.y, colorName: `${bead.color.code} - ${bead.color.name}` });
         } else {
             setHoveredPixel(null);
         }
      } else {
         setHoveredPixel(null);
      }

      // Painting
      if (isInteractive && onPixelClick) {
          // Check if primary button is held (Mouse only check)
          const isMouseDown = 'buttons' in e && e.buttons === 1;
          const isTouch = 'touches' in e;
          
          if ((isMouseDown || isTouch) && coords) {
              onPixelClick(coords.x, coords.y);
          }
      }
  };

  return (
    <div 
        ref={containerRef} 
        className={`w-full h-full relative bg-white dark:bg-slate-800 ${isInteractive ? 'cursor-crosshair' : ''} touch-none`}
        onMouseLeave={() => setHoveredPixel(null)}
    >
       <canvas
         ref={canvasRef}
         className="w-full h-full block object-contain"
         style={{ 
             imageRendering: 'pixelated',
             aspectRatio: `${gridWidth} / ${gridHeight}` 
         }}
         onMouseDown={handlePointerDown}
         onMouseMove={handlePointerMove}
         onTouchStart={handlePointerDown}
         onTouchMove={handlePointerMove}
       />
       
       {/* Simple Hover Tooltip */}
       {hoveredPixel && !isInteractive && (
           <div 
             className="absolute pointer-events-none z-20 bg-black/80 text-white text-[10px] px-2 py-1 rounded shadow-md whitespace-nowrap"
             style={{ 
                 left: `${(hoveredPixel.x / gridWidth) * 100}%`, 
                 top: `${(hoveredPixel.y / gridHeight) * 100}%`,
                 transform: 'translate(-50%, -130%)' 
             }}
           >
               {hoveredPixel.colorName}
           </div>
       )}
    </div>
  );
};

export default BeadGrid;