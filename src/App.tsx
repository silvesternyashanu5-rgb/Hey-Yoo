import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Clock,
  Download,
  Home,
  Maximize2,
  Megaphone,
  Minimize2,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  WifiOff,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { useFullscreen } from './hooks/useFullscreen';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  ActiveOverlay,
  AppTab,
  CallRecord,
  ChatMessage,
  ChatThread,
  DirectoryPerson,
  LocalSavedProfile,
  MasterChatEntry,
  UserInvite,
  UserProfile,
} from './types/heyYoo';
import {
  buildDirectChatId,
  buildOwnedRoomId,
  canOpenAdditionalChat,
  createRoomCode,
  getActiveChatCount,
  hashContactIdentifier,
  isMasterEmail,
  normalizeEmailForHash,
  normalizePhoneForHash,
  parseInviteCodeFromQr,
  sanitizeProfileInput,
} from './utils/masterRules';
import {
  getActiveLocalProfileId,
  isLocalDataImageUrl,
  loadLocalAvatarDataUrl,
  loadSavedLocalProfiles,
  removeLocalProfileById,
  sanitizeLocalPhotoValue,
  saveLocalAvatarDataUrl,
  setActiveLocalProfileId,
  upsertLocalProfile,
} from './utils/localProfileStore';
import { AdsView } from './components/AdsView';
import { ActiveCallModal, ChatListPanel, ChatThreadPanel } from './components/ChatViews';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HeyYooWordmark } from './components/HeyYooLogo';
import { HistoryView } from './components/HistoryView';
import { InstallAppGuideModal } from './components/InstallAppGuideModal';
import { InviteView, QrAcceptResult } from './components/InviteView';
import { JaisView } from './components/JaisView';
import { MasterConsoleView } from './components/MasterConsoleView';
import { NewChatModal } from './components/NewChatModal';
import { ProfileView } from './components/ProfileView';
import { WelcomeScreen } from './components/WelcomeScreen';

const ROOM_STORAGE_KEY = 'heyyoo_room_account_v3';
const LEGACY_GUEST_KEY = 'heyyoo_guest_state_v2';

interface RoomAccountState {
  enteredApp: boolean;
  roomCode: string;
  selectedChatId: string | null;
  claimedByUid?: string;
  profile: UserProfile;
  invites: UserInvite[];
  threads: ChatThread[];
  messagesByChat: Record<string, ChatMessage[]>;
  calls: CallRecord[];
}

function getDefaultRoomState(): RoomAccountState {
  const roomUid = `room_${Math.random().toString(36).slice(2, 10)}`;
  const roomCode = createRoomCode();
  return {
    enteredApp: false,
    roomCode,
    selectedChatId: null,
    profile: {
      uid: roomUid,
      email: '',
      displayName: 'You',
      username: '',
      photoUrl: '',
      about: 'Using Hey Yoo Room Account',
      phoneNumber: '',
      phoneVerified: false,
      isVip: false,
      isMaster: false,
      isRoomAccount: true,
      roomCode,
    },
    invites: [],
    threads: [],
    messagesByChat: {},
    calls: [],
  };
}

function loadRoomAccountState(): RoomAccountState {
  const fallback = getDefaultRoomState();
  try {
    const raw =
      localStorage.getItem(ROOM_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_GUEST_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<RoomAccountState>;
    const roomCode = parsed.roomCode || parsed.profile?.roomCode || fallback.roomCode;
    const uid =
      parsed.profile?.uid && parsed.profile.uid !== 'guest_local'
        ? parsed.profile.uid
        : fallback.profile.uid;
    return {
      ...fallback,
      ...parsed,
      roomCode,
      profile: {
        ...fallback.profile,
        ...(parsed.profile || {}),
        uid,
        isRoomAccount: true,
        roomCode,
      },
      invites: Array.isArray(parsed.invites) ? parsed.invites : [],
      threads: Array.isArray(parsed.threads)
        ? parsed.threads.map((t) => ({
            ...t,
            isRoomThread: t.isRoomThread ?? true,
            ownerUid: t.ownerUid || uid,
            roomCode: t.roomCode || roomCode,
            roomStatus: t.roomStatus === 'ended' ? 'ended' : 'active',
          }))
        : [],
      messagesByChat: parsed.messagesByChat || {},
      calls: Array.isArray(parsed.calls) ? parsed.calls : [],
    };
  } catch {
    return fallback;
  }
}

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

function HeyYooApp() {
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { isFullscreen, fullscreenNotice, clearNotice, toggleFullscreen } = useFullscreen();
  const [showSidebarInstallGuide, setShowSidebarInstallGuide] = useState(false);

  // Persistent Open Chat Room Account state (works 100% offline)
  const [roomState, setRoomState] = useState<RoomAccountState>(loadRoomAccountState);
  const [offlinePersisted, setOfflinePersisted] = useState(false);

  const [enteredApp, setEnteredApp] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1' || Boolean(params.get('invitedBy'))) {
        return true;
      }
    }
    return roomState.enteredApp;
  });

  const [pendingInviterUid, setPendingInviterUid] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get('invitedBy');
      return raw && /^[a-zA-Z0-9_-]{1,128}$/.test(raw) ? raw : null;
    }
    return null;
  });

  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    if (typeof window !== 'undefined') {
      const tab = new URLSearchParams(window.location.search).get('tab');
      if (tab === 'ads' || tab === 'history' || tab === 'profile' || tab === 'home') {
        return tab;
      }
    }
    return 'home';
  });

  const [overlay, setOverlay] = useState<ActiveOverlay>(() => {
    if (typeof window !== 'undefined') {
      const ov = new URLSearchParams(window.location.search).get('overlay');
      if (ov === 'jais' || ov === 'invite') {
        return ov;
      }
    }
    return null;
  });

  // Firebase Auth state
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Live Firestore states
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [userInvites, setUserInvites] = useState<UserInvite[]>([]);
  const [directoryPeople, setDirectoryPeople] = useState<DirectoryPerson[]>([]);
  const [directThreads, setDirectThreads] = useState<ChatThread[]>([]);
  const [ownedRooms, setOwnedRooms] = useState<ChatThread[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(
    () => roomState.selectedChatId,
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [calls, setCalls] = useState<CallRecord[]>([]);

  // Master-only states
  const [allUsersForMaster, setAllUsersForMaster] = useState<UserProfile[]>([]);
  const [masterNotes, setMasterNotes] = useState<MasterChatEntry[]>([]);

  // LocalStorage saved profiles + local device avatar state
  const [localProfiles, setLocalProfiles] = useState<LocalSavedProfile[]>(
    () => loadSavedLocalProfiles(),
  );
  const [activeLocalProfileId, setActiveLocalProfileIdState] = useState<string | null>(
    () => getActiveLocalProfileId(),
  );
  const [localAvatarRevision, setLocalAvatarRevision] = useState(0);

  // Active call modal state
  const [activeCall, setActiveCall] = useState<{
    callType: 'voice' | 'video';
    peerId: string;
    peerName: string;
    peerVip: boolean;
  } | null>(null);

  const migrationRanRef = useRef<string | null>(null);

  const isMaster = Boolean(
    authUser && isMasterEmail(authUser.email, authUser.emailVerified),
  );

  // Request durable browser storage for true offline persistence (PWABuilder / Android / iOS)
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      navigator.storage
        .persist()
        .then((granted) => setOfflinePersisted(granted))
        .catch(() => {});
    }
  }, []);

  // Sync enteredApp & selectedChatId into persistent Room Account storage
  useEffect(() => {
    setRoomState((prev) => {
      if (prev.enteredApp === enteredApp && prev.selectedChatId === selectedChatId) {
        return prev;
      }
      return {
        ...prev,
        enteredApp,
        selectedChatId,
      };
    });
  }, [enteredApp, selectedChatId]);

  useEffect(() => {
    try {
      localStorage.setItem(ROOM_STORAGE_KEY, JSON.stringify(roomState));
    } catch {
      // Ignore quota errors
    }
  }, [roomState]);

  // Auth listener & user document bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthReady(true);

      if (!user) {
        setUserProfile(null);
        setUserInvites([]);
        setDirectoryPeople([]);
        setDirectThreads([]);
        setOwnedRooms([]);
        setChatMessages([]);
        setCalls([]);
        setAllUsersForMaster([]);
        setMasterNotes([]);
        return;
      }

      setEnteredApp(true);
      const userIsMaster = isMasterEmail(user.email, user.emailVerified);
      const userDocRef = doc(db, 'users', user.uid);

      try {
        const snap = await getDoc(userDocRef);
        if (!snap.exists()) {
          const initialName =
            user.displayName?.trim() ||
            (roomState.profile.displayName !== 'You' ? roomState.profile.displayName : '') ||
            'Hey Yoo User';
          const baseUsername = (
            roomState.profile.username ||
            user.email?.split('@')[0] ||
            'user'
          )
            .toLowerCase()
            .replace(/[^a-z0-9_]/g, '')
            .slice(0, 32);

          await setDoc(userDocRef, {
            uid: user.uid,
            email: user.email || '',
            displayName: initialName.slice(0, 80),
            username: baseUsername,
            photoUrl: (user.photoURL || '').slice(0, 500),
            about: roomState.profile.about || 'Available on Hey Yoo',
            phoneNumber: roomState.profile.phoneNumber || '',
            phoneVerified: false,
            isVip: false,
            isMaster: userIsMaster,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          // Maximum privacy: NEVER write Master accounts to /directory
          if (!userIsMaster) {
            const emailHash = user.email
              ? await hashContactIdentifier(normalizeEmailForHash(user.email))
              : '';
            await setDoc(doc(db, 'directory', user.uid), {
              uid: user.uid,
              displayName: initialName.slice(0, 80),
              username: baseUsername,
              photoUrl: (user.photoURL || '').slice(0, 500),
              about: roomState.profile.about || 'Available on Hey Yoo',
              emailHash,
              phoneHash: '',
              isVip: false,
              isDiscoverable: true,
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch (err) {
        if (navigator.onLine) {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
        }
      }
    });

    return unsub;
  }, []);

  // Claim local Open Chat rooms & invites into the signed-in Google account so the room belongs to them
  useEffect(() => {
    if (!authReady || !authUser) return;
    if (roomState.claimedByUid === authUser.uid) return;
    if (migrationRanRef.current === authUser.uid) return;
    if (roomState.threads.length === 0 && roomState.invites.length === 0) {
      return;
    }

    migrationRanRef.current = authUser.uid;
    const claimRoomAccountData = async () => {
      try {
        for (const inv of roomState.invites) {
          if (!inv.contactHash) continue;
          const invId = `inv_${inv.contactHash.slice(0, 32)}`;
          await setDoc(doc(db, 'users', authUser.uid, 'invites', invId), {
            ownerId: authUser.uid,
            channel: inv.channel,
            recipient: inv.recipient.slice(0, 200),
            contactHash: inv.contactHash,
            createdAt: serverTimestamp(),
          });
        }

        for (const room of roomState.threads) {
          const validRoomId = room.chatId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
          const roomRef = doc(db, 'users', authUser.uid, 'rooms', validRoomId);
          const msgs = roomState.messagesByChat[room.chatId] || [];

          await setDoc(roomRef, {
            roomId: validRoomId,
            ownerId: authUser.uid,
            roomCode: (room.roomCode || roomState.roomCode).slice(0, 32),
            title: (room.roomTitle || 'My Chat Room').slice(0, 80),
            status: 'active',
            lastMessage: (room.lastMessage || '').slice(0, 1000),
            endedAt: room.endedAt || '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          for (const msg of msgs.slice(-50)) {
            await addDoc(collection(db, 'users', authUser.uid, 'rooms', validRoomId, 'messages'), {
              senderId: authUser.uid,
              senderName: (authUser.displayName || msg.senderName || 'You').slice(0, 80),
              text: msg.text.slice(0, 2000),
              reaction: (msg.reaction || '').slice(0, 16),
              createdAt: serverTimestamp(),
            });
          }

          if (room.roomStatus === 'ended') {
            await updateDoc(roomRef, {
              status: 'ended',
              endedAt: room.endedAt || new Date().toISOString(),
              updatedAt: serverTimestamp(),
            });
          }
        }

        setRoomState((prev) => ({
          ...prev,
          claimedByUid: authUser.uid,
        }));
      } catch {
        migrationRanRef.current = null;
      }
    };

    claimRoomAccountData();
  }, [authReady, authUser, roomState]);

  // Accept incoming ?invitedBy=<uid> link once signed in
  useEffect(() => {
    if (!authReady || !authUser || !pendingInviterUid || pendingInviterUid === authUser.uid) {
      return;
    }

    const recordLinkInvite = async () => {
      try {
        const inviterDirSnap = await getDoc(doc(db, 'directory', pendingInviterUid));
        if (!inviterDirSnap.exists()) {
          setPendingInviterUid(null);
          return;
        }
        const inviterData = inviterDirSnap.data();
        await setDoc(doc(db, 'users', authUser.uid, 'invites', `link_${pendingInviterUid}`), {
          ownerId: authUser.uid,
          channel: 'link',
          recipient: String(inviterData.displayName || 'Invited friend').slice(0, 200),
          contactHash: pendingInviterUid,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Ignore if inviter is private
      } finally {
        setPendingInviterUid(null);
      }
    };

    recordLinkInvite();
  }, [authReady, authUser, pendingInviterUid]);

  // Subscribe to current user's profile
  useEffect(() => {
    if (!authReady || !authUser) return;
    const unsub = onSnapshot(
      doc(db, 'users', authUser.uid),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        setUserProfile({
          uid: d.uid,
          email: d.email || '',
          displayName: d.displayName || 'You',
          username: d.username || '',
          photoUrl: d.photoUrl || '',
          about: d.about || '',
          phoneNumber: d.phoneNumber || '',
          phoneVerified: Boolean(d.phoneVerified),
          isVip: Boolean(d.isVip),
          isMaster: Boolean(d.isMaster),
          createdAt: toIso(d.createdAt),
          updatedAt: toIso(d.updatedAt),
        });
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${authUser.uid}`),
    );
    return unsub;
  }, [authReady, authUser]);

  // Subscribe to user's private invited contacts
  useEffect(() => {
    if (!authReady || !authUser) return;
    const q = query(
      collection(db, 'users', authUser.uid, 'invites'),
      where('ownerId', '==', authUser.uid),
      limit(100),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: UserInvite[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              ownerId: d.ownerId,
              channel: (d.channel === 'phone' || d.channel === 'link' ? d.channel : 'email') as 'email' | 'phone' | 'link',
              recipient: d.recipient || '',
              contactHash: d.contactHash || '',
              createdAt: toIso(d.createdAt),
            };
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setUserInvites(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${authUser.uid}/invites`),
    );
    return unsub;
  }, [authReady, authUser]);

  // Subscribe to user's owned Chat Rooms (/users/{uid}/rooms)
  useEffect(() => {
    if (!authReady || !authUser) return;
    const q = query(
      collection(db, 'users', authUser.uid, 'rooms'),
      where('ownerId', '==', authUser.uid),
      limit(50),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ChatThread[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            chatId: d.roomId || docSnap.id,
            participantIds: [authUser.uid],
            participantNames: { [authUser.uid]: d.title || 'My Chat Room' },
            participantVips: { [authUser.uid]: false },
            lastMessage: d.lastMessage || '',
            lastMessageAt: toIso(d.updatedAt || d.createdAt),
            createdAt: toIso(d.createdAt),
            updatedAt: toIso(d.updatedAt),
            isRoomThread: true,
            ownerUid: d.ownerId || authUser.uid,
            roomCode: d.roomCode || '',
            roomTitle: d.title || 'My Chat Room',
            roomStatus: d.status === 'ended' ? 'ended' : 'active',
            endedAt: d.endedAt || undefined,
          };
        });
        setOwnedRooms(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${authUser.uid}/rooms`),
    );
    return unsub;
  }, [authReady, authUser]);

  // Subscribe to discoverable directory ONLY if the user has sent invitations
  useEffect(() => {
    if (!authReady || !authUser) return;
    if (userInvites.length === 0) {
      setDirectoryPeople([]);
      return;
    }

    const q = query(
      collection(db, 'directory'),
      where('isDiscoverable', '==', true),
      limit(100),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: DirectoryPerson[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            uid: d.uid,
            displayName: d.displayName || 'User',
            username: d.username || '',
            photoUrl: d.photoUrl || '',
            about: d.about || '',
            emailHash: d.emailHash || '',
            phoneHash: d.phoneHash || '',
            isVip: Boolean(d.isVip),
            isDiscoverable: Boolean(d.isDiscoverable),
            updatedAt: toIso(d.updatedAt),
          };
        });
        setDirectoryPeople(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'directory'),
    );
    return unsub;
  }, [authReady, authUser, userInvites.length]);

  // Subscribe to user's direct 1-on-1 chat threads
  useEffect(() => {
    if (!authReady || !authUser) return;
    const q = query(
      collection(db, 'chats'),
      where('participantIds', 'array-contains', authUser.uid),
      limit(50),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ChatThread[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            chatId: d.chatId,
            participantIds: Array.isArray(d.participantIds) ? d.participantIds : [],
            participantNames: d.participantNames || {},
            participantVips: d.participantVips || {},
            lastMessage: d.lastMessage || '',
            lastMessageAt: toIso(d.lastMessageAt),
            createdAt: toIso(d.createdAt),
            updatedAt: toIso(d.updatedAt),
            isRoomThread: false,
          };
        });
        setDirectThreads(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chats'),
    );
    return unsub;
  }, [authReady, authUser]);

  const effectiveProfile = useMemo(() => {
    const base = authUser && userProfile ? userProfile : roomState.profile;
    const localAvatar = loadLocalAvatarDataUrl(base.uid);
    if (localAvatar) {
      return { ...base, photoUrl: localAvatar };
    }
    return base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser, userProfile, roomState.profile, localAvatarRevision]);
  const effectiveInvites = authUser ? userInvites : roomState.invites;
  const effectiveCalls = authUser ? calls : roomState.calls;
  const effectivePeople = useMemo(
    () => (authUser ? directoryPeople : []),
    [authUser, directoryPeople],
  );

  const effectiveThreads = useMemo(() => {
    if (!authUser) {
      return [...roomState.threads].sort((a, b) =>
        b.lastMessageAt.localeCompare(a.lastMessageAt),
      );
    }
    return [...ownedRooms, ...directThreads].sort((a, b) =>
      b.lastMessageAt.localeCompare(a.lastMessageAt),
    );
  }, [authUser, roomState.threads, ownedRooms, directThreads]);

  const activeThreads = useMemo(
    () => effectiveThreads.filter((t) => t.roomStatus !== 'ended'),
    [effectiveThreads],
  );

  const endedRoomCount = useMemo(
    () => effectiveThreads.filter((t) => t.roomStatus === 'ended').length,
    [effectiveThreads],
  );

  const selectedThread = useMemo(
    () => effectiveThreads.find((t) => t.chatId === selectedChatId) || null,
    [effectiveThreads, selectedChatId],
  );

  const roomLimitReached = useMemo(
    () => !canOpenAdditionalChat(Boolean(authUser), effectiveThreads),
    [authUser, effectiveThreads],
  );

  const activeRoomThread = activeThreads[0] || null;

  // Update native PWA app badge count when supported
  useEffect(() => {
    const nav = navigator as Navigator & {
      setAppBadge?: (count?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    const count = getActiveChatCount(effectiveThreads);
    if (count > 0 && nav.setAppBadge) {
      nav.setAppBadge(count).catch(() => {});
    } else if (nav.clearAppBadge) {
      nav.clearAppBadge().catch(() => {});
    }
  }, [effectiveThreads]);

  // Subscribe to messages of selected thread or owned room
  useEffect(() => {
    if (!authReady || !authUser || !selectedChatId) {
      setChatMessages([]);
      return;
    }

    const thread = effectiveThreads.find((t) => t.chatId === selectedChatId);
    const messagesPath = thread?.isRoomThread
      ? `users/${authUser.uid}/rooms/${selectedChatId}/messages`
      : `chats/${selectedChatId}/messages`;

    const q = query(
      collection(db, messagesPath),
      orderBy('createdAt', 'asc'),
      limit(150),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const msgs: ChatMessage[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            senderId: d.senderId,
            senderName: d.senderName || 'User',
            text: d.text || '',
            status: d.status || 'sent',
            reaction: d.reaction || undefined,
            createdAt: toIso(d.createdAt),
          };
        });
        setChatMessages(msgs);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, messagesPath),
    );
    return unsub;
  }, [authReady, authUser, selectedChatId, selectedThread?.isRoomThread]);

  // Subscribe to call history
  useEffect(() => {
    if (!authReady || !authUser) return;
    const q = query(
      collection(db, 'calls'),
      where('participantIds', 'array-contains', authUser.uid),
      limit(50),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CallRecord[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              callerId: d.callerId,
              receiverId: d.receiverId,
              participantIds: Array.isArray(d.participantIds) ? d.participantIds : [],
              peerName: d.peerName || 'Contact',
              peerVip: Boolean(d.peerVip),
              callType: (d.callType === 'video' ? 'video' : 'voice') as 'voice' | 'video',
              status: d.status || 'completed',
              durationSeconds: Number(d.durationSeconds || 0),
              createdAt: toIso(d.createdAt),
            };
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setCalls(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'calls'),
    );
    return unsub;
  }, [authReady, authUser]);

  // Master-only subscriptions (/users roster + /master_chats personal chat)
  useEffect(() => {
    if (!authReady || !authUser || !isMaster) {
      setAllUsersForMaster([]);
      setMasterNotes([]);
      return;
    }

    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), limit(150)),
      (snap) => {
        const list: UserProfile[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            uid: d.uid,
            email: d.email || '',
            displayName: d.displayName || 'User',
            username: d.username || '',
            photoUrl: d.photoUrl || '',
            about: d.about || '',
            phoneNumber: d.phoneNumber || '',
            phoneVerified: Boolean(d.phoneVerified),
            isVip: Boolean(d.isVip),
            isMaster: Boolean(d.isMaster),
            createdAt: toIso(d.createdAt),
            updatedAt: toIso(d.updatedAt),
          };
        });
        setAllUsersForMaster(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users'),
    );

    const unsubMasterChat = onSnapshot(
      query(collection(db, 'master_chats'), orderBy('createdAt', 'asc'), limit(200)),
      (snap) => {
        const list: MasterChatEntry[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            senderUid: d.senderUid,
            senderEmail: d.senderEmail || '',
            senderName: d.senderName || 'Master',
            type: d.type || 'note',
            text: d.text || '',
            targetUid: d.targetUid || '',
            targetName: d.targetName || '',
            createdAt: toIso(d.createdAt),
          };
        });
        setMasterNotes(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'master_chats'),
    );

    return () => {
      unsubUsers();
      unsubMasterChat();
    };
  }, [authReady, authUser, isMaster]);

  const selectedMessages = useMemo(() => {
    if (!selectedChatId) return [];
    return authUser
      ? chatMessages
      : roomState.messagesByChat[selectedChatId] || [];
  }, [authUser, chatMessages, roomState.messagesByChat, selectedChatId]);

  const handleOpenOwnedRoom = async (customTitle = 'My Chat Room') => {
    const cleanTitle = customTitle.trim().slice(0, 80) || 'My Chat Room';
    setOverlay(null);
    setActiveTab('home');

    // Strictly enforce single active room limit for Open Chat (Room Account) logins
    if (!canOpenAdditionalChat(Boolean(authUser), effectiveThreads)) {
      if (activeRoomThread) {
        setSelectedChatId(activeRoomThread.chatId);
      }
      setOverlay('new-chat');
      return;
    }

    const roomId = buildOwnedRoomId(effectiveProfile.uid);
    const now = new Date().toISOString();

    if (!authUser) {
      const code = createRoomCode();
      const newRoom: ChatThread = {
        chatId: roomId,
        participantIds: [roomState.profile.uid],
        participantNames: { [roomState.profile.uid]: cleanTitle },
        participantVips: { [roomState.profile.uid]: false },
        lastMessage: '',
        lastMessageAt: now,
        createdAt: now,
        updatedAt: now,
        isRoomThread: true,
        ownerUid: roomState.profile.uid,
        roomCode: code,
        roomTitle: cleanTitle,
        roomStatus: 'active',
      };
      setRoomState((prev) => ({
        ...prev,
        roomCode: code,
        selectedChatId: roomId,
        profile: { ...prev.profile, roomCode: code },
        threads: [newRoom, ...prev.threads],
      }));
      setSelectedChatId(roomId);
      return;
    }

    const roomRef = doc(db, 'users', authUser.uid, 'rooms', roomId);
    const writePromise = setDoc(roomRef, {
      roomId,
      ownerId: authUser.uid,
      roomCode: createRoomCode(),
      title: cleanTitle,
      status: 'active',
      lastMessage: '',
      endedAt: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setSelectedChatId(roomId);
    if (navigator.onLine) {
      try {
        await writePromise;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${authUser.uid}/rooms/${roomId}`);
      }
    }
  };

  const handleEnterOpenChat = () => {
    setEnteredApp(true);
    setActiveTab('home');
    const existingActive = roomState.threads.find((t) => t.roomStatus !== 'ended');
    if (existingActive) {
      setSelectedChatId(existingActive.chatId);
      return;
    }
    if (roomState.threads.length === 0) {
      void handleOpenOwnedRoom('My Chat Room');
    }
  };

  const handleEndChatRoom = async (chatId: string) => {
    const endedAt = new Date().toISOString();
    if (!authUser) {
      setRoomState((prev) => ({
        ...prev,
        threads: prev.threads.map((t) =>
          t.chatId === chatId
            ? { ...t, roomStatus: 'ended', endedAt, updatedAt: endedAt }
            : t,
        ),
      }));
      return;
    }

    const roomRef = doc(db, 'users', authUser.uid, 'rooms', chatId);
    const writePromise = updateDoc(roomRef, {
      status: 'ended',
      endedAt,
      updatedAt: serverTimestamp(),
    });
    if (navigator.onLine) {
      try {
        await writePromise;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${authUser.uid}/rooms/${chatId}`);
      }
    }
  };

  const handleSignInGoogle = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setEnteredApp(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
      setAuthError(msg);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setSelectedChatId(null);
    setOverlay(null);
    setActiveTab('home');
  };

  const handleRecordInvite = async (channel: 'email' | 'phone', recipient: string) => {
    const normalized =
      channel === 'email'
        ? normalizeEmailForHash(recipient)
        : normalizePhoneForHash(recipient);
    if (!normalized) return;

    const contactHash = await hashContactIdentifier(normalized);
    if (!contactHash) return;

    if (!authUser) {
      setRoomState((prev) => {
        if (prev.invites.some((i) => i.contactHash === contactHash)) return prev;
        const entry: UserInvite = {
          id: `inv_${Date.now()}`,
          ownerId: prev.profile.uid,
          channel,
          recipient: recipient.trim().slice(0, 200),
          contactHash,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          invites: [entry, ...prev.invites],
        };
      });
      return;
    }

    const inviteId = `inv_${contactHash.slice(0, 32)}`;
    const writePromise = setDoc(doc(db, 'users', authUser.uid, 'invites', inviteId), {
      ownerId: authUser.uid,
      channel,
      recipient: recipient.trim().slice(0, 200),
      contactHash,
      createdAt: serverTimestamp(),
    });
    if (navigator.onLine) {
      try {
        await writePromise;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${authUser.uid}/invites/${inviteId}`);
      }
    }
  };

  const handleRemoveInvite = async (inviteId: string) => {
    if (!authUser) {
      setRoomState((prev) => ({
        ...prev,
        invites: prev.invites.filter((i) => i.id !== inviteId),
      }));
      return;
    }

    try {
      await deleteDoc(doc(db, 'users', authUser.uid, 'invites', inviteId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${authUser.uid}/invites/${inviteId}`);
    }
  };

  const handleAcceptQrInvite = async (rawPayload: string): Promise<QrAcceptResult> => {
    const parsed = parseInviteCodeFromQr(rawPayload);
    if (!parsed) {
      return {
        ok: false,
        message: 'That QR code or link is not a valid Hey Yoo invite.',
      };
    }

    if (parsed.type === 'app') {
      return {
        ok: true,
        message:
          'That is the general Hey Yoo app QR code. Ask your friend to sign in to share their personal connect QR code.',
      };
    }

    if (parsed.inviterUid === effectiveProfile.uid) {
      return {
        ok: false,
        message: 'That is your own Hey Yoo QR code.',
      };
    }

    if (!authUser) {
      setPendingInviterUid(parsed.inviterUid);
      return {
        ok: true,
        message:
          'QR invite saved! Sign in with Google on Profile to sync and start chatting with your friend.',
      };
    }

    try {
      const inviterDirSnap = await getDoc(doc(db, 'directory', parsed.inviterUid));
      if (!inviterDirSnap.exists()) {
        return {
          ok: false,
          message: 'This account is private or not available for invite search.',
        };
      }

      const d = inviterDirSnap.data();
      const matchedPerson: DirectoryPerson = {
        uid: d.uid,
        displayName: d.displayName || 'Invited friend',
        username: d.username || '',
        photoUrl: d.photoUrl || '',
        about: d.about || '',
        emailHash: d.emailHash || '',
        phoneHash: d.phoneHash || '',
        isVip: Boolean(d.isVip),
        isDiscoverable: Boolean(d.isDiscoverable),
        updatedAt: toIso(d.updatedAt),
      };

      await setDoc(doc(db, 'users', authUser.uid, 'invites', `link_${parsed.inviterUid}`), {
        ownerId: authUser.uid,
        channel: 'link',
        recipient: matchedPerson.displayName.slice(0, 200),
        contactHash: parsed.inviterUid,
        createdAt: serverTimestamp(),
      });

      return {
        ok: true,
        message: `Connected with ${matchedPerson.displayName}! They are now in your chat search.`,
        matchedPerson,
      };
    } catch {
      return {
        ok: false,
        message: 'Could not verify that QR invite while offline. Try again once connected.',
      };
    }
  };

  const handleSelectPersonForChat = async (person: DirectoryPerson) => {
    setOverlay(null);
    setActiveTab('home');
    const chatId = buildDirectChatId(effectiveProfile.uid, person.uid);

    if (!authUser) {
      if (!canOpenAdditionalChat(false, roomState.threads)) {
        setOverlay('new-chat');
        return;
      }
      setRoomState((prev) => {
        const exists = prev.threads.some((t) => t.chatId === chatId);
        if (exists) return prev;
        const now = new Date().toISOString();
        const newThread: ChatThread = {
          chatId,
          participantIds: [prev.profile.uid, person.uid],
          participantNames: {
            [prev.profile.uid]: prev.profile.displayName,
            [person.uid]: person.displayName,
          },
          participantVips: {
            [prev.profile.uid]: prev.profile.isVip,
            [person.uid]: person.isVip,
          },
          lastMessage: '',
          lastMessageAt: now,
          roomStatus: 'active',
        };
        return {
          ...prev,
          threads: [newThread, ...prev.threads],
        };
      });
      setSelectedChatId(chatId);
      return;
    }

    const threadRef = doc(db, 'chats', chatId);
    try {
      const existing = await getDoc(threadRef);
      if (!existing.exists()) {
        const writePromise = setDoc(threadRef, {
          chatId,
          participantIds: [authUser.uid, person.uid],
          participantNames: {
            [authUser.uid]: effectiveProfile.displayName,
            [person.uid]: person.displayName,
          },
          participantVips: {
            [authUser.uid]: effectiveProfile.isVip,
            [person.uid]: person.isVip,
          },
          lastMessage: '',
          lastMessageAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (navigator.onLine) await writePromise;
      }
      setSelectedChatId(chatId);
    } catch (err) {
      if (navigator.onLine) {
        handleFirestoreError(err, OperationType.WRITE, `chats/${chatId}`);
      }
    }
  };

  const handleSendMessage = async (text: string) => {
    if (!selectedChatId) return;
    if (selectedThread?.roomStatus === 'ended') return;

    if (!authUser) {
      const now = new Date().toISOString();
      const msg: ChatMessage = {
        id: `m_${Date.now()}`,
        senderId: roomState.profile.uid,
        senderName: roomState.profile.displayName,
        text,
        status: 'sent',
        createdAt: now,
      };
      setRoomState((prev) => ({
        ...prev,
        messagesByChat: {
          ...prev.messagesByChat,
          [selectedChatId]: [...(prev.messagesByChat[selectedChatId] || []), msg],
        },
        threads: prev.threads
          .map((t) =>
            t.chatId === selectedChatId
              ? { ...t, lastMessage: text, lastMessageAt: now, updatedAt: now }
              : t,
          )
          .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt)),
      }));
      return;
    }

    const isRoom = Boolean(selectedThread?.isRoomThread);
    if (isRoom) {
      const addPromise = addDoc(
        collection(db, 'users', authUser.uid, 'rooms', selectedChatId, 'messages'),
        {
          senderId: authUser.uid,
          senderName: effectiveProfile.displayName,
          text: text.slice(0, 2000),
          reaction: '',
          createdAt: serverTimestamp(),
        },
      );
      const updPromise = updateDoc(doc(db, 'users', authUser.uid, 'rooms', selectedChatId), {
        lastMessage: text.slice(0, 1000),
        updatedAt: serverTimestamp(),
      });
      if (navigator.onLine) {
        try {
          await addPromise;
          await updPromise;
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.CREATE,
            `users/${authUser.uid}/rooms/${selectedChatId}/messages`,
          );
        }
      }
      return;
    }

    const addPromise = addDoc(collection(db, 'chats', selectedChatId, 'messages'), {
      senderId: authUser.uid,
      senderName: effectiveProfile.displayName,
      text: text.slice(0, 2000),
      status: 'sent',
      createdAt: serverTimestamp(),
    });
    const updPromise = updateDoc(doc(db, 'chats', selectedChatId), {
      lastMessage: text.slice(0, 1000),
      lastMessageAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (navigator.onLine) {
      try {
        await addPromise;
        await updPromise;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `chats/${selectedChatId}/messages`);
      }
    }
  };

  const handleReactMessage = (messageId: string, emoji: string) => {
    if (!selectedChatId) return;
    if (!authUser) {
      setRoomState((prev) => ({
        ...prev,
        messagesByChat: {
          ...prev.messagesByChat,
          [selectedChatId]: (prev.messagesByChat[selectedChatId] || []).map((m) =>
            m.id === messageId ? { ...m, reaction: emoji } : m,
          ),
        },
      }));
      return;
    }

    if (selectedThread?.isRoomThread && selectedThread.roomStatus !== 'ended') {
      void updateDoc(
        doc(db, 'users', authUser.uid, 'rooms', selectedChatId, 'messages', messageId),
        { reaction: emoji.slice(0, 16) },
      ).catch(() => {});
    }
  };

  const handleStartCall = (
    callType: 'voice' | 'video',
    peerId: string,
    peerName: string,
    peerVip: boolean,
  ) => {
    setActiveCall({ callType, peerId, peerName, peerVip });
  };

  const handleEndCall = async (durationSeconds: number) => {
    if (!activeCall) return;
    const finished = activeCall;
    setActiveCall(null);

    if (!authUser) {
      const record: CallRecord = {
        id: `call_${Date.now()}`,
        callerId: roomState.profile.uid,
        receiverId: finished.peerId,
        participantIds: [roomState.profile.uid, finished.peerId],
        peerName: finished.peerName,
        peerVip: finished.peerVip,
        callType: finished.callType,
        status: 'completed',
        durationSeconds,
        createdAt: new Date().toISOString(),
      };
      setRoomState((prev) => ({
        ...prev,
        calls: [record, ...prev.calls],
      }));
      return;
    }

    const addPromise = addDoc(collection(db, 'calls'), {
      callerId: authUser.uid,
      receiverId: finished.peerId,
      participantIds: [authUser.uid, finished.peerId],
      peerName: finished.peerName,
      peerVip: finished.peerVip,
      callType: finished.callType,
      status: 'completed',
      durationSeconds,
      createdAt: serverTimestamp(),
    });
    if (navigator.onLine) {
      try {
        await addPromise;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'calls');
      }
    }
  };

  const handleSaveProfile = async (next: {
    displayName: string;
    username: string;
    photoUrl: string;
    about: string;
    phoneNumber: string;
    phoneVerified: boolean;
  }) => {
    const cleanPhoto = sanitizeLocalPhotoValue(next.photoUrl);
    const firestorePhotoUrl = isLocalDataImageUrl(cleanPhoto)
      ? ''
      : sanitizeProfileInput({ ...next, photoUrl: cleanPhoto }).photoUrl;
    const clean = sanitizeProfileInput({ ...next, photoUrl: firestorePhotoUrl });

    const targetUid = authUser ? authUser.uid : roomState.profile.uid;
    saveLocalAvatarDataUrl(targetUid, cleanPhoto);
    setLocalAvatarRevision((r) => r + 1);

    const currentLocalId = getActiveLocalProfileId();
    if (currentLocalId) {
      const { list } = upsertLocalProfile({
        id: currentLocalId,
        displayName: clean.displayName,
        username: clean.username,
        photoUrl: cleanPhoto,
        about: clean.about,
        phoneNumber: clean.phoneNumber,
      });
      setLocalProfiles(list);
    }

    if (!authUser) {
      setRoomState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          ...clean,
          photoUrl: cleanPhoto,
          phoneVerified: false,
        },
      }));
      return;
    }

    const updUser = updateDoc(doc(db, 'users', authUser.uid), {
      ...clean,
      phoneVerified: false,
      updatedAt: serverTimestamp(),
    });
    if (navigator.onLine) {
      try {
        await updUser;
        if (!isMaster) {
          const phoneDigits = normalizePhoneForHash(clean.phoneNumber);
          const phoneHash = phoneDigits
            ? await hashContactIdentifier(phoneDigits)
            : '';
          await updateDoc(doc(db, 'directory', authUser.uid), {
            displayName: clean.displayName,
            username: clean.username,
            photoUrl: clean.photoUrl,
            about: clean.about,
            phoneHash,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${authUser.uid}`);
      }
    }
  };

  const handleAddLocalProfile = async (draft: {
    displayName: string;
    username: string;
    photoUrl: string;
    about: string;
    phoneNumber: string;
  }) => {
    const cleanPhoto = sanitizeLocalPhotoValue(draft.photoUrl);
    const { saved, list } = upsertLocalProfile({
      displayName: draft.displayName,
      username: draft.username,
      photoUrl: cleanPhoto,
      about: draft.about,
      phoneNumber: draft.phoneNumber,
    });
    setLocalProfiles(list);
    setActiveLocalProfileIdState(saved.id);
    await handleSaveProfile({
      displayName: saved.displayName,
      username: saved.username,
      photoUrl: saved.photoUrl,
      about: saved.about,
      phoneNumber: saved.phoneNumber,
      phoneVerified: false,
    });
  };

  const handleSelectLocalProfile = async (saved: LocalSavedProfile) => {
    setActiveLocalProfileId(saved.id);
    setActiveLocalProfileIdState(saved.id);
    await handleSaveProfile({
      displayName: saved.displayName,
      username: saved.username,
      photoUrl: saved.photoUrl,
      about: saved.about,
      phoneNumber: saved.phoneNumber,
      phoneVerified: false,
    });
  };

  const handleDeleteLocalProfile = (profileId: string) => {
    const list = removeLocalProfileById(profileId);
    setLocalProfiles(list);
    setActiveLocalProfileIdState(getActiveLocalProfileId());
  };

  // Master-only: Grant or revoke VIP status (gold verification tick)
  const handleToggleVip = async (targetUser: UserProfile, makeVip: boolean) => {
    if (!authUser || !isMaster) return;
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        isVip: makeVip,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'directory', targetUser.uid), {
        isVip: makeVip,
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'master_chats'), {
        senderUid: authUser.uid,
        senderEmail: authUser.email || '',
        senderName: effectiveProfile.displayName,
        type: makeVip ? 'vip_grant' : 'vip_revoke',
        text: makeVip
          ? `Verified ${targetUser.displayName} as VIP (Gold tick granted).`
          : `Removed VIP verification from ${targetUser.displayName}.`,
        targetUid: targetUser.uid,
        targetName: targetUser.displayName,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
    }
  };

  const handleSendMasterNote = async (text: string) => {
    if (!authUser || !isMaster) return;
    try {
      await addDoc(collection(db, 'master_chats'), {
        senderUid: authUser.uid,
        senderEmail: authUser.email || '',
        senderName: effectiveProfile.displayName,
        type: 'note',
        text: text.slice(0, 2000),
        targetUid: '',
        targetName: '',
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'master_chats');
    }
  };

  const handleDeleteMasterNote = async (noteId: string) => {
    if (!authUser || !isMaster) return;
    try {
      await deleteDoc(doc(db, 'master_chats', noteId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `master_chats/${noteId}`);
    }
  };

  if (!enteredApp) {
    return (
      <>
        <WelcomeScreen
          hasSavedRoom={roomState.threads.length > 0}
          onOpenChats={handleEnterOpenChat}
          onSignInGoogle={handleSignInGoogle}
          authLoading={authLoading}
          isInstallable={isInstallable}
          isInstalled={isInstalled}
          isIOS={isIOS}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onInstallApp={install}
        />
        {fullscreenNotice && (
          <div
            role="status"
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 bg-[#17211E] text-white text-xs px-4 py-2 rounded-full shadow-md flex items-center gap-2 max-w-[92vw]"
          >
            <span>{fullscreenNotice}</span>
            <button
              type="button"
              onClick={clearNotice}
              aria-label="Dismiss fullscreen notice"
              className="text-white/80 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {authError && (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 bg-red-600 text-white text-xs px-4 py-2 rounded-full shadow-md">
            {authError}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="h-screen w-full bg-[#F9F7F1] flex flex-col lg:flex-row overflow-hidden">
      {/* Desktop Sidebar Navigation */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-[#EAE5DA] bg-[#F5F2E9] px-4 py-5 justify-between">
        <div>
          <div className="px-2 mb-7">
            <HeyYooWordmark size="sm" />
          </div>

          <nav aria-label="Primary navigation" className="space-y-1.5">
            {[
              { id: 'home' as const, label: 'Home', icon: Home },
              { id: 'ads' as const, label: 'Ads', icon: Megaphone },
              { id: 'history' as const, label: 'History', icon: Clock },
              { id: 'profile' as const, label: 'Profile', icon: UserIcon },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id && overlay === null;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setOverlay(null);
                    setActiveTab(item.id);
                  }}
                  className={`w-full min-h-[46px] px-4 rounded-2xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[#115E59] text-white shadow-xs'
                      : 'text-[#49534E] hover:bg-[#EAE5DA]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setOverlay('jais')}
              className={`w-full min-h-[46px] px-4 rounded-2xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                overlay === 'jais'
                  ? 'bg-[#115E59] text-white shadow-xs'
                  : 'text-[#49534E] hover:bg-[#EAE5DA]'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              JAIS AI
            </button>

            {isMaster && (
              <button
                type="button"
                onClick={() => setOverlay('master-console')}
                className={`w-full min-h-[46px] px-4 rounded-2xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                  overlay === 'master-console'
                    ? 'bg-[#92400E] text-white shadow-xs'
                    : 'bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                Master VIP Chat
              </button>
            )}
          </nav>
        </div>

        <div className="space-y-2 px-1">
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
            className="w-full min-h-[42px] px-3.5 rounded-2xl bg-white border border-[#DED8CB] text-[#17211E] hover:bg-[#EAE5DA] flex items-center gap-2.5 text-xs font-semibold transition-colors"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-4 h-4 text-[#115E59]" />
                Exit full screen
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4 text-[#115E59]" />
                Full screen
              </>
            )}
          </button>

          {!isInstalled && (
            <button
              type="button"
              onClick={() => {
                if (isInstallable) {
                  void install();
                } else {
                  setShowSidebarInstallGuide(true);
                }
              }}
              className="w-full min-h-[42px] px-3.5 rounded-2xl bg-[#E8F1EE] text-[#115E59] hover:bg-[#DCE9E4] flex items-center gap-2.5 text-xs font-semibold transition-colors"
            >
              <Download className="w-4 h-4" />
              {isInstallable ? 'Install Hey Yoo App' : 'Install offline app'}
            </button>
          )}

          <p className="px-2 pt-1 text-xs text-[#5A6560]">
            {isOnline ? 'Synced & cached offline' : 'Offline mode active'}
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 min-h-0 flex flex-col pb-16 lg:pb-0 relative">
        {overlay === 'jais' ? (
          <JaisView onBack={() => setOverlay(null)} />
        ) : overlay === 'invite' ? (
          <InviteView
            inviterName={effectiveProfile.displayName}
            inviterUid={effectiveProfile.uid}
            isMaster={isMaster}
            isSignedIn={Boolean(authUser)}
            isOnline={isOnline}
            invites={effectiveInvites}
            onBack={() => setOverlay(null)}
            onRecordInvite={handleRecordInvite}
            onRemoveInvite={handleRemoveInvite}
            onAcceptQrInvite={handleAcceptQrInvite}
            onStartChatWithPerson={handleSelectPersonForChat}
          />
        ) : overlay === 'master-console' ? (
          <MasterConsoleView
            currentUser={effectiveProfile}
            allUsers={allUsersForMaster}
            masterNotes={masterNotes}
            onBack={() => setOverlay(null)}
            onToggleVip={handleToggleVip}
            onSendMasterNote={handleSendMasterNote}
            onDeleteMasterNote={handleDeleteMasterNote}
          />
        ) : activeTab === 'home' ? (
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
            <div
              className={`lg:col-span-5 xl:col-span-4 border-r border-[#EAE5DA] min-h-0 ${
                selectedThread ? 'hidden lg:block' : 'block'
              }`}
            >
              <ChatListPanel
                threads={effectiveThreads}
                currentUid={effectiveProfile.uid}
                selectedChatId={selectedChatId}
                isMaster={isMaster}
                isSignedIn={Boolean(authUser)}
                isFullscreen={isFullscreen}
                roomCode={roomState.roomCode}
                onSelectChat={(id) => setSelectedChatId(id)}
                onOpenNewChat={() => setOverlay('new-chat')}
                onOpenOwnedRoom={() => handleOpenOwnedRoom('My Chat Room')}
                onOpenJais={() => setOverlay('jais')}
                onOpenInvite={() => setOverlay('invite')}
                onOpenMasterConsole={() => setOverlay('master-console')}
                onToggleFullscreen={toggleFullscreen}
              />
            </div>

            <div
              className={`lg:col-span-7 xl:col-span-8 min-h-0 ${
                selectedThread ? 'block' : 'hidden lg:flex lg:items-center lg:justify-center'
              }`}
            >
              {selectedThread ? (
                <ChatThreadPanel
                  thread={selectedThread}
                  messages={selectedMessages}
                  currentUid={effectiveProfile.uid}
                  onBack={() => setSelectedChatId(null)}
                  onSendMessage={handleSendMessage}
                  onReactMessage={handleReactMessage}
                  onEndRoom={handleEndChatRoom}
                  onStartCall={handleStartCall}
                />
              ) : (
                <div className="text-center px-8 max-w-sm">
                  <HeyYooWordmark size="md" />
                  <p className="mt-4 text-sm text-[#5A6560]">
                    {authUser
                      ? 'Open your saved Chat Room or invite someone you know to start messaging anytime.'
                      : 'Open Chat gives you 1 saved Chat Room account on this device until you end it or link Google.'}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      authUser ? setOverlay('new-chat') : handleOpenOwnedRoom('My Chat Room')
                    }
                    className="mt-5 min-h-[46px] rounded-full hey-gradient text-white font-semibold text-sm px-7"
                  >
                    {authUser ? 'Start a chat' : 'Open my chat room'}
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : activeTab === 'ads' ? (
          <AdsView />
        ) : activeTab === 'history' ? (
          <HistoryView calls={effectiveCalls} onCallAgain={handleStartCall} />
        ) : (
          <ProfileView
            profile={effectiveProfile}
            isSignedIn={Boolean(authUser)}
            isMaster={isMaster}
            isOnline={isOnline}
            offlinePersisted={offlinePersisted}
            activeChatCount={activeThreads.length}
            endedRoomCount={endedRoomCount}
            isInstallable={isInstallable}
            isInstalled={isInstalled}
            isIOS={isIOS}
            isFullscreen={isFullscreen}
            localProfiles={localProfiles}
            activeLocalProfileId={activeLocalProfileId}
            onToggleFullscreen={toggleFullscreen}
            onInstallApp={install}
            onSaveProfile={handleSaveProfile}
            onAddLocalProfile={handleAddLocalProfile}
            onSelectLocalProfile={handleSelectLocalProfile}
            onDeleteLocalProfile={handleDeleteLocalProfile}
            onSignInGoogle={handleSignInGoogle}
            onSignOut={handleSignOut}
            onOpenInvite={() => setOverlay('invite')}
            onOpenJais={() => setOverlay('jais')}
            onOpenLessons={() => setActiveTab('ads')}
            onOpenMasterConsole={() => setOverlay('master-console')}
          />
        )}
      </main>

      <InstallAppGuideModal
        isOpen={showSidebarInstallGuide}
        isIOS={isIOS}
        onClose={() => setShowSidebarInstallGuide(false)}
      />

      {fullscreenNotice && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-4 right-4 z-50 flex items-center gap-2 rounded-full bg-[#17211E] px-4 py-2 text-xs font-medium text-white shadow-lg max-w-[90vw]"
        >
          <span>{fullscreenNotice}</span>
          <button
            type="button"
            onClick={clearNotice}
            aria-label="Dismiss fullscreen notice"
            className="text-white/80 hover:text-white shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Non-intrusive Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-full bg-[#B45309] px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg"
        >
          <WifiOff className="w-3.5 h-3.5" />
          <span>Offline mode — saved chats &amp; lessons ready</span>
        </div>
      )}

      {/* Mobile Bottom Tab Bar (<= 64px height, < 15% viewport) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#F9F7F1]/95 backdrop-blur-md border-t border-[#E5E0D5] grid grid-cols-4 items-center"
      >
        {[
          { id: 'home' as const, label: 'Home', icon: Home },
          { id: 'ads' as const, label: 'Ads', icon: Megaphone },
          { id: 'history' as const, label: 'History', icon: Clock },
          { id: 'profile' as const, label: 'Profile', icon: UserIcon },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id && overlay === null;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setOverlay(null);
                setActiveTab(tab.id);
              }}
              className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                active ? 'text-[#115E59]' : 'text-[#5A6560]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* New Chat / Single-Room Account Modal */}
      {overlay === 'new-chat' && (
        <NewChatModal
          people={effectivePeople}
          invites={effectiveInvites}
          currentUid={effectiveProfile.uid}
          isSignedIn={Boolean(authUser)}
          roomLimitReached={roomLimitReached}
          activeRoomThread={activeRoomThread}
          onClose={() => setOverlay(null)}
          onOpenInvite={() => setOverlay('invite')}
          onOpenOwnedRoom={handleOpenOwnedRoom}
          onEndActiveRoom={handleEndChatRoom}
          onGoToActiveRoom={(id) => {
            setSelectedChatId(id);
            setActiveTab('home');
          }}
          onSignInGoogle={handleSignInGoogle}
          onSelectPerson={handleSelectPersonForChat}
        />
      )}

      {/* Active Call Overlay */}
      {activeCall && (
        <ActiveCallModal call={activeCall} onEndCall={handleEndCall} />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HeyYooApp />
    </ErrorBoundary>
  );
}
