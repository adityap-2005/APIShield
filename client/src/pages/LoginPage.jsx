import { useState } from "react";
import { Link, useNavigate, Navigate } from "react-router-dom";
import { AlertCircle, Mail, Lock } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AuthLayout, { AuthInput, AuthSubmit, GoogleAuthButton } from "../components/auth/AuthLayout";

export default function LoginPage() {
  const { user, isLoading, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const [isUnverified, setIsUnverified] = useState(false);

  if (!isLoading && user) {
    return <Navigate to="/dashboard" replace />;
  }

  const busy = loading || googleLoading;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!email || !password) {
      setError("Please fill in all fields.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setIsUnverified(false);
      await login(email.trim(), password);
      navigate("/dashboard");
    } catch (err) {
      const errorMsg = err.response?.data?.message || "Invalid email or password";
      setError(errorMsg);

      if (
        err.response?.status === 403 &&
        errorMsg.toLowerCase().includes("verify")
      ) {
        setIsUnverified(true);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Welcome back" description="Sign in to your APIShield account">
      <form onSubmit={handleSubmit} className="auth-form">
        {error && !isUnverified && (
          <div role="alert" className="auth-notice"><AlertCircle size={17} aria-hidden="true" />{error}</div>
        )}
        {isUnverified && (
          <div role="alert" className="auth-notice auth-notice-warning">
            <AlertCircle size={17} aria-hidden="true" />
            <div>
              <strong>Email Verification Required</strong>
              <p>Please check your inbox and verify your email address before signing in.</p>
            </div>
          </div>
        )}
        <AuthInput id="email" label="Email" icon={Mail} type="email" autoComplete="email" placeholder="Enter your email"
          value={email} disabled={busy} required onChange={(event) => {
            setEmail(event.target.value);
            if (isUnverified) setIsUnverified(false);
            if (error) setError("");
          }} />
        <AuthInput id="password" label="Password" icon={Lock} type="password" autoComplete="current-password" placeholder="Enter your password"
          value={password} disabled={busy} required onChange={(event) => {
            setPassword(event.target.value);
            if (error) setError("");
          }} />
        <AuthSubmit disabled={busy} busy={loading}>{loading ? "Signing in..." : "Continue"}</AuthSubmit>
      </form>
      <GoogleAuthButton disabled={loading} loading={googleLoading} onStart={setGoogleLoading} />
      <p className="auth-switch">Don't have an account? <Link to="/register">Create one</Link></p>
    </AuthLayout>
  );
}
