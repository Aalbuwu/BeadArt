import React from 'react';
import { Upload, Image as ImageIcon } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

interface FileUploadProps {
  onImageSelect: (file: File) => void;
}

const FileUpload: React.FC<FileUploadProps> = ({ onImageSelect }) => {
  const { t } = useLanguage();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onImageSelect(e.target.files[0]);
    }
  };

  return (
    <div className="w-full">
      <label
        htmlFor="image-upload"
        className="relative flex flex-col items-center justify-center w-full h-36 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-2xl cursor-pointer bg-slate-50 dark:bg-slate-800/50 hover:bg-white dark:hover:bg-slate-800 hover:border-[var(--primary)] dark:hover:border-[var(--primary)] transition-all group overflow-hidden"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-transparent to-[var(--primary)]/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
        
        <div className="flex flex-col items-center justify-center pt-5 pb-6 relative z-10">
          <div className="w-12 h-12 bg-white dark:bg-slate-700 rounded-full shadow-sm flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
             <Upload className="w-6 h-6 text-slate-400 dark:text-slate-300 group-hover:text-[var(--primary)] transition-colors" />
          </div>
          <p className="mb-1 text-sm text-slate-700 dark:text-slate-200 font-medium">
            <span className="font-bold text-[var(--primary)]">{t('uploadTitle')}</span> {t('uploadSubtitle')}
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500">
            {t('uploadFormats')}
          </p>
        </div>
        <input
          id="image-upload"
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />
      </label>
    </div>
  );
};

export default FileUpload;