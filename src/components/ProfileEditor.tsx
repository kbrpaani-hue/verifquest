import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { useProgress } from '../state/ProgressContext';
import { MAX_NAME_LENGTH, sanitizeAvatar, sanitizeName } from '../lib/profile';
import type { AvatarId } from '../types';
import { Avatar, AvatarPicker } from './Avatar';

/**
 * Edit the local profile (display name + badge). Shared by Settings and the Account page.
 * `idPrefix` keeps input ids unique when more than one editor is mounted.
 */
export function ProfileEditor({ idPrefix = 'profile' }: { idPrefix?: string }) {
  const { state, updateProfile } = useProgress();
  const [name, setName] = useState(state.profile.name);
  const [avatar, setAvatar] = useState<AvatarId>(state.profile.avatar);
  const [saved, setSaved] = useState(false);

  // Keep the form in step if the profile changes elsewhere (another tab, cloud pull, import).
  useEffect(() => {
    setName(state.profile.name);
    setAvatar(state.profile.avatar);
  }, [state.profile.name, state.profile.avatar]);

  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(false), 2600);
    return () => window.clearTimeout(timer);
  }, [saved]);

  const previewName = sanitizeName(name) || state.profile.name || 'Engineer';
  const cleanName = sanitizeName(name);
  const cleanAvatar = sanitizeAvatar(avatar);
  const dirty = cleanName !== state.profile.name || cleanAvatar !== state.profile.avatar;

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!cleanName && state.profile.name) {
      // Blank field keeps the current name instead of replacing it with a fallback.
      updateProfile({ avatar: cleanAvatar });
      setName(state.profile.name);
    } else {
      updateProfile({ name: cleanName, avatar: cleanAvatar });
      setName(cleanName || 'Engineer');
    }
    setSaved(true);
  }

  return (
    <form className="profile-editor" onSubmit={onSubmit} noValidate>
      <div className="profile-preview" aria-live="polite">
        <Avatar id={cleanAvatar} size="xl" />
        <div className="profile-preview-text">
          <strong>{previewName}</strong>
          <span className="muted small">This name and badge appear on your dashboard and account.</span>
        </div>
      </div>

      <div className="settings-row">
        <div className="settings-field">
          <label htmlFor={`${idPrefix}-name`}>Display name</label>
          <input
            id={`${idPrefix}-name`}
            className="auth-input"
            type="text"
            value={name}
            maxLength={MAX_NAME_LENGTH}
            autoComplete="nickname"
            placeholder="e.g. Ananya"
            onChange={(e) => setName(e.target.value)}
          />
          <p className="muted small">Up to {MAX_NAME_LENGTH} characters. Leave it blank to keep your current name.</p>
        </div>

        <div className="settings-field">
          <span id={`${idPrefix}-avatar-label`} className="field-label">
            Badge
          </span>
          <AvatarPicker value={cleanAvatar} onChange={setAvatar} labelledBy={`${idPrefix}-avatar-label`} />
        </div>
      </div>

      <div className="settings-actions profile-actions">
        <button type="submit" className="btn btn-primary">
          <Save size={16} /> Save profile
        </button>
        {saved && (
          <span className="inline-msg ok" role="status">
            <CheckCircle2 size={15} /> Profile saved
          </span>
        )}
        {!saved && dirty && <span className="muted small">Unsaved changes</span>}
      </div>
    </form>
  );
}
