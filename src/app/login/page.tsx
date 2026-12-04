import { ArrowUpRight, LockKeyhole, ShieldCheck } from "lucide-react";
import { LoginForm } from "@/components/login-form";
import { GuestAccessButton } from "@/components/guest-access-button";

export const metadata = { title: "Sign in · PULSE" };

const rhythm = [
  { label: "Move", value: "72%", width: "72%" },
  { label: "Refuel", value: "58%", width: "58%" },
  { label: "Reset", value: "90%", width: "90%" },
];

export default function LoginPage() {
  const configured = Boolean(process.env.AUTH_SECRET && process.env.PULSE_OWNER_USERNAME && process.env.PULSE_OWNER_PASSWORD_HASH && process.env.MONGODB_URI);
  return <main className="lg-page">
    <div className="lg-backdrop" aria-hidden="true"/>
    <header className="lg-top">
      <a className="lg-brand" href="/" aria-label="PULSE home">
        <svg viewBox="0 0 64 64" width="30" height="30" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#0e1d18"/><path d="M9 35h11l7-18 9 30 7-12h12" fill="none" stroke="#7ef0c4" strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round"/></svg>
        <span>PULSE</span>
      </a>
      <span className="lg-secure"><ShieldCheck size={14}/> Private access</span>
    </header>

    <div className="lg-layout">
      <section className="lg-story" aria-labelledby="lg-headline">
        <p className="lg-kicker"><i/> Your day, in rhythm</p>
        <h1 id="lg-headline">Small signals.<br/><em>Stronger days.</em></h1>
        <p className="lg-lede">One private space for your habits, training, food and routines, kept in sync on every device.</p>

        <div className="lg-trace" aria-hidden="true">
          <svg viewBox="0 0 600 120" preserveAspectRatio="none">
            <path className="lg-trace-track" d="M0 62H140l10-8 10 8h40l12-44 16 92 14-70 10 22h50l10-8 10 8H600"/>
            <path className="lg-trace-line" pathLength="1" d="M0 62H140l10-8 10 8h40l12-44 16 92 14-70 10 22h50l10-8 10 8H600"/>
          </svg>
        </div>

        <ul className="lg-rhythm" aria-label="A sample of your daily rhythm">
          {rhythm.map((item, index) => <li key={item.label} style={{ "--d": `${index * 120 + 500}ms`, "--w": item.width } as React.CSSProperties}>
            <span>{item.label}</span><b>{item.value}</b><i><u/></i>
          </li>)}
        </ul>
      </section>

      <section className="lg-card-wrap" aria-labelledby="lg-title">
        <div className="lg-card">
          <div className="lg-card-top">
            <span className="lg-lock"><LockKeyhole size={16}/></span>
            <span className="lg-card-tag">Encrypted session</span>
          </div>
          <h2 id="lg-title">Welcome back</h2>
          <p className="lg-intro">Sign in to open your personal space.</p>
          <LoginForm configured={configured}/>
          <div className="lg-divider"><span>or</span></div>
          <GuestAccessButton/>
          <p className="lg-foot"><ShieldCheck size={13}/> Owner-only access · No public registration</p>
        </div>
        <p className="lg-help">Use the owner credentials set for this deployment. <ArrowUpRight size={12}/></p>
      </section>
    </div>
    <footer className="lg-footer"><span>PULSE · Personal life OS</span></footer>
  </main>;
}
