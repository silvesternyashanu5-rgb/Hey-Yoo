import React, { useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Camera,
  Check,
  Copy,
  Download,
  ImageUp,
  Link2,
  Mail,
  QrCode,
  Send,
  Share2,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { DirectoryPerson, UserInvite } from '../types/heyYoo';
import {
  buildInviteMessage,
  buildPersonalInviteUrl,
  OFFICIAL_INVITE_EMAIL,
} from '../utils/masterRules';

export interface QrAcceptResult {
  ok: boolean;
  message: string;
  matchedPerson?: DirectoryPerson;
}

interface InviteViewProps {
  inviterName: string;
  inviterUid: string;
  isMaster: boolean;
  isSignedIn: boolean;
  isOnline: boolean;
  invites: UserInvite[];
  onBack: () => void;
  onRecordInvite: (channel: 'email' | 'phone', recipient: string) => Promise<void>;
  onRemoveInvite: (inviteId: string) => Promise<void>;
  onAcceptQrInvite: (rawPayload: string) => Promise<QrAcceptResult>;
  onStartChatWithPerson: (person: DirectoryPerson) => Promise<void>;
}

export const InviteView: React.FC<InviteViewProps> = ({
  inviterName,
  inviterUid,
  isMaster,
  isSignedIn,
  isOnline,
  invites,
  onBack,
  onRecordInvite,
  onRemoveInvite,
  onAcceptQrInvite,
  onStartChatWithPerson,
}) => {
  const [channel, setChannel] = useState<'email' | 'qr'>('email');
  const [recipient, setRecipient] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedQrLink, setCopiedQrLink] = useState(false);
  const [emailSending, setEmailSending] = useState(false);
  const [serverEmailReady, setServerEmailReady] = useState(false);
  const [inviteStatus, setInviteStatus] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  // QR generation state
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState<string | null>(null);

  // QR scanner / upload / manual code state
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerStatus, setScannerStatus] = useState<string | null>(null);
  const [manualQrInput, setManualQrInput] = useState('');
  const [scanResult, setScanResult] = useState<QrAcceptResult | null>(null);
  const [scanBusy, setScanBusy] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const baseOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://hey-yoo.app';

  // For maximum Master privacy, NEVER embed Master UID inside QR codes or shareable links
  const inviteUrl = useMemo(
    () => buildPersonalInviteUrl(baseOrigin, inviterUid, isSignedIn, isMaster),
    [baseOrigin, inviterUid, isSignedIn, isMaster],
  );

  const inviteText = useMemo(
    () => buildInviteMessage(inviterName, inviteUrl),
    [inviterName, inviteUrl],
  );

  useEffect(() => {
    if (!isOnline) {
      setServerEmailReady(false);
      return;
    }
    let active = true;
    fetch('/api/invite/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configured?: boolean } | null) => {
        if (active && data?.configured) {
          setServerEmailReady(true);
        }
      })
      .catch(() => {
        // Offline or unreachable — instant built-in invite flow remains active
      });
    return () => {
      active = false;
    };
  }, [isOnline]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(inviteUrl, {
      width: 256,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#115E59',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) {
          setQrDataUrl(url);
          setQrError(null);
        }
      })
      .catch(() => {
        if (active) {
          setQrError('Unable to generate QR code right now.');
        }
      });

    return () => {
      active = false;
    };
  }, [inviteUrl]);

  const stopCameraScanner = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setScannerOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!scannerOpen) return;
    let cancelled = false;
    let timerId: number | null = null;

    const startCamera = async () => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setScannerStatus('Camera scanning is unavailable on this browser. Upload a QR image or paste an invite link below.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setScannerStatus('Point your camera at a Hey Yoo QR code.');

        const tick = async () => {
          if (cancelled || !videoRef.current) return;
          const video = videoRef.current;
          if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
            const canvas = scanCanvasRef.current || document.createElement('canvas');
            scanCanvasRef.current = canvas;
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const decoded = jsQR(imgData.data, imgData.width, imgData.height);
              if (decoded?.data) {
                stopCameraScanner();
                setScanBusy(true);
                const result = await onAcceptQrInvite(decoded.data);
                setScanResult(result);
                setScanBusy(false);
                return;
              }
            }
          }
          timerId = window.setTimeout(tick, 280);
        };
        timerId = window.setTimeout(tick, 350);
      } catch {
        setScannerStatus('Camera access was blocked or unavailable. You can upload a QR image or paste the invite link below.');
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [scannerOpen, onAcceptQrInvite]);

  const saveRecipientIfProvided = async () => {
    const trimmed = recipient.trim();
    if (!trimmed) return;
    await onRecordInvite('email', trimmed);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
    await saveRecipientIfProvided();
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) {
      await handleCopy();
      return;
    }
    try {
      await navigator.share({
        title: `${inviterName} invited you to Hey Yoo`,
        text: inviteText,
        url: inviteUrl,
      });
      await saveRecipientIfProvided();
    } catch {
      // User dismissed share sheet
    }
  };

  const handleCopyQrLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedQrLink(true);
      setTimeout(() => setCopiedQrLink(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const launchMailApp = (targetEmail: string) => {
    const subject = encodeURIComponent(`${inviterName} invited you to Hey Yoo!`);
    const body = encodeURIComponent(inviteText);
    const emailTarget = encodeURIComponent(targetEmail);
    const anchor = document.createElement('a');
    anchor.href = `mailto:${emailTarget}?subject=${subject}&body=${body}`;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  const handleSendOfficialEmail = async () => {
    const trimmed = recipient.trim();
    if (!trimmed) {
      setInviteStatus({
        type: 'error',
        text: 'Enter an email address first.',
      });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setInviteStatus({
        type: 'error',
        text: 'Enter a valid email address (for example, friend@gmail.com).',
      });
      return;
    }

    await saveRecipientIfProvided();

    // Always copy invite link so it is ready to paste anywhere
    try {
      await navigator.clipboard.writeText(inviteText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }

    if (isOnline && serverEmailReady) {
      setEmailSending(true);
      setInviteStatus(null);
      try {
        const resp = await fetch('/api/invite/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipientEmail: trimmed,
            inviterName,
            inviteUrl,
          }),
        });
        const data = (await resp.json().catch(() => ({}))) as {
          ok?: boolean;
          senderEmail?: string;
        };

        if (resp.ok && data.ok) {
          setInviteStatus({
            type: 'success',
            text: `Invite emailed to ${trimmed} from ${data.senderEmail || OFFICIAL_INVITE_EMAIL}.`,
          });
          setRecipient('');
          setEmailSending(false);
          return;
        }
      } catch {
        // Fall through seamlessly to built-in instant invite flow
      } finally {
        setEmailSending(false);
      }
    }

    // Zero-setup built-in invite flow (works immediately with no passwords/secrets)
    if (!isOnline) {
      setInviteStatus({
        type: 'success',
        text: `Added ${trimmed} to your invited list and copied your invite link (ready offline).`,
      });
      setRecipient('');
      return;
    }

    launchMailApp(trimmed);
    setInviteStatus({
      type: 'success',
      text: `Added ${trimmed} to your invited list, copied the invite link, and opened your email app to send.`,
    });
    setRecipient('');
  };

  const handleOpenEmailApp = async () => {
    await saveRecipientIfProvided();
    launchMailApp(recipient.trim());
  };

  const handleQrImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setScanBusy(true);
    setScanResult(null);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image'));
        reader.readAsDataURL(file);
      });

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Invalid image'));
        image.src = dataUrl;
      });

      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imageData.data, imageData.width, imageData.height);

      if (!decoded?.data) {
        setScanResult({
          ok: false,
          message: 'No Hey Yoo QR code was found in that image.',
        });
      } else {
        const result = await onAcceptQrInvite(decoded.data);
        setScanResult(result);
      }
    } catch {
      setScanResult({
        ok: false,
        message: 'Could not read that QR image file.',
      });
    } finally {
      setScanBusy(false);
    }
  };

  const handleSubmitManualQr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualQrInput.trim() || scanBusy) return;
    setScanBusy(true);
    const result = await onAcceptQrInvite(manualQrInput);
    setScanResult(result);
    if (result.ok) {
      setManualQrInput('');
    }
    setScanBusy(false);
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto px-5 py-5 max-w-2xl mx-auto w-full pb-12">
      <div className="flex items-start gap-3 mb-6">
        <button
          type="button"
          onClick={() => {
            stopCameraScanner();
            onBack();
          }}
          aria-label="Back from invite"
          className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#17211E] hover:bg-[#EFECE3]"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#17211E]">
            Invite someone
          </h1>
          <p className="text-sm text-[#5A6560]">
            Bring friends and family to Hey Yoo via email or QR code. Only invited people appear in your chat search.
          </p>
        </div>
      </div>

      {/* Invite Method Tabs (SMS removed; Email via heyyoo.invites@gmail.com + QR Code) */}
      <div className="grid grid-cols-2 gap-2.5 mb-5">
        <button
          type="button"
          onClick={() => {
            stopCameraScanner();
            setChannel('email');
          }}
          className={`min-h-[46px] rounded-full px-3 py-2.5 text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
            channel === 'email'
              ? 'bg-[#115E59] text-white shadow-xs'
              : 'bg-white border border-[#DED8CB] text-[#17211E]'
          }`}
        >
          <Mail className="w-4 h-4 shrink-0" />
          Email Invite
        </button>

        <button
          type="button"
          onClick={() => setChannel('qr')}
          className={`min-h-[46px] rounded-full px-3 py-2.5 text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
            channel === 'qr'
              ? 'bg-[#115E59] text-white shadow-xs'
              : 'bg-white border border-[#DED8CB] text-[#17211E]'
          }`}
        >
          <QrCode className="w-4 h-4 shrink-0" />
          QR Code
        </button>
      </div>

      {channel === 'qr' ? (
        <div className="space-y-6">
          {/* My QR Code Card */}
          <div className="rounded-3xl bg-white border border-[#E5E0D5] p-6 flex flex-col items-center text-center">
            <h2 className="font-display text-lg font-bold text-[#17211E]">
              {isMaster
                ? 'Hey Yoo App QR Code'
                : isSignedIn
                  ? `${inviterName}'s QR Invite`
                  : 'Hey Yoo App QR Code'}
            </h2>
            <p className="text-xs text-[#5A6560] mt-1 max-w-sm leading-relaxed">
              {isMaster
                ? 'Master privacy is active: your personal account is never embedded in QR codes. Friends can scan this code to open Hey Yoo.'
                : isSignedIn
                  ? 'Show this QR code to friends nearby or send the saved image. Scanning adds you directly to their chat search.'
                  : 'Friends can scan this QR code offline or online to open Hey Yoo. Sign in with Google on Profile to link your personal friend code.'}
            </p>

            {isMaster && (
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#92400E]">
                <Shield className="w-3.5 h-3.5" />
                Master account hidden from QR &amp; search
              </p>
            )}

            <div className="mt-5 p-3 bg-white rounded-2xl border border-[#EAE5DA]">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Hey Yoo QR invite code"
                  className="w-52 h-52 block"
                />
              ) : (
                <div className="w-52 h-52 flex items-center justify-center text-xs text-[#5A6560]">
                  {qrError || 'Generating QR code...'}
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 w-full">
              {qrDataUrl && (
                <a
                  href={qrDataUrl}
                  download="heyyoo-qr-invite.png"
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full hey-gradient hey-gradient-hover text-white font-semibold text-sm px-5 py-2.5 shadow-xs"
                >
                  <Download className="w-4 h-4" />
                  Save QR image
                </a>
              )}

              <button
                type="button"
                onClick={handleCopyQrLink}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-[#F9F7F1] border border-[#DED8CB] px-5 py-2.5 text-sm font-semibold text-[#17211E] hover:bg-[#EFECE3]"
              >
                {copiedQrLink ? (
                  <Check className="w-4 h-4 text-[#115E59]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                {copiedQrLink ? 'QR link copied' : 'Copy QR link'}
              </button>
            </div>
          </div>

          {/* Scan or Connect via Friend's QR Code */}
          <div className="border-t border-[#E5E0D5] pt-6">
            <h2 className="font-display text-base font-bold text-[#17211E]">
              Scan a friend&apos;s QR code
            </h2>
            <p className="text-xs text-[#5A6560] mt-1 leading-relaxed">
              Scan with your camera, choose a saved QR image, or paste a friend&apos;s QR invite link to unlock chatting right away.
            </p>

            <div className="mt-4 flex flex-wrap gap-3">
              {!scannerOpen ? (
                <button
                  type="button"
                  onClick={() => {
                    setScanResult(null);
                    setScannerOpen(true);
                  }}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-[#115E59] text-white font-semibold text-sm px-5 py-2.5 hover:bg-[#0F4F4A]"
                >
                  <Camera className="w-4 h-4" />
                  Scan with camera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCameraScanner}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-white border border-[#DED8CB] text-[#17211E] font-semibold text-sm px-5 py-2.5 hover:bg-[#EFECE3]"
                >
                  <X className="w-4 h-4" />
                  Stop camera
                </button>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={scanBusy}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-white border border-[#DED8CB] text-[#17211E] font-semibold text-sm px-5 py-2.5 hover:bg-[#EFECE3] disabled:opacity-60"
              >
                <ImageUp className="w-4 h-4" />
                Upload QR image
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                aria-label="Upload QR code image"
                onChange={handleQrImageUpload}
                className="hidden"
              />
            </div>

            {scannerOpen && (
              <div className="mt-4 rounded-2xl overflow-hidden bg-[#17211E] text-white p-3">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full max-h-64 rounded-xl object-cover bg-black"
                />
                {scannerStatus && (
                  <p className="text-xs text-[#D6D3C9] mt-2 px-1">{scannerStatus}</p>
                )}
              </div>
            )}

            <form onSubmit={handleSubmitManualQr} className="mt-4 flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Link2 className="w-4 h-4 text-[#6B7671] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={manualQrInput}
                  onChange={(e) => setManualQrInput(e.target.value)}
                  placeholder="Paste scanned QR link (e.g. ?invitedBy=...)"
                  aria-label="Paste QR invite link or code"
                  className="w-full min-h-[46px] rounded-full bg-white border border-[#DED8CB] pl-11 pr-4 text-sm text-[#17211E] placeholder:text-[#7B8580] focus:outline-none focus:border-[#115E59]"
                />
              </div>
              <button
                type="submit"
                disabled={!manualQrInput.trim() || scanBusy}
                className="min-h-[46px] rounded-full bg-[#115E59] text-white font-semibold text-sm px-6 py-2.5 hover:bg-[#0F4F4A] disabled:opacity-50"
              >
                {scanBusy ? 'Connecting...' : 'Connect invite'}
              </button>
            </form>

            {scanResult && (
              <div
                className={`mt-4 rounded-2xl px-4 py-3 text-xs font-medium flex flex-wrap items-center justify-between gap-3 ${
                  scanResult.ok
                    ? 'bg-[#E8F1EE] border border-[#115E59]/25 text-[#115E59]'
                    : 'bg-red-50 border border-red-200 text-red-700'
                }`}
              >
                <span>{scanResult.message}</span>
                {scanResult.ok && scanResult.matchedPerson && (
                  <button
                    type="button"
                    onClick={() => onStartChatWithPerson(scanResult.matchedPerson!)}
                    className="min-h-[36px] rounded-full bg-[#115E59] text-white font-semibold px-4 py-1.5 text-xs"
                  >
                    Message {scanResult.matchedPerson.displayName}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-white border border-[#DED8CB] px-5 py-2 text-sm font-semibold text-[#17211E] hover:bg-[#F3EFE5]"
            >
              {copied ? <Check className="w-4 h-4 text-[#115E59]" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Invitation copied' : 'Copy invitation'}
            </button>

            {canNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-white border border-[#DED8CB] px-5 py-2 text-sm font-semibold text-[#17211E] hover:bg-[#F3EFE5]"
              >
                <Share2 className="w-4 h-4 text-[#115E59]" />
                Share invite link
              </button>
            )}
          </div>

          <label
            htmlFor="invite-recipient"
            className="text-sm font-medium text-[#5A6560] mb-2"
          >
            Friend&apos;s email address
          </label>
          <input
            id="invite-recipient"
            type="email"
            value={recipient}
            onChange={(e) => {
              setRecipient(e.target.value);
              setInviteStatus(null);
            }}
            placeholder="friend@example.com"
            className="w-full min-h-[48px] rounded-2xl bg-white border border-[#E2DDD1] px-4 text-sm text-[#17211E] placeholder:text-[#7B8580] focus:outline-none focus:border-[#115E59] mb-4"
          />

          {inviteStatus && (
            <div
              className={`mb-4 rounded-2xl px-4 py-2.5 text-xs font-medium ${
                inviteStatus.type === 'success'
                  ? 'bg-[#E8F1EE] border border-[#115E59]/25 text-[#115E59]'
                  : inviteStatus.type === 'error'
                  ? 'bg-red-50 border border-red-200 text-red-700'
                  : 'bg-[#F3EFE5] border border-[#DED8CB] text-[#49534E]'
              }`}
            >
              {inviteStatus.text}
            </div>
          )}

          <div className="rounded-3xl bg-white border border-[#E5E0D5] p-5 mb-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <p className="text-sm font-bold text-[#17211E]">Invitation preview</p>
              <span className="text-xs text-[#115E59] font-medium">
                {OFFICIAL_INVITE_EMAIL}
              </span>
            </div>
            <p className="text-sm text-[#49534E] whitespace-pre-wrap leading-relaxed break-all">
              {inviteText}
            </p>
          </div>

          <p className="text-xs text-[#5A6560] leading-relaxed mb-5">
            {serverEmailReady
              ? `Ready to email directly from ${OFFICIAL_INVITE_EMAIL}, or share via your email app, phone apps, or QR code.`
              : 'Works immediately with zero extra setup — saves your invited friend, copies the invite link, and opens your email or share apps.'}
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={handleSendOfficialEmail}
              disabled={!recipient.trim() || emailSending}
              className="min-h-[50px] flex-1 rounded-full hey-gradient hey-gradient-hover text-white font-semibold text-sm px-6 py-3 flex items-center justify-center gap-2 shadow-xs disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {emailSending
                ? 'Sending invite...'
                : serverEmailReady
                  ? 'Send via Hey Yoo Email'
                  : 'Send invite'}
            </button>

            <button
              type="button"
              onClick={handleOpenEmailApp}
              className="min-h-[50px] rounded-full bg-white border border-[#DED8CB] text-[#17211E] font-semibold text-sm px-6 py-3 flex items-center justify-center gap-2 hover:bg-[#F3EFE5]"
            >
              <Mail className="w-4 h-4 text-[#115E59]" />
              Open email app
            </button>
          </div>
        </>
      )}

      {invites.length > 0 && (
        <div className="mt-8 border-t border-[#E5E0D5] pt-6">
          <h2 className="font-display text-base font-bold text-[#17211E] mb-3">
            People you invited ({invites.length})
          </h2>
          <div className="space-y-2">
            {invites.map((inv) => (
              <div
                key={inv.id}
                className="rounded-2xl bg-white border border-[#E5E0D5] px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#17211E] truncate">
                    {inv.recipient}
                  </p>
                  <p className="text-xs text-[#5A6560] capitalize">
                    Invited via {inv.channel === 'link' ? 'QR / invite link' : inv.channel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveInvite(inv.id)}
                  aria-label={`Remove invite for ${inv.recipient}`}
                  className="p-2 rounded-full text-[#6B7671] hover:text-red-600 hover:bg-[#F9F7F1]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
