import { useEffect, useRef, useState } from "react";
import { changePassword, updateProfile } from "../services/api.js";
import "./profileSetting.css";

const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 20;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

export default function ProfileSettings({ user, onClose, onProfileUpdated }) {
  const dialogRef = useRef(null);
  const [name, setName] = useState(user?.name || "");
  const [nameError, setNameError] = useState("");
  const [nameMessage, setNameMessage] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  // The native modal keeps keyboard focus within the account settings dialog.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();

    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  async function handleNameSubmit(event) {
    event.preventDefault();
    const normalizedName = name.trim();

    if (
      normalizedName.length < MIN_NAME_LENGTH ||
      normalizedName.length > MAX_NAME_LENGTH
    ) {
      setNameError(
        `Name must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters.`,
      );
      setNameMessage("");
      return;
    }

    setSavingName(true);
    setNameError("");
    setNameMessage("");
    try {
      const updatedUser = await updateProfile({ name: normalizedName });
      onProfileUpdated(updatedUser);
      setName(updatedUser.name);
      setNameMessage("Name updated.");
    } catch (error) {
      setNameError(error.message || "Unable to update your name.");
    } finally {
      setSavingName(false);
    }
  }

  // Name and password updates stay separate so each can be saved independently.
  async function handlePasswordSubmit(event) {
    event.preventDefault();

    if (newPassword !== confirmPassword) {
      setPasswordError("The new passwords do not match.");
      setPasswordMessage("");
      return;
    }

    if (
      newPassword.length < MIN_PASSWORD_LENGTH ||
      newPassword.length > MAX_PASSWORD_LENGTH
    ) {
      setPasswordError(
        `New password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
      );
      setPasswordMessage("");
      return;
    }

    setSavingPassword(true);
    setPasswordError("");
    setPasswordMessage("");
    try {
      const result = await changePassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage(result.message || "Password updated.");
    } catch (error) {
      setPasswordError(error.message || "Unable to change your password.");
    } finally {
      setSavingPassword(false);
    }
  }

  function handleCancel(event) {
    event.preventDefault();
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className="profile-settings-dialog"
      aria-labelledby="profile-settings-title"
      onCancel={handleCancel}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <header className="profile-settings-header">
        <div>
          <h2 id="profile-settings-title">Edit profile</h2>
          <p>Update your account name or password.</p>
        </div>
        <button
          type="button"
          className="profile-settings-close"
          onClick={onClose}
          aria-label="Close profile settings"
        >
          Close
        </button>
      </header>

      {/* Changing the name does not require the user's current password. */}
      <form className="profile-settings-form" onSubmit={handleNameSubmit}>
        <h3>Display name</h3>
        <label htmlFor="profile-name">Name</label>
        <input
          id="profile-name"
          type="text"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setNameError("");
            setNameMessage("");
          }}
          minLength={MIN_NAME_LENGTH}
          maxLength={MAX_NAME_LENGTH}
          autoComplete="name"
          required
        />
        {nameError && (
          <p className="profile-settings-error" role="alert">
            {nameError}
          </p>
        )}
        {nameMessage && (
          <p className="profile-settings-success" role="status">
            {nameMessage}
          </p>
        )}
        <button
          className="profile-settings-submit"
          type="submit"
          disabled={savingName || name.trim() === user?.name}
        >
          {savingName ? "Saving..." : "Save name"}
        </button>
      </form>

      {/* Password changes verify the existing password before saving a new one. */}
      <form className="profile-settings-form" onSubmit={handlePasswordSubmit}>
        <h3>Change password</h3>
        <label htmlFor="current-password">Current password</label>
        <input
          id="current-password"
          type="password"
          value={currentPassword}
          onChange={(event) => {
            setCurrentPassword(event.target.value);
            setPasswordError("");
            setPasswordMessage("");
          }}
          autoComplete="current-password"
          maxLength={MAX_PASSWORD_LENGTH}
          required
        />
        <label htmlFor="new-password">New password</label>
        <input
          id="new-password"
          type="password"
          value={newPassword}
          onChange={(event) => {
            setNewPassword(event.target.value);
            setPasswordError("");
            setPasswordMessage("");
          }}
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          maxLength={MAX_PASSWORD_LENGTH}
          required
        />
        <label htmlFor="confirm-password">Confirm new password</label>
        <input
          id="confirm-password"
          type="password"
          value={confirmPassword}
          onChange={(event) => {
            setConfirmPassword(event.target.value);
            setPasswordError("");
            setPasswordMessage("");
          }}
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          maxLength={MAX_PASSWORD_LENGTH}
          required
        />
        {passwordError && (
          <p className="profile-settings-error" role="alert">
            {passwordError}
          </p>
        )}
        {passwordMessage && (
          <p className="profile-settings-success" role="status">
            {passwordMessage}
          </p>
        )}
        <button
          className="profile-settings-submit"
          type="submit"
          disabled={savingPassword}
        >
          {savingPassword ? "Saving..." : "Change password"}
        </button>
      </form>
    </dialog>
  );
}
