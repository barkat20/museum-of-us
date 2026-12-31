import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ROOMS, RoomId, RoomMetadata } from '../data/museumContent';

interface CentralHall3DProps {
  onSelectRoom: (roomId: RoomId) => void;
  onOpenSecret: () => void;
}

function createPlaqueTexture(room: RoomMetadata): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#121015';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = room.doorGlow;
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 484, 228);

  ctx.fillStyle = room.doorGlow;
  ctx.font = '600 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`ROOM ${room.number}`, 256, 74);

  ctx.fillStyle = '#F7F1E5';
  ctx.font = '600 40px Georgia, serif';
  ctx.fillText(room.title, 256, 138);

  ctx.fillStyle = '#A69B8D';
  ctx.font = '400 22px sans-serif';
  ctx.fillText(room.subtitle, 256, 192);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSecretPlaqueTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#130c10';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#C96A6B';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 484, 228);

  ctx.fillStyle = '#C96A6B';
  ctx.font = '600 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('PRIVATE VAULT', 256, 76);

  ctx.fillStyle = '#F7F1E5';
  ctx.font = '600 38px Georgia, serif';
  ctx.fillText('The Secret Exhibition', 256, 138);

  ctx.fillStyle = '#E8C589';
  ctx.font = '400 22px sans-serif';
  ctx.fillText('For Maroua · Passcode Protected', 256, 192);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function CentralHall3D({ onSelectRoom, onOpenSecret }: CentralHall3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [hoveredDoor, setHoveredDoor] = useState<string | null>(null);
  const [webglError, setWebglError] = useState(false);

  const onSelectRoomRef = useRef(onSelectRoom);
  const onOpenSecretRef = useRef(onOpenSecret);
  onSelectRoomRef.current = onSelectRoom;
  onOpenSecretRef.current = onOpenSecret;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x09080a);
    scene.fog = new THREE.FogExp2(0x09080a, 0.032);

    const camera = new THREE.PerspectiveCamera(
      54,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      80
    );
    camera.position.set(0, 2.2, 0.8);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    // Ambient & Warm Museum Chandelier Lighting
    const ambient = new THREE.AmbientLight(0xffe8c8, 0.55);
    scene.add(ambient);

    const centerLight = new THREE.PointLight(0xe8c589, 32, 32, 1.4);
    centerLight.position.set(0, 8.5, 0);
    scene.add(centerLight);

    // Polished Obsidian Rotunda Floor
    const floorGeo = new THREE.CircleGeometry(18, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0d0b10,
      roughness: 0.22,
      metalness: 0.45,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    // Gold inlay concentric floor rings
    [4.5, 9.2, 12.6].forEach((radius, idx) => {
      const inlay = new THREE.Mesh(
        new THREE.RingGeometry(radius - 0.03, radius + 0.03, 72),
        new THREE.MeshBasicMaterial({
          color: 0xe8c589,
          transparent: true,
          opacity: idx === 1 ? 0.32 : 0.16,
          side: THREE.DoubleSide,
        })
      );
      inlay.rotation.x = -Math.PI / 2;
      inlay.position.y = 0.01;
      scene.add(inlay);
    });

    // Rotunda Dome Halo
    const domeRing = new THREE.Mesh(
      new THREE.TorusGeometry(9, 0.06, 16, 96),
      new THREE.MeshBasicMaterial({ color: 0xe8c589, transparent: true, opacity: 0.35 })
    );
    domeRing.rotation.x = Math.PI / 2;
    domeRing.position.y = 8.4;
    scene.add(domeRing);

    // 8 Architectural Doorways in a full 360 rotunda (7 Rooms + 1 Secret Vault)
    const clickableMeshes: THREE.Mesh[] = [];
    const doorGroups: {
      id: string;
      group: THREE.Group;
      panel: THREE.Mesh;
      glowMat: THREE.MeshBasicMaterial;
      targetAngle: number;
    }[] = [];

    const totalDoors = 8;
    const radius = 11.4;

    for (let i = 0; i < totalDoors; i++) {
      // Arrange Room 01..07 around front-left to front-right, and Secret Vault directly behind (-PI)
      const angle = ((i - 3) / totalDoors) * Math.PI * 2;
      const isSecret = i === 7;
      const room = isSecret ? null : ROOMS[i];
      const doorId = isSecret ? 'secret' : room!.id;

      const group = new THREE.Group();
      const x = Math.sin(angle) * radius;
      const z = -Math.cos(angle) * radius;
      group.position.set(x, 0, z);
      group.lookAt(0, 0, 0);

      // Door Archway Frame
      const frameColor = isSecret ? 0xc96a6b : 0xe8c589;
      const frameMat = new THREE.MeshStandardMaterial({
        color: frameColor,
        metalness: 0.72,
        roughness: 0.28,
      });

      const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.4, 0.38), frameMat);
      leftPillar.position.set(-1.35, 2.2, 0);
      group.add(leftPillar);

      const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.4, 0.38), frameMat);
      rightPillar.position.set(1.35, 2.2, 0);
      group.add(rightPillar);

      const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.34, 0.44), frameMat);
      lintel.position.set(0, 4.5, 0);
      group.add(lintel);

      // Inner Glowing Portal / Door Leaf
      const glowColor = isSecret ? 0xc96a6b : new THREE.Color(room!.doorGlow).getHex();
      const glowMat = new THREE.MeshBasicMaterial({
        color: glowColor,
        transparent: true,
        opacity: isSecret ? 0.18 : 0.22,
      });
      const portalGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 4.15), glowMat);
      portalGlow.position.set(0, 2.15, -0.05);
      group.add(portalGlow);

      const panelMat = new THREE.MeshStandardMaterial({
        color: isSecret ? 0x1a0e13 : 0x151218,
        roughness: 0.45,
        metalness: 0.35,
      });
      const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(2.26, 4.08, 0.14), panelMat);
      doorPanel.position.set(0, 2.12, 0.05);
      doorPanel.userData = { doorId, label: isSecret ? 'The Secret Exhibition' : `Room ${room!.number} — ${room!.title}` };
      group.add(doorPanel);
      clickableMeshes.push(doorPanel);

      // Plaque Above Door
      const plaqueTex = isSecret ? createSecretPlaqueTexture() : createPlaqueTexture(room!);
      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 1.3),
        new THREE.MeshBasicMaterial({ map: plaqueTex })
      );
      plaque.position.set(0, 5.45, 0.15);
      plaque.userData = doorPanel.userData;
      group.add(plaque);
      clickableMeshes.push(plaque);

      // Floor light pool in front of each door
      const pool = new THREE.Mesh(
        new THREE.CircleGeometry(1.75, 32),
        new THREE.MeshBasicMaterial({
          color: glowColor,
          transparent: true,
          opacity: 0.14,
        })
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(0, 0.02, 1.5);
      group.add(pool);

      scene.add(group);
      doorGroups.push({
        id: doorId,
        group,
        panel: doorPanel,
        glowMat,
        targetAngle: angle,
      });
    }

    // Floating Golden Dust Motes inside Rotunda
    const moteCount = 260;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePositions[i * 3] = (Math.random() - 0.5) * 20;
      motePositions[i * 3 + 1] = Math.random() * 8;
      motePositions[i * 3 + 2] = (Math.random() - 0.5) * 20;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xe8c589,
      size: 0.06,
      transparent: true,
      opacity: 0.55,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    // Camera yaw & pitch interaction
    let yaw = 0;
    let targetYaw = 0;
    let pitch = 0.04;
    let targetPitch = 0.04;
    let isDragging = false;
    let dragDistance = 0;
    let prevX = 0;
    let prevY = 0;
    let activeHover: string | null = null;
    let enteringDoor: { id: string; angle: number } | null = null;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragDistance = 0;
      prevX = e.clientX;
      prevY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);
      if (isDragging && !enteringDoor) {
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        dragDistance += Math.hypot(dx, dy);
        targetYaw -= dx * 0.0055;
        targetPitch = THREE.MathUtils.clamp(targetPitch - dy * 0.0025, -0.25, 0.35);
        prevX = e.clientX;
        prevY = e.clientY;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      if (dragDistance < 8 && !enteringDoor) {
        updatePointer(e.clientX, e.clientY);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        if (hits.length > 0) {
          const hitDoorId = hits[0].object.userData.doorId as string;
          const door = doorGroups.find((d) => d.id === hitDoorId);
          if (door) {
            enteringDoor = { id: hitDoorId, angle: door.targetAngle };
            setTimeout(() => {
              if (hitDoorId === 'secret') {
                onOpenSecretRef.current();
              } else {
                onSelectRoomRef.current(hitDoorId as RoomId);
              }
              enteringDoor = null;
              camera.position.set(0, 2.2, 0.8);
            }, 520);
          }
        }
      }
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(container.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);

      if (enteringDoor) {
        const destX = Math.sin(enteringDoor.angle) * 7.2;
        const destZ = -Math.cos(enteringDoor.angle) * 7.2;
        camera.position.x += (destX - camera.position.x) * 0.09;
        camera.position.z += (destZ - camera.position.z) * 0.09;
        const lookX = Math.sin(enteringDoor.angle) * 12;
        const lookZ = -Math.cos(enteringDoor.angle) * 12;
        camera.lookAt(lookX, 2.2, lookZ);
      } else {
        if (!isDragging) {
          targetYaw += 0.00055; // Gentle museum ambiance rotation
        }
        yaw += (targetYaw - yaw) * 0.08;
        pitch += (targetPitch - pitch) * 0.08;

        const lookDist = 10;
        camera.lookAt(
          Math.sin(yaw) * lookDist,
          2.2 + Math.sin(pitch) * 6,
          -Math.cos(yaw) * lookDist
        );

        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        const nextHover = hits.length > 0 ? (hits[0].object.userData.label as string) : null;
        if (nextHover !== activeHover) {
          activeHover = nextHover;
          setHoveredDoor(nextHover);
          domEl.style.cursor = nextHover ? 'pointer' : 'grab';
        }
      }

      doorGroups.forEach((d) => {
        const isHovered =
          activeHover &&
          (activeHover.includes(d.id.replace('room-', '')) ||
            (d.id === 'secret' && activeHover.includes('Secret')));
        const targetGlow = isHovered ? 0.52 : d.id === 'secret' ? 0.16 : 0.22;
        d.glowMat.opacity += (targetGlow - d.glowMat.opacity) * 0.12;
      });

      motes.rotation.y += 0.0004;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (domEl.parentNode === container) {
        container.removeChild(domEl);
      }
    };
  }, []);

  if (webglError) {
    return (
      <div className="flex h-full items-center justify-center rounded-2xl border border-[#E8C589]/20 bg-[#121015]/80 p-8 text-center">
        <p className="font-serif-museum text-xl text-[#E8C589]">
          Select any of the seven exhibition doors below to enter.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-[#E8C589]/20 bg-[#09080A]">
      <div ref={mountRef} className="h-full w-full" />

      {/* Rotunda HUD Overlay */}
      <div className="pointer-events-none absolute inset-x-0 top-4 flex items-center justify-between px-5">
        <div className="rounded-full border border-[#E8C589]/25 bg-[#09080A]/75 px-4 py-1.5 backdrop-blur-md">
          <span className="text-[11px] tracking-[0.22em] text-[#E8C589] uppercase">
            Central Rotunda · Drag to Look Around · Click Any Door
          </span>
        </div>
        {hoveredDoor && (
          <div className="rounded-full border border-[#E8C589]/50 bg-[#121015]/90 px-4 py-1.5 shadow-lg backdrop-blur-md">
            <span className="font-serif-museum text-sm text-[#F7F1E5]">
              Enter {hoveredDoor} →
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
