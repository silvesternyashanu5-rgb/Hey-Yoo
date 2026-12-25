import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { MasterChatEntry, UserProfile } from '../types/heyYoo';
import { isMasterEmail, parseMasterVerifyCommand } from '../utils/masterRules';
import { GoldVerifiedTick } from './HeyYooLogo';

interface MasterConsoleViewProps {
  currentUser: UserProfile;
  allUsers: UserProfile[];
  masterNotes: MasterChatEntry[];
  onBack: () => void;
  onToggleVip: (targetUser: UserProfile, makeVip: boolean) => Promise<void>;
  onSendMasterNote: (text: string) => Promise<void>;
  onDeleteMasterNote: (noteId: string) => Promise<void>;
}

export const MasterConsoleView: React.FC<MasterConsoleViewProps> = ({
  currentUser,
  allUsers,
  masterNotes,
  onBack,
  onToggleVip,
  onSendMasterNote,
  onDeleteMasterNote,
}) => {
  const [activeMobilePane, setActiveMobilePane] = useState<'chat' | 'verify'>('chat');
  const [noteInput, setNoteInput] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const isAuthorizedMaster = isMasterEmail(currentUser.email, true);

  // Exclude Master accounts from the VIP verification roster so privacy stays absolute
  const verifiableUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (isMasterEmail(u.email, true) || u.isMaster) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });
  }, [allUsers, userSearch]);

  if (!isAuthorizedMaster) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-6 text-center">
        <Lock className="w-10 h-10 text-[#B45309] mb-3" />
        <h2 className="font-display text-2xl font-bold text-[#17211E]">
          Master Access Restricted
        </h2>
        <p className="mt-2 text-sm text-[#5A6560] max-w-sm">
          This private workspace is reserved exclusively for authorized Master accounts.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-5 min-h-[44px] rounded-full hey-gradient text-white font-semibold text-sm px-6"
        >
          Back to Chats
        </button>
      </div>
    );
  }

  const handleToggle = async (target: UserProfile, makeVip: boolean) => {
    setBusyUid(target.uid);
    setStatusFeedback(null);
    try {
      await onToggleVip(target, makeVip);
      setStatusFeedback(
        makeVip
          ? `${target.displayName} is now Verified VIP with a gold tick.`
          : `Removed VIP verification from ${target.displayName}.`,
      );
    } finally {
      setBusyUid(null);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteInput.trim();
    if (!trimmed) return;
    setNoteInput('');
    setStatusFeedback(null);

    const cmd = parseMasterVerifyCommand(trimmed);
    if (cmd) {
      const q = cmd.targetQuery.toLowerCase();
      const match = verifiableUsers.find(
        (u) =>
          u.username.toLowerCase() === q ||
          u.displayName.toLowerCase() === q ||
          u.email.toLowerCase() === q ||
          u.displayName.toLowerCase().includes(q),
      );
      if (match) {
        await handleToggle(match, cmd.action === 'grant');
        return;
      } else {
        setStatusFeedback(`No non-Master user matched "${cmd.targetQuery}".`);
        return;
      }
    }

    await onSendMasterNote(trimmed);
  };

  return (
    <div className="flex flex-col h-full bg-[#F9F7F1]">
      <header className="px-4 sm:px-6 pt-4 pb-3 border-b border-[#EAE5DA] flex items-center justify-between gap-3 bg-[#F9F7F1]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back from Master Console"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#17211E] hover:bg-[#EFECE3]"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="w-11 h-11 rounded-full bg-[#FEF3C7] border border-[#F59E0B]/40 text-[#92400E] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-xl font-extrabold text-[#17211E] truncate">
              Master Personal Chat & VIP
            </h1>
            <p className="text-xs text-[#5A6560] truncate">
              Maximum privacy active · Excluded from public search
            </p>
          </div>
        </div>

        {/* Mobile pane switcher */}
        <div className="flex lg:hidden items-center gap-1 p-1 bg-[#EFECE3] rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setActiveMobilePane('chat')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              activeMobilePane === 'chat'
                ? 'bg-white text-[#17211E] shadow-xs'
                : 'text-[#5A6560]'
            }`}
          >
            Personal Chat
          </button>
          <button
            type="button"
            onClick={() => setActiveMobilePane('verify')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              activeMobilePane === 'verify'
                ? 'bg-white text-[#17211E] shadow-xs'
                : 'text-[#5A6560]'
            }`}
          >
            Verify VIP ({verifiableUsers.length})
          </button>
        </div>
      </header>

      {statusFeedback && (
        <div className="mx-4 sm:mx-6 mt-3 rounded-2xl bg-[#FEF3C7] border border-[#F59E0B]/30 px-4 py-2.5 text-xs font-medium text-[#92400E] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusFeedback}</span>
        </div>
      )}

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
        {/* Pane 1: Master Personal Chat */}
        <section
          className={`lg:col-span-7 flex flex-col min-h-0 border-r border-[#EAE5DA] ${
            activeMobilePane === 'chat' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="px-5 py-3 bg-white/60 border-b border-[#EAE5DA] flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-[#17211E]">Master Personal Chat</p>
              <p className="text-xs text-[#5A6560]">
                Private notes, Master-to-Master sync, or type <span className="font-mono">/verify @username</span>
              </p>
            </div>
            <Lock className="w-4 h-4 text-[#92400E]" />
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
            {masterNotes.length === 0 ? (
              <div className="text-center py-16 px-4">
                <p className="text-sm text-[#5A6560]">
                  Your Master Personal Chat is private to the two Master accounts. Send a personal note or type{' '}
                  <span className="font-mono text-[#17211E]">/verify name</span> to grant VIP status.
                </p>
              </div>
            ) : (
              masterNotes.map((entry) => {
                const isAudit = entry.type === 'vip_grant' || entry.type === 'vip_revoke';
                return (
                  <div
                    key={entry.id}
                    className={`rounded-2xl p-4 border ${
                      isAudit
                        ? 'bg-[#FFFBEB] border-[#F59E0B]/35'
                        : 'bg-white border-[#E5E0D5]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-semibold text-[#115E59] inline-flex items-center gap-1.5">
                        {entry.senderName}
                        {entry.type === 'vip_grant' && <GoldVerifiedTick className="w-3.5 h-3.5" />}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-[#6B7671] tabular-nums">
                          {new Date(entry.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteMasterNote(entry.id)}
                          aria-label="Delete personal note"
                          className="p-1 text-[#6B7671] hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-sm text-[#17211E] whitespace-pre-wrap">{entry.text}</p>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSend}
            className="p-4 bg-[#F9F7F1] border-t border-[#EAE5DA] flex items-center gap-2.5"
          >
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Write a Master note or /verify username..."
              aria-label="Master personal chat message"
              className="flex-1 min-h-[46px] rounded-full bg-white border border-[#DED8CB] px-4 text-sm text-[#17211E] focus:outline-none focus:border-[#115E59]"
            />
            <button
              type="submit"
              disabled={!noteInput.trim()}
              aria-label="Send Master note"
              className="w-11 h-11 rounded-full hey-gradient text-white flex items-center justify-center disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>

        {/* Pane 2: VIP Verification Directory */}
        <section
          className={`lg:col-span-5 flex flex-col min-h-0 bg-white/50 ${
            activeMobilePane === 'verify' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="p-4 border-b border-[#EAE5DA]">
            <p className="text-sm font-bold text-[#17211E] mb-2">
              Verify Users (VIP Gold Tick)
            </p>
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B7671] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by name or email..."
                aria-label="Search users to verify as VIP"
                className="w-full min-h-[44px] rounded-full bg-white border border-[#DED8CB] pl-10 pr-4 text-sm text-[#17211E] focus:outline-none focus:border-[#115E59]"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {verifiableUsers.length === 0 ? (
              <p className="text-sm text-[#5A6560] text-center py-12">
                No registered users found yet.
              </p>
            ) : (
              verifiableUsers.map((user) => (
                <div
                  key={user.uid}
                  className="rounded-2xl bg-white border border-[#E5E0D5] p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-[#17211E] truncate flex items-center gap-1.5">
                      <span className="truncate">{user.displayName}</span>
                      {user.isVip && <GoldVerifiedTick className="w-4 h-4" />}
                    </p>
                    <p className="text-xs text-[#5A6560] truncate">
                      {user.username ? `@${user.username} · ` : ''}
                      {user.email}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={busyUid === user.uid}
                    onClick={() => handleToggle(user, !user.isVip)}
                    className={`min-h-[40px] rounded-full px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                      user.isVip
                        ? 'bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]/40 hover:bg-[#FDE68A]'
                        : 'bg-[#115E59] text-white hover:bg-[#0D4D49]'
                    }`}
                  >
                    {user.isVip ? (
                      <>
                        <UserX className="w-3.5 h-3.5" />
                        Remove VIP
                      </>
                    ) : (
                      <>
                        <UserCheck className="w-3.5 h-3.5" />
                        Verify VIP
                      </>
                    )}
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
