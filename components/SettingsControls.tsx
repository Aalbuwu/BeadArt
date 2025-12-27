import React from 'react';
import { ImageSettings, PaletteType } from '../types';
import { DEFAULT_IMAGE_SETTINGS } from '../constants';
import { Sliders, RotateCcw, Brain, Activity, Monitor, Scan, Eraser, Move, ZoomIn, Pipette, Grid } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

interface SettingsControlsProps {
  settings: ImageSettings;
  onChange: (settings: ImageSettings) => void;
  isEyedropperActive: boolean;
  onToggleEyedropper: () => void;
}

const SettingsControls: React.FC<SettingsControlsProps> = ({ settings, onChange, isEyedropperActive, onToggleEyedropper }) => {
  const { t } = useLanguage();

  const handleChange = (key: keyof ImageSettings, value: number | boolean | string) => {
    onChange({ ...settings, [key]: value });
  };

  const resetSettings = () => {
    onChange(DEFAULT_IMAGE_SETTINGS);
  };

  return (
    <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm p-6 rounded-2xl shadow-sm border border-slate-200/50 dark:border-slate-700/50 space-y-8">
      
      {/* Header for Settings Panel */}
      <div className="flex items-center justify-between">
         <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Sliders className="text-[var(--primary)]" size={20} />
            {t('configuration')}
         </h2>
         <button
          onClick={resetSettings}
          className="text-xs flex items-center gap-1 text-slate-500 hover:text-[var(--primary)] transition-colors bg-white dark:bg-slate-700 dark:text-slate-300 dark:border-slate-600 px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-600 shadow-sm font-medium"
        >
          <RotateCcw size={12} /> {t('resetSettings')}
        </button>
      </div>

      {/* Palette Selector */}
      <div className="space-y-2">
         <label className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
             <Grid size={14} /> {t('palette')}
         </label>
         <div className="flex gap-2 bg-slate-100 dark:bg-slate-900/50 p-1 rounded-xl border border-slate-200/50 dark:border-slate-700/50">
             {(['artkal', 'hama', 'perler'] as PaletteType[]).map((p) => (
                 <button
                    key={p}
                    onClick={() => handleChange('selectedPalette', p)}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg capitalize transition-all ${
                        settings.selectedPalette === p 
                        ? 'bg-white dark:bg-slate-700 text-[var(--primary)] shadow-sm' 
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                 >
                     {p}
                 </button>
             ))}
         </div>
      </div>

      {/* Section 0: Transforms */}
      <div className="space-y-4">
        <h4 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
           <Move size={14} /> {t('transformScale')}
        </h4>
        <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-200/50 dark:border-slate-700/50 space-y-4">
             {/* Scale */}
            <div className="space-y-2">
                <div className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    <label className="flex items-center gap-1"><ZoomIn size={12}/> {t('scale')}</label>
                    <span className="bg-white dark:bg-slate-800 px-1.5 py-0.5 rounded shadow-sm text-slate-700 dark:text-slate-300">{settings.scale.toFixed(1)}x</span>
                </div>
                <input
                    type="range"
                    min="0.1"
                    max="2.0"
                    step="0.1"
                    value={settings.scale}
                    onChange={(e) => handleChange('scale', Number(e.target.value))}
                />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
                {/* Offset X */}
                <div className="space-y-2">
                    <div className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        <label>{t('posX')}</label>
                        <span className="text-slate-700 dark:text-slate-300">{settings.offsetX}</span>
                    </div>
                    <input
                        type="range"
                        min="-50"
                        max="50"
                        value={settings.offsetX}
                        onChange={(e) => handleChange('offsetX', Number(e.target.value))}
                    />
                </div>
                {/* Offset Y */}
                <div className="space-y-2">
                    <div className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        <label>{t('posY')}</label>
                        <span className="text-slate-700 dark:text-slate-300">{settings.offsetY}</span>
                    </div>
                    <input
                        type="range"
                        min="-50"
                        max="50"
                        value={settings.offsetY}
                        onChange={(e) => handleChange('offsetY', Number(e.target.value))}
                    />
                </div>
            </div>
        </div>
      </div>

      {/* Section 1: Processing Style */}
      <div className="space-y-4">
        <h4 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
           <Monitor size={14} /> {t('processingStyle')}
        </h4>
        
        {/* Dithering Control */}
        <div className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-200/50 dark:border-slate-700/50 flex items-center justify-between">
            <div className="flex flex-col">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{t('dithering')}</span>
                <span className="text-[10px] text-slate-400">{t('ditheringHint')}</span>
            </div>
            <input 
                type="checkbox" 
                checked={settings.dithering} 
                onChange={(e) => handleChange('dithering', e.target.checked)}
                className="custom-checkbox" 
            />
        </div>

        {/* Sprite Tools */}
        <div className="grid grid-cols-2 gap-3">
             {/* Background Removal */}
             <div className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-200/50 dark:border-slate-700/50 flex flex-col gap-3">
                <div className="flex items-center justify-between text-slate-700 dark:text-slate-200 font-medium text-xs">
                    <div className="flex items-center gap-1.5">
                        <Eraser size={14} className="text-pink-500" />
                        <span>{t('removeBg')}</span>
                    </div>
                </div>
                
                <div className="flex items-center gap-2">
                    <button 
                        onClick={onToggleEyedropper}
                        className={`w-8 h-8 flex items-center justify-center rounded-lg border transition-all ${isEyedropperActive 
                            ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-md animate-pulse' 
                            : 'bg-white dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-600 hover:border-[var(--primary)]'}`}
                        title={t('clickPick')}
                    >
                        <Pipette size={14} />
                    </button>

                    <div 
                        className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-600 shadow-inner"
                        style={{ backgroundColor: settings.backgroundColor }}
                        title="Selected Background Color"
                    />

                    <input 
                        type="checkbox" 
                        checked={settings.removeBackground} 
                        onChange={(e) => handleChange('removeBackground', e.target.checked)}
                        className="custom-checkbox ml-auto" 
                    />
                </div>
             </div>

             {/* Auto Center */}
             <div className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-200/50 dark:border-slate-700/50 flex flex-col justify-between">
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 font-medium text-xs">
                    <Scan size={14} className="text-blue-500" />
                    <span>{t('spriteMode')}</span>
                </div>
                <div className="flex items-center justify-between">
                     <span className="text-[10px] text-slate-400">{t('autoCrop')}</span>
                     <input 
                        type="checkbox" 
                        checked={settings.autoCenter} 
                        onChange={(e) => handleChange('autoCenter', e.target.checked)}
                        className="custom-checkbox" 
                    />
                </div>
             </div>
        </div>

        {/* Color Depth */}
        <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-200/50 dark:border-slate-700/50">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-3 block">{t('colorDepth')}</label>
            <div className="grid grid-cols-4 gap-2">
                {[
                    { label: 'None', val: 0, desc: '32-bit' },
                    { label: '16-bit', val: 32, desc: 'Retro' },
                    { label: '8-bit', val: 8, desc: 'NES' },
                    { label: '4-bit', val: 3, desc: 'GB' }
                ].map((opt) => (
                    <button
                        key={opt.label}
                        onClick={() => handleChange('colorDepth', opt.val)}
                        className={`flex flex-col items-center justify-center py-2 px-1 rounded-lg text-xs transition-all border ${
                            settings.colorDepth === opt.val 
                            ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-md font-bold transform scale-105' 
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-[var(--primary)]'
                        }`}
                    >
                        <span>{opt.label}</span>
                        <span className={`text-[9px] mt-0.5 opacity-80`}>{opt.desc}</span>
                    </button>
                ))}
            </div>
        </div>

        {/* Smart Matching (Disabled if Dithering is on) */}
        <div className={`bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-200/50 dark:border-slate-700/50 transition-opacity ${settings.dithering ? 'opacity-50 pointer-events-none' : 'opacity-100'}`}>
            <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                    <Brain size={16} className={settings.smartMatching ? "text-[var(--primary)]" : "text-slate-400"}/>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{t('smartMatching')}</span>
                </div>
                <input 
                    type="checkbox" 
                    checked={settings.smartMatching} 
                    onChange={(e) => handleChange('smartMatching', e.target.checked)}
                    className="custom-checkbox" 
                    disabled={settings.dithering}
                />
            </div>
            
            <div className={`transition-all duration-300 ease-in-out ${settings.smartMatching ? 'max-h-20 opacity-100 mt-3' : 'max-h-0 opacity-0 overflow-hidden mt-0'}`}>
                <div className="pt-3 border-t border-slate-200 dark:border-slate-700">
                    <div className="flex justify-between text-[10px] font-medium text-slate-500 mb-2">
                        <span className="flex items-center gap-1"><Activity size={10}/> {t('colorSimilarity')}</span>
                        <span className="bg-white dark:bg-slate-800 px-1.5 py-0.5 rounded shadow-sm text-slate-700 dark:text-slate-300">{settings.colorSimilarity}</span>
                    </div>
                    <input
                        type="range"
                        min="0"
                        max="50"
                        value={settings.colorSimilarity}
                        onChange={(e) => handleChange('colorSimilarity', Number(e.target.value))}
                    />
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsControls;