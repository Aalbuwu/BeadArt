import React, { useState, useEffect, useRef, useCallback } from 'react';
import { BaseBoardSize, BeadType, ProcessingResult, ImageSettings, BeadColor, ThemeColor, ToolType, MobileTab } from './types';
import { processImage } from './utils/imageProcessor';
import { floodFill } from './utils/gridTools'; 
import CompareSlider from './components/CompareSlider';
import Bead3DPreview from './components/Bead3DPreview';
import StatsPanel from './components/StatsPanel';
import FileUpload from './components/FileUpload';
import SettingsControls from './components/SettingsControls';
import NumberInput from './components/NumberInput';
import { Grid3X3, Layers, Palette, Info, Moon, Sun as SunIcon, Zap, Box, Printer, Save, Upload, Settings, Hammer, Github, Heart, Globe } from 'lucide-react';
import { TRANSPARENT_BEAD_CODE, DEFAULT_IMAGE_SETTINGS } from './constants';
import { useLanguage } from './contexts/LanguageContext';

const THEME_COLORS: Record<string, string> = {
  indigo: '#6366f1',
  blue: '#3b82f6',
  violet: '#8b5cf6',
  emerald: '#10b981',
  rose: '#f43f5e',
  orange: '#f97316',
  cyan: '#06b6d4',
  fuchsia: '#d946ef'
};

const hexToRgb = (hex: string) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : { r: 0, g: 0, b: 0 };
};

const hexToRgbString = (hex: string): string => {
  const rgb = hexToRgb(hex);
  return `${rgb.r} ${rgb.g} ${rgb.b}`;
};

// Generates a 50-950 palette RGB string map from a single hex color
const generatePalette = (hex: string): Record<string, string> => {
  const rgb = hexToRgb(hex);
  
  const mix = (r1: number, g1: number, b1: number, r2: number, g2: number, b2: number, weight: number) => {
    const w = weight / 100;
    const r = Math.round(r1 * (1 - w) + r2 * w);
    const g = Math.round(g1 * (1 - w) + g2 * w);
    const b = Math.round(b1 * (1 - w) + b2 * w);
    return `${r} ${g} ${b}`;
  };

  return {
    'bg-50': mix(rgb.r, rgb.g, rgb.b, 255, 255, 255, 95),
    'bg-100': mix(rgb.r, rgb.g, rgb.b, 255, 255, 255, 90),
    'bg-200': mix(rgb.r, rgb.g, rgb.b, 255, 255, 255, 80),
    'bg-300': mix(rgb.r, rgb.g, rgb.b, 255, 255, 255, 60),
    'bg-400': mix(rgb.r, rgb.g, rgb.b, 255, 255, 255, 40),
    'bg-500': `${rgb.r} ${rgb.g} ${rgb.b}`,
    'bg-600': mix(rgb.r, rgb.g, rgb.b, 15, 23, 42, 20),
    'bg-700': mix(rgb.r, rgb.g, rgb.b, 15, 23, 42, 40),
    'bg-750': mix(rgb.r, rgb.g, rgb.b, 15, 23, 42, 50),
    'bg-800': mix(rgb.r, rgb.g, rgb.b, 15, 23, 42, 60),
    'bg-850': mix(rgb.r, rgb.g, rgb.b, 15, 23, 42, 70),
    'bg-900': mix(rgb.r, rgb.g, rgb.b, 15, 23, 42, 80),
    'bg-950': mix(rgb.r, rgb.g, rgb.b, 2, 6, 23, 90),
  };
};

const App: React.FC = () => {
  const { t } = useLanguage();
  
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [accentColor, setAccentColor] = useState<string>('indigo');

  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  
  // Board Configuration
  const [baseBoardSize, setBaseBoardSize] = useState<BaseBoardSize>(27);
  const [beadSize, setBeadSize] = useState<BeadType>('midi'); // New State for Bead Size
  const [boardCols, setBoardCols] = useState(1);
  const [boardRows, setBoardRows] = useState(1);

  const [result, setResult] = useState<ProcessingResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showGridLines, setShowGridLines] = useState(true);
  const [viewMode, setViewMode] = useState<'slider' | 'side-by-side'>('slider');
  
  // Mobile Nav State
  const [mobileTab, setMobileTab] = useState<MobileTab>('workspace');

  // Tools
  const [selectedPaintColor, setSelectedPaintColor] = useState<BeadColor | null>(null);
  const [isEyedropperActive, setIsEyedropperActive] = useState(false);
  const [activeTool, setActiveTool] = useState<ToolType>('brush');
  const [isDirty, setIsDirty] = useState(false); 
  
  // History
  const [history, setHistory] = useState<ProcessingResult[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [imageSettings, setImageSettings] = useState<ImageSettings>(DEFAULT_IMAGE_SETTINGS);

  // Persistence
  useEffect(() => {
    const savedSettings = localStorage.getItem('beadart_settings');
    if (savedSettings) {
        try {
            const parsed = JSON.parse(savedSettings);
            setImageSettings({ ...DEFAULT_IMAGE_SETTINGS, ...parsed }); 
        } catch (e) { console.error("Failed load settings", e); }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('beadart_settings', JSON.stringify(imageSettings));
  }, [imageSettings]);

  useEffect(() => {
    if (isDarkMode) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [isDarkMode]);

  // Apply Theme Colors
  useEffect(() => {
    const root = document.documentElement;
    let hex = accentColor;
    const resolvedHex = THEME_COLORS[accentColor];
    if (resolvedHex) {
        hex = resolvedHex;
    }
    
    root.style.setProperty('--primary', hex);
    root.style.setProperty('--primary-rgb', hexToRgbString(hex));
    
    const palette = generatePalette(hex);
    Object.entries(palette).forEach(([key, value]) => {
        root.style.setProperty(`--color-${key}`, value);
    });

  }, [accentColor]);

  // Calculated Dimensions
  const totalWidth = baseBoardSize * boardCols;
  const totalHeight = baseBoardSize * boardRows;

  const handleImageSelect = (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    setSelectedImage(objectUrl);
    setResult(null); 
    setIsDirty(false);
    setHistory([]);
    setHistoryIndex(-1);
    
    const img = new Image();
    img.src = objectUrl;
    img.onload = () => {
      loadedImageRef.current = img;
      triggerProcessing(img, imageSettings);
    };
  };

  const triggerProcessing = (source: HTMLImageElement | string, settings: ImageSettings) => {
    setIsProcessing(true);
    processImage(source, totalWidth, totalHeight, settings)
      .then((res) => {
        setResult(res);
        setIsProcessing(false);
        setIsDirty(false); 
        setHistory([]);
        setHistoryIndex(-1);
      })
      .catch((err) => {
        console.error(err);
        setIsProcessing(false);
      });
  };

  const handleToggleColor = (code: string) => {
    setImageSettings(prev => {
        const transparentColors = prev.transparentColors.filter(c => c !== code);
        const isExcluded = prev.excludedColors.includes(code);
        return { ...prev, transparentColors, excludedColors: isExcluded ? prev.excludedColors.filter(c => c !== code) : [...prev.excludedColors, code] };
    });
  };

  const handleToggleTransparency = (code: string) => {
     setImageSettings(prev => {
        const excludedColors = prev.excludedColors.filter(c => c !== code);
        const isTransparent = prev.transparentColors.includes(code);
        return { ...prev, excludedColors, transparentColors: isTransparent ? prev.transparentColors.filter(c => c !== code) : [...prev.transparentColors, code] };
     });
  };

  const handleUndo = useCallback(() => {
      if (historyIndex >= 0) {
          const prevIndex = historyIndex - 1;
          if (prevIndex >= 0) {
            setResult(history[prevIndex]);
            setHistoryIndex(prevIndex);
            setIsDirty(true);
          } else if (historyIndex === 0 && history.length > 0) {
              setResult(history[0]);
          }
      }
  }, [history, historyIndex]);

  const handleRedo = useCallback(() => {
      if (historyIndex < history.length - 1) {
          const nextIndex = historyIndex + 1;
          setResult(history[nextIndex]);
          setHistoryIndex(nextIndex);
          setIsDirty(true);
      }
  }, [history, historyIndex]);
  
  useEffect(() => {
      if (result && history.length === 0) {
          setHistory([JSON.parse(JSON.stringify(result))]);
          setHistoryIndex(0);
      }
  }, [result]); 

  // --- INTERACTION LOGIC ---
  const latestResultRef = useRef<ProcessingResult | null>(null);
  useEffect(() => { latestResultRef.current = result; }, [result]);
  
  const pushToHistory = (newResult: ProcessingResult) => {
     const newState = JSON.parse(JSON.stringify(newResult));
     setHistory(prev => [...prev.slice(0, historyIndex + 1), newState]);
     setHistoryIndex(prev => prev + 1);
     setResult(newResult);
     setIsDirty(true);
  };

  const handlePaintStart = () => {
     if (activeTool !== 'brush') return;
     const handleMouseUp = () => {
         if (latestResultRef.current) {
             pushToHistory(latestResultRef.current);
         }
         window.removeEventListener('mouseup', handleMouseUp);
     };
     window.addEventListener('mouseup', handleMouseUp);
  };

  const handlePixelClick = (x: number, y: number) => {
      if (!selectedPaintColor || !result || isEyedropperActive) return;
      
      const newGrid = result.grid.map(row => row.map(cell => ({...cell})));
      let newCounts = { ...result.counts };

      if (activeTool === 'bucket') {
          const fillResult = floodFill(newGrid, x, y, selectedPaintColor, newCounts);
          pushToHistory({ ...result, grid: fillResult.newGrid, counts: fillResult.newCounts });
          return;
      }

      const oldColorCode = newGrid[y][x].color.code;
      if (oldColorCode === selectedPaintColor.code) return; 

      newGrid[y][x].color = selectedPaintColor;
      
      if (oldColorCode !== TRANSPARENT_BEAD_CODE) {
          newCounts[oldColorCode] = (newCounts[oldColorCode] || 1) - 1;
          if (newCounts[oldColorCode] <= 0) delete newCounts[oldColorCode];
      }
      if (selectedPaintColor.code !== TRANSPARENT_BEAD_CODE) {
          newCounts[selectedPaintColor.code] = (newCounts[selectedPaintColor.code] || 0) + 1;
      }
      
      setResult({ ...result, grid: newGrid, counts: newCounts });
      setIsDirty(true);
  };

  const handleColorPick = (hex: string) => {
      setImageSettings(prev => ({ ...prev, backgroundColor: hex }));
      setIsEyedropperActive(false);
  };

  const handleExportSession = () => {
      if (!selectedImage) return;
      const sessionData = { version: 1, date: new Date().toISOString(), settings: imageSettings, baseBoardSize, boardCols, boardRows, image: selectedImage, beadSize };
      const blob = new Blob([JSON.stringify(sessionData)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a'); link.href = url; link.download = `beadart-${new Date().getTime()}.json`; link.click();
      URL.revokeObjectURL(url);
  };

  const handleImportSession = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
          try {
              const data = JSON.parse(ev.target?.result as string);
              if (data.version && data.settings && data.image) {
                  setImageSettings(data.settings);
                  setBaseBoardSize(data.baseBoardSize || 27);
                  setBeadSize(data.beadSize || 'midi');
                  setBoardCols(data.boardCols || 1);
                  setBoardRows(data.boardRows || 1);
                  setSelectedImage(data.image);
                  const img = new Image();
                  img.src = data.image;
                  img.onload = () => { loadedImageRef.current = img; triggerProcessing(img, data.settings); };
              }
          } catch (err) { alert("Failed to load session."); }
      };
      reader.readAsText(file);
      e.target.value = '';
  };
  
  // --- ROBUST PRINT LOGIC ---
  const handlePrint = () => {
    if (!result) return;
    const printWindow = window.open('', '_blank');
    if(!printWindow) return;

    // A4 safe area
    // Bead size depends on the beadSize selector now, not the board size
    const beadSizeMm = beadSize === 'midi' ? 5 : 2.6;
    
    const beadsPerPageX = Math.floor(190 / beadSizeMm);
    const beadsPerPageY = Math.floor(270 / beadSizeMm);
    
    const getContrastColor = (hex: string) => {
        const r = parseInt(hex.substr(1, 2), 16);
        const g = parseInt(hex.substr(3, 2), 16);
        const b = parseInt(hex.substr(5, 2), 16);
        const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
        return yiq >= 128 ? 'black' : 'white';
    };

    const colorMap = new Map<string, number>();
    let colorIdx = 1;
    Object.keys(result.counts).forEach(code => {
        if(code !== TRANSPARENT_BEAD_CODE) colorMap.set(code, colorIdx++);
    });

    // Generate Pages
    let pagesHtml = '';
    const totalW = result.width;
    const totalH = result.height;

    for (let startY = 0; startY < totalH; startY += beadsPerPageY) {
        for (let startX = 0; startX < totalW; startX += beadsPerPageX) {
            
            const chunkW = Math.min(beadsPerPageX, totalW - startX);
            const chunkH = Math.min(beadsPerPageY, totalH - startY);
            
            let gridContent = '';
            
            // Generate Rows
            for (let y = 0; y < chunkH; y++) {
                gridContent += `<div style="display: flex;">`;
                for (let x = 0; x < chunkW; x++) {
                    const globalX = startX + x;
                    const globalY = startY + y;
                    const cell = result.grid[globalY]?.[globalX];
                    
                    if (cell) {
                        const code = cell.color.code;
                        const isTrans = code === TRANSPARENT_BEAD_CODE;
                        const symbol = isTrans ? '' : colorMap.get(code);
                        const bg = isTrans ? '#ffffff' : cell.color.hex;
                        const fg = isTrans ? '#000000' : getContrastColor(cell.color.hex);
                        const border = isTrans ? '1px dashed #eee' : '1px solid rgba(0,0,0,0.1)';
                        
                        gridContent += `
                            <div style="
                                width: ${beadSizeMm}mm; 
                                height: ${beadSizeMm}mm; 
                                background-color: ${bg}; 
                                color: ${fg};
                                border: ${border};
                                box-sizing: border-box;
                                display: flex; 
                                align-items: center; 
                                justify-content: center; 
                                font-size: ${beadSizeMm * 0.45}mm; 
                                font-family: sans-serif; 
                                font-weight: bold;
                                -webkit-print-color-adjust: exact; 
                                print-color-adjust: exact;
                                margin: 0; padding: 0;
                            ">
                                ${symbol}
                            </div>
                        `;
                    }
                }
                gridContent += `</div>`;
            }

            pagesHtml += `
                <div class="page" style="page-break-after: always; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; padding-top: 20px;">
                    <h3 style="margin: 0 0 10px 0; font-size: 14px;">
                         ${t('beadPattern')} (${Math.floor(startX/beadsPerPageX) + 1},${Math.floor(startY/beadsPerPageY) + 1})
                         <span style="font-weight: normal; color: #666;">
                             [Col ${startX + 1}-${startX + chunkW}, Row ${startY + 1}-${startY + chunkH}]
                         </span>
                    </h3>
                    <div style="border: 2px solid #333; display: inline-block; line-height: 0;">
                        ${gridContent}
                    </div>
                    <div style="margin-top: 10px; font-size: 10px; color: #888;">
                        BeadArt.io - Scale 1:1 (${beadSize === 'midi' ? 'Midi 5mm' : 'Mini 2.6mm'})
                    </div>
                </div>
            `;
        }
    }

    // Legend
    let legendHtml = `<div class="page" style="padding: 30px;">
        <h2>${t('materials')}</h2>
        <div style="column-count: 2; column-gap: 40px;">`;
    
    const sortedCounts = Object.entries(result.counts).sort((a,b) => b[1] - a[1]);
    sortedCounts.forEach(([code, count]) => {
         const id = colorMap.get(code);
         const bead = result.grid.flat().find(c => c.color.code === code)?.color;
         if(bead) {
             const fg = getContrastColor(bead.hex);
             legendHtml += `
                <div style="break-inside: avoid; margin-bottom: 10px; display: flex; align-items: center; gap: 10px; border-bottom: 1px solid #eee; padding-bottom: 5px;">
                    <div style="
                        width: 30px; height: 30px; 
                        background: ${bead.hex}; 
                        color: ${fg};
                        display: flex; align-items: center; justify-content: center;
                        font-weight: bold; border: 1px solid #ccc;
                        -webkit-print-color-adjust: exact; print-color-adjust: exact;
                    ">${id}</div>
                    <div style="flex: 1;">
                        <div style="font-weight: bold;">${code}</div>
                        <div style="font-size: 0.9em; color: #555;">${bead.name || ''}</div>
                    </div>
                    <div style="font-weight: bold; font-size: 1.2em;">x${count}</div>
                </div>`;
         }
    });
    legendHtml += `</div></div>`;

    const title = 'Bead Pattern';

    printWindow.document.write(`
        <html>
            <head>
                <title>${title}</title>
                <style>
                    @page { margin: 0; size: auto; }
                    body { font-family: sans-serif; margin: 0; padding: 0; background: #fff; }
                    .page { width: 100%; min-height: 95vh; box-sizing: border-box; overflow: hidden; }
                    @media print {
                        body { -webkit-print-color-adjust: exact; }
                        .page { height: auto; page-break-after: always; }
                    }
                </style>
            </head>
            <body>
                ${pagesHtml}
                ${legendHtml}
                <script>
                    window.onload = function() { window.print(); }
                </script>
            </body>
        </html>
    `);
    printWindow.document.close();
  };

  useEffect(() => {
    if (isDirty) return;
    if (selectedImage && loadedImageRef.current) {
        const timer = setTimeout(() => triggerProcessing(loadedImageRef.current!, imageSettings), 50); 
        return () => clearTimeout(timer);
    }
  }, [selectedImage, baseBoardSize, boardCols, boardRows, imageSettings]);

  const handleForceRefresh = () => { if (loadedImageRef.current) triggerProcessing(loadedImageRef.current, imageSettings); };

  const activeColorHex = THEME_COLORS[accentColor] || accentColor;

  return (
    <div className="h-screen overflow-hidden font-sans bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      
      {/* Header */}
      <header className="flex-shrink-0 z-50 backdrop-blur-xl bg-white/60 dark:bg-slate-900/60 border-b border-slate-200/50 dark:border-slate-800/50 transition-all duration-300">
        <div className="w-full px-6 h-16 flex items-center justify-between relative z-10">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3 hover:scale-105 transition-transform duration-300">
                <div className="w-10 h-10 bg-gradient-to-br from-[var(--primary)] to-white/20 rounded-xl flex items-center justify-center text-white font-bold shadow-lg shadow-[var(--primary)]/30 animate-scale-in">
                    <Grid3X3 size={24} />
                </div>
                <div className="flex flex-col animate-fade-in-right">
                    <h1 className="text-xl font-black tracking-tight text-slate-800 dark:text-slate-100 hidden sm:block">BeadArt<span className="text-[var(--primary)]">.io</span></h1>
                </div>
            </div>
            {/* Desktop Import/Export */}
            <div className="hidden md:flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 animate-fade-in-up">
                <button onClick={handleExportSession} disabled={!selectedImage} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-[var(--primary)] hover:bg-white dark:hover:bg-slate-700 rounded-md transition-all disabled:opacity-40">{t('exportSession')}</button>
                <div className="h-4 w-px bg-slate-300 dark:bg-slate-600 mx-1"></div>
                <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-[var(--primary)] hover:bg-white dark:hover:bg-slate-700 rounded-md transition-all">{t('importSession')}</button>
                <input type="file" ref={fileInputRef} onChange={handleImportSession} accept=".json" className="hidden" />
            </div>
          </div>
          <div className="flex items-center gap-4">
             <div className="flex items-center gap-3 mr-4 border-r border-slate-200 dark:border-slate-800 pr-6 animate-fade-in-right">
                
                {/* GOOGLE TRANSLATE CONTAINER */}
                <div id="google_translate_element" className="min-w-[100px] h-8 flex items-center"></div>

                <button onClick={() => setIsDarkMode(!isDarkMode)} className="p-2 text-slate-500 hover:text-[var(--primary)] dark:text-slate-400 bg-white/50 dark:bg-slate-800/50 rounded-lg transition-colors hover:scale-110">{isDarkMode ? <SunIcon size={18} /> : <Moon size={18} />}</button>
                
                {/* Custom Color Selector */}
                <div className="flex items-center gap-4 bg-slate-100/50 dark:bg-slate-800/50 p-2.5 rounded-full border border-slate-200/50 dark:border-slate-700/50">
                    {(Object.keys(THEME_COLORS) as string[]).slice(0, 5).map(color => (
                        <button key={color} onClick={() => setAccentColor(color)} className={`w-5 h-5 rounded-full transition-all hover:scale-110 ${accentColor === color ? 'ring-2 ring-offset-2 ring-[var(--primary)] dark:ring-offset-slate-900 scale-110 shadow-lg' : 'opacity-70 hover:opacity-100'}`} style={{ backgroundColor: THEME_COLORS[color] }} />
                    ))}
                    <div className="w-px h-5 bg-slate-300 dark:bg-slate-600 mx-1"></div>
                    <label className="relative w-5 h-5 rounded-full cursor-pointer hover:scale-110 transition-transform shadow-sm overflow-hidden border border-slate-200 dark:border-slate-600">
                        <div className="absolute inset-0" style={{ backgroundColor: activeColorHex }}></div>
                        {!THEME_COLORS[accentColor] && <div className="absolute inset-0 flex items-center justify-center text-white text-[8px] font-bold">●</div>}
                        <input type="color" value={activeColorHex} onChange={(e) => setAccentColor(e.target.value)} className="opacity-0 absolute inset-0 w-full h-full cursor-pointer" />
                    </label>
                </div>

             </div>
             <div className="hidden sm:flex items-center text-sm text-slate-500 dark:text-slate-400 gap-3">
                 <button onClick={handlePrint} disabled={!result} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--primary)] text-white font-semibold shadow-lg shadow-[var(--primary)]/20 hover:shadow-[var(--primary)]/40 hover:-translate-y-0.5 transition-all disabled:opacity-50 active:scale-95"><Printer size={18}/> {t('printTemplate')}</button>
             </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-h-0 w-full px-4 md:px-6 py-4 overflow-hidden relative">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 h-full">
          
          {/* Left Column */}
          <div className={`${mobileTab === 'settings' ? 'flex' : 'hidden'} xl:flex xl:col-span-3 flex-col gap-4 h-full min-h-0 order-1 pb-20 xl:pb-0 animate-fade-in-up`}>
              {/* Scrollable container with mask */}
              <div className="overflow-y-auto no-scrollbar scroll-mask-bottom h-full pr-1">
                  <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm p-4 rounded-2xl shadow-sm border border-slate-200/50 dark:border-slate-700/50 flex-shrink-0 transition-all hover:shadow-md mb-4">
                    <h2 className="text-md font-bold text-slate-800 dark:text-slate-100 mb-3 flex items-center gap-2"><Layers className="text-[var(--primary)]" size={18}/> {t('project')}</h2>
                    <div className="mb-4"><FileUpload onImageSelect={handleImageSelect} /></div>
                    
                    {/* Bead Size Selection (Independent of Board) */}
                    <div className="mb-4">
                        <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2 block">Bead Size</label>
                        <div className="flex gap-2 p-1 bg-slate-100 dark:bg-slate-900/50 rounded-xl border border-slate-200/50 dark:border-slate-700/50 mb-3">
                             <button onClick={() => setBeadSize('midi')} className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all ${beadSize === 'midi' ? 'bg-white dark:bg-slate-700 text-[var(--primary)] shadow-md' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'}`}>Midi (5mm)</button>
                             <button onClick={() => setBeadSize('mini')} className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all ${beadSize === 'mini' ? 'bg-white dark:bg-slate-700 text-[var(--primary)] shadow-md' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'}`}>Mini (2.6mm)</button>
                        </div>
                    </div>

                    {/* Board Configuration */}
                    <div className="mb-4">
                        <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2 block">{t('boardType')}</label>
                        <div className="flex gap-2 p-1 bg-slate-100 dark:bg-slate-900/50 rounded-xl border border-slate-200/50 dark:border-slate-700/50 mb-3">
                            <button onClick={() => setBaseBoardSize(27)} className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all ${baseBoardSize === 27 ? 'bg-white dark:bg-slate-700 text-[var(--primary)] shadow-md' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'}`}>27x27</button>
                            <button onClick={() => setBaseBoardSize(50)} className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all ${baseBoardSize === 50 ? 'bg-white dark:bg-slate-700 text-[var(--primary)] shadow-md' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'}`}>50x50</button>
                        </div>

                        <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2 block">{t('boardDimensions')}</label>
                        <div className="grid grid-cols-2 gap-4">
                             <NumberInput 
                                value={boardCols} 
                                min={1} 
                                max={10} 
                                onChange={setBoardCols} 
                                label={t('columns')} 
                             />
                             <NumberInput 
                                value={boardRows} 
                                min={1} 
                                max={10} 
                                onChange={setBoardRows} 
                                label={t('rows')} 
                             />
                        </div>
                        <div className="mt-2 text-xs text-center text-slate-400 dark:text-slate-500">
                            {t('totalSize')}: <span className="font-bold text-slate-600 dark:text-slate-300">{totalWidth}x{totalHeight}</span> px
                        </div>
                    </div>
                  </div>
                  
                  <SettingsControls settings={imageSettings} onChange={(newSettings) => { if(isDirty && !window.confirm("Changing settings will discard your manual pixel edits. Continue?")) return; setIsDirty(false); setImageSettings(newSettings); }} isEyedropperActive={isEyedropperActive} onToggleEyedropper={() => setIsEyedropperActive(!isEyedropperActive)} />
                  
                  {/* Footer */}
                  <div className="mt-6 pt-4 text-center text-[10px] text-slate-400 dark:text-slate-600 pb-4">
                      <p className="flex items-center justify-center gap-1 mb-1">Created with <Heart size={10} className="text-rose-500 fill-rose-500" /> by <span className="font-bold text-slate-600 dark:text-slate-400">Alberto Rivera de la Morena</span></p>
                      <p className="flex items-center justify-center gap-2 opacity-70">
                          <span>{new Date().getFullYear()}</span>
                          <span>•</span>
                          <span>MIT License</span>
                          <span>•</span>
                          <a href="#" className="hover:text-[var(--primary)] transition-colors"><Github size={10} /></a>
                      </p>
                  </div>
              </div>
          </div>

          {/* Center Column */}
          <div className={`${mobileTab === 'workspace' ? 'flex' : 'hidden'} xl:flex xl:col-span-6 flex-col gap-4 h-full min-h-0 order-2 pb-20 xl:pb-0 animate-fade-in`}>
             <div className="overflow-y-auto no-scrollbar scroll-mask-bottom h-full pr-1">
                 <div className="flex items-center justify-between pl-1 pr-1 flex-shrink-0 mb-4 sticky top-0 z-20 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur-sm py-2">
                    <div className="flex items-center gap-3">
                        <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2"><Zap className="text-[var(--primary)]" size={20}/> {t('workspace')}</h2>
                        {isDirty && <button onClick={handleForceRefresh} className="text-[10px] bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full hover:bg-amber-200 font-bold uppercase tracking-wider animate-pulse-slow">{t('modified')} • {t('reset')}</button>}
                    </div>
                    {selectedImage && (
                        <label className="flex items-center gap-2 cursor-pointer text-xs font-bold uppercase tracking-wide select-none text-slate-600 dark:text-slate-300">
                            <input 
                                type="checkbox" 
                                checked={showGridLines} 
                                onChange={(e) => setShowGridLines(e.target.checked)} 
                                className="custom-checkbox" 
                            />
                            {t('showGrid')}
                        </label>
                    )}
                 </div>
                 {selectedImage && result ? (
                     <div className="animate-fade-in relative w-full space-y-6 pb-6">
                         <div className="relative w-full transform transition-all hover:scale-[1.005] duration-500">
                            {isProcessing && <div className="absolute top-4 right-4 z-30 bg-white/90 dark:bg-slate-800/90 px-4 py-2 rounded-full flex items-center gap-2 shadow-lg text-xs font-bold text-[var(--primary)]"><div className="w-3 h-3 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin"></div>{t('processing')}</div>}
                            <CompareSlider originalImage={result.previewImage} grid={result.grid} size={Math.max(totalWidth, totalHeight)} showGridLines={showGridLines} viewMode={viewMode} onViewModeChange={setViewMode} onPixelClick={handlePixelClick} onPaintStart={handlePaintStart} isPainting={!!selectedPaintColor && !isEyedropperActive && activeTool !== 'bucket'} isEyedropperActive={isEyedropperActive} onColorPick={handleColorPick} />
                         </div>
                         <div className="w-full">
                             <div className="flex items-center gap-2 mb-2 px-2 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-widest"><Box size={14} /> {t('viz3D')}</div>
                             <div className="relative p-2 rounded-2xl border border-slate-200/50 dark:border-slate-700 shadow-sm overflow-hidden h-[500px] transition-all hover:shadow-md">
                                <Bead3DPreview grid={result.grid} size={Math.max(totalWidth, totalHeight)} beadSize={beadSize} />
                             </div>
                         </div>
                     </div>
                 ) : (
                    <div className="aspect-video w-full bg-white/50 dark:bg-slate-800/50 rounded-2xl border-4 border-dashed border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-slate-400 mt-10">
                        {isProcessing ? <><div className="w-12 h-12 border-4 border-[var(--primary)] border-t-transparent rounded-full animate-spin mb-4"></div><p className="font-bold animate-pulse">{t('generating')}</p></> : <><div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-4 transition-transform hover:scale-110 hover:rotate-12"><Info size={40} className="opacity-50" /></div><p className="font-medium">{t('uploadPrompt')}</p></>}
                    </div>
                 )}
             </div>
          </div>

          {/* Right Column */}
          <div className={`${mobileTab === 'materials' ? 'flex' : 'hidden'} xl:flex xl:col-span-3 h-full min-h-0 order-3 pb-20 xl:pb-0 animate-fade-in-right`}>
              <div className="overflow-y-auto no-scrollbar h-full w-full pr-1">
                 {result ? (
                   <StatsPanel counts={result.counts} excludedColors={imageSettings.excludedColors} transparentColors={imageSettings.transparentColors} onToggleColor={handleToggleColor} onToggleTransparency={handleToggleTransparency} selectedPaintColor={selectedPaintColor} onSelectPaintColor={setSelectedPaintColor} isEraser={selectedPaintColor?.code === TRANSPARENT_BEAD_CODE} onUndo={handleUndo} onRedo={handleRedo} canUndo={historyIndex > 0} canRedo={historyIndex < history.length - 1} activeTool={activeTool} onToolChange={setActiveTool} activePaletteName={imageSettings.selectedPalette} />
                 ) : (
                   <div className="w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm rounded-2xl shadow-sm border border-slate-200/50 dark:border-slate-700 p-6 flex flex-col items-center justify-center text-center transition-colors h-full">
                      <div className="w-20 h-20 bg-slate-50 dark:bg-slate-700/50 rounded-2xl rotate-3 flex items-center justify-center mb-6 text-slate-300 dark:text-slate-500 animate-pulse-slow"><Palette size={40}/></div>
                      <h3 className="text-lg font-bold text-slate-400 dark:text-slate-500">{t('materialListTitle')}</h3>
                      <p className="text-sm text-slate-400 dark:text-slate-500 mt-2 max-w-[200px]">{t('emptyList')}</p>
                   </div>
                 )}
             </div>
          </div>
        </div>
      </main>

      {/* Mobile Navigation Bar */}
      <div className="xl:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 pb-safe z-50 transition-transform duration-300">
          <div className="flex justify-around items-center h-16">
              <button 
                  onClick={() => setMobileTab('settings')}
                  className={`flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors ${mobileTab === 'settings' ? 'text-[var(--primary)]' : 'text-slate-400'}`}
              >
                  <Settings size={20} className={mobileTab === 'settings' ? 'animate-bounce' : ''} />
                  <span className="text-[10px] font-bold">{t('configuration')}</span>
              </button>
              <button 
                  onClick={() => setMobileTab('workspace')}
                  className={`flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors ${mobileTab === 'workspace' ? 'text-[var(--primary)]' : 'text-slate-400'}`}
              >
                  <Hammer size={20} className={mobileTab === 'workspace' ? 'animate-bounce' : ''} />
                  <span className="text-[10px] font-bold">{t('workspace')}</span>
              </button>
              <button 
                  onClick={() => setMobileTab('materials')}
                  className={`flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors ${mobileTab === 'materials' ? 'text-[var(--primary)]' : 'text-slate-400'}`}
              >
                  <Palette size={20} className={mobileTab === 'materials' ? 'animate-bounce' : ''} />
                  <span className="text-[10px] font-bold">{t('materials')}</span>
              </button>
          </div>
      </div>
    </div>
  );
};
export default App;