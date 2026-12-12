import { useState, type FormEvent } from 'react';
import { KeyRound, ShieldCheck, Trash2 } from 'lucide-react';
import {
  ApiError,
  deleteAccount,
  formatBytes,
  formatDate,
  updateAccountPassword,
} from '../lib/api';
import type { UserProfile, VaultStats } from '../types';

interface AccountSettingsProps {
  token: string;
  user: UserProfile;
  stats: VaultStats;
  onTokenRotated: (newToken: string, updatedUser: UserProfile) => void;
  onAccountDeleted: () => void;
  onBack: () => void;
}

export function AccountSettings({
  token,
  user,
  stats,
  onTokenRotated,
  onAccountDeleted,
  onBack,
}: AccountSettingsProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await updateAccountPassword(token, currentPassword, newPassword);
      onTokenRotated(res.token, res.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordSuccess(res.message);
    } catch (err) {
      setPasswordError(
        err instanceof ApiError ? err.message : 'Unable to update password right now.'
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    setDeleteError(null);
    if (!deletePassword) {
      setDeleteError('Enter your password to confirm account deletion.');
      return;
    }
    setDeleting(true);
    try {
      await deleteAccount(token, deletePassword);
      onAccountDeleted();
    } catch (err) {
      setDeleteError(
        err instanceof ApiError ? err.message : 'Unable to delete account right now.'
      );
      setDeleting(false);
    }
  };

  return (
    <section className="mx-auto max-w-5xl px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black/8 pb-6">
        <div>
          <p className="text-sm font-medium text-[#D92D20]">Account & Security</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#141413]">
            Vault Settings
          </h1>
          <p className="mt-1 text-sm text-[#575651]">
            Manage your sign-in credentials and review your private comic archive.
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg border border-black/12 bg-white px-4 py-2 text-sm font-medium text-[#141413] hover:bg-[#F2F0EB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Back to Library
        </button>
      </div>

      {/* Account Overview Strip */}
      <div className="mt-8 grid grid-cols-1 gap-6 border-b border-black/8 pb-8 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-xs text-[#71716A]">Account Username</p>
          <p className="mt-1 font-display text-xl font-bold text-[#141413] truncate">
            {user.username}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#71716A]">Member Since</p>
          <p className="mt-1 font-display text-xl font-bold text-[#141413] tabular-nums">
            {formatDate(user.createdAt)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#71716A]">Private Chapters</p>
          <p className="mt-1 font-display text-xl font-bold text-[#141413] tabular-nums">
            {stats.comicCount} chapters · {stats.totalPages} pages
          </p>
        </div>
        <div>
          <p className="text-xs text-[#71716A]">Vault Storage</p>
          <p className="mt-1 font-display text-xl font-bold text-[#141413] tabular-nums">
            {formatBytes(stats.totalBytes)}
          </p>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Change Password */}
        <div className="lg:col-span-7 rounded-2xl border border-black/10 bg-white p-6 sm:p-7">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-[#D92D20]" />
            <h2 className="font-display text-xl font-bold text-[#141413]">
              Change Password
            </h2>
          </div>
          <p className="mt-1 text-sm text-[#575651]">
            Updating your password automatically signs out all other devices and rotates your active session key.
          </p>

          <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="curr-pass" className="block text-sm font-medium text-[#141413]">
                Current Password
              </label>
              <input
                id="curr-pass"
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-black/15 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] focus:border-[#D92D20] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="new-pass" className="block text-sm font-medium text-[#141413]">
                  New Password
                </label>
                <input
                  id="new-pass"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 6 characters"
                  className="mt-1.5 w-full rounded-lg border border-black/15 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] focus:border-[#D92D20] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="confirm-new-pass"
                  className="block text-sm font-medium text-[#141413]"
                >
                  Confirm New Password
                </label>
                <input
                  id="confirm-new-pass"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-black/15 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] focus:border-[#D92D20] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {passwordError && (
              <div className="rounded-lg border border-[#D92D20]/30 bg-[#D92D20]/8 px-3.5 py-2.5 text-sm font-medium text-[#B42318]">
                {passwordError}
              </div>
            )}

            {passwordSuccess && (
              <div className="rounded-lg border border-emerald-700/25 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-800">
                {passwordSuccess}
              </div>
            )}

            <button
              type="submit"
              disabled={savingPassword}
              className="rounded-lg bg-[#141413] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2B2B28] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {savingPassword ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        </div>

        {/* Privacy Guarantee + Delete Account */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-black/10 bg-white p-6">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[#D92D20]" />
              <h2 className="font-display text-lg font-bold text-[#141413]">
                Owner-Only Protection
              </h2>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#575651]">
              Every comic chapter and image file in your vault is bound strictly to your user ID. Other signed-in accounts and unauthenticated visitors receive an immediate access denial on any direct chapter or page request.
            </p>
            <p className="mt-3 text-xs text-[#71716A]">
              Cross-device access: Sign in using <span className="font-semibold text-[#141413]">{user.username}</span> and your password on any device.
            </p>
          </div>

          <div className="rounded-2xl border border-[#D92D20]/25 bg-white p-6">
            <div className="flex items-center gap-2.5 text-[#B42318]">
              <Trash2 className="h-5 w-5" />
              <h2 className="font-display text-lg font-bold">Delete Vault Account</h2>
            </div>
            <p className="mt-1.5 text-sm text-[#575651]">
              Permanently deletes your username, password hash, and all uploaded comic pages from storage.
            </p>

            <form onSubmit={handleDeleteAccount} className="mt-4 space-y-3">
              <input
                type="password"
                autoComplete="current-password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Confirm with your password"
                aria-label="Password to confirm account deletion"
                className="w-full rounded-lg border border-black/15 bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#141413] focus:border-[#D92D20] focus:bg-white focus:outline-none"
              />
              {deleteError && (
                <p className="text-xs font-medium text-[#B42318]">{deleteError}</p>
              )}
              <button
                type="submit"
                disabled={deleting}
                className="w-full rounded-lg border border-[#D92D20]/40 bg-[#D92D20]/8 px-4 py-2.5 text-sm font-semibold text-[#B42318] hover:bg-[#D92D20] hover:text-white transition-colors disabled:opacity-60 cursor-pointer"
              >
                {deleting ? 'Deleting Account...' : 'Delete Account & All Comics'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
