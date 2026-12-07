import { useEffect, useId, useRef, useState } from "react";
import { Bot, Cloud, Code2, CreditCard, GitBranch, Link2, Mail } from "lucide-react";
import Modal from "../../components/Modal";
import integrationsApi from "../../api/integrations";

const providers = [
  { id: "custom", name: "Custom API", description: "Connect any HTTP API", icon: Code2 },
  { id: "openai", name: "OpenAI", description: "AI / LLM APIs", icon: Bot, host: "api.openai.com", path: "/v1", auth: "BEARER_TOKEN" },
  { id: "s3", name: "AWS S3", description: "Public HTTP; no SigV4 signing", icon: Cloud },
  { id: "github", name: "GitHub", description: "GitHub REST API", icon: GitBranch, host: "api.github.com" },
  { id: "sendgrid", name: "SendGrid", description: "Email service", icon: Mail, host: "api.sendgrid.com", path: "/v3", auth: "BEARER_TOKEN" },
  { id: "stripe", name: "Stripe", description: "Payments & billing", icon: CreditCard, host: "api.stripe.com", path: "/v1", auth: "BEARER_TOKEN" },
];

export const authLabels = {
  NONE: "None (Public API)",
  API_KEY_HEADER: "API Key — Header",
  API_KEY_QUERY: "API Key — Query Parameter",
  BEARER_TOKEN: "Bearer Token",
};

export function integrationProvider(upstreams = []) {
  const matches = new Set();
  for (const api of upstreams) {
    try {
      const { hostname } = new URL(api.baseUrl);
      const provider = providers.find(({ host }) => host === hostname);
      if (provider) matches.add(provider.id);
      else if (/(^|\.)s3([.-][a-z0-9-]+)*\.amazonaws\.com$/.test(hostname)) matches.add("s3");
      else return providers[0];
    } catch {
      return providers[0];
    }
  }
  return matches.size === 1 ? providers.find(({ id }) => matches.has(id)) : providers[0];
}

export function ProviderIcon({ provider }) {
  const Icon = provider.icon;
  return <span className={`ix-provider-icon ix-provider-${provider.id}`}><Icon size={21} strokeWidth={1.7} aria-hidden="true" /></span>;
}

const initial = { name: "", upstream: "", baseUrl: "", path: "", type: "NONE", keyName: "", credential: "" };
const isNamedKey = (type) => type === "API_KEY_HEADER" || type === "API_KEY_QUERY";

export default function AddIntegrationModal({ orgId, projectId, onClose, onCreated }) {
  const id = useId();
  const [form, setForm] = useState(initial);
  const [providerId, setProviderId] = useState("custom");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const field = (key) => ({
    id: `${id}-${key}`,
    value: form[key],
    onChange: (event) => {
      const value = event.target.value;
      setForm((current) => key === "type"
        ? { ...current, type: value, keyName: "", credential: "" }
        : { ...current, [key]: value });
    },
  });

  function choosePreset(provider) {
    const previous = providers.find(({ id }) => id === providerId);
    const defaults = (preset) => ({
      name: preset.id === "custom" ? "" : preset.name,
      baseUrl: preset.host ? `https://${preset.host}` : "",
      path: preset.path ?? "",
      type: preset.auth ?? "NONE",
    });
    const oldValues = defaults(previous);
    const newValues = defaults(provider);
    setProviderId(provider.id);
    setError("");
    setForm((current) => ({
      ...current,
      ...Object.fromEntries(Object.keys(newValues).map((key) => [
        key, current[key] === oldValues[key] || !current[key] ? newValues[key] : current[key],
      ])),
      keyName: "",
      credential: "",
    }));
  }

  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    const name = form.name.trim();
    const baseUrl = form.baseUrl.trim();
    const path = form.path.trim();
    const keyName = form.keyName.trim();
    const credential = form.credential.trim();
    if (!name || !baseUrl || (isNamedKey(form.type) && !keyName) || (form.type !== "NONE" && !credential)) {
      setError("Complete the required integration and authentication fields.");
      return;
    }

    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const { data } = await integrationsApi.create(orgId, projectId, {
        name,
        upstreamApiName: form.upstream.trim() || `${name} API`,
        baseUrl,
        path: path ? (path.startsWith("/") ? path : `/${path}`) : "/",
        authentication: { type: form.type, ...(isNamedKey(form.type) ? { keyName } : {}) },
        ...(form.type !== "NONE" ? { upstreamCredential: credential } : {}),
      });
      if (mounted.current) onCreated(data?.data?.integration?._id);
    } catch (err) {
      if (mounted.current) {
        setForm((current) => ({ ...current, credential: "" }));
        const message = err.response?.data?.message;
        setError(message && credential ? String(message).split(credential).join("[redacted]") : message || "Failed to create integration.");
      }
    } finally {
      submitting.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  function close() {
    if (!submitting.current) onClose();
  }

  return (
    <div className="ix-dialog ix-create-dialog">
      <Modal isOpen onClose={close} size="xl" title={<><Link2 size={23} aria-hidden="true" />Add Integration</>}>
        <p className="ix-create-description">Connect a third-party service or your own upstream API.</p>
        <form onSubmit={submit}>
          <div className="ix-create-columns">
            <fieldset className="ix-presets" disabled={busy}>
              <legend>Select Provider</legend>
              {providers.map((provider) => (
                <label className="ix-preset" key={provider.id}>
                  <ProviderIcon provider={provider} />
                  <span><strong>{provider.name}</strong><small>{provider.description}</small></span>
                  <input type="radio" name={`${id}-provider`} checked={provider.id === providerId} onChange={() => choosePreset(provider)} />
                </label>
              ))}
            </fieldset>
            <fieldset className="ix-create-fields" disabled={busy}>
              <legend>Integration Details</legend>
              {error && <p className="ix-error" role="alert">{error}</p>}
              <label htmlFor={`${id}-name`}>Integration Name *</label>
              <input {...field("name")} placeholder="e.g. OpenWeather Service, Stripe Billing" required />
              <h3>Initial Upstream API Configuration</h3>
              <label htmlFor={`${id}-upstream`}>Upstream API Name (Optional)</label>
              <input {...field("upstream")} placeholder="e.g. Weather Forecast Endpoint" aria-describedby={`${id}-upstream-help`} />
              <small id={`${id}-upstream-help`}>Defaults to the integration name with “API” appended.</small>
              <div className="ix-field-pair">
                <div>
                  <label htmlFor={`${id}-baseUrl`}>Upstream Base URL *</label>
                  <input {...field("baseUrl")} type="url" placeholder="https://api.example.com" required aria-describedby={`${id}-base-help`} />
                  <small id={`${id}-base-help`}>Root URL of the destination API.</small>
                </div>
                <div>
                  <label htmlFor={`${id}-path`}>Upstream Path</label>
                  <input {...field("path")} placeholder="/v1/forecast" aria-describedby={`${id}-path-help`} />
                  <small id={`${id}-path-help`}>Defaults to <code>/</code>.</small>
                </div>
              </div>
              <label htmlFor={`${id}-type`}>Authentication Type</label>
              <select {...field("type")}>{Object.entries(authLabels).map(([type, label]) => <option key={type} value={type}>{label}</option>)}</select>
              {isNamedKey(form.type) && (
                <>
                  <label htmlFor={`${id}-keyName`}>{form.type === "API_KEY_QUERY" ? "Query Parameter Name *" : "Header Name *"}</label>
                  <input {...field("keyName")} required />
                </>
              )}
              {form.type !== "NONE" && (
                <>
                  <label htmlFor={`${id}-credential`}>{form.type === "BEARER_TOKEN" ? "Bearer Token *" : "API Key Credential *"}</label>
                  <input {...field("credential")} type="password" autoComplete="new-password" required />
                </>
              )}
            </fieldset>
          </div>
          <div className="ix-dialog-actions">
            <button type="button" className="ix-button" onClick={close} disabled={busy}>Cancel</button>
            <button type="submit" className="ix-button ix-primary" disabled={busy}>{busy ? "Creating…" : "Create Integration"}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
