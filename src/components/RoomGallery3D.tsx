import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import {
  ExhibitItem,
  ROOM_THREE_DECLARATIONS,
  RoomMetadata,
  TimeCapsule,
} from '../data/museumContent';

export type Gallery3DSelection =
  | { type: 'exhibit'; item: ExhibitItem }
  | { type: 'arabic'; index: number }
  | { type: 'capsule'; capsule: TimeCapsule };

interface RoomGallery3DProps {
  room: RoomMetadata;
  exhibits: ExhibitItem[];
  capsules: TimeCapsule[];
  onSelect: (selection: Gallery3DSelection) => void;
}

function makePlaqueCanvas(
  topLabel: string,
  title: string,
  body: string,
  accent: string,
  isRtl = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 640);
  grad.addColorStop(0, '#1b1620');
  grad.addColorStop(1, '#100d13');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 640);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 472, 600);

  ctx.fillStyle = accent;
  ctx.font = '600 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(topLabel, 256, 86);

  ctx.fillStyle = '#F7F1E5';
  ctx.font = isRtl ? '700 38px serif' : '600 34px Georgia, serif';
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.fillText(title.slice(0, 32), 256, 170);

  ctx.fillStyle = '#D5C7B6';
  ctx.font = isRtl ? '400 24px serif' : '400 20px sans-serif';
  const words = body.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (test.length > (isRtl ? 28 : 34)) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
    if (lines.length >= 7) break;
  }
  if (line && lines.length < 8) lines.push(line);

  lines.forEach((ln, idx) => {
    ctx.fillText(ln, 256, 250 + idx * 42);
  });

  ctx.fillStyle = accent;
  ctx.font = '600 18px sans-serif';
  ctx.direction = 'ltr';
  ctx.fillText('CLICK TO INSPECT', 256, 575);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function RoomGallery3D({
  room,
  exhibits,
  capsules,
  onSelect,
}: RoomGallery3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const moveRef = useRef({ forward: 0, turn: 0 });
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x110e15);
    scene.fog = new THREE.FogExp2(0x110e15, 0.02);

    const camera = new THREE.PerspectiveCamera(
      56,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      80
    );
    camera.position.set(0, 2.05, 9.5);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xffe9c9, 0x1e1822, 1.35));
    const hallLight1 = new THREE.PointLight(0xe8c589, 55, 32, 1.2);
    hallLight1.position.set(0, 5.2, 4);
    const hallLight2 = new THREE.PointLight(0xe8c589, 55, 32, 1.2);
    hallLight2.position.set(0, 5.2, -8);
    scene.add(hallLight1, hallLight2);

    // Determine items hanging / displayed in this 3D Wing
    const itemsCount =
      room.id === 'room-03'
        ? ROOM_THREE_DECLARATIONS.length
        : room.id === 'room-06'
        ? Math.max(capsules.length, 4)
        : Math.max(exhibits.length, 4);
    const wingLength = Math.max(24, Math.ceil(itemsCount / 2) * 5.6 + 8);
    const wingWidth = 10.6;
    const wingHeight = 6.4;

    // Marble Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(wingWidth, wingLength),
      new THREE.MeshStandardMaterial({ color: 0x17131c, roughness: 0.25, metalness: 0.3 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = -wingLength / 2 + 11;
    scene.add(floor);

    // Center Carpet Runner
    const runner = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, wingLength - 2),
      new THREE.MeshStandardMaterial({ color: 0x2d1720, roughness: 0.85 })
    );
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(0, 0.015, -wingLength / 2 + 11);
    scene.add(runner);

    // Gallery Walls (Left, Right, Far End, Behind Entrance)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1f1a24, roughness: 0.72 });
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(wingLength, wingHeight), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-wingWidth / 2, wingHeight / 2, -wingLength / 2 + 11);
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(wingLength, wingHeight), wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(wingWidth / 2, wingHeight / 2, -wingLength / 2 + 11);
    scene.add(rightWall);

    const endWall = new THREE.Mesh(new THREE.PlaneGeometry(wingWidth, wingHeight), wallMat);
    endWall.position.set(0, wingHeight / 2, -wingLength + 11);
    scene.add(endWall);

    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(wingWidth, wingHeight), wallMat);
    backWall.rotation.y = Math.PI;
    backWall.position.set(0, wingHeight / 2, 11);
    scene.add(backWall);

    // Coffered Skylight Ceiling
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(wingWidth, wingLength),
      new THREE.MeshStandardMaterial({ color: 0x16121a, roughness: 0.65 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, wingHeight, -wingLength / 2 + 11);
    scene.add(ceiling);

    // Museum Benches along center aisle
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x2a1c22, roughness: 0.5 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xe8c589,
      metalness: 0.8,
      roughness: 0.25,
    });
    for (let b = 0; b < 2; b++) {
      const bz = 2 - b * 9;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.85), benchMat);
      seat.position.set(0, 0.52, bz);
      const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.75), goldMat);
      leg1.position.set(-0.9, 0.25, bz);
      const leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.75), goldMat);
      leg2.position.set(0.9, 0.25, bz);
      scene.add(seat, leg1, leg2);
    }

    // Place Framed Artworks / Arabic Declarations / Time Capsules along walls
    const clickable: THREE.Mesh[] = [];

    const addFrameOnWall = (
      idx: number,
      tex: THREE.CanvasTexture,
      selection: Gallery3DSelection,
      imageUrl?: string
    ) => {
      const isLeft = idx % 2 === 0;
      const row = Math.floor(idx / 2);
      const zPos = 5.5 - row * 5.2;
      const xPos = isLeft ? -wingWidth / 2 + 0.12 : wingWidth / 2 - 0.12;

      const group = new THREE.Group();
      group.position.set(xPos, 2.55, zPos);
      group.rotation.y = isLeft ? Math.PI / 2 : -Math.PI / 2;

      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.75, 3.35, 0.14), goldMat);
      group.add(frame);

      const artMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 });
      if (imageUrl) {
        new THREE.TextureLoader().load(imageUrl, (imgTex) => {
          imgTex.colorSpace = THREE.SRGBColorSpace;
          artMat.map = imgTex;
          artMat.needsUpdate = true;
        });
      }
      const art = new THREE.Mesh(new THREE.PlaneGeometry(2.42, 3.02), artMat);
      art.position.z = 0.08;
      art.userData = { selection };
      group.add(art);
      clickable.push(art);

      // Picture light bar above frame
      const lightBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 1.5, 8),
        goldMat
      );
      lightBar.rotation.z = Math.PI / 2;
      lightBar.position.set(0, 1.9, 0.3);
      group.add(lightBar);

      scene.add(group);
    };

    if (room.id === 'room-03') {
      ROOM_THREE_DECLARATIONS.forEach((dec, idx) => {
        const tex = makePlaqueCanvas(
          `DECLARATION ${dec.number}`,
          dec.title,
          dec.body,
          dec.isClimax ? '#C96A6B' : '#E8C589',
          true
        );
        addFrameOnWall(idx, tex, { type: 'arabic', index: idx });
      });
    } else if (room.id === 'room-06') {
      capsules.forEach((cap, idx) => {
        const tex = makePlaqueCanvas(
          cap.unlocked ? `UNLOCKED · ${cap.unlockDate}` : `SEALED UNTIL ${cap.unlockDate}`,
          cap.title,
          cap.unlocked && cap.message
            ? cap.message
            : 'Glass Time Capsule sealed for 2027. Return on the unlock date.',
          cap.unlocked ? '#E8C589' : '#C96A6B'
        );
        addFrameOnWall(idx, tex, { type: 'capsule', capsule: cap });
      });
    } else {
      exhibits.forEach((item, idx) => {
        const tex = makePlaqueCanvas(
          item.subtitle || `EXHIBIT 0${idx + 1}`,
          item.title,
          item.story,
          room.accentColor
        );
        addFrameOnWall(idx, tex, { type: 'exhibit', item }, item.imageData);
      });
    }

    // Room Title Plaque on Far End Wall
    const endPlaqueTex = makePlaqueCanvas(
      `ROOM ${room.number}`,
      room.title,
      room.description,
      room.accentColor
    );
    const endPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 4.4),
      new THREE.MeshBasicMaterial({ map: endPlaqueTex })
    );
    endPlaque.position.set(0, 2.75, -wingLength + 11.15);
    scene.add(endPlaque);

    // Controls
    let yaw = 0;
    let targetYaw = 0;
    let isDragging = false;
    let dragDist = 0;
    let prevX = 0;
    const keys: Record<string, boolean> = {};
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const updatePointer = (cx: number, cy: number) => {
      const r = renderer.domElement.getBoundingClientRect();
      pointer.x = ((cx - r.left) / r.width) * 2 - 1;
      pointer.y = -((cy - r.top) / r.height) * 2 + 1;
    };

    const onDown = (e: PointerEvent) => {
      isDragging = true;
      dragDist = 0;
      prevX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);
      if (isDragging) {
        const dx = e.clientX - prevX;
        dragDist += Math.abs(dx);
        targetYaw -= dx * 0.0055;
        prevX = e.clientX;
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      if (dragDist < 8) {
        updatePointer(e.clientX, e.clientY);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(clickable, false);
        if (hits.length > 0) {
          const sel = hits[0].object.userData.selection as Gallery3DSelection;
          onSelectRef.current(sel);
        }
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keys[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(container.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const turn = (keys['KeyQ'] ? -1 : 0) + (keys['KeyE'] ? 1 : 0) + moveRef.current.turn;
      targetYaw += turn * 0.026;
      yaw += (targetYaw - yaw) * 0.1;

      const fwd =
        (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
        (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) +
        moveRef.current.forward;
      const str =
        (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
        (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);

      if (fwd !== 0 || str !== 0) {
        const nextX =
          camera.position.x + (Math.sin(yaw) * fwd + Math.cos(yaw) * str) * 0.09;
        const nextZ =
          camera.position.z + (-Math.cos(yaw) * fwd + Math.sin(yaw) * str) * 0.09;
        if (Math.abs(nextX) < wingWidth / 2 - 1.4) camera.position.x = nextX;
        if (nextZ < 10 && nextZ > -wingLength + 13) camera.position.z = nextZ;
      }

      camera.lookAt(
        camera.position.x + Math.sin(yaw) * 10,
        2.15,
        camera.position.z - Math.cos(yaw) * 10
      );

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickable, false);
      dom.style.cursor = hits.length > 0 ? 'pointer' : 'grab';

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
    };
  }, [room, exhibits, capsules]);

  return (
    <div className="relative h-[68vh] min-h-[440px] w-full overflow-hidden rounded-2xl border border-[#E8C589]/25 bg-[#110e15] shadow-2xl">
      <div ref={mountRef} className="h-full w-full" />
      <div className="pointer-events-none absolute top-4 left-4 rounded-full border border-[#E8C589]/30 bg-[#09080A]/80 px-4 py-1.5 backdrop-blur-md">
        <span className="text-[11px] tracking-[0.2em] text-[#E8C589] uppercase">
          3D Exhibition Wing · Walk Down the Hall · Click Any Framed Plaque
        </span>
      </div>

      <div className="absolute right-4 bottom-4 flex items-center gap-1.5 rounded-2xl border border-[#E8C589]/25 bg-[#09080A]/80 p-2 backdrop-blur-md">
        <button
          type="button"
          aria-label="Turn left"
          onPointerDown={() => (moveRef.current.turn = -1)}
          onPointerUp={() => (moveRef.current.turn = 0)}
          onPointerLeave={() => (moveRef.current.turn = 0)}
          className="rounded-xl border border-white/10 p-2 text-[#E8C589] hover:bg-[#E8C589]/15"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            aria-label="Walk forward"
            onPointerDown={() => (moveRef.current.forward = 1)}
            onPointerUp={() => (moveRef.current.forward = 0)}
            onPointerLeave={() => (moveRef.current.forward = 0)}
            className="rounded-xl border border-white/10 p-2 text-[#E8C589] hover:bg-[#E8C589]/15"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Walk backward"
            onPointerDown={() => (moveRef.current.forward = -1)}
            onPointerUp={() => (moveRef.current.forward = 0)}
            onPointerLeave={() => (moveRef.current.forward = 0)}
            className="rounded-xl border border-white/10 p-2 text-[#E8C589] hover:bg-[#E8C589]/15"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
        </div>
        <button
          type="button"
          aria-label="Turn right"
          onPointerDown={() => (moveRef.current.turn = 1)}
          onPointerUp={() => (moveRef.current.turn = 0)}
          onPointerLeave={() => (moveRef.current.turn = 0)}
          className="rounded-xl border border-white/10 p-2 text-[#E8C589] hover:bg-[#E8C589]/15"
        >
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
