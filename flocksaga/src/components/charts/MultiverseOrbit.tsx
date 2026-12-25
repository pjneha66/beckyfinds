import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Relationship, Universe } from '../../types';

const REL_COLORS: Record<Relationship['type'], string> = {
  bridge: '#28d58a',
  split: '#ffb454',
  alternate: '#6ea8ff',
  legacy: '#b388ff',
  disputed: '#ff8fc8',
  crossover: '#31d7d0',
};

function makeLabelSprite(text: string, color: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = '700 46px "Barlow Condensed", "Manrope Variable", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(4, 8, 16, 0.55)';
    ctx.fillRect(36, 26, 440, 76);
    ctx.fillStyle = color;
    ctx.fillText(text.slice(0, 22), 256, 64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(3.6, 0.9, 1);
  return sprite;
}

export function MultiverseOrbit({
  universes,
  relationships,
  selectedUniverseId,
  onSelectUniverse,
  reducedMotion = false,
}: {
  universes: Universe[];
  relationships: Relationship[];
  selectedUniverseId?: string;
  onSelectUniverse?: (universeId: string) => void;
  reducedMotion?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const selectRef = useRef(onSelectUniverse);
  selectRef.current = onSelectUniverse;
  const sceneRef = useRef<{ ring: THREE.Mesh | null; meshes: THREE.Mesh[]; targets: Map<string, THREE.Vector3> } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return;
    }
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 100);
    camera.position.set(0, 3.4, 11.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !reducedMotion;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 5.5;
    controls.maxDistance = 20;
    controls.autoRotate = !reducedMotion;
    controls.autoRotateSpeed = 0.38;
    controls.target.set(0, 0, 0);

    // Subtle starfield for depth.
    const starGeometry = new THREE.BufferGeometry();
    const starPositions = new Float32Array(420 * 3);
    for (let i = 0; i < 420; i += 1) {
      const radius = 16 + Math.random() * 16;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = radius * Math.cos(phi);
      starPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }
    starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMaterial = new THREE.PointsMaterial({ color: 0x8fb0e0, size: 0.055, transparent: true, opacity: 0.55, depthWrite: false });
    const stars = new THREE.Points(starGeometry, starMaterial);
    scene.add(stars);

    const disposables: Array<{ dispose: () => void }> = [starGeometry, starMaterial];
    const meshes: THREE.Mesh[] = [];
    const targets = new Map<string, THREE.Vector3>();
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    // Core glow for Earth-Prime-like primary node.
    const primary = universes.find((universe) => universe.kind === 'primary') ?? universes[0];
    if (primary) {
      const coreGeo = new THREE.SphereGeometry(0.72, 32, 32);
      const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(primary.color), transparent: true, opacity: 0.1 });
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.set(primary.orbit.x * 1.55, primary.orbit.z * 1.55, primary.orbit.y * 1.55);
      worldGroup.add(core);
      disposables.push(coreGeo, coreMat);
    }

    for (const universe of universes) {
      const pos = new THREE.Vector3(universe.orbit.x * 1.55, universe.orbit.z * 1.55, universe.orbit.y * 1.55);
      targets.set(universe.id, pos);
      const radius = universe.kind === 'primary' ? 0.56 : universe.kind === 'alternate' ? 0.46 : 0.4;
      const geometry = new THREE.SphereGeometry(radius, 28, 28);
      const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(universe.color), transparent: true, opacity: universe.kind === 'unclassified' ? 0.62 : 0.95 });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.copy(pos);
      mesh.userData.universeId = universe.id;
      worldGroup.add(mesh);
      meshes.push(mesh);
      disposables.push(geometry, material);

      // Orbit ring outline around each node.
      const ringGeo = new THREE.RingGeometry(radius + 0.1, radius + 0.14, 48);
      const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(universe.color), transparent: true, opacity: 0.38, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.copy(pos);
      ring.lookAt(camera.position);
      worldGroup.add(ring);
      disposables.push(ringGeo, ringMat);

      const label = makeLabelSprite(universe.shortName || universe.name, universe.color);
      label.position.copy(pos).add(new THREE.Vector3(0, radius + 0.55, 0));
      worldGroup.add(label);
      if (label.material.map) disposables.push(label.material.map);
      disposables.push(label.material);

      if (universe.kind !== 'primary' && primary) {
        const origin = targets.get(primary.id) ?? new THREE.Vector3();
        const lineGeo = new THREE.BufferGeometry().setFromPoints([origin, pos]);
        const lineMat = new THREE.LineBasicMaterial({ color: new THREE.Color(universe.color), transparent: true, opacity: 0.22 });
        worldGroup.add(new THREE.Line(lineGeo, lineMat));
        disposables.push(lineGeo, lineMat);
      }
    }

    for (const relationship of relationships) {
      const a = targets.get(relationship.fromUniverseId);
      const b = targets.get(relationship.toUniverseId);
      if (!a || !b) continue;
      const mid = a.clone().add(b).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.55, 0));
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const points = curve.getPoints(36);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
      const color = REL_COLORS[relationship.type] ?? '#94a2c1';
      const lineMat = new THREE.LineBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: relationship.certainty === 'unconfirmed' ? 0.35 : 0.72 });
      const line = new THREE.Line(lineGeo, lineMat);
      worldGroup.add(line);
      disposables.push(lineGeo, lineMat);
    }

    // Selection halo.
    const ringGeo = new THREE.TorusGeometry(0.76, 0.028, 12, 64);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffe7a8 });
    const selectionRing = new THREE.Mesh(ringGeo, ringMat);
    selectionRing.visible = false;
    worldGroup.add(selectionRing);
    disposables.push(ringGeo, ringMat);
    sceneRef.current = { ring: selectionRing, meshes, targets };

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    const getHit = (event: PointerEvent): THREE.Mesh | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(meshes, false);
      return hits.length > 0 ? (hits[0].object as THREE.Mesh) : null;
    };
    const handlePointerDown = (event: PointerEvent) => {
      downX = event.clientX;
      downY = event.clientY;
    };
    const handlePointerUp = (event: PointerEvent) => {
      if (Math.abs(event.clientX - downX) > 5 || Math.abs(event.clientY - downY) > 5) return;
      const hit = getHit(event);
      if (hit?.userData.universeId) selectRef.current?.(String(hit.userData.universeId));
    };
    const handlePointerMove = (event: PointerEvent) => {
      if (event.buttons > 0) return;
      const hit = getHit(event);
      renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);

    let frame = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      frame = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      if (!reducedMotion) {
        worldGroup.rotation.y = Math.sin(elapsed * 0.1) * 0.08;
        stars.rotation.y += 0.0004;
      }
      if (sceneRef.current?.ring?.visible) sceneRef.current.ring.lookAt(camera.position);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const resize = () => {
      const w = container.clientWidth || width;
      const h = container.clientHeight || height;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(resize);
      observer.observe(container);
    } else {
      window.addEventListener('resize', resize);
    }

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      if (!observer) window.removeEventListener('resize', resize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      controls.dispose();
      disposables.forEach((item) => {
        try {
          item.dispose();
        } catch {
          // ignore disposal issues on unsupported contexts
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentElement === container) container.removeChild(renderer.domElement);
      sceneRef.current = null;
    };
  }, [universes, relationships, reducedMotion]);

  // Update selection halo without rebuilding the scene.
  useEffect(() => {
    const state = sceneRef.current;
    if (!state?.ring) return;
    if (!selectedUniverseId) {
      state.ring.visible = false;
      return;
    }
    const position = state.targets.get(selectedUniverseId);
    if (!position) {
      state.ring.visible = false;
      return;
    }
    state.ring.position.copy(position);
    state.ring.visible = true;
  }, [selectedUniverseId, universes]);

  return (
    <div>
      <div className="orbit-shell" ref={containerRef} role="img" aria-label="Interactive 3D multiverse orbit. Drag to orbit, scroll or pinch to zoom, click a glowing universe sphere to select it. A list of universes is provided below.">
        {failed && (
          <div className="chart-empty" style={{ paddingTop: 150 }}>
            WebGL is not available in this browser, so the 3D orbit could not start. Use the EarthMatrix graph and universe list instead.
          </div>
        )}
        {!failed && <span className="orbit-hint">Drag to orbit · scroll to zoom · click a universe sphere</span>}
      </div>
      <div className="chip-row" style={{ marginTop: 10 }} role="group" aria-label="Select universe to highlight">
        {universes.map((universe) => (
          <button
            key={universe.id}
            type="button"
            className={`chip ${selectedUniverseId === universe.id ? 'active' : ''}`}
            onClick={() => onSelectUniverse?.(universe.id)}
            aria-pressed={selectedUniverseId === universe.id}
          >
            <span className="dot" style={{ color: universe.color }} />
            {universe.shortName || universe.name}
          </button>
        ))}
      </div>
    </div>
  );
}
