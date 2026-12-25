import React, { useState } from 'react';
import { Download, Maximize2, MessageCircle, Minimize2, Phone, Video } from 'lucide-react';
import { HeyYooWordmark } from './HeyYooLogo';
import { InstallAppGuideModal } from './InstallAppGuideModal';

interface WelcomeScreenProps {
  hasSavedRoom: boolean;
  onOpenChats: () => void;
  onSignInGoogle: () => void;
  authLoading: boolean;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => Promise<boolean>;
  onInstallApp: () => Promise<boolean>;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  hasSavedRoom,
  onOpenChats,
  onSignInGoogle,
  authLoading,
  isInstallable,
  isInstalled,
  isIOS,
  isFullscreen,
  onToggleFullscreen,
  onInstallApp,
}) => {
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  const handleInstallClick = async () => {
    if (isInstallable) {
      await onInstallApp();
    } else {
      setShowInstallGuide(true);
    }
  };

  return (
    <div className="min-h-screen bg-[#F9F7F1] flex flex-col justify-between px-6 py-10 lg:py-16">
      <div className="max-w-5xl w-full mx-auto flex-1 flex flex-col lg:grid lg:grid-cols-12 lg:items-center lg:gap-12 justify-center">
        <div className="lg:col-span-7 flex flex-col items-start">
          <div className="w-full flex items-center justify-between gap-3 mb-8">
            <HeyYooWordmark size="lg" />
            <button
              type="button"
              onClick={() => void onToggleFullscreen()}
              aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
              title={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
              className="min-h-[44px] px-3.5 rounded-full bg-white border border-[#DDD7C9] text-[#17211E] hover:bg-[#F3EFE5] inline-flex items-center gap-2 text-xs font-semibold transition-colors shrink-0"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-4 h-4 text-[#115E59]" />
                  <span>Exit full screen</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-4 h-4 text-[#115E59]" />
                  <span>Full screen</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-3 mb-7" aria-hidden="true">
            <div className="w-12 h-12 rounded-full bg-white border border-[#EAE5DA] shadow-xs flex items-center justify-center text-[#115E59]">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div className="w-12 h-12 rounded-full bg-white border border-[#EAE5DA] shadow-xs flex items-center justify-center text-[#17211E]">
              <Phone className="w-5 h-5" />
            </div>
            <div className="w-12 h-12 rounded-full bg-white border border-[#EAE5DA] shadow-xs flex items-center justify-center text-[#115E59]">
              <Video className="w-5 h-5" />
            </div>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#17211E] leading-[1.06] text-balance">
            Hey Yoo
            <br />
            Talk anytime.
          </h1>

          <p className="mt-5 text-base sm:text-lg text-[#5A6560] max-w-md leading-relaxed">
            Chats, voice and video calls with the people you care about — all in one place, online or offline.
          </p>

          <div className="mt-9 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full max-w-md">
            <button
              type="button"
              onClick={onOpenChats}
              className="min-h-[52px] flex-1 rounded-full hey-gradient hey-gradient-hover text-white font-semibold text-base px-8 py-3.5 shadow-sm transition-all active:scale-[0.99] whitespace-nowrap"
            >
              {hasSavedRoom ? 'Continue my chat room' : 'Open chat room'}
            </button>

            <button
              type="button"
              onClick={onSignInGoogle}
              disabled={authLoading}
              className="min-h-[52px] rounded-full bg-white border border-[#DDD7C9] text-[#17211E] font-semibold text-sm px-6 py-3.5 hover:bg-[#F3EFE5] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {authLoading ? 'Signing in...' : 'Sign in with Google'}
            </button>
          </div>

          <p className="mt-3 text-xs text-[#6B7671] max-w-md leading-relaxed">
            Open Chat gives you your own saved single chat room account right away. Sign in with Google anytime to claim your room and unlock multiple chats.
          </p>

          {!isInstalled && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="mt-4 inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-full bg-[#EFECE3] text-[#115E59] text-sm font-semibold hover:bg-[#E6E1D5] transition-colors"
            >
              <Download className="w-4 h-4" />
              {isInstallable ? 'Install Hey Yoo App' : 'Install for offline use'}
            </button>
          )}
        </div>

        <InstallAppGuideModal
          isOpen={showInstallGuide}
          isIOS={isIOS}
          onClose={() => setShowInstallGuide(false)}
        />

        <div className="hidden lg:flex lg:col-span-5 flex-col bg-white border border-[#E6E1D6] rounded-3xl p-7 shadow-xs">
          <p className="text-xs font-semibold tracking-wide text-[#115E59] pb-3 border-b border-[#EAE5DA]">
            Everything inside Hey Yoo
          </p>
          <div className="divide-y divide-[#EAE5DA]">
            <div className="py-4">
              <p className="font-semibold text-[#17211E] text-sm">Saved Chat Rooms & Calls</p>
              <p className="text-xs text-[#5A6560] mt-1 leading-relaxed">
                Open Chat rooms save your messages and ownership offline, with full voice and video calling.
              </p>
            </div>
            <div className="py-4">
              <p className="font-semibold text-[#17211E] text-sm">JAIS Multilingual AI</p>
              <p className="text-xs text-[#5A6560] mt-1 leading-relaxed">
                Chat or talk live with JAIS in 20+ languages including English, Shona, Swahili, and Spanish.
              </p>
            </div>
            <div className="pt-4">
              <p className="font-semibold text-[#17211E] text-sm">Verified VIP Accounts</p>
              <p className="text-xs text-[#5A6560] mt-1 leading-relaxed">
                Verified VIP members carry an official gold seal beside their name across every chat.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
