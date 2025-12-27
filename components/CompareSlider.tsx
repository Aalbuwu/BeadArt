import React, { useState, useRef, useEffect } from 'react';
import { ProcessedPixel, GridSize } from '../types';
import BeadGrid from './BeadGrid';
import { MoveHorizontal, SplitSquareHorizontal, Eye, Pipette, Grid as GridIcon, ZoomIn, ZoomOut, Maximize } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

interface CompareSliderProps {
  originalImage: string | null;
  grid: ProcessedPixel[][];
  size: GridSize;
  showGridLines: boolean;
  viewMode: 'slider' | 'side-by-side';
  onViewModeChange: (mode: 'slider' | 'side-by-side') => void;
  onPixelClick?: (x: number, y: number) => void;
  onPaintStart?: () => void;
  isPainting?: boolean;
  isEyedropperActive?: boolean;
  onColorPick?: (hex: string) => void;
}

const CompareSlider: React.FC<CompareSliderProps> = ({ 
  originalImage, 
  grid, 
  size, 
  showGridLines,
  viewMode,
  onViewModeChange,
  onPixelClick,
  onPaintStart,
  isPainting = false,
  isEyedropperActive = false,
  onColorPick
}) => {
  const { t } = useLanguage();
  const [sliderPosition, setSliderPosition] = useState(50);
  const [transparency, setTransparency] = useState(0); 
  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  
  // Zoom State
  const [zoomLevel, setZoomLevel] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const isPanning = useRef(false);
  const lastPanPosition = useRef({ x: 0, y: 0 });
  
  // Canvas for picking pixel data
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Update hidden canvas whenever originalImage changes
  useEffect(() => {
    if (!originalImage) return;
    const img = new Image();
    img.src = originalImage;
    img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.drawImage(img, 0, 0);
            canvasRef.current = canvas;
        }
    };
  }, [originalImage]);

  // Handle Zoom
  const handleZoom = (direction: 'in' | 'out') => {
      setZoomLevel(prev => {
          const newZoom = direction === 'in' ? prev + 0.5 : prev - 0.5;
          return Math.max(1, Math.min(5, newZoom));
      });
      // Reset pan if zoomed out to 1
      if (zoomLevel <= 1.5 && direction === 'out') setPan({ x: 0, y: 0 });
  };
  
  const resetZoom = () => {
      setZoomLevel(1);
      setPan({ x: 0, y: 0 });
  };

  // Pan Logic (Middle mouse or Space+Drag logic could be implemented, but simple drag is tricky with slider)
  // Implementing panning when Zoom > 1
  const handleContainerMouseDown = (e: React.MouseEvent) => {
     if (zoomLevel > 1 && !isEyedropperActive && !isPainting && !isDragging.current) {
         isPanning.current = true;
         lastPanPosition.current = { x: e.clientX, y: e.clientY };
         e.preventDefault(); // Prevent text selection
     }
  };
  
  const handleContainerMouseMove = (e: React.MouseEvent) => {
      if (isPanning.current) {
          const deltaX = e.clientX - lastPanPosition.current.x;
          const deltaY = e.clientY - lastPanPosition.current.y;
          setPan(prev => ({ x: prev.x + deltaX, y: prev.y + deltaY }));
          lastPanPosition.current = { x: e.clientX, y: e.clientY };
      }
  };
  
  const handleContainerMouseUp = () => {
      isPanning.current = false;
  };


  // Color Picking Logic
  const handleImageClick = (e: React.MouseEvent) => {
    if (isPanning.current) return; // Don't click if panning
    if (!isEyedropperActive || !canvasRef.current || !onColorPick) return;
    
    // Get click position relative to the image display
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Scale to natural image size
    const scaleX = canvasRef.current.width / rect.width;
    const scaleY = canvasRef.current.height / rect.height;
    
    const canvasX = Math.floor(x * scaleX);
    const canvasY = Math.floor(y * scaleY);
    
    const ctx = canvasRef.current.getContext('2d');
    if (ctx) {
        const pixel = ctx.getImageData(canvasX, canvasY, 1, 1).data;
        const hex = "#" + ((1 << 24) + (pixel[0] << 16) + (pixel[1] << 8) + pixel[2]).toString(16).slice(1);
        onColorPick(hex);
    }
  };

  // Custom Slider Drag Logic
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation(); // Stop pan
    isDragging.current = true;
    
    const handleMouseMove = (ev: MouseEvent) => {
      if (!isDragging.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(ev.clientX - rect.left, rect.width));
      const percentage = (x / rect.width) * 100;
      setSliderPosition(percentage);
    };

    const handleMouseUp = () => {
      isDragging.current = false;
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  // Touch support for slider
  const handleTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    isDragging.current = true;
    
    const handleTouchMove = (ev: TouchEvent) => {
      if (!isDragging.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(ev.touches[0].clientX - rect.left, rect.width));
      const percentage = (x / rect.width) * 100;
      setSliderPosition(percentage);
    };

    const handleTouchEnd = () => {
      isDragging.current = false;
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
    };

    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd);
  };

  const cursorStyle = isEyedropperActive ? 'cursor-crosshair' : (zoomLevel > 1 ? 'cursor-move' : '');

  if (viewMode === 'side-by-side') {
      return (
        <div className="flex flex-col gap-4 w-full">
             <div className="flex justify-end">
                <button 
                    onClick={() => onViewModeChange('slider')}
                    className="flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-[var(--primary)] bg-white dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 border border-slate-200 px-3 py-1.5 rounded-lg shadow-sm transition-colors uppercase tracking-wide"
                >
                    <SplitSquareHorizontal size={14} /> {t('switchSlider')}
                </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm p-3 rounded-2xl border border-white/50 dark:border-slate-700 shadow-sm">
                    <div className="text-xs font-bold text-center mb-2 text-slate-400 uppercase tracking-wider">{t('original')}</div>
                    <div 
                        className={`aspect-square relative w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-900 checkerboard-bg flex items-center justify-center ${cursorStyle}`}
                        onClick={handleImageClick}
                    >
                         {originalImage && (
                             <img src={originalImage} alt="Original" className="max-w-full max-h-full object-contain" />
                         )}
                         {isEyedropperActive && (
                             <div className="absolute top-2 right-2 bg-black/70 text-white text-[10px] px-2 py-1 rounded-full flex items-center gap-1 pointer-events-none">
                                 <Pipette size={10} /> {t('clickPick')}
                             </div>
                         )}
                    </div>
                </div>
                <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm p-3 rounded-2xl border border-white/50 dark:border-slate-700 shadow-sm">
                    <div className="text-xs font-bold text-center mb-2 text-[var(--primary)] uppercase tracking-wider">{t('beadPattern')}</div>
                    <div className="aspect-square w-full rounded-xl overflow-hidden">
                        <BeadGrid 
                            grid={grid} 
                            size={size} 
                            showGridLines={showGridLines} 
                            onPixelClick={onPixelClick}
                            onPaintStart={onPaintStart}
                            isInteractive={isPainting}
                        />
                    </div>
                </div>
            </div>
        </div>
      );
  }

  return (
    <div className="flex flex-col gap-4 w-full">
      {/* Top Controls Row */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between items-center w-full">
            {/* Transparency Control */}
            <div className="w-full sm:flex-1 flex items-center gap-3 bg-white/60 dark:bg-slate-800/60 px-4 py-2 rounded-xl shadow-sm border border-slate-200/50 dark:border-slate-700">
                <div className="flex items-center gap-1.5 min-w-fit">
                    <Eye size={16} className="text-slate-400" />
                    <span className="text-[10px] font-bold uppercase text-slate-500">{t('opacity')}</span>
                </div>
                <input 
                    type="range" 
                    min="0" 
                    max="100" 
                    value={transparency} 
                    onChange={(e) => setTransparency(Number(e.target.value))}
                    className="w-full"
                    title="Pattern Transparency"
                />
                <span className="text-xs font-mono font-bold text-slate-500 w-8 text-right">{Math.round(100 - transparency)}%</span>
            </div>

            <div className="flex items-center gap-2">
                {/* Zoom Controls */}
                <div className="flex items-center gap-1 bg-white/80 dark:bg-slate-800/80 px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <button onClick={() => handleZoom('out')} disabled={zoomLevel <= 1} className="p-1 hover:text-[var(--primary)] disabled:opacity-30"><ZoomOut size={16}/></button>
                    <span className="text-xs font-mono w-8 text-center">{Math.round(zoomLevel * 100)}%</span>
                    <button onClick={() => handleZoom('in')} disabled={zoomLevel >= 5} className="p-1 hover:text-[var(--primary)] disabled:opacity-30"><ZoomIn size={16}/></button>
                    <button onClick={resetZoom} className="p-1 ml-1 hover:text-[var(--primary)] border-l border-slate-200 dark:border-slate-600 pl-2" title="Reset Zoom"><Maximize size={14}/></button>
                </div>

                <button 
                    onClick={() => onViewModeChange('side-by-side')}
                    className="flex-shrink-0 flex items-center justify-center gap-2 text-xs font-bold text-slate-500 hover:text-[var(--primary)] bg-white/80 dark:bg-slate-800/80 dark:border-slate-700 dark:text-slate-300 border border-slate-200 px-4 py-2.5 rounded-xl shadow-sm transition-colors uppercase tracking-wide"
                >
                    <SplitSquareHorizontal size={16} /> {t('switchSide')}
                </button>
            </div>
      </div>

      <div 
        className="relative w-full max-w-[800px] mx-auto select-none group overflow-hidden rounded-2xl shadow-xl border-4 border-white dark:border-slate-700 ring-1 ring-slate-200 dark:ring-slate-900" 
        ref={containerRef}
        onMouseDown={handleContainerMouseDown}
        onMouseMove={handleContainerMouseMove}
        onMouseUp={handleContainerMouseUp}
        onMouseLeave={handleContainerMouseUp}
      >
        {/* Transform Wrapper */}
        <div 
            className="w-full aspect-square relative transition-transform duration-75 ease-out origin-center"
            style={{ 
                transform: `scale(${zoomLevel}) translate(${pan.x / zoomLevel}px, ${pan.y / zoomLevel}px)`
            }}
        >
            {/* Layer 1: Original Image (Bottom) - Always 100% width/height */}
            <div 
                className={`absolute inset-0 w-full h-full bg-slate-100 dark:bg-slate-900 flex items-center justify-center ${cursorStyle}`}
                onClick={handleImageClick}
            >
                {originalImage && (
                    <img 
                        src={originalImage} 
                        alt="Original" 
                        className="w-full h-full object-fill opacity-100" 
                        style={{imageRendering: 'pixelated'}}
                    />
                )}
                {zoomLevel === 1 && (
                    <div className="absolute top-2 left-2 bg-black/50 text-white text-[10px] px-2 py-1 rounded backdrop-blur-sm z-10 pointer-events-none font-bold">
                        {t('original')}
                    </div>
                )}
            </div>

            {/* Layer 2: Bead Grid (Top) */}
            <div 
                className={`absolute inset-0 w-full h-full bg-transparent z-10 ${isEyedropperActive ? 'pointer-events-none' : ''}`}
                style={{ 
                    clipPath: `inset(0 ${100 - sliderPosition}% 0 0)`,
                    transition: 'clip-path 0.05s linear'
                }} 
            >
                 <div className="w-full h-full border-r-2 border-white dark:border-slate-500" style={{ opacity: 1 - (transparency / 100) }}>
                    <BeadGrid 
                        grid={grid} 
                        size={size} 
                        showGridLines={showGridLines}
                        onPixelClick={onPixelClick}
                        onPaintStart={onPaintStart}
                        isInteractive={isPainting}
                    />
                 </div>
                 
                 {zoomLevel === 1 && (
                     <div className="absolute top-2 right-2 bg-[var(--primary)] text-white text-[10px] px-2 py-1 rounded backdrop-blur-sm opacity-90 font-bold shadow-sm">
                        {t('result')}
                    </div>
                 )}
            </div>
        </div>

        {/* Slider Handle Line & Touch Target (Only visible when not using Eyedropper and Zoom is 1) */}
        {!isEyedropperActive && zoomLevel === 1 && (
            <div 
                className="absolute top-0 bottom-0 w-10 -ml-5 z-50 cursor-ew-resize flex items-center justify-center group-hover:opacity-100 transition-opacity"
                style={{ left: `${sliderPosition}%`, transition: 'left 0.05s linear' }}
                onMouseDown={handleMouseDown}
                onTouchStart={handleTouchStart}
            >
                <div className="w-9 h-9 bg-white dark:bg-slate-700 rounded-full shadow-[0_2px_10px_rgba(0,0,0,0.3)] flex items-center justify-center text-[var(--primary)] border-2 border-slate-100 dark:border-slate-500 pointer-events-none transform transition-transform group-active:scale-110">
                    <MoveHorizontal size={18} />
                </div>
            </div>
        )}
      </div>
      
      <div className="flex justify-center text-xs text-slate-400 dark:text-slate-500 mt-1 font-medium bg-slate-100/50 dark:bg-slate-900/50 py-1.5 rounded-lg border border-slate-200/50 dark:border-slate-800">
         {isEyedropperActive ? t('clickPick') : (isPainting ? t('clickPaint') : (zoomLevel > 1 ? 'Drag to Pan' : t('dragCompare')))}
      </div>
    </div>
  );
};

export default CompareSlider;