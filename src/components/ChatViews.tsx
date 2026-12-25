import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Copy,
  DoorClosed,
  Lock,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneOff,
  Plus,
  Send,
  ShieldCheck,
  Smile,
  Sparkles,
  UserPlus,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';
import { ChatMessage, ChatThread } from '../types/heyYoo';
import { GoldVerifiedTick } from './HeyYooLogo';

const QUICK_REACTIONS = ['👍', '❤️', '😂', '🙏', '🔥'];

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function getPeerInfo(thread: ChatThread, currentUid: string) {
  if (thread.isRoomThread) {
    return {
      peerId: thread.ownerUid || currentUid,
      peerName: thread.roomTitle || 'My Chat Room',
      peerVip: false,
      isRoomThread: true,
    };
  }
  const peerId = thread.participantIds.find((id) => id !== currentUid) || thread.participantIds[0];
  const peerName = thread.participantNames[peerId] || 'Contact';
  const peerVip = Boolean(thread.participantVips?.[peerId]);
  return { peerId, peerName, peerVip, isRoomThread: false };
}

interface ChatListPanelProps {
  threads: ChatThread[];
  currentUid: string;
  selectedChatId: string | null;
  isMaster: boolean;
  isSignedIn: boolean;
  isFullscreen: boolean;
  roomCode?: string;
  onSelectChat: (chatId: string) => void;
  onOpenNewChat: () => void;
  onOpenOwnedRoom: () => void;
  onOpenJais: () => void;
  onOpenInvite: () => void;
  onOpenMasterConsole: () => void;
  onToggleFullscreen: () => Promise<boolean>;
}

export const ChatListPanel: React.FC<ChatListPanelProps> = ({
  threads,
  currentUid,
  selectedChatId,
  isMaster,
  isSignedIn,
  isFullscreen,
  roomCode,
  onSelectChat,
  onOpenNewChat,
  onOpenOwnedRoom,
  onOpenJais,
  onOpenInvite,
  onOpenMasterConsole,
  onToggleFullscreen,
}) => {
  const activeThreads = threads.filter((t) => t.roomStatus !== 'ended');
  const endedThreads = threads.filter((t) => t.roomStatus === 'ended');

  const renderThreadButton = (thread: ChatThread) => {
    const { peerName, peerVip, isRoomThread } = getPeerInfo(thread, currentUid);
    const isSelected = selectedChatId === thread.chatId;
    const isEnded = thread.roomStatus === 'ended';
    const initial = peerName.charAt(0).toUpperCase() || '?';

    return (
      <button
        key={thread.chatId}
        type="button"
        onClick={() => onSelectChat(thread.chatId)}
        className={`w-full text-left flex items-center gap-3.5 px-3.5 py-3 rounded-2xl transition-colors min-h-[68px] ${
          isSelected
            ? 'bg-[#E8F1EE] border border-[#115E59]/20'
            : 'bg-white/75 hover:bg-white border border-transparent hover:border-[#EAE5DA]'
        }`}
      >
        <div
          className={`w-12 h-12 rounded-full font-bold text-base flex items-center justify-center shrink-0 ${
            isEnded
              ? 'bg-[#EAE5DA] text-[#5A6560]'
              : 'bg-[#115E59]/12 text-[#115E59]'
          }`}
        >
          {initial}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#17211E] text-[15px] truncate inline-flex items-center gap-1.5">
              <span className="truncate">{peerName}</span>
              {peerVip && <GoldVerifiedTick className="w-4 h-4" />}
            </span>
            <span className="text-xs text-[#6B7671] tabular-nums shrink-0">
              {formatTime(thread.lastMessageAt)}
            </span>
          </div>
          <p className="text-xs text-[#5A6560] truncate mt-0.5">
            {isEnded
              ? 'Ended · Saved read-only history'
              : thread.lastMessage ||
                (isRoomThread ? `Owned room${thread.roomCode ? ` · ${thread.roomCode}` : ''}` : 'Say yoo 👋')}
          </p>
        </div>
      </button>
    );
  };

  return (
    <div className="flex flex-col h-full">
      <header className="sticky top-0 z-20 bg-[#F9F7F1]/95 backdrop-blur-md px-5 pt-4 pb-3 flex items-center justify-between border-b border-[#EAE5DA]/70">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#17211E]">
            Chats
          </h1>
          {!isSignedIn && (
            <p className="text-[11px] font-medium text-[#5A6560]">
              Room Account{roomCode ? ` · ${roomCode}` : ''} · 1 active room
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {isMaster && (
            <button
              type="button"
              onClick={onOpenMasterConsole}
              aria-label="Open Master Personal Chat and VIP Console"
              title="Master Personal Chat & VIP Verification"
              className="min-w-[44px] min-h-[44px] rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]/40 flex items-center justify-center hover:bg-[#FDE68A] transition-colors"
            >
              <ShieldCheck className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenJais}
            aria-label="Open JAIS AI Assistant"
            title="JAIS AI Assistant"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#115E59] hover:bg-[#EFECE3] transition-colors"
          >
            <Sparkles className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => void onToggleFullscreen()}
            aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
            title={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#17211E] hover:bg-[#EFECE3] transition-colors"
          >
            {isFullscreen ? (
              <Minimize2 className="w-5 h-5 text-[#115E59]" />
            ) : (
              <Maximize2 className="w-5 h-5" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenInvite}
            aria-label="Invite someone"
            title="Invite someone"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#17211E] hover:bg-[#EFECE3] transition-colors"
          >
            <UserPlus className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onOpenNewChat}
            aria-label="Start a new chat"
            title="New chat"
            className="w-11 h-11 rounded-full bg-[#115E59] text-white flex items-center justify-center shadow-xs hover:bg-[#0D4D49] transition-colors"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-3 py-3">
        {threads.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-20 px-6">
            <p className="text-[#17211E] font-semibold text-base">
              {isSignedIn ? 'No chats yet.' : 'Your single Chat Room is ready.'}
            </p>
            <p className="text-xs text-[#5A6560] mt-1.5 max-w-xs leading-relaxed">
              {isSignedIn
                ? 'Invite someone you know or open your own saved chat room.'
                : 'Open Chat gives you one owned chat room that saves your messages offline until you end it.'}
            </p>
            <button
              type="button"
              onClick={isSignedIn ? onOpenNewChat : onOpenOwnedRoom}
              className="mt-5 min-h-[48px] rounded-full hey-gradient hey-gradient-hover text-white font-semibold text-sm px-8 py-3 shadow-xs transition-all active:scale-[0.99]"
            >
              {isSignedIn ? 'Start a chat' : 'Open my chat room'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {activeThreads.length > 0 ? (
              <div className="space-y-1.5">
                {activeThreads.map(renderThreadButton)}
              </div>
            ) : (
              <div className="rounded-2xl bg-white border border-[#E5E0D5] p-4 text-center">
                <p className="text-sm font-medium text-[#17211E]">
                  No active chat room right now
                </p>
                <p className="text-xs text-[#5A6560] mt-1">
                  Previous ended rooms stay saved below. You can open 1 new active room now.
                </p>
                <button
                  type="button"
                  onClick={isSignedIn ? onOpenNewChat : onOpenOwnedRoom}
                  className="mt-3 min-h-[42px] rounded-full hey-gradient text-white font-semibold text-xs px-6"
                >
                  {isSignedIn ? 'Start a chat' : 'Open new chat room'}
                </button>
              </div>
            )}

            {endedThreads.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[11px] font-semibold tracking-wide text-[#6B7671] uppercase">
                  Ended rooms · Saved ({endedThreads.length})
                </p>
                <div className="space-y-1.5 opacity-85">
                  {endedThreads.map(renderThreadButton)}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

interface ChatThreadPanelProps {
  thread: ChatThread;
  messages: ChatMessage[];
  currentUid: string;
  onBack: () => void;
  onSendMessage: (text: string) => Promise<void>;
  onReactMessage: (messageId: string, emoji: string) => void;
  onEndRoom: (chatId: string) => Promise<void>;
  onStartCall: (callType: 'voice' | 'video', peerId: string, peerName: string, peerVip: boolean) => void;
}

export const ChatThreadPanel: React.FC<ChatThreadPanelProps> = ({
  thread,
  messages,
  currentUid,
  onBack,
  onSendMessage,
  onReactMessage,
  onEndRoom,
  onStartCall,
}) => {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [endingRoom, setEndingRoom] = useState(false);
  const [activeReactionMsgId, setActiveReactionMsgId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const { peerId, peerName, peerVip, isRoomThread } = getPeerInfo(thread, currentUid);
  const isEnded = thread.roomStatus === 'ended';

  const initials = peerName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  useEffect(() => {
    setConfirmEndOpen(false);
  }, [thread.chatId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending || isEnded) return;
    setDraft('');
    setSending(true);
    try {
      await onSendMessage(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleCopy = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleConfirmEndRoom = async () => {
    setEndingRoom(true);
    try {
      await onEndRoom(thread.chatId);
      setConfirmEndOpen(false);
    } finally {
      setEndingRoom(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#F9F7F1]">
      <header className="sticky top-0 z-20 bg-[#F9F7F1]/95 backdrop-blur-md px-3 sm:px-5 py-3 flex items-center justify-between gap-2 border-b border-[#EAE5DA]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to chats"
            className="lg:hidden min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#17211E] hover:bg-[#EFECE3]"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="w-10 h-10 rounded-full bg-[#115E59] text-white font-semibold text-sm flex items-center justify-center shrink-0">
            {initials || '?'}
          </div>

          <div className="min-w-0">
            <h2 className="font-semibold text-[#17211E] text-base leading-tight truncate flex items-center gap-1.5">
              <span className="truncate">{peerName}</span>
              {peerVip && <GoldVerifiedTick className="w-4 h-4" />}
            </h2>
            <p className="text-xs text-[#5A6560] truncate">
              {isRoomThread
                ? isEnded
                  ? `Room ${thread.roomCode || ''} · Ended (saved)`
                  : `Room ${thread.roomCode || ''} · Owned account room`
                : peerVip
                ? 'Verified VIP member'
                : 'Hey Yoo chat'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!isEnded && (
            <>
              <button
                type="button"
                onClick={() => onStartCall('voice', peerId, peerName, peerVip)}
                aria-label={`Voice call ${peerName}`}
                title="Voice call"
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#115E59] hover:bg-[#E8F1EE] transition-colors"
              >
                <Phone className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => onStartCall('video', peerId, peerName, peerVip)}
                aria-label={`Video call ${peerName}`}
                title="Video call"
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#115E59] hover:bg-[#E8F1EE] transition-colors"
              >
                <Video className="w-5 h-5" />
              </button>
            </>
          )}

          {isRoomThread && !isEnded && (
            <button
              type="button"
              onClick={() => setConfirmEndOpen((v) => !v)}
              aria-label="End chat room"
              title="End chat room"
              className="min-h-[38px] rounded-full bg-white border border-[#DED8CB] px-3 text-xs font-semibold text-[#B91C1C] hover:bg-red-50 inline-flex items-center gap-1.5"
            >
              <DoorClosed className="w-3.5 h-3.5" />
              End room
            </button>
          )}
        </div>
      </header>

      {confirmEndOpen && !isEnded && (
        <div className="bg-[#FEF3C7] border-b border-[#F59E0B]/30 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#92400E]">
          <span>
            End this chat room? Your messages stay saved as read-only history, and you can open a new room afterwards.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmEndOpen(false)}
              className="min-h-[34px] rounded-full bg-white px-3 font-semibold text-[#17211E] border border-[#DED8CB]"
            >
              Keep open
            </button>
            <button
              type="button"
              onClick={handleConfirmEndRoom}
              disabled={endingRoom}
              className="min-h-[34px] rounded-full bg-[#DC2626] text-white px-4 font-semibold disabled:opacity-60"
            >
              {endingRoom ? 'Ending...' : 'Confirm end'}
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-3">
        {messages.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-sm font-medium text-[#17211E]">
              {isRoomThread ? 'This room belongs to your account.' : 'Say yoo 👋'}
            </p>
            {isRoomThread && (
              <p className="text-xs text-[#5A6560] mt-1 max-w-xs mx-auto">
                Everything you send here stays saved on your device (and syncs to your Google account if linked).
              </p>
            )}
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderId === currentUid;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div className="group relative max-w-[82%] sm:max-w-[70%]">
                  <div
                    className={`rounded-2xl px-4 py-2.5 shadow-xs ${
                      isMine
                        ? 'bg-[#0F4D46] text-white rounded-br-md'
                        : 'bg-white text-[#17211E] border border-[#E6E1D6] rounded-bl-md'
                    }`}
                  >
                    <p className="text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                      {msg.text}
                    </p>
                    <div
                      className={`mt-1.5 flex items-center justify-end gap-1.5 text-[11px] tabular-nums ${
                        isMine ? 'text-white/75' : 'text-[#6B7671]'
                      }`}
                    >
                      <span>{formatTime(msg.createdAt)}</span>
                      {isMine && (
                        <span className="inline-flex items-center gap-0.5" title={msg.status}>
                          {msg.status === 'read' ? (
                            <CheckCheck className="w-3.5 h-3.5 text-[#FBBF24]" />
                          ) : msg.status === 'delivered' ? (
                            <CheckCheck className="w-3.5 h-3.5" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          <span>{msg.status === 'read' ? 'Read' : msg.status === 'delivered' ? 'Delivered' : 'Sent'}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {msg.reaction && (
                    <span
                      className={`inline-flex items-center justify-center px-1.5 py-0.5 text-xs rounded-full bg-white border border-[#E5E0D5] shadow-xs -mt-2 ${
                        isMine ? 'mr-2 float-right' : 'ml-2 float-left'
                      }`}
                    >
                      {msg.reaction}
                    </span>
                  )}

                  {!isEnded && (
                    <div
                      className={`mt-1 flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity ${
                        isMine ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setActiveReactionMsgId(activeReactionMsgId === msg.id ? null : msg.id)
                        }
                        aria-label="React to message"
                        className="p-1.5 rounded-full text-[#5A6560] hover:bg-[#EFECE3]"
                      >
                        <Smile className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(msg)}
                        aria-label="Copy message"
                        className="p-1.5 rounded-full text-[#5A6560] hover:bg-[#EFECE3]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {copiedId === msg.id && (
                        <span className="text-[11px] text-[#115E59] font-medium">Copied</span>
                      )}
                    </div>
                  )}

                  {activeReactionMsgId === msg.id && !isEnded && (
                    <div
                      className={`mt-1 inline-flex items-center gap-1 bg-white border border-[#E5E0D5] rounded-full px-2 py-1 shadow-sm ${
                        isMine ? 'float-right' : 'float-left'
                      }`}
                    >
                      {QUICK_REACTIONS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => {
                            onReactMessage(msg.id, emoji);
                            setActiveReactionMsgId(null);
                          }}
                          className="w-7 h-7 rounded-full hover:bg-[#F3EFE5] flex items-center justify-center text-sm"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {isEnded ? (
        <div className="sticky bottom-0 z-20 bg-[#F5F2E9] border-t border-[#EAE5DA] px-4 py-3.5 text-center text-xs text-[#5A6560] flex items-center justify-center gap-2">
          <Lock className="w-3.5 h-3.5 text-[#115E59]" />
          <span>This chat room has ended. Messages are saved for your account.</span>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="sticky bottom-0 z-20 bg-[#F9F7F1] border-t border-[#EAE5DA] px-4 py-3 flex items-center gap-2.5"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Message"
            aria-label="Message"
            maxLength={2000}
            className="flex-1 min-h-[46px] rounded-full bg-white border border-[#DFDBD0] px-5 text-sm text-[#17211E] placeholder:text-[#7B8580] focus:outline-none focus:border-[#115E59]"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            aria-label="Send message"
            className="w-11 h-11 rounded-full hey-gradient text-white flex items-center justify-center shadow-xs disabled:opacity-50 transition-opacity shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      )}
    </div>
  );
};

interface ActiveCallModalProps {
  call: {
    callType: 'voice' | 'video';
    peerName: string;
    peerVip: boolean;
  };
  onEndCall: (durationSeconds: number) => void;
}

export const ActiveCallModal: React.FC<ActiveCallModalProps> = ({ call, onEndCall }) => {
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(call.callType === 'voice');
  const [speakerOn, setSpeakerOn] = useState(true);

  useEffect(() => {
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secs = String(seconds % 60).padStart(2, '0');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${call.callType === 'video' ? 'Video' : 'Voice'} call with ${call.peerName}`}
      className="fixed inset-0 z-50 bg-[#0D3833] text-white flex flex-col items-center justify-between py-12 px-6"
    >
      <div className="text-center">
        <p className="text-xs font-medium text-white/75">
          {call.callType === 'video' ? 'Hey Yoo Video Call' : 'Hey Yoo Voice Call'}
        </p>
        <h2 className="mt-2 font-display text-3xl font-bold inline-flex items-center gap-2 justify-center">
          <span>{call.peerName}</span>
          {call.peerVip && <GoldVerifiedTick className="w-5 h-5" />}
        </h2>
        <p className="mt-2 font-mono tabular-nums text-sm text-emerald-200">
          {seconds < 2 ? 'Connecting...' : `${mins}:${secs}`}
        </p>
      </div>

      <div className="w-36 h-36 rounded-full hey-banner-gradient flex items-center justify-center shadow-lg border-4 border-white/15">
        <span className="font-display text-5xl font-extrabold text-white">
          {call.peerName.charAt(0).toUpperCase()}
        </span>
      </div>

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
          className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${
            muted ? 'bg-white text-[#17211E]' : 'bg-white/15 text-white hover:bg-white/25'
          }`}
        >
          {muted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
        </button>

        {call.callType === 'video' && (
          <button
            type="button"
            onClick={() => setCameraOff((c) => !c)}
            aria-label={cameraOff ? 'Turn camera on' : 'Turn camera off'}
            className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${
              cameraOff ? 'bg-white text-[#17211E]' : 'bg-white/15 text-white hover:bg-white/25'
            }`}
          >
            {cameraOff ? <VideoOff className="w-6 h-6" /> : <Video className="w-6 h-6" />}
          </button>
        )}

        <button
          type="button"
          onClick={() => setSpeakerOn((s) => !s)}
          aria-label={speakerOn ? 'Turn speaker off' : 'Turn speaker on'}
          className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${
            speakerOn ? 'bg-white/25 text-white' : 'bg-white/10 text-white/70'
          }`}
        >
          <Volume2 className="w-6 h-6" />
        </button>

        <button
          type="button"
          onClick={() => onEndCall(seconds)}
          aria-label="End call"
          className="w-16 h-14 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white flex items-center justify-center shadow-md transition-colors"
        >
          <PhoneOff className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
};
