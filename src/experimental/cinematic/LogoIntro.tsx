import { useEffect, useState, type CSSProperties } from "react";

// Cinematic intro: light blooms from the centre and the MED26 mark develops
// out of it, going from soft and blurred to sharp. Then the overlay fades away.
const REVEAL_MS = 3600; // light opens and the logo comes into focus
const HOLD_MS = 900; // pause on the finished logo
const FADE_MS = 1000; // overlay fade-out

export default function LogoIntro({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const logo = `${import.meta.env.BASE_URL}brand/med26-charcoal.png`;

  useEffect(() => {
    const leave = window.setTimeout(() => setLeaving(true), REVEAL_MS + HOLD_MS);
    const finish = window.setTimeout(onDone, REVEAL_MS + HOLD_MS + FADE_MS);
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(finish);
    };
  }, [onDone]);

  return (
    <div className={`cine-intro ${leaving ? "is-leaving" : ""}`} role="img" aria-label="شعار MED26">
      <div className="cine-intro-glow" aria-hidden="true" />
      <div className="cine-intro-stack" style={{ "--logo": `url(${logo})` } as CSSProperties}>
        <div className="cine-intro-logo" />
        <div className="cine-intro-cover" />
      </div>
      <div className="cine-intro-streak" aria-hidden="true" />
    </div>
  );
}
