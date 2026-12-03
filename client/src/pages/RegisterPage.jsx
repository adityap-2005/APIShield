import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { AlertCircle, ArrowRight, Mail, Lock, UserRound } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AuthLayout, { AuthInput, AuthSubmit, GoogleAuthButton } from "../components/auth/AuthLayout";

const shortPasswordError = "Password must be at least 8 characters long.";
const longPasswordError = "Password cannot exceed 72 bytes.";
const mismatchError = "Passwords do not match.";

export default function RegisterPage() {
  const { user, isLoading, register } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const [isRegistered, setIsRegistered] = useState(false);

  if (!isLoading && user) {
    return <Navigate to="/dashboard" replace />;
  }

  const busy = loading || googleLoading;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!name || !email || !password) {
      setError("Please fill in all required fields.");
      return;
    }

    if (password.length < 8) {
      setError(shortPasswordError);
      return;
    }

    if (new TextEncoder().encode(password).length > 72) {
      setError(longPasswordError);
      return;
    }

    if (password !== confirmPassword) {
      setError(mismatchError);
      return;
    }

    try {
      setLoading(true);
      setError("");
      await register(name.trim(), email.trim(), password);
      setIsRegistered(true);
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (isRegistered) {
    return (
      <AuthLayout title="Account created successfully!">
        <div className="auth-success">
          <p>Your account email is <strong>{email}</strong>.</p>
          <p>You can sign in now.</p>
          <Link className="auth-primary" to="/login">Continue to Sign In <ArrowRight size={20} aria-hidden="true" /></Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Create your account" description="Get started with APIShield.">
      <form onSubmit={handleSubmit} className="auth-form auth-form-register">
        {error && <div role="alert" className="auth-notice"><AlertCircle size={17} aria-hidden="true" />{error}</div>}
        <AuthInput id="name" label="Full name" icon={UserRound} autoComplete="name" placeholder="Enter your full name"
          value={name} disabled={busy} required onChange={(event) => {
            setName(event.target.value);
            if (error) setError("");
          }} />
        <AuthInput id="email" label="Email" icon={Mail} type="email" autoComplete="email" placeholder="Enter your email"
          value={email} disabled={busy} required onChange={(event) => {
            setEmail(event.target.value);
            if (error) setError("");
          }} />
        <AuthInput id="password" label="Password" icon={Lock} type="password" autoComplete="new-password" placeholder="Create a password"
          value={password} disabled={busy} required invalid={error === shortPasswordError || error === longPasswordError} hint="At least 8 characters and no more than 72 bytes." onChange={(event) => {
            setPassword(event.target.value);
            if (error) setError("");
          }} />
        <AuthInput id="confirmPassword" label="Confirm password" icon={Lock} type="password" autoComplete="new-password" placeholder="Re-enter your password"
          value={confirmPassword} disabled={busy} required invalid={error === mismatchError} onChange={(event) => {
            setConfirmPassword(event.target.value);
            if (error) setError("");
          }} />
        <AuthSubmit disabled={busy} busy={loading}>{loading ? "Creating account..." : "Create account"}</AuthSubmit>
      </form>
      <GoogleAuthButton disabled={loading} loading={googleLoading} onStart={setGoogleLoading} />
      <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
    </AuthLayout>
  );
}
