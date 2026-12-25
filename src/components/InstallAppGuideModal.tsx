import React from 'react';
import { X } from 'lucide-react';

interface InstallAppGuideModalProps {
  isOpen: boolean;
  isIOS: boolean;
  onClose: () => void;
}

export const InstallAppGuideModal: React.FC<InstallAppGuideModalProps> = ({
  isOpen,
  isIOS,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Install Hey Yoo"
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-5"
    >
      <div className="max-w-sm w-full rounded-3xl bg-white border border-[#E5E0D5] p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl font-bold text-[#17211E]">
            Install Hey Yoo
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install instructions"
            className="w-9 h-9 rounded-full bg-[#F9F7F1] flex items-center justify-center text-[#17211E] hover:bg-[#EFECE3]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-3 text-sm text-[#49534E] leading-relaxed whitespace-pre-line">
          {isIOS
            ? '1. Tap the Share button in Safari.\n2. Scroll down and select "Add to Home Screen".\n3. Open Hey Yoo from your Home Screen — it launches full screen and works offline.'
            : '1. Open your browser menu (three dots) or tap the install icon in the address bar.\n2. Select "Install Hey Yoo" or "Add to Home Screen".\n3. Hey Yoo will open like a standalone app and work offline.'}
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full min-h-[44px] rounded-full hey-gradient text-white font-semibold text-sm"
        >
          Got it
        </button>
      </div>
    </div>
  );
};
