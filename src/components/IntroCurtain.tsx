import { useEffect, useState, type ComponentType } from "react";
import { useLocation } from "react-router-dom";

// Home-page intro. Loads the cinematic intro (and three.js) only when it is needed,
// so the main bundle stays light.
export default function IntroCurtain() {
  // The gateway is the home page only; other pages never show it.
  const { pathname } = useLocation();
  const [Intro, setIntro] = useState<ComponentType | null>(null);
  useEffect(() => {
    let alive = true;
    import("./CinematicIntro").then((module) => {
      if (alive) setIntro(() => module.default);
    });
    return () => {
      alive = false;
    };
  }, []);
  return Intro && pathname === "/" ? <Intro /> : null;
}
