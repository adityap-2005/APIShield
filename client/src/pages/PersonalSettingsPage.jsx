import "./console-detail.css";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ConfirmModal from "../components/ConfirmModal";

export default function PersonalSettingsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  async function logoutAll() {
    setPending(true);
    setLogoutError("");
    try {
      await logout(true);
      navigate("/login", { replace: true });
    } catch (error) {
      setLogoutError(error.response?.data?.message || "Could not sign out all devices.");
    } finally {
      setPending(false);
      setConfirming(false);
    }
  }

  return (
    <div className="console-detail">
      <header className="console-detail-header">
        <h1>Personal settings</h1>
        <p>Manage your account and active sessions.</p>
      </header>

      <div className="console-detail-account">
        <section className="console-detail-panel p-5 space-y-3" aria-labelledby="personal-account-heading">
          <h2 id="personal-account-heading" className="text-base font-semibold">Account</h2>
          <p className="break-all text-sm text-gray-300">{user?.email}</p>
          <Link to="/profile" className="btn-secondary">Open profile</Link>
        </section>

        <section className="console-detail-panel p-5 space-y-3" aria-labelledby="personal-sessions-heading">
          <h2 id="personal-sessions-heading" className="text-base font-semibold">Sessions</h2>
          <p className="text-sm text-gray-300">End all sessions for this account, including the one on this device.</p>
          {logoutError && <p role="alert" className="text-sm text-red-300">{logoutError}</p>}
          <button type="button" className="btn-secondary" onClick={() => setConfirming(true)}>Sign out all devices</button>
        </section>
      </div>

      <ConfirmModal
        isOpen={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={logoutAll}
        title="Sign out all devices?"
        description="You’ll need to sign in again on every device."
        confirmText="Sign out all devices"
        variant="warning"
        loading={pending}
      />
    </div>
  );
}
