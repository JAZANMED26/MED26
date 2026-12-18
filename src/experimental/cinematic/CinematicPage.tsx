import { lazy, Suspense, useCallback, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Link } from "react-router-dom";
import LogoIntro from "./LogoIntro";
import "./cinematic.css";

// Experimental trial page at /cinematic. Self-contained: removing this folder,
// its route in App.tsx, and the three packages reverts the trial completely.
const Scene3D = lazy(() => import("./Scene3D"));

const TITLE = "مساحةٌ لفهمٍ أعمق";

export default function CinematicPage() {
  // Split by word, not letter: splitting Arabic letters breaks their joining.
  const words = TITLE.split(" ");
  const [introOver, setIntroOver] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const finishIntro = useCallback(() => setIntroOver(true), []);

  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--px", String((event.clientX - rect.left) / rect.width - 0.5));
    event.currentTarget.style.setProperty("--py", String((event.clientY - rect.top) / rect.height - 0.5));
  };

  return (
    <div className="cine-root" onPointerMove={onMove} dir="rtl" lang="ar">
      <div className="cine-kenburns" aria-hidden="true" />
      <div className="cine-glow" aria-hidden="true" />
      <Suspense fallback={null}>
        <Scene3D />
      </Suspense>
      <div className="cine-vignette" aria-hidden="true" />
      <div className="cine-grain" aria-hidden="true" />

      {!introOver && <LogoIntro onDone={finishIntro} />}
      <div className="cine-bar cine-bar-top" aria-hidden="true" />
      <div className="cine-bar cine-bar-bottom" aria-hidden="true" />

      <main className="cine-content">
        <p className="cine-kicker">مساحتك للتعلّم الطبي</p>
        <h1 className="cine-mark" aria-label="MED26">MED26</h1>
        <p className="cine-title" aria-label={TITLE}>
          {words.map((word, index) => (
            <span
              key={`${word}-${index}`}
              className="cine-letter"
              style={{ animationDelay: `${1.4 + index * 0.35}s` }}
              aria-hidden="true"
            >
              {word}
            </span>
          ))}
        </p>
        <div className="cine-actions">
          <Link to="/entry" className="cine-btn cine-btn-primary">ادخل المنصة</Link>
          <Link to="/" className="cine-btn">الموقع الأساسي</Link>
        </div>
        <p className="cine-note">تجربة تجريبية — لم تُدمج في الموقع بعد</p>
      </main>
    </div>
  );
}
