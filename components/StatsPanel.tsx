import React, { useState, useRef, useEffect } from 'react';
import { ARTKAL_PALETTE, HAMA_PALETTE, PERLER_PALETTE, TRANSPARENT_BEAD_CODE, PALETTES } from '../constants';
import { BeadColor, ToolType, PaletteType } from '../types';
import { Ban, RotateCcw, ChevronDown, DropletOff, Brush, Undo, Redo, PaintBucket, Search, Book, Grid as GridIcon } from 'lucide-react';
import BeadListRenderer from './BeadListRenderer';
import { useLanguage } from '../contexts/LanguageContext';

const ALL_BEADS = [...ARTKAL_PALETTE, ...HAMA_PALETTE, ...PERLER_PALETTE];

interface StatsPanelProps {
  counts: Record<string, number>;
  excludedColors?: string[];
  transparentColors?: string[];
  onToggleColor?: (code: string) => void;
  onToggleTransparency?: (code: string) => void;
  selectedPaintColor?: BeadColor | null;
  onSelectPaintColor?: (color: BeadColor | null) => void;
  isEraser?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  activeTool: ToolType;
  onToolChange: (tool: ToolType) => void;
  activePaletteName: PaletteType; // To show correct full palette
}

const StatsPanel: React.FC<StatsPanelProps> = ({ 
    counts, 
    excludedColors = [], 
    transparentColors = [],
    onToggleColor, 
    onToggleTransparency,
    selectedPaintColor,
    onSelectPaintColor,
    isEraser,
    onUndo,
    onRedo,
    canUndo,
    canRedo,
    activeTool,
    onToolChange,
    activePaletteName
}) => {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'used' | 'palette'>('used');
  const [showExcluded, setShowExcluded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Refs for 3D Rendering (Only for used list)
  const wrapperRef = useRef<HTMLDivElement>(null); 
  const scrollContainerRef = useRef<HTMLDivElement>(null); 
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  // --- USED COLORS LIST ---
  const validEntries = (Object.entries(counts) as [string, number][])
    .filter(([code]) => code !== TRANSPARENT_BEAD_CODE);

  const statsList = validEntries
    .map(([code, count]) => {
      const found = ALL_BEADS.find(b => b.code === code);
      return {
        code,
        count,
        bead: found || ({ code, hex: '#000', name: 'Bead' } as BeadColor),
      };
    })
    .sort((a, b) => b.count - a.count);

  const totalBeads = validEntries.reduce((acc, [, count]) => acc + count, 0);

  // Prepare items for the 3D renderer
  const [rendererItems, setRendererItems] = useState<{id: string, color: BeadColor, element: HTMLElement | null}[]>([]);

  useEffect(() => {
    if (activeTab !== 'used') return;
    const timer = setTimeout(() => {
        const items = statsList.map(item => {
            return {
                id: item.code,
                color: item.bead,
                element: itemRefs.current.get(item.code) || null
            };
        });
        setRendererItems(items);
    }, 50);
    return () => clearTimeout(timer);
  }, [counts, statsList.length, activeTab]);

  // --- FULL PALETTE LIST ---
  const fullPalette = PALETTES[activePaletteName] || ARTKAL_PALETTE;
  const filteredPalette = fullPalette.filter(b => 
     b.code.toLowerCase().includes(searchQuery.toLowerCase()) || 
     (b.name && b.name.toLowerCase().includes(searchQuery.toLowerCase()))
  );


  // --- REMOVED COLORS ---
  const removedBeads = [
      ...excludedColors.map(code => {
          const found = ALL_BEADS.find(b => b.code === code);
          return { code, hex: found?.hex || '#888', name: found?.name || 'Excluded', type: 'excluded' };
      }),
      ...transparentColors.map(code => {
          const found = ALL_BEADS.find(b => b.code === code);
          return { code, hex: found?.hex || '#888', name: found?.name || 'Transparent', type: 'transparent' };
      })
  ];

  return (
    <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-xl shadow-md border border-slate-200 dark:border-slate-700 h-full flex flex-col transition-all duration-300 w-full animate-fade-in-up">
      <div className="p-4 pb-2 border-b border-slate-200 dark:border-slate-700 flex-shrink-0">
        <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                {t('materials')}
            </h3>
            {activeTab === 'used' && (
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded-full border border-slate-200 dark:border-slate-600">
                    {t('total')}: {totalBeads}
                </span>
            )}
        </div>

        {/* Tabs */}
        <div className="flex bg-slate-100 dark:bg-slate-900/50 p-1 rounded-lg mb-3">
             <button 
                onClick={() => setActiveTab('used')}
                className={`flex-1 flex items-center justify-center gap-2 py-1.5 text-xs font-bold rounded-md transition-all ${activeTab === 'used' ? 'bg-white dark:bg-slate-700 text-[var(--primary)] shadow-sm' : 'text-slate-500 dark:text-slate-400'}`}
             >
                <Book size={14}/> {t('tabUsed')}
             </button>
             <button 
                onClick={() => setActiveTab('palette')}
                className={`flex-1 flex items-center justify-center gap-2 py-1.5 text-xs font-bold rounded-md transition-all ${activeTab === 'palette' ? 'bg-white dark:bg-slate-700 text-[var(--primary)] shadow-sm' : 'text-slate-500 dark:text-slate-400'}`}
             >
                <GridIcon size={14}/> {t('tabPalette')}
             </button>
        </div>

        {/* Tools (Only show in Used view) */}
        {activeTab === 'used' && (
            <div className="flex flex-wrap items-center gap-2 bg-slate-50/80 dark:bg-slate-900/80 p-2 rounded-lg border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mr-auto">{t('paintTool')}:</span>
                <div className="flex items-center gap-1 border-r border-slate-200 dark:border-slate-700 pr-2 mr-1">
                    <button onClick={onUndo} disabled={!canUndo} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 text-slate-600 dark:text-slate-300" title={t('undo')}><Undo size={14} /></button>
                    <button onClick={onRedo} disabled={!canRedo} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 text-slate-600 dark:text-slate-300" title={t('redo')}><Redo size={14} /></button>
                </div>
                <div className="flex bg-white dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-600 p-0.5">
                    <button onClick={() => { onToolChange('brush'); if (isEraser) onSelectPaintColor && onSelectPaintColor(null); }} className={`p-1.5 rounded transition-colors ${activeTool === 'brush' && !isEraser ? 'bg-[var(--primary)] text-white shadow-sm' : 'text-slate-400 hover:text-slate-600'}`} title={t('cursor')}><Brush size={14} /></button>
                    <button onClick={() => onToolChange('bucket')} className={`p-1.5 rounded transition-colors ${activeTool === 'bucket' ? 'bg-[var(--primary)] text-white shadow-sm' : 'text-slate-400 hover:text-slate-600'}`} title={t('bucket')}><PaintBucket size={14} /></button>
                    <button onClick={() => { onToolChange('brush'); onSelectPaintColor && onSelectPaintColor({code: TRANSPARENT_BEAD_CODE, hex: 'transparent'} as BeadColor); }} className={`p-1.5 rounded transition-colors ${isEraser ? 'bg-red-500 text-white shadow-sm' : 'text-slate-400 hover:text-red-500'}`} title={t('erase')}><DropletOff size={14} /></button>
                </div>
            </div>
        )}

        {/* Search (Only show in Palette view) */}
        {activeTab === 'palette' && (
            <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                    type="text" 
                    placeholder={t('searchColor')}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/50 transition-all"
                />
            </div>
        )}
      </div>
      
      <div className="relative flex-1 min-h-0" ref={wrapperRef}>
        
        {/* Render 3D Canvas only for 'used' view */}
        {activeTab === 'used' && <BeadListRenderer items={rendererItems} containerRef={wrapperRef} scrollRef={scrollContainerRef} />}

        {/* USED COLORS LIST */}
        {activeTab === 'used' && (
            <div ref={scrollContainerRef} className="absolute inset-0 overflow-y-auto px-6 pb-4 space-y-3 no-scrollbar scroll-mask-bottom pt-4">
                {statsList.map((item, idx) => (
                <div
                    key={item.code}
                    onClick={() => {
                        if(onSelectPaintColor) onSelectPaintColor(item.bead!);
                        if(isEraser) onToolChange('brush');
                    }}
                    className={`relative flex items-center justify-between p-2 rounded-lg cursor-pointer transition-all border border-transparent group animate-fade-in-right ${
                        selectedPaintColor?.code === item.code 
                        ? 'bg-[var(--primary)]/10 border-[var(--primary)] dark:bg-[var(--primary)]/20 shadow-sm transform scale-[1.02]' 
                        : 'hover:bg-slate-50 dark:hover:bg-slate-750 hover:border-slate-100 dark:hover:border-slate-700 hover:shadow-sm'
                    }`}
                    style={{ animationDelay: `${idx * 0.05}s` }}
                >
                    <div className="flex items-center gap-3">
                        <div ref={el => { if (el) itemRefs.current.set(item.code, el); else itemRefs.current.delete(item.code); }} className="w-10 h-10 flex-shrink-0 relative">
                            {selectedPaintColor?.code === item.code && (
                                <div className="absolute -bottom-1 -right-1 bg-[var(--primary)] text-white p-0.5 rounded-full shadow-md z-30 animate-bounce">
                                    {activeTool === 'bucket' ? <PaintBucket size={10} /> : <Brush size={10} />}
                                </div>
                            )}
                        </div>
                        <div className="flex flex-col z-10">
                            <span className={`font-bold text-sm transition-colors ${selectedPaintColor?.code === item.code ? 'text-[var(--primary)]' : 'text-slate-700 dark:text-slate-200'}`}>{item.code}</span>
                            <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[100px]">{item.bead?.name || item.code}</span>
                        </div>
                    </div>
                    <div className="flex items-center gap-3 z-10">
                        <div className="font-mono text-slate-700 dark:text-slate-300 font-semibold bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded min-w-[3rem] text-center border border-slate-200 dark:border-slate-600">x{item.count}</div>
                        {onToggleColor && onToggleTransparency && (
                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-all duration-200 transform translate-x-2 group-hover:translate-x-0">
                                <button onClick={(e) => { e.stopPropagation(); onToggleColor(item.code); }} className="text-slate-300 hover:text-orange-500 p-1.5 rounded transform hover:scale-110" title={t('replaceMatch')}><Ban size={16} /></button>
                                <button onClick={(e) => { e.stopPropagation(); onToggleTransparency(item.code); }} className="text-slate-300 hover:text-red-500 p-1.5 rounded transform hover:scale-110" title={t('removeTrans')}><DropletOff size={16} /></button>
                            </div>
                        )}
                    </div>
                </div>
                ))}
            </div>
        )}

        {/* FULL PALETTE GRID */}
        {activeTab === 'palette' && (
            <div className="absolute inset-0 overflow-y-auto px-4 py-4 no-scrollbar scroll-mask-bottom">
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                    {filteredPalette.map((bead) => (
                        <div 
                            key={bead.code}
                            onClick={() => {
                                if(onSelectPaintColor) onSelectPaintColor(bead);
                                if(isEraser) onToolChange('brush');
                            }}
                            className={`aspect-square flex flex-col items-center justify-center p-1 rounded-lg cursor-pointer border hover:scale-105 transition-all ${
                                selectedPaintColor?.code === bead.code 
                                ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/20 bg-[var(--primary)]/5' 
                                : 'border-slate-100 dark:border-slate-700 hover:border-slate-300 bg-slate-50 dark:bg-slate-800'
                            }`}
                        >
                            <div className="w-6 h-6 rounded-full shadow-sm mb-1" style={{ backgroundColor: bead.hex }} />
                            <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 truncate w-full text-center">{bead.code}</span>
                        </div>
                    ))}
                </div>
            </div>
        )}
      </div>
      
       {/* Removed Colors Section (Only in Used Tab) */}
       {activeTab === 'used' && removedBeads.length > 0 && (
          <div className="mt-auto px-6 pt-4 pb-6 border-t border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 rounded-b-xl z-30 relative">
             <button onClick={() => setShowExcluded(!showExcluded)} className="flex items-center justify-between w-full text-xs font-semibold text-slate-500 hover:text-[var(--primary)] transition-colors uppercase tracking-wide mb-2">
                <span>{t('removedColors')} ({removedBeads.length})</span>
                <div className={`transition-transform duration-300 ${showExcluded ? 'rotate-180' : ''}`}><ChevronDown size={14}/></div>
             </button>
             <div className={`transition-all duration-300 ease-in-out overflow-hidden ${showExcluded ? 'max-h-48 opacity-100' : 'max-h-0 opacity-0'}`}>
                <div className="space-y-2 pr-1 pt-1 no-scrollbar overflow-y-auto max-h-40">
                    {removedBeads.map((bead: any, idx) => (
                        <div key={bead.code} className={`flex items-center justify-between p-1.5 rounded border animate-fade-in-up ${bead.type === 'excluded' ? 'bg-orange-50 dark:bg-orange-900/20 border-orange-100 dark:border-orange-800/30' : 'bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-800/30'}`} style={{ animationDelay: `${idx * 0.05}s` }}>
                            <div className="flex items-center gap-2 opacity-60 grayscale">
                                <div className="w-4 h-4 rounded-full shadow-sm" style={{backgroundColor: bead.hex}}></div>
                                <div className="flex flex-col">
                                    <span className={`text-xs font-medium ${bead.type === 'excluded' ? 'text-orange-800 dark:text-orange-300' : 'text-red-800 dark:text-red-300'}`}>{bead.code}</span>
                                    <span className="text-[9px] text-slate-400 uppercase">{bead.type === 'excluded' ? 'Replaced' : 'Erased'}</span>
                                </div>
                            </div>
                            <button onClick={() => bead.type === 'excluded' ? onToggleColor?.(bead.code) : onToggleTransparency?.(bead.code)} className="text-slate-400 hover:text-green-600 dark:hover:text-green-400 p-1 transform hover:rotate-180 transition-all duration-300" title={t('restoreColor')}><RotateCcw size={14} /></button>
                        </div>
                    ))}
                </div>
             </div>
          </div>
      )}
    </div>
  );
};

export default StatsPanel;