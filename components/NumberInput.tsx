import React from 'react';
import { Minus, Plus } from 'lucide-react';

interface NumberInputProps {
    value: number;
    min: number;
    max: number;
    onChange: (val: number) => void;
    label?: string;
}

const NumberInput: React.FC<NumberInputProps> = ({ value, min, max, onChange, label }) => {
    
    const increment = () => {
        if (value < max) onChange(value + 1);
    };

    const decrement = () => {
        if (value > min) onChange(value - 1);
    };

    return (
        <div className="bg-slate-50 dark:bg-slate-900/50 p-2 rounded-xl border border-slate-200/50 dark:border-slate-700/50 flex flex-col w-full">
            {label && <span className="text-[10px] text-slate-400 font-bold uppercase mb-1.5">{label}</span>}
            <div className="flex items-center justify-between bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-600 p-1">
                <button 
                    onClick={decrement}
                    disabled={value <= min}
                    className="w-7 h-7 flex items-center justify-center rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                    <Minus size={14} />
                </button>
                
                <input 
                    type="number" 
                    value={value}
                    onChange={(e) => {
                        const val = parseInt(e.target.value);
                        if (!isNaN(val)) onChange(Math.max(min, Math.min(max, val)));
                    }}
                    className="no-spinner w-10 text-center bg-transparent font-bold text-slate-700 dark:text-slate-200 text-sm outline-none"
                />
                
                <button 
                    onClick={increment}
                    disabled={value >= max}
                    className="w-7 h-7 flex items-center justify-center rounded bg-[var(--primary)]/10 text-[var(--primary)] hover:bg-[var(--primary)]/20 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                    <Plus size={14} />
                </button>
            </div>
        </div>
    );
};

export default NumberInput;