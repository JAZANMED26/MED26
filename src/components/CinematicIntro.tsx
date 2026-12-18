import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import * as THREE from "three";
import "./cinematic-intro.css";

// Cinematic intro for the home page. The MED26 logo is built from particles in
// stages (word, DNA, heart, ECG, subtitle), merges into the crisp logo, and then
// becomes a translucent watermark behind the gateway title. Shown once per session.
const LOGO_W = 1850;
const LOGO_H = 850;
const WORLD_W = 60;
const PLANE_H = WORLD_W * (LOGO_H / LOGO_W);
const SAMPLE = 3;
const FLY_TIME = 1.1;
const DEPTH = 5;
const SEEN_KEY = "med26-cinematic-intro-seen";
const WATERMARK_OPACITY = 0.45;

// Build order by region (image-pixel rectangles). Earlier = built first.
const STAGES = [
  { rect: [220, 90, 1330, 470], start: 0.25 }, // word
  { rect: [1330, 90, 1800, 620], start: 1.0 }, // DNA
  { rect: [60, 80, 300, 600], start: 1.7 }, // heart
  { rect: [220, 470, 1010, 610], start: 2.3 }, // ECG line
  { rect: [690, 640, 1780, 760], start: 2.9 }, // subtitle
];
const BUILD_END = 4.1;
const MERGE_START = 4.2;
const MERGE_END = 5.0;
const HERO_AT = 5.3;
const HERO_SHOW_AT = 5.9;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);

type Particles = {
  geo: THREE.BufferGeometry;
  mat: THREE.PointsMaterial;
  position: Float32Array;
  start: Float32Array;
  target: Float32Array;
  stageStart: Float32Array;
  count: number;
};

function stageStartFor(x: number, y: number) {
  for (const s of STAGES) {
    const [x0, y0, x1, y1] = s.rect;
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1) return s.start;
  }
  return STAGES[0].start;
}

export default function CinematicIntro() {
  // The animation plays once per browser tab session. Reloads and pull-to-refresh show the still gateway.
  const [seenBefore] = useState(() => {
    try {
      return sessionStorage.getItem(SEEN_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [heroShown, setHeroShown] = useState(seenBefore);
  const [leaving, setLeaving] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const skipRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (seenBefore) return;
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* storage unavailable */
    }
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    } catch {
      // No WebGL: show the finished gateway straight away.
      setHeroShown(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x050406, 1);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000);
    camera.position.set(0, 0, 150);
    const resize = () => {
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener("resize", resize);

    // Background dust for depth.
    const dustGeo = new THREE.BufferGeometry();
    {
      const n = 1800;
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const r = 80 + Math.random() * 260;
        const th = Math.random() * Math.PI * 2;
        const ph = Math.acos(2 * Math.random() - 1);
        pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
        pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
        pos[i * 3 + 2] = r * Math.cos(ph);
      }
      dustGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    }
    const dustMat = new THREE.PointsMaterial({ color: 0xc9a3ab, size: 0.5, transparent: true, opacity: 0.5, depthWrite: false });
    scene.add(new THREE.Points(dustGeo, dustMat));

    const logoGroup = new THREE.Group();
    scene.add(logoGroup);

    let particles: Particles | null = null;
    let plane: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
    let frame = 0;
    let cancelled = false;
    const clock = new THREE.Clock();
    // Skip jumps the animation forward to the finished gateway, staying on this new entry.
    let skipRequested = false;
    let timeOffset = 0;
    skipRef.current = () => {
      skipRequested = true;
    };
    let px = 0;
    let py = 0;
    const onPointer = (e: PointerEvent) => {
      px = (e.clientX / window.innerWidth - 0.5) * 2;
      py = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointer);

    const img = new Image();
    img.src = `${import.meta.env.BASE_URL}brand/med26-charcoal.png`;
    img.onload = () => {
      if (cancelled) return;
      build(img);
      frame = requestAnimationFrame(loop);
    };

    function build(source: HTMLImageElement) {
      const c = document.createElement("canvas");
      c.width = LOGO_W;
      c.height = LOGO_H;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(source, 0, 0, LOGO_W, LOGO_H);
      const alphaData = ctx.getImageData(0, 0, LOGO_W, LOGO_H);
      const alpha = alphaData.data;
      // Recolour the logo to the brand red, keeping transparency.
      for (let i = 0; i < alpha.length; i += 4) {
        alpha[i] = 139;
        alpha[i + 1] = 35;
        alpha[i + 2] = 55;
      }
      ctx.putImageData(alphaData, 0, 0);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      plane = new THREE.Mesh(
        new THREE.PlaneGeometry(WORLD_W, PLANE_H),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }),
      );
      logoGroup.add(plane);

      const pts: number[] = [];
      for (let y = 0; y < LOGO_H; y += SAMPLE) {
        for (let x = 0; x < LOGO_W; x += SAMPLE) {
          if (alpha[(y * LOGO_W + x) * 4 + 3] > 140) pts.push(x, y);
        }
      }
      const count = pts.length / 2;
      const target = new Float32Array(count * 3);
      const start = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const stageStart = new Float32Array(count);
      const base = new THREE.Color(0x8b2337);
      const hi = new THREE.Color(0xd4465f);
      const col = new THREE.Color();
      for (let i = 0; i < count; i++) {
        const x = pts[i * 2];
        const y = pts[i * 2 + 1];
        target[i * 3] = (x / LOGO_W - 0.5) * WORLD_W;
        target[i * 3 + 1] = -(y / LOGO_H - 0.5) * PLANE_H;
        target[i * 3 + 2] = (Math.random() - 0.5) * DEPTH;
        const r = 90 + Math.random() * 120;
        const th = Math.random() * Math.PI * 2;
        const ph = Math.acos(2 * Math.random() - 1);
        start[i * 3] = r * Math.sin(ph) * Math.cos(th);
        start[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
        start[i * 3 + 2] = r * Math.cos(ph);
        stageStart[i] = stageStartFor(x, y) + Math.random() * 0.3;
        col.copy(base).lerp(hi, Math.random() * 0.35);
        colors[i * 3] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;
      }
      const geo = new THREE.BufferGeometry();
      const position = new Float32Array(start);
      geo.setAttribute("position", new THREE.BufferAttribute(position, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      const mat = new THREE.PointsMaterial({ size: 0.34, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false });
      logoGroup.add(new THREE.Points(geo, mat));
      particles = { geo, mat, position, start, target, stageStart, count };
    }

    function updateParticles(t: number, p: Particles) {
      for (let i = 0; i < p.count; i++) {
        const k = clamp01((t - p.stageStart[i]) / FLY_TIME);
        const e = ease(k);
        const swirl = Math.sin(k * Math.PI) * 6;
        for (let a = 0; a < 3; a++) {
          p.position[i * 3 + a] = p.start[i * 3 + a] + (p.target[i * 3 + a] - p.start[i * 3 + a]) * e;
        }
        p.position[i * 3] += Math.cos(k * Math.PI * 2) * swirl * (1 - e);
        p.position[i * 3 + 1] += Math.sin(k * Math.PI * 2) * swirl * (1 - e);
      }
      p.geo.attributes.position.needsUpdate = true;
    }

    function loop() {
      if (cancelled) return;
      const raw = clock.getElapsedTime();
      if (skipRequested) {
        timeOffset = Math.max(timeOffset, HERO_SHOW_AT + 1.5 - raw);
        skipRequested = false;
      }
      const t = raw + timeOffset;
      if (particles) updateParticles(t, particles);

      const merge = clamp01((t - MERGE_START) / (MERGE_END - MERGE_START));
      if (particles) particles.mat.opacity = 0.9 * (1 - merge);

      const watch = ease(clamp01((t - HERO_AT) / 1.6));
      if (plane) plane.material.opacity = merge * (1 - watch) + WATERMARK_OPACITY * watch;

      const visibleWidth = 2 * 150 * Math.tan(THREE.MathUtils.degToRad(25)) * camera.aspect;
      const watermarkScale = THREE.MathUtils.clamp((visibleWidth * 0.95) / WORLD_W, 0.8, 3.6);
      logoGroup.scale.setScalar(THREE.MathUtils.lerp(1, watermarkScale, watch));

      const dolly = clamp01((t - 0.2) / 3.4);
      const zoomEase = 1 - Math.pow(1 - dolly, 3);
      const free = 1 - watch;
      const orbit = Math.max(0, t - BUILD_END) * 0.12 * free;
      camera.position.x = Math.sin(orbit) * 22 * free + px * 4 * free;
      camera.position.y = Math.cos(orbit * 0.6) * 5 * free - py * 3 * free;
      camera.position.z = 150 - 70 * zoomEase * free;
      camera.lookAt(0, 0, 0);
      logoGroup.rotation.y = Math.sin(t * 0.4) * 0.08 * free + px * 0.05 * free;
      logoGroup.rotation.x = py * 0.03 * free;

      if (t > HERO_SHOW_AT) setHeroShown(true);
      renderer.render(scene, camera);
      frame = requestAnimationFrame(loop);
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointer);
      dustGeo.dispose();
      dustMat.dispose();
      particles?.geo.dispose();
      particles?.mat.dispose();
      if (plane) {
        plane.geometry.dispose();
        plane.material.map?.dispose();
        plane.material.dispose();
      }
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seenBefore]);

  const dismiss = () => {
    setLeaving(true);
  };

  const skip = () => {
    skipRef.current?.();
    setHeroShown(true);
  };

  return (
    <div className={`cine-gateway ${leaving ? "is-leaving" : ""} ${seenBefore ? "is-still" : ""}`} role="dialog" aria-label="بوابة قناة التجميعات والتدريبات MED26">
      <div className="cine-gateway-vignette" aria-hidden="true" />
      <div className="cine-gateway-grain" aria-hidden="true" />
      <div className="cine-gateway-bar cine-gateway-bar-top" aria-hidden="true" />
      <div className="cine-gateway-bar cine-gateway-bar-bottom" aria-hidden="true" />
      {seenBefore ? <div className="cine-gateway-still" aria-hidden="true" /> : null}
      <canvas ref={canvasRef} className="cine-gateway-canvas" aria-hidden="true" />

      <section className={`cine-gateway-hero ${heroShown ? "is-shown" : ""}`}>
        <h1>
          بوابة قناة التجميعات والتدريبات <span className="cine-gateway-mark">MED26</span>
        </h1>
        <div className="cine-gateway-actions">
          <Link className="cine-gateway-btn" to="/entry" onClick={dismiss}>
            ادخل المنصة
          </Link>
        </div>
      </section>

      {seenBefore ? null : <button type="button" className="cine-gateway-skip" onClick={skip}>
        تخطي المدخل
      </button>}
    </div>
  );
}
