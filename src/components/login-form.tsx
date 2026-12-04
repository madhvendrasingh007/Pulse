"use client";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, LoaderCircle, Lock, User } from "lucide-react";

export function LoginForm({ configured }: { configured: boolean }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shake, setShake] = useState(0);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const params = new URLSearchParams(window.location.search);
      const target = params.get("callbackUrl") || "/";
      const safeTarget = target.startsWith("/") && !target.startsWith("//") ? target : "/";
      const result = await signIn("credentials", { username, password, redirect: false, callbackUrl: safeTarget });
      if (result?.error || !result?.ok) { setError("Those details didn’t match the owner account. Please try again."); setShake(value => value + 1); return; }
      router.replace(safeTarget);
      router.refresh();
    } catch {
      setError("Sign-in is temporarily unavailable. Please try again."); setShake(value => value + 1);
    } finally { setBusy(false); }
  }

  return <form className="lg-form" onSubmit={submit} key={shake} data-shake={shake > 0 ? "true" : undefined}>
    {!configured && <p className="lg-error" role="status">Owner sign-in setup is incomplete. Add the required secrets and MongoDB connection from the deployment guide, then restart.</p>}
    <label className="lg-field"><span>Username</span>
      <span className="lg-input"><User size={16} aria-hidden="true"/><input autoComplete="username" type="text" required maxLength={80} value={username} onChange={e => setUsername(e.target.value)} placeholder="Your owner username" disabled={!configured}/></span>
    </label>
    <label className="lg-field"><span>Password</span>
      <span className="lg-input"><Lock size={16} aria-hidden="true"/><input autoComplete="current-password" type={visible ? "text" : "password"} required maxLength={256} value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" disabled={!configured}/>
        <button type="button" className="lg-eye" aria-label={visible ? "Hide password" : "Show password"} aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={16}/> : <Eye size={16}/>}</button></span>
    </label>
    {error && <p className="lg-error" role="alert">{error}</p>}
    <button className="lg-submit" disabled={!configured || busy}>{busy ? <><LoaderCircle className="lg-spin" size={17}/> Securing session…</> : <>Enter your space <ArrowRight size={17}/></>}</button>
  </form>;
}
