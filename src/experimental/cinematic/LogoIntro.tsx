import { useEffect, useMemo, useState } from "react";

// Intro: the MED26 logo is assembled tile by tile in random order, then the
// overlay fades away and calls onDone so the page underneath takes over.
const COLS = 37; // 1850 / 50
const ROWS = 17; // 850 / 50
const BUILD_MS = 3400; // time for all tiles to appear
const HOLD_MS = 900; // pause once the logo is complete
const FADE_MS = 1000; // overlay fade-out

// Deterministic pseudo-random so the assembly looks the same on every visit.
function seeded(index: number) {
  return ((index * 9301 + 49297) % 233280) / 233280;
}

export default function LogoIntro({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const logo = `${import.meta.env.BASE_URL}brand/med26-charcoal.png`;

  const tiles = useMemo(
    () =>
      Array.from({ length: COLS * ROWS }, (_, index) => ({
        index,
        delay: Math.round(seeded(index) * BUILD_MS),
      })),
    [],
  );

  useEffect(() => {
    const leave = window.setTimeout(() => setLeaving(true), BUILD_MS + HOLD_MS);
    const finish = window.setTimeout(onDone, BUILD_MS + HOLD_MS + FADE_MS);
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(finish);
    };
  }, [onDone]);

  return (
    <div className={`cine-intro ${leaving ? "is-leaving" : ""}`} role="img" aria-label="شعار MED26">
      <div
        className="cine-intro-logo"
        style={{ WebkitMaskImage: `url(${logo})`, maskImage: `url(${logo})` }}
      >
        <div className="cine-intro-grid" style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridTemplateRows: `repeat(${ROWS}, 1fr)` }}>
          {tiles.map((tile) => (
            <span key={tile.index} className="cine-intro-tile" style={{ animationDelay: `${tile.delay}ms` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
