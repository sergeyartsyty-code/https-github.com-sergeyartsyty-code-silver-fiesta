import React from 'react';
import { X, Download, Monitor, Cpu, Volume2, CheckCircle2 } from 'lucide-react';
import { generateWindowsLauncherScript } from '../utils/iptvLogic';
import type { UiStrings } from '../utils/i18n';

interface WindowsDesktopModalProps {
  t: UiStrings;
  isUiRtl: boolean;
  isOpen: boolean;
  onClose: () => void;
}

export const WindowsDesktopModal: React.FC<WindowsDesktopModalProps> = ({
  t,
  isUiRtl,
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  const handleDownloadBat = () => {
    const scriptContent = generateWindowsLauncherScript(window.location.origin);
    const blob = new Blob([scriptContent], { type: 'application/x-bat;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'IVVO_Windows_Launcher.bat';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="windows-modal-title"
      dir={isUiRtl ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-xl bg-slate-900 border border-slate-700 rounded-lg shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Monitor className="w-5 h-5 text-sky-400" />
            <div>
              <h2 id="windows-modal-title" className="text-base font-semibold text-white">
                {t.winModalTitle}
              </h2>
              <p className="text-xs text-slate-400">
                {t.winModalSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="p-1.5 text-slate-400 hover:text-white rounded-md transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-slate-300 leading-relaxed">
          <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-md space-y-2">
            <div className="flex items-center gap-2 font-semibold text-white">
              <Volume2 className="w-4 h-4 text-sky-400 shrink-0" />
              <span>{t.winHowItWorksTitle}</span>
            </div>
            <p className="text-slate-400">
              {t.winHowItWorksDesc}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-md space-y-1">
              <div className="font-semibold text-slate-100 flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                <span>{t.winDuckingTitle}</span>
              </div>
              <p className="text-slate-400">
                {t.winDuckingDesc}
              </p>
            </div>

            <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-md space-y-1">
              <div className="font-semibold text-slate-100 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />
                <span>{t.winNativeTitle}</span>
              </div>
              <p className="text-slate-400">
                {t.winNativeDesc}
              </p>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between gap-3 border-t border-slate-800">
            <span className="text-xs text-slate-400 font-mono">
              Windows 10 / 11 (x64) · Direct Stream Audio
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 rounded-md transition-colors cursor-pointer"
              >
                {t.closeBtn}
              </button>
              <button
                type="button"
                onClick={handleDownloadBat}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-md transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{t.downloadWinLauncherBtn}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
