export type AppTab = 'home' | 'ads' | 'history' | 'profile';

export type ActiveOverlay =
  | null
  | 'jais'
  | 'invite'
  | 'new-chat'
  | 'master-console';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  username: string;
  photoUrl: string;
  about: string;
  phoneNumber: string;
  phoneVerified: boolean;
  isVip: boolean;
  isMaster: boolean;
  isRoomAccount?: boolean;
  roomCode?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LocalSavedProfile {
  id: string;
  displayName: string;
  username: string;
  photoUrl: string;
  about: string;
  phoneNumber: string;
  updatedAt: string;
}

export interface UserInvite {
  id: string;
  ownerId: string;
  channel: 'email' | 'phone' | 'link';
  recipient: string;
  contactHash: string;
  createdAt: string;
}

export interface DirectoryPerson {
  uid: string;
  displayName: string;
  username: string;
  photoUrl: string;
  about: string;
  emailHash?: string;
  phoneHash?: string;
  isVip: boolean;
  isDiscoverable: boolean;
  updatedAt?: string;
}

export interface ChatThread {
  chatId: string;
  participantIds: string[];
  participantNames: Record<string, string>;
  participantVips: Record<string, boolean>;
  lastMessage: string;
  lastMessageAt: string;
  createdAt?: string;
  updatedAt?: string;
  isRoomThread?: boolean;
  ownerUid?: string;
  roomCode?: string;
  roomTitle?: string;
  roomStatus?: 'active' | 'ended';
  endedAt?: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  status: 'sent' | 'delivered' | 'read';
  createdAt: string;
  reaction?: string;
}

export interface CallRecord {
  id: string;
  callerId: string;
  receiverId: string;
  participantIds: string[];
  peerName: string;
  peerVip: boolean;
  callType: 'voice' | 'video';
  status: 'completed' | 'missed' | 'declined';
  durationSeconds: number;
  createdAt: string;
}

export interface MasterChatEntry {
  id: string;
  senderUid: string;
  senderEmail: string;
  senderName: string;
  type: 'note' | 'vip_grant' | 'vip_revoke' | 'master_dm';
  text: string;
  targetUid: string;
  targetName: string;
  createdAt: string;
}

export interface JaisMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
}
