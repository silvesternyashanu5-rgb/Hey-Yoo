import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Camera,
  Check,
  Download,
  HardDrive,
  Lock,
  LogIn,
  LogOut,
  Maximize2,
  MessageSquare,
  Minimize2,
  Plus,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  UserPlus,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { LocalSavedProfile, UserProfile } from '../types/heyYoo';
import { sanitizeProfileInput } from '../utils/masterRules';
import {
  compressImageFileToAvatar,
  isLocalDataImageUrl,
  sanitizeLocalPhotoValue,
} from '../utils/localProfileStore';
import { GoldVerifiedTick } from './HeyYooLogo';
import { InstallAppGuideModal } from './InstallAppGuideModal';

interface ProfileViewProps {
  profile: UserProfile;
  isSignedIn: boolean;
  isMaster: boolean;
  isOnline: boolean;
  offlinePersisted: boolean;
  activeChatCount: number;
  endedRoomCount: number;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isFullscreen: boolean;
  localProfiles: LocalSavedProfile[];
  activeLocalProfileId: string | null;
  onToggleFullscreen: () => Promise<boolean>;
  onInstallApp: () => Promise<boolean>;
  onSaveProfile: (next: {
    displayName: string;
    username: string;
    photoUrl: string;
    about: string;
    phoneNumber: string;
    phoneVerified: boolean;
  }) => Promise<void>;
  onAddLocalProfile: (draft: {
    displayName: string;
    username: string;
    photoUrl: string;
    about: string;
    phoneNumber: string;
  }) => Promise<void>;
  onSelectLocalProfile: (saved: LocalSavedProfile) => Promise<void>;
  onDeleteLocalProfile: (profileId: string) => void;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onOpenInvite: () => void;
  onOpenJais: () => void;
  onOpenLessons: () => void;
  onOpenMasterConsole: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  isSignedIn,
  isMaster,
  isOnline,
  offlinePersisted,
  activeChatCount,
  endedRoomCount,
  isInstallable,
  isInstalled,
  isIOS,
  isFullscreen,
  localProfiles,
  activeLocalProfileId,
  onToggleFullscreen,
  onInstallApp,
  onSaveProfile,
  onAddLocalProfile,
  onSelectLocalProfile,
  onDeleteLocalProfile,
  onSignInGoogle,
  onSignOut,
  onOpenInvite,
  onOpenJais,
  onOpenLessons,
  onOpenMasterConsole,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username);
  const [photoUrl, setPhotoUrl] = useState(profile.photoUrl);
  const [about, setAbout] = useState(profile.about);
  const [phoneNumber, setPhoneNumber] = useState(profile.phoneNumber);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [notifStatus, setNotifStatus] = useState<'default' | 'granted' | 'denied'>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default',
  );
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  // Add local profile form state
  const [showAddLocalForm, setShowAddLocalForm] = useState(false);
  const [newLocalName, setNewLocalName] = useState('');
  const [newLocalUsername, setNewLocalUsername] = useState('');
  const [newLocalAbout, setNewLocalAbout] = useState('Available on Hey Yoo');
  const [newLocalPhone, setNewLocalPhone] = useState('');
  const [newLocalPhoto, setNewLocalPhoto] = useState('');
  const [addingLocal, setAddingLocal] = useState(false);

  const mainPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const newLocalPhotoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setUsername(profile.username);
    setPhotoUrl(profile.photoUrl);
    setAbout(profile.about);
    setPhoneNumber(profile.phoneNumber);
  }, [profile]);

  const initial = displayName.trim().charAt(0).toUpperCase() || '?';

  const handlePickMainPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError(null);
    try {
      const dataUrl = await compressImageFileToAvatar(file);
      setPhotoUrl(dataUrl);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to load that image.');
    }
  };

  const handlePickNewLocalPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError(null);
    try {
      const dataUrl = await compressImageFileToAvatar(file);
      setNewLocalPhoto(dataUrl);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to load that image.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanPhoto = sanitizeLocalPhotoValue(photoUrl);
      const clean = sanitizeProfileInput({
        displayName,
        username,
        photoUrl: '',
        about,
        phoneNumber,
      });
      await onSaveProfile({
        ...clean,
        photoUrl: cleanPhoto,
        phoneVerified: false,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCurrentToLocal = async () => {
    setAddingLocal(true);
    try {
      await onAddLocalProfile({
        displayName,
        username,
        photoUrl,
        about,
        phoneNumber,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2200);
    } finally {
      setAddingLocal(false);
    }
  };

  const handleCreateNewLocalProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLocalName.trim() || addingLocal) return;
    setAddingLocal(true);
    try {
      await onAddLocalProfile({
        displayName: newLocalName.trim(),
        username: newLocalUsername.trim(),
        photoUrl: newLocalPhoto,
        about: newLocalAbout.trim(),
        phoneNumber: newLocalPhone.trim(),
      });
      setNewLocalName('');
      setNewLocalUsername('');
      setNewLocalAbout('Available on Hey Yoo');
      setNewLocalPhone('');
      setNewLocalPhoto('');
      setShowAddLocalForm(false);
    } finally {
      setAddingLocal(false);
    }
  };

  const handleNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    const result = await Notification.requestPermission();
    setNotifStatus(result);
  };

  const handleInstallClick = async () => {
    if (isInstallable) {
      await onInstallApp();
    } else {
      setShowInstallGuide(true);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto px-5 py-5 max-w-3xl mx-auto w-full pb-12">
      {/* Banner Card */}
      <div className="rounded-3xl hey-banner-gradient p-7 text-white flex flex-col items-center text-center shadow-sm">
        {photoUrl ? (
          <img
            src={photoUrl}
            alt={displayName || 'Profile avatar'}
            referrerPolicy="no-referrer"
            className="w-24 h-24 rounded-full object-cover border-4 border-white/25 shadow-sm"
          />
        ) : (
          <div className="w-24 h-24 rounded-full bg-white/20 border-4 border-white/20 flex items-center justify-center font-display text-4xl font-bold text-white">
            {initial}
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => mainPhotoInputRef.current?.click()}
            className="min-h-[36px] rounded-full bg-white/20 hover:bg-white/30 text-white text-xs font-semibold px-3.5 py-1.5 inline-flex items-center gap-1.5 transition-colors"
          >
            <Camera className="w-3.5 h-3.5" />
            Choose photo from device
          </button>
          {photoUrl && (
            <button
              type="button"
              onClick={() => setPhotoUrl('')}
              className="min-h-[36px] rounded-full bg-black/20 hover:bg-black/30 text-white text-xs font-semibold px-3 py-1.5 transition-colors"
            >
              Remove
            </button>
          )}
        </div>

        <input
          ref={mainPhotoInputRef}
          type="file"
          accept="image/*"
          aria-label="Choose profile photo from device storage"
          onChange={handlePickMainPhoto}
          className="hidden"
        />

        <h1 className="mt-4 font-display text-2xl font-extrabold flex items-center gap-2 justify-center">
          <span>{displayName || 'You'}</span>
          {profile.isVip && <GoldVerifiedTick className="w-5 h-5" />}
        </h1>

        {username && (
          <p className="text-sm text-white/85 mt-0.5">@{username}</p>
        )}

        <p className="mt-2 text-xs font-medium text-white/90">
          {isSignedIn
            ? profile.email || 'Signed in with Google'
            : `Open Chat Room Account${profile.roomCode ? ` · ${profile.roomCode}` : ''}`}
        </p>

        {isMaster && (
          <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-amber-100 bg-black/20 px-3 py-1 rounded-full">
            <Lock className="w-3.5 h-3.5" />
            Master Privacy Active · Hidden from user search
          </div>
        )}
      </div>

      {photoError && (
        <p className="mt-3 text-xs text-red-700 font-medium px-2">{photoError}</p>
      )}

      {/* Quick Action Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mt-4">
        <button
          type="button"
          onClick={onOpenInvite}
          className="min-h-[46px] rounded-full bg-white border border-[#E2DDD1] px-4 py-2.5 text-sm font-semibold text-[#17211E] hover:bg-[#F3EFE5] inline-flex items-center justify-center gap-2"
        >
          <UserPlus className="w-4 h-4 text-[#115E59]" />
          Invite
        </button>

        <button
          type="button"
          onClick={onOpenJais}
          className="min-h-[46px] rounded-full bg-white border border-[#E2DDD1] px-4 py-2.5 text-sm font-semibold text-[#17211E] hover:bg-[#F3EFE5] inline-flex items-center justify-center gap-2"
        >
          <Sparkles className="w-4 h-4 text-[#115E59]" />
          JAIS
        </button>

        <button
          type="button"
          onClick={onOpenLessons}
          className="col-span-2 sm:col-span-1 min-h-[46px] rounded-full bg-white border border-[#E2DDD1] px-4 py-2.5 text-sm font-semibold text-[#17211E] hover:bg-[#F3EFE5] inline-flex items-center justify-center gap-2"
        >
          <BookOpen className="w-4 h-4 text-[#115E59]" />
          Free language lessons
        </button>
      </div>

      {isMaster && (
        <button
          type="button"
          onClick={onOpenMasterConsole}
          className="mt-3 w-full min-h-[50px] rounded-2xl bg-[#FEF3C7] border border-[#F59E0B]/40 text-[#92400E] font-semibold text-sm px-5 py-3 flex items-center justify-center gap-2 hover:bg-[#FDE68A] transition-colors"
        >
          <ShieldCheck className="w-5 h-5" />
          Open Master Personal Chat &amp; Verify VIP Users
        </button>
      )}

      {/* Account & Room Ownership Card */}
      <div className="mt-5 rounded-3xl bg-white border border-[#E5E0D5] p-5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#17211E]">
            <MessageSquare className="w-4 h-4 text-[#115E59]" />
            {isSignedIn ? 'Google Account' : 'Chat Room Account'}
          </span>
          <span className="text-xs font-medium text-[#115E59]">
            {isSignedIn ? 'Multi-chat active' : '1 active room limit'}
          </span>
        </div>

        <p className="text-xs text-[#5A6560] leading-relaxed">
          {isSignedIn
            ? `Signed in as ${profile.email || profile.displayName}. Your chats, owned rooms (${activeChatCount} active, ${endedRoomCount} ended), and invites stay saved across devices and offline.`
            : `Your Open Chat room${profile.roomCode ? ` (${profile.roomCode})` : ''} is saved as your personal account on this device. You can use 1 active chat room at a time until you end it, or sign in with Google to claim your room and unlock multiple chats.`}
        </p>

        {!isSignedIn && (
          <button
            type="button"
            onClick={onSignInGoogle}
            className="mt-3 w-full min-h-[44px] rounded-full bg-[#E8F1EE] text-[#115E59] font-semibold text-sm px-4 hover:bg-[#DCE9E4] flex items-center justify-center gap-2 transition-colors"
          >
            <LogIn className="w-4 h-4" />
            Link Google account to unlock multi-chat
          </button>
        )}
      </div>

      {/* Saved Profiles in Local Storage */}
      <div className="mt-4 rounded-3xl bg-white border border-[#E5E0D5] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#17211E]">
            <HardDrive className="w-4 h-4 text-[#115E59]" />
            Local storage profiles ({localProfiles.length})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveCurrentToLocal}
              disabled={addingLocal}
              className="min-h-[36px] rounded-full bg-[#F9F7F1] border border-[#E2DDD1] px-3.5 py-1.5 text-xs font-semibold text-[#17211E] hover:bg-[#EFECE3]"
            >
              Save current
            </button>
            <button
              type="button"
              onClick={() => setShowAddLocalForm((prev) => !prev)}
              className="min-h-[36px] rounded-full bg-[#115E59] text-white px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#0F4F4A]"
            >
              <Plus className="w-3.5 h-3.5" />
              {showAddLocalForm ? 'Close' : 'Add profile'}
            </button>
          </div>
        </div>

        <p className="text-xs text-[#5A6560] leading-relaxed">
          Save one or more profiles directly to this device&apos;s local storage so your name, avatar photo, and details work offline anytime.
        </p>

        {showAddLocalForm && (
          <form
            onSubmit={handleCreateNewLocalProfile}
            className="mt-4 p-4 rounded-2xl bg-[#F9F7F1] border border-[#E5E0D5] space-y-3"
          >
            <p className="text-xs font-bold text-[#17211E]">Add new profile to local storage</p>

            <div className="flex items-center gap-3">
              {newLocalPhoto ? (
                <img
                  src={newLocalPhoto}
                  alt="New local profile preview"
                  className="w-12 h-12 rounded-full object-cover border border-[#DED8CB]"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-[#E8F1EE] text-[#115E59] font-display font-bold flex items-center justify-center text-base">
                  {newLocalName.trim().charAt(0).toUpperCase() || '+'}
                </div>
              )}
              <button
                type="button"
                onClick={() => newLocalPhotoInputRef.current?.click()}
                className="min-h-[38px] rounded-full bg-white border border-[#DED8CB] px-3.5 py-1.5 text-xs font-semibold text-[#17211E] inline-flex items-center gap-1.5 hover:bg-[#EFECE3]"
              >
                <Camera className="w-3.5 h-3.5 text-[#115E59]" />
                Choose photo
              </button>
              <input
                ref={newLocalPhotoInputRef}
                type="file"
                accept="image/*"
                aria-label="Choose photo for new local profile"
                onChange={handlePickNewLocalPhoto}
                className="hidden"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={newLocalName}
                onChange={(e) => setNewLocalName(e.target.value)}
                placeholder="Display name *"
                aria-label="New local profile name"
                maxLength={80}
                required
                className="min-h-[42px] rounded-xl bg-white border border-[#DED8CB] px-3.5 text-sm text-[#17211E] focus:outline-none focus:border-[#115E59]"
              />
              <input
                type="text"
                value={newLocalUsername}
                onChange={(e) => setNewLocalUsername(e.target.value)}
                placeholder="username (optional)"
                aria-label="New local profile username"
                maxLength={40}
                className="min-h-[42px] rounded-xl bg-white border border-[#DED8CB] px-3.5 text-sm text-[#17211E] focus:outline-none focus:border-[#115E59]"
              />
            </div>

            <input
              type="text"
              value={newLocalAbout}
              onChange={(e) => setNewLocalAbout(e.target.value)}
              placeholder="About / status"
              aria-label="New local profile about"
              maxLength={240}
              className="w-full min-h-[42px] rounded-xl bg-white border border-[#DED8CB] px-3.5 text-sm text-[#17211E] focus:outline-none focus:border-[#115E59]"
            />

            <button
              type="submit"
              disabled={!newLocalName.trim() || addingLocal}
              className="w-full min-h-[42px] rounded-full hey-gradient text-white font-semibold text-xs px-4 disabled:opacity-50"
            >
              {addingLocal ? 'Saving...' : 'Save & switch to this profile'}
            </button>
          </form>
        )}

        {localProfiles.length > 0 && (
          <div className="mt-3 space-y-2">
            {localProfiles.map((saved) => {
              const isSelected = saved.id === activeLocalProfileId;
              return (
                <div
                  key={saved.id}
                  className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-[#E8F1EE]/60 border-[#115E59]/35'
                      : 'bg-[#F9F7F1] border-[#E5E0D5]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {saved.photoUrl ? (
                      <img
                        src={saved.photoUrl}
                        alt={saved.displayName}
                        className="w-10 h-10 rounded-full object-cover shrink-0 border border-[#DED8CB]"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-[#115E59] text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                        {saved.displayName.trim().charAt(0).toUpperCase() || '?'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#17211E] truncate">
                        {saved.displayName}
                        {saved.username ? ` · @${saved.username}` : ''}
                      </p>
                      <p className="text-xs text-[#5A6560] truncate">
                        {saved.about || 'Saved in local storage'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectLocalProfile(saved)}
                      className={`min-h-[34px] rounded-full px-3 text-xs font-semibold transition-colors ${
                        isSelected
                          ? 'bg-[#115E59] text-white'
                          : 'bg-white border border-[#DED8CB] text-[#17211E] hover:bg-[#EFECE3]'
                      }`}
                    >
                      {isSelected ? 'Active' : 'Use'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLocalProfile(saved.id)}
                      aria-label={`Remove saved local profile ${saved.displayName}`}
                      className="p-2 rounded-full text-[#6B7671] hover:text-red-600 hover:bg-white"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* App & Offline Download Card */}
      <div className="mt-4 rounded-3xl bg-white border border-[#E5E0D5] p-5">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-semibold text-[#17211E]">App &amp; offline mode</span>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A6560]">
            {isOnline ? (
              <>
                <Wifi className="w-3.5 h-3.5 text-[#115E59]" />
                {offlinePersisted ? 'Online · Offline storage locked' : 'Online · Cached offline'}
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-[#B45309]" />
                Offline mode active
              </>
            )}
          </span>
        </div>

        <div className="space-y-2.5">
          {isInstalled ? (
            <div className="w-full min-h-[46px] rounded-full bg-[#F9F7F1] border border-[#E2DDD1] px-4 text-sm font-semibold text-[#115E59] flex items-center justify-center gap-2">
              <Smartphone className="w-4 h-4" />
              Installed on device
            </div>
          ) : (
            <button
              type="button"
              onClick={handleInstallClick}
              className="w-full min-h-[46px] rounded-full bg-[#F9F7F1] border border-[#E2DDD1] px-4 text-sm font-semibold text-[#17211E] hover:bg-[#EFECE3] flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4 text-[#115E59]" />
              {isInstallable ? 'Download & Install Hey Yoo' : 'Install Hey Yoo for offline use'}
            </button>
          )}

          <button
            type="button"
            onClick={() => void onToggleFullscreen()}
            className="w-full min-h-[46px] rounded-full bg-[#F9F7F1] border border-[#E2DDD1] px-4 text-sm font-semibold text-[#17211E] hover:bg-[#EFECE3] flex items-center justify-center gap-2"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-4 h-4 text-[#115E59]" />
                Exit full screen
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4 text-[#115E59]" />
                Enter full screen
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleNotifications}
            className="w-full min-h-[46px] rounded-full bg-[#F9F7F1] border border-[#E2DDD1] px-4 text-sm font-semibold text-[#17211E] hover:bg-[#EFECE3] flex items-center justify-center gap-2"
          >
            <Bell className="w-4 h-4 text-[#115E59]" />
            {notifStatus === 'granted'
              ? 'Notifications enabled'
              : notifStatus === 'denied'
              ? 'Notifications blocked in browser settings'
              : 'Enable notifications'}
          </button>
        </div>

        <p className="mt-3 text-xs text-[#5A6560] leading-relaxed">
          Hey Yoo works offline once opened. Your chat room messages, call history, QR invites, and 20 language lessons stay cached on this device and sync automatically when online.
        </p>
      </div>

      {/* Edit Profile Form */}
      <form onSubmit={handleSave} className="mt-5 space-y-4">
        <div>
          <label htmlFor="profile-name" className="block text-sm font-medium text-[#5A6560] mb-1.5">
            Name
          </label>
          <input
            id="profile-name"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={80}
            required
            className="w-full min-h-[48px] rounded-2xl bg-white border border-[#E2DDD1] px-4 text-sm text-[#17211E] focus:outline-none focus:border-[#115E59]"
          />
        </div>

        <div>
          <label htmlFor="profile-username" className="block text-sm font-medium text-[#5A6560] mb-1.5">
            Username
          </label>
          <input
            id="profile-username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="username"
            maxLength={40}
            className="w-full min-h-[48px] rounded-2xl bg-white border border-[#E2DDD1] px-4 text-sm text-[#17211E] focus:outline-none focus:border-[#115E59]"
          />
        </div>

        <div>
          <label htmlFor="profile-phone" className="block text-sm font-medium text-[#5A6560] mb-1.5">
            Phone number (optional)
          </label>
          <input
            id="profile-phone"
            type="tel"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="+263 77 123 4567"
            maxLength={32}
            className="w-full min-h-[48px] rounded-2xl bg-white border border-[#E2DDD1] px-4 text-sm text-[#17211E] focus:outline-none focus:border-[#115E59]"
          />
        </div>

        <div>
          <label htmlFor="profile-photo" className="block text-sm font-medium text-[#5A6560] mb-1.5">
            Photo (saved on device or URL)
          </label>
          <input
            id="profile-photo"
            type="text"
            value={isLocalDataImageUrl(photoUrl) ? 'Saved photo from device storage' : photoUrl}
            onChange={(e) => setPhotoUrl(e.target.value)}
            readOnly={isLocalDataImageUrl(photoUrl)}
            placeholder="https://... or tap Choose photo from device above"
            maxLength={500}
            className="w-full min-h-[48px] rounded-2xl bg-white border border-[#E2DDD1] px-4 text-sm text-[#17211E] focus:outline-none focus:border-[#115E59]"
          />
        </div>

        <div>
          <label htmlFor="profile-about" className="block text-sm font-medium text-[#5A6560] mb-1.5">
            About
          </label>
          <textarea
            id="profile-about"
            value={about}
            onChange={(e) => setAbout(e.target.value)}
            rows={3}
            maxLength={240}
            placeholder="Available on Hey Yoo"
            className="w-full rounded-2xl bg-white border border-[#E2DDD1] p-4 text-sm text-[#17211E] focus:outline-none focus:border-[#115E59]"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[50px] rounded-full hey-gradient hey-gradient-hover text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-xs disabled:opacity-60"
        >
          {savedNotice ? (
            <>
              <Check className="w-4 h-4" />
              Profile saved
            </>
          ) : saving ? (
            'Saving...'
          ) : (
            'Save profile'
          )}
        </button>

        {isSignedIn ? (
          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[48px] rounded-full bg-white border border-[#DED8CB] text-[#17211E] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#F3EFE5]"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignInGoogle}
            className="w-full min-h-[48px] rounded-full bg-white border border-[#DED8CB] text-[#17211E] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#F3EFE5]"
          >
            <LogIn className="w-4 h-4 text-[#115E59]" />
            Sign in with Google
          </button>
        )}
      </form>

      <InstallAppGuideModal
        isOpen={showInstallGuide}
        isIOS={isIOS}
        onClose={() => setShowInstallGuide(false)}
      />
    </div>
  );
};
