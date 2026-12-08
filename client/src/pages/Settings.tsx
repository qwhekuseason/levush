import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { updatePassword, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { usePageTitle } from '@/lib/usePageTitle';

export default function Settings() {
  usePageTitle('Account Settings');
  const { user, enabled, updateProfileInfo, deleteAccount } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.displayName ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{ text: string; error: boolean } | null>(null);

  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdMessage, setPwdMessage] = useState<{ text: string; error: boolean } | null>(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Redirect if not logged in
  useEffect(() => {
    if (!user) {
      navigate('/signin', { replace: true });
    }
  }, [user, navigate]);

  if (!user) return null;

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileBusy(true);
    setProfileMessage(null);
    try {
      await updateProfileInfo(name);
      setProfileMessage({ text: 'Profile updated successfully.', error: false });
    } catch (err) {
      setProfileMessage({ text: err instanceof Error ? err.message : 'Failed to update profile.', error: true });
    } finally {
      setProfileBusy(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setPwdMessage({ text: 'Passwords do not match.', error: true });
      return;
    }
    setPwdBusy(true);
    setPwdMessage(null);
    try {
      if (auth?.currentUser) {
        await updatePassword(auth.currentUser, password);
        setPwdMessage({ text: 'Password updated successfully.', error: false });
        setPassword('');
        setConfirmPassword('');
      } else {
        throw new Error('Password management is not available in demo mode.');
      }
    } catch (err) {
      // Firebase throwsauth/requires-recent-login if user needs to re-auth
      const msg = err instanceof Error ? err.message : 'Failed to update password.';
      if (msg.includes('requires-recent-login')) {
        setPwdMessage({ text: 'Please sign out and sign back in to change your password.', error: true });
      } else {
        setPwdMessage({ text: msg, error: true });
      }
    } finally {
      setPwdBusy(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!auth || !user.email) return;
    setPwdBusy(true);
    setPwdMessage(null);
    try {
      await sendPasswordResetEmail(auth, user.email);
      setPwdMessage({ text: `Reset email sent to ${user.email}.`, error: false });
    } catch (err) {
      setPwdMessage({ text: err instanceof Error ? err.message : 'Failed to send reset email.', error: true });
    } finally {
      setPwdBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await deleteAccount();
      navigate('/signin', { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete account.';
      if (msg.includes('requires-recent-login')) {
        setDeleteError('Please sign out and sign back in to delete your account.');
      } else {
        setDeleteError(msg);
      }
      setDeleteBusy(false);
    }
  };

  return (
    <div className="container-site min-h-[65vh] py-12 md:py-20">
      <div className="max-w-3xl">
        {/* Header */}
        <header className="mb-10 flex flex-wrap items-start justify-between gap-5">
          <h1 className="storefront-title text-4xl sm:text-6xl">Account Settings</h1>
          <Link to="/account" className="btn-outline">
            Back to Account
          </Link>
        </header>

        <div className="space-y-5">
          {/* Profile Settings */}
          <section
            className="border border-bone/15 bg-[var(--storefront-panel)] p-5 sm:p-7"
          >
            <h2 className="heading-serif mb-6 text-2xl font-bold">Profile Settings</h2>
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div>
                <label htmlFor="settings-display-name" className="mb-1.5 block text-sm font-medium text-bone">
                  Display Name
                </label>
                <input
                  id="settings-display-name"
                  autoComplete="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full Name"
                  required
                  className="field"
                />
              </div>

              <div>
                <label htmlFor="settings-email-address" className="mb-1.5 block text-sm font-medium text-bone">
                  Email Address (Non-editable)
                </label>
                <input
                  id="settings-email-address"
                  autoComplete="email"
                  type="email"
                  value={user.email ?? ''}
                  disabled
                  className="field cursor-not-allowed opacity-75"
                />
              </div>

              {profileMessage && (
                <p role={profileMessage.error ? 'alert' : 'status'} className={`text-sm font-medium ${profileMessage.error ? 'text-red-800' : 'text-green-700'}`}>
                  {profileMessage.text}
                </p>
              )}

              <button
                type="submit"
                disabled={profileBusy}
                className="btn-primary"
              >
                {profileBusy ? 'Saving...' : 'Save Profile'}
              </button>
            </form>
          </section>

          {/* Security / Password Settings */}
          <section
            className="border border-bone/15 bg-[var(--storefront-panel)] p-5 sm:p-7"
          >
            <h2 className="heading-serif mb-2 text-2xl font-bold">Password & Security</h2>
            <p className="mb-6 text-sm leading-relaxed text-bone/75">
              Change your password or request a reset email.
            </p>

            {enabled ? (
              <div className="space-y-6">
                <form onSubmit={handleUpdatePassword} className="space-y-4">
                  <div>
                    <label htmlFor="settings-new-password" className="mb-1.5 block text-sm font-medium text-bone">
                      New Password
                    </label>
                    <input
                      id="settings-new-password"
                      autoComplete="new-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      minLength={6}
                      className="field"
                    />
                  </div>

                  <div>
                    <label htmlFor="settings-confirm-password" className="mb-1.5 block text-sm font-medium text-bone">
                      Confirm New Password
                    </label>
                    <input
                      id="settings-confirm-password"
                      autoComplete="new-password"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      minLength={6}
                      className="field"
                    />
                  </div>

                  {pwdMessage && (
                    <p role={pwdMessage.error ? 'alert' : 'status'} className={`text-sm font-medium ${pwdMessage.error ? 'text-red-800' : 'text-green-700'}`}>
                      {pwdMessage.text}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="submit"
                      disabled={pwdBusy}
                      className="btn-primary"
                    >
                      {pwdBusy ? 'Updating...' : 'Update Password'}
                    </button>

                    <button
                      type="button"
                      onClick={handleSendResetEmail}
                      disabled={pwdBusy}
                      className="btn-outline"
                    >
                      Send Reset Email
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <p className="border border-bone/15 p-4 text-sm text-bone/75">
                Password management is disabled in Demo Mode.
              </p>
            )}
          </section>

          {/* Danger Zone */}
          <section
            className="border border-red-800/25 bg-[var(--storefront-panel)] p-5 sm:p-7"
          >
            <h2 className="heading-serif mb-2 text-2xl font-bold text-red-800">Delete Account</h2>
            <p className="mb-6 text-sm leading-relaxed text-bone/75">
              Permanently delete your account. This action is irreversible.
            </p>

            <button
              onClick={() => setShowDeleteModal(true)}
              className="btn bg-red-800 text-white hover:bg-red-900"
            >
              Delete Account
            </button>
          </section>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-account-title"
              aria-describedby="delete-account-description"
              className="w-full max-w-md border border-bone/15 bg-[var(--storefront-panel)] p-6 md:p-8"
            >
              <h3 id="delete-account-title" className="heading-serif mb-3 text-2xl font-bold">Delete Account?</h3>
              <p id="delete-account-description" className="mb-6 text-sm leading-relaxed text-bone/75">
                Are you absolutely sure you want to delete your Levush account? All your order history, points, and saved items will be permanently erased. This action cannot be undone.
              </p>

              {deleteError && (
                <p className="mb-4 text-sm font-medium text-red-800" role="alert">
                  {deleteError}
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  onClick={handleDeleteAccount}
                  disabled={deleteBusy}
                  className="btn bg-red-800 text-white hover:bg-red-900"
                >
                  {deleteBusy ? 'Deleting...' : 'Yes, Delete Account'}
                </button>
                <button
                  onClick={() => {
                    setShowDeleteModal(false);
                    setDeleteError(null);
                  }}
                  disabled={deleteBusy}
                  className="btn-outline"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
