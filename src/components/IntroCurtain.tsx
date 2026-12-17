import { useEffect, useState } from "react";

export default function IntroCurtain() {
  const [visible, setVisible] = useState(() => {
    try { return sessionStorage.getItem("med26-intro-seen") !== "1"; } catch { return true; }
  });
  const [opening, setOpening] = useState(false);
  const close = () => {
    setOpening(true);
    window.setTimeout(() => {
      try { sessionStorage.setItem("med26-intro-seen", "1"); } catch { /* storage unavailable */ }
      setVisible(false);
    }, 1050);
  };
  useEffect(() => { if (visible) { const timer = window.setTimeout(close, 3200); return () => window.clearTimeout(timer); } }, [visible]);
  if (!visible) return null;
  return <div className={`med26-intro-curtain ${opening ? "is-opening" : ""}`} role="dialog" aria-label="تهيئة موقع MED26" onClick={close}>
    <div className="med26-curtain-glow" />
    <div className="med26-curtain-logo" aria-hidden="true"><span className="med26-curtain-mark">MED26</span><small>مساحتك للتعلّم الطبي</small></div>
    <div className="med26-curtain-title">مساحةٌ لفهمٍ أعمق</div>
    <div className="med26-curtain-line"><span /><b>جاري تهيئة مساحتك</b><span /></div>
    <button type="button" className="med26-curtain-skip" onClick={(event) => { event.stopPropagation(); close(); }}>اضغط للدخول الآن</button>
  </div>;
}
