import { useEffect, useRef } from "react";
import * as THREE from "three";

// Experimental 3D scene: a slowly turning double helix in the site's accent red.
// Loaded lazily by CinematicPage so it never weighs down the main bundle.
const ACCENT = new THREE.Color(139 / 255, 35 / 255, 55 / 255);

export default function Scene3D() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      // WebGL unavailable: the CSS backdrop still carries the page.
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0, 11);

    const resize = () => {
      const width = host.clientWidth || 1;
      const height = host.clientHeight || 1;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    // Lighting: dim ambient, a red key light, and a cool rim light for depth.
    scene.add(new THREE.AmbientLight(0xffffff, 0.35));
    const key = new THREE.PointLight(ACCENT, 60, 30);
    key.position.set(3, 4, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xf3eeee, 0.8);
    rim.position.set(-5, 2, -4);
    scene.add(rim);

    const helix = new THREE.Group();
    const sphereGeometry = new THREE.SphereGeometry(0.16, 24, 16);
    const material = new THREE.MeshStandardMaterial({
      color: ACCENT,
      emissive: ACCENT,
      emissiveIntensity: 0.25,
      roughness: 0.35,
      metalness: 0.2,
    });

    const radius = 1.6;
    const steps = 46;
    const spacing = 0.34;
    const strandA: THREE.Vector3[] = [];
    const strandB: THREE.Vector3[] = [];

    for (let i = 0; i < steps; i++) {
      const t = i * 0.42;
      const y = (i - steps / 2) * spacing;
      const a = new THREE.Vector3(Math.cos(t) * radius, y, Math.sin(t) * radius);
      const b = new THREE.Vector3(Math.cos(t + Math.PI) * radius, y, Math.sin(t + Math.PI) * radius);
      strandA.push(a);
      strandB.push(b);

      const nodeA = new THREE.Mesh(sphereGeometry, material);
      nodeA.position.copy(a);
      helix.add(nodeA);
      const nodeB = new THREE.Mesh(sphereGeometry, material);
      nodeB.position.copy(b);
      helix.add(nodeB);

      // Rungs connecting the two strands every few steps.
      if (i % 3 === 0) {
        const rungGeometry = new THREE.BufferGeometry().setFromPoints([a, b]);
        const rung = new THREE.Line(
          rungGeometry,
          new THREE.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.45 }),
        );
        helix.add(rung);
      }
    }

    // Faint outer ring for the cinematic "orbit" feel.
    const ringGeometry = new THREE.TorusGeometry(3.6, 0.01, 8, 180);
    const ring = new THREE.Mesh(
      ringGeometry,
      new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.35 }),
    );
    ring.rotation.x = Math.PI / 2.6;

    const root = new THREE.Group();
    root.add(helix, ring);
    scene.add(root);

    // Pointer parallax: the helix leans gently toward the cursor.
    const pointer = { x: 0, y: 0 };
    const onPointer = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointer);

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const clock = new THREE.Clock();

    const render = () => {
      const elapsed = clock.getElapsedTime();
      if (!reduceMotion) {
        helix.rotation.y = elapsed * 0.35;
        ring.rotation.z = elapsed * 0.12;
      }
      root.rotation.x += (pointer.y * 0.25 - root.rotation.x) * 0.05;
      root.rotation.z += (-pointer.x * 0.2 - root.rotation.z) * 0.05;
      key.position.x = 3 * Math.cos(elapsed * 0.4);
      key.position.z = 6 * Math.sin(elapsed * 0.4);
      renderer.render(scene, camera);
      if (!reduceMotion) frame = requestAnimationFrame(render);
    };
    render();
    if (!reduceMotion) frame = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onPointer);
      observer.disconnect();
      sphereGeometry.dispose();
      ringGeometry.dispose();
      material.dispose();
      scene.traverse((object) => {
        if (object instanceof THREE.Line) {
          object.geometry.dispose();
          (object.material as THREE.Material).dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={hostRef} className="cine-3d" aria-hidden="true" />;
}
