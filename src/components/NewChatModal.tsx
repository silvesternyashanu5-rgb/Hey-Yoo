import React, { useMemo, useState } from 'react';
import { DoorClosed, LogIn, MessageSquarePlus, Search, UserPlus, X } from 'lucide-react';
import { ChatThread, DirectoryPerson, UserInvite } from '../types/heyYoo';
import { filterInvitedDiscoverableUsers } from '../utils/masterRules';
import { GoldVerifiedTick } from './HeyYooLogo';

interface NewChatModalProps {
  people: DirectoryPerson[];
  invites: UserInvite[];
  currentUid: string;
  isSignedIn: boolean;
  roomLimitReached: boolean;
  activeRoomThread: ChatThread | null;
  onClose: () => void;
  onOpenInvite: () => void;
  onOpenOwnedRoom: (customTitle?: string) => Promise<void>;
  onEndActiveRoom: (chatId: string) => Promise<void>;
  onGoToActiveRoom: (chatId: string) => void;
  onSignInGoogle: () => void;
  onSelectPerson: (person: DirectoryPerson) => void;
}

export const NewChatModal: React.FC<NewChatModalProps> = ({
  people,
  invites,
  currentUid,
  isSignedIn,
  roomLimitReached,
  activeRoomThread,
  onClose,
  onOpenInvite,
  onOpenOwnedRoom,
  onEndActiveRoom,
  onGoToActiveRoom,
  onSignInGoogle,
  onSelectPerson,
}) => {
  const [query, setQuery] = useState('');
  const [roomName, setRoomName] = useState('My Chat Room');
  const [busy, setBusy] = useState(false);

  const invitedHashesOrUids = useMemo(() => {
    const set = new Set<string>();
    for (const inv of invites) {
      if (inv.contactHash) set.add(inv.contactHash);
    }
    return set;
  }, [invites]);

  // Strictly shows ONLY invited non-Master users; returns [] if no one is invited
  const filtered = useMemo(
    () => filterInvitedDiscoverableUsers(people, invitedHashesOrUids, query, currentUid),
    [people, invitedHashesOrUids, query, currentUid],
  );

  const handleStartRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || roomLimitReached) return;
    setBusy(true);
    try {
      await onOpenOwnedRoom(roomName.trim() || 'My Chat Room');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="New chat"
      className="fixed inset-0 z-50 bg-[#F9F7F1] lg:bg-black/40 lg:backdrop-blur-xs flex flex-col lg:items-center lg:justify-center"
    >
      <div className="flex-1 lg:flex-initial w-full lg:max-w-lg lg:max-h-[82vh] bg-[#F9F7F1] lg:rounded-3xl lg:border lg:border-[#E5E0D5] lg:shadow-xl flex flex-col overflow-hidden">
        <div className="px-5 pt-5 pb-3 flex items-center justify-between">
          <h2 className="font-display text-2xl font-extrabold text-[#17211E]">
            {isSignedIn ? 'New chat' : 'Open Chat Room'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new chat"
            className="w-11 h-11 rounded-full bg-white border border-[#E5E0D5] flex items-center justify-center text-[#17211E] hover:bg-[#EFECE3]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {roomLimitReached && activeRoomThread ? (
          <div className="p-6 flex-1 overflow-y-auto flex flex-col justify-center text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-[#FEF3C7] text-[#92400E] flex items-center justify-center mb-4">
              <DoorClosed className="w-5 h-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-[#17211E]">
              One active chat room at a time
            </h3>
            <p className="text-sm text-[#5A6560] mt-2 max-w-sm mx-auto leading-relaxed">
              Your Open Chat room belongs to you as a saved account and supports 1 active room at a time. End your current room before opening another, or sign in with Google to use multiple chats.
            </p>

            <div className="mt-6 space-y-2.5 max-w-xs mx-auto w-full">
              <button
                type="button"
                onClick={() => {
                  onGoToActiveRoom(activeRoomThread.chatId);
                  onClose();
                }}
                className="w-full min-h-[46px] rounded-full hey-gradient text-white font-semibold text-sm px-5"
              >
                Open current room
              </button>

              <button
                type="button"
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onEndActiveRoom(activeRoomThread.chatId);
                  } finally {
                    setBusy(false);
                  }
                }}
                disabled={busy}
                className="w-full min-h-[46px] rounded-full bg-white border border-[#DED8CB] text-[#B91C1C] font-semibold text-sm px-5 hover:bg-red-50 disabled:opacity-60"
              >
                {busy ? 'Ending room...' : 'End current chat room'}
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSignInGoogle();
                }}
                className="w-full min-h-[46px] rounded-full bg-white border border-[#DED8CB] text-[#115E59] font-semibold text-sm px-5 hover:bg-[#EFECE3] inline-flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                Sign in with Google
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Personal Saved Chat Room Creator */}
            <form onSubmit={handleStartRoom} className="px-5 pb-4 border-b border-[#EAE5DA]">
              <p className="text-xs font-semibold text-[#5A6560] mb-2">
                {isSignedIn
                  ? 'Open a personal saved Chat Room'
                  : 'Create your 1 owned Chat Room (saved offline as your account)'}
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  maxLength={80}
                  placeholder="Room name"
                  aria-label="Chat room name"
                  className="flex-1 min-h-[46px] rounded-full bg-white border border-[#DED8CB] px-4 text-sm text-[#17211E] focus:outline-none focus:border-[#115E59]"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[46px] rounded-full bg-[#115E59] text-white font-semibold text-sm px-5 inline-flex items-center gap-1.5 hover:bg-[#0D4D49] shrink-0 disabled:opacity-50"
                >
                  <MessageSquarePlus className="w-4 h-4" />
                  {busy ? 'Opening...' : 'Open room'}
                </button>
              </div>
            </form>

            {isSignedIn && (
              <>
                <div className="px-5 pt-4 pb-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#6B7671] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search invited people"
                      aria-label="Search people"
                      className="w-full min-h-[48px] rounded-full bg-white border border-[#115E59]/40 pl-11 pr-4 text-sm text-[#17211E] placeholder:text-[#7B8580] focus:outline-none focus:border-[#115E59]"
                    />
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto px-3 pb-6">
                  {filtered.length === 0 ? (
                    <div className="text-center py-10 px-6">
                      <p className="text-sm font-medium text-[#17211E]">
                        {invites.length === 0
                          ? 'No one in your search yet.'
                          : 'No matching invited contacts found.'}
                      </p>
                      <p className="text-xs text-[#5A6560] mt-1.5 max-w-xs mx-auto leading-relaxed">
                        {invites.length === 0
                          ? 'Only people you invite appear here once they join Hey Yoo.'
                          : 'Invited contacts appear here as soon as they join Hey Yoo with that email or phone number.'}
                      </p>
                      <button
                        type="button"
                        onClick={onOpenInvite}
                        className="mt-5 min-h-[44px] inline-flex items-center gap-2 rounded-full hey-gradient hey-gradient-hover text-white font-semibold text-sm px-6 py-2.5 shadow-xs"
                      >
                        <UserPlus className="w-4 h-4" />
                        Invite someone
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {filtered.map((person) => {
                        const initials = person.displayName
                          .split(' ')
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((p) => p[0]?.toUpperCase())
                          .join('');

                        return (
                          <button
                            key={person.uid}
                            type="button"
                            onClick={() => onSelectPerson(person)}
                            className="w-full flex items-center gap-3.5 px-3.5 py-3 rounded-2xl hover:bg-white transition-colors text-left min-h-[64px]"
                          >
                            {person.photoUrl ? (
                              <img
                                src={person.photoUrl}
                                alt={person.displayName}
                                referrerPolicy="no-referrer"
                                className="w-11 h-11 rounded-full object-cover shrink-0 border border-[#E5E0D5]"
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-full bg-[#EFECE3] text-[#17211E] font-semibold text-sm flex items-center justify-center shrink-0">
                                {initials || '?'}
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-[#17211E] text-[15px] truncate flex items-center gap-1.5">
                                <span className="truncate">{person.displayName}</span>
                                {person.isVip && <GoldVerifiedTick className="w-4 h-4" />}
                              </p>
                              {(person.username || person.about) && (
                                <p className="text-xs text-[#5A6560] truncate mt-0.5">
                                  {person.username ? `@${person.username}` : person.about}
                                </p>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};
