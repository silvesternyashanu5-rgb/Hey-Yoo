import { useCallback, useEffect, useState } from 'react';

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

function getCurrentFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FullscreenDocument;
  return doc.fullscreenElement || doc.webkitFullscreenElement || null;
}

export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    Boolean(getCurrentFullscreenElement()),
  );
  const [fullscreenNotice, setFullscreenNotice] = useState<string | null>(null);

  const isSupported =
    typeof document !== 'undefined' &&
    Boolean(
      document.documentElement.requestFullscreen ||
        (document.documentElement as FullscreenElement).webkitRequestFullscreen,
    );

  useEffect(() => {
    const handleChange = () => {
      const active = Boolean(getCurrentFullscreenElement());
      setIsFullscreen(active);
      if (active) {
        setFullscreenNotice(null);
      }
    };

    document.addEventListener('fullscreenchange', handleChange);
    document.addEventListener('webkitfullscreenchange', handleChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleChange);
      document.removeEventListener('webkitfullscreenchange', handleChange);
    };
  }, []);

  const clearNotice = useCallback(() => {
    setFullscreenNotice(null);
  }, []);

  const toggleFullscreen = useCallback(async (): Promise<boolean> => {
    if (typeof document === 'undefined') return false;
    const doc = document as FullscreenDocument;
    const root = document.documentElement as FullscreenElement;

    try {
      if (getCurrentFullscreenElement()) {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
        setIsFullscreen(false);
        setFullscreenNotice(null);
        return false;
      }

      if (root.requestFullscreen) {
        await root.requestFullscreen();
        setIsFullscreen(true);
        setFullscreenNotice(null);
        return true;
      }

      if (root.webkitRequestFullscreen) {
        await root.webkitRequestFullscreen();
        setIsFullscreen(true);
        setFullscreenNotice(null);
        return true;
      }

      setFullscreenNotice(
        'Install Hey Yoo to your home screen for full-screen mode on this device.',
      );
      return false;
    } catch {
      setFullscreenNotice(
        'Full screen was blocked by this browser view. Open the installed app or live link for full screen.',
      );
      return false;
    }
  }, []);

  return {
    isFullscreen,
    isSupported,
    fullscreenNotice,
    clearNotice,
    toggleFullscreen,
  };
}
