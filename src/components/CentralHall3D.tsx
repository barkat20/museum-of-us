import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { ExhibitItem, ROOMS, RoomId, RoomMetadata } from '../data/museumContent';

interface CentralHall3DProps {
  exhibits: ExhibitItem[];
  onSelectRoom: (roomId: RoomId) => void;
  onOpenSecret: () => void;
}

function createMarbleFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#141118';
  ctx.fillRect(0, 0, 1024, 1024);

  // Checkerboard subtle limestone & dark obsidian marble tiles
  const tile = 128;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const dark = (x + y) % 2 === 0;
      ctx.fillStyle = dark ? '#120f15' : '#1d1822';
      ctx.fillRect(x * tile, y * tile, tile, tile);
      ctx.strokeStyle = 'rgba(232, 197, 137, 0.14)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x * tile, y * tile, tile, tile);
    }
  }

  // Organic marble veins
  for (let i = 0; i < 45; i++) {
    ctx.beginPath();
    let vx = Math.random() * 1024;
    let vy = Math.random() * 1024;
    ctx.moveTo(vx, vy);
    for (let s = 0; s < 6; s++) {
      vx += (Math.random() - 0.5) * 180;
      vy += (Math.random() - 0.5) * 180;
      ctx.lineTo(vx, vy);
    }
    ctx.strokeStyle =
      i % 3 === 0 ? 'rgba(232, 197, 137, 0.08)' : 'rgba(247, 241, 229, 0.05)';
    ctx.lineWidth = 1 + Math.random() * 1.5;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGalleryWallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Warm museum taupe-obsidian stone plaster
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#231d25');
  grad.addColorStop(0.7, '#1a151c');
  grad.addColorStop(1, '#110e13');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Classical paneling & wainscoting
  ctx.strokeStyle = 'rgba(232, 197, 137, 0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 36, 464, 310);
  ctx.strokeStyle = 'rgba(232, 197, 137, 0.14)';
  ctx.strokeRect(36, 48, 440, 286);

  // Wainscoting dado rail
  ctx.fillStyle = '#2a2229';
  ctx.fillRect(0, 370, 512, 18);
  ctx.fillStyle = '#141016';
  ctx.fillRect(0, 388, 512, 124);
  ctx.strokeStyle = 'rgba(232, 197, 137, 0.25)';
  ctx.strokeRect(24, 404, 464, 88);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(16, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlaqueTexture(room: RoomMetadata): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 220;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#151118';
  ctx.fillRect(0, 0, 512, 220);

  ctx.strokeStyle = room.doorGlow;
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, 492, 200);

  ctx.fillStyle = room.doorGlow;
  ctx.font = '700 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`GALLERY ${room.number}`, 256, 60);

  ctx.fillStyle = '#F7F1E5';
  ctx.font = '600 40px Georgia, serif';
  ctx.fillText(room.title, 256, 122);

  ctx.fillStyle = '#D0C3B4';
  ctx.font = '400 20px sans-serif';
  ctx.fillText(room.subtitle, 256, 174);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSecretPlaqueTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 220;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#190e13';
  ctx.fillRect(0, 0, 512, 220);

  ctx.strokeStyle = '#C96A6B';
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, 492, 200);

  ctx.fillStyle = '#E8C589';
  ctx.font = '700 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('PRIVATE VAULT', 256, 58);

  ctx.fillStyle = '#F7F1E5';
  ctx.font = '600 38px Georgia, serif';
  ctx.fillText('Secret Exhibition', 256, 122);

  ctx.fillStyle = '#DF9596';
  ctx.font = '400 20px sans-serif';
  ctx.fillText('For Maroua Only · Locked Door', 256, 174);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createArtworkTexture(title: string, seedIndex: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 400;
  const ctx = canvas.getContext('2d')!;

  const palettes = [
    ['#1d1829', '#7d4e57', '#e8c589'],
    ['#16222a', '#3a6073', '#e8c589'],
    ['#2b1a24', '#8f4756', '#f3d4a0'],
    ['#1d241e', '#4d6654', '#e8c589'],
  ];
  const [c1, c2, c3] = palettes[seedIndex % palettes.length];
  const grad = ctx.createLinearGradient(0, 0, 320, 400);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.55, c2);
  grad.addColorStop(1, '#120f15');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 320, 400);

  // Soft painterly circles / horizon glow
  const glow = ctx.createRadialGradient(160, 150, 12, 160, 150, 120);
  glow.addColorStop(0, c3);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 320, 400);

  ctx.fillStyle = 'rgba(247, 241, 229, 0.85)';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title.slice(0, 24), 160, 355);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function CentralHall3D({
  exhibits,
  onSelectRoom,
  onOpenSecret,
}: CentralHall3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [hoveredDoor, setHoveredDoor] = useState<string | null>(null);
  const [webglError, setWebglError] = useState(false);

  const onSelectRoomRef = useRef(onSelectRoom);
  const onOpenSecretRef = useRef(onOpenSecret);
  onSelectRoomRef.current = onSelectRoom;
  onOpenSecretRef.current = onOpenSecret;

  const moveStateRef = useRef({ forward: 0, strafe: 0, turn: 0 });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x131018);
    scene.fog = new THREE.FogExp2(0x131018, 0.016);

    const camera = new THREE.PerspectiveCamera(
      58,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      90
    );
    // Start inside the grand foyer looking toward the centerpiece & front doors
    camera.position.set(0, 2.15, 7.2);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    container.appendChild(renderer.domElement);

    // Rich Architectural Museum Lighting
    const hemi = new THREE.HemisphereLight(0xffe8c6, 0x241d29, 1.35);
    scene.add(hemi);

    const oculusLight = new THREE.PointLight(0xfff1d6, 90, 42, 1.2);
    oculusLight.position.set(0, 10.5, 0);
    scene.add(oculusLight);

    const warmFill = new THREE.PointLight(0xe8c589, 40, 30, 1.3);
    warmFill.position.set(0, 4.5, 0);
    scene.add(warmFill);

    const rotundaRadius = 15.2;
    const wallHeight = 9.2;

    // 1. Polished Marble Floor
    const floorTex = createMarbleFloorTexture();
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(rotundaRadius + 0.5, 64),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.24,
        metalness: 0.28,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    // Concentric Gold Floor Medallions
    [3.1, 6.2, 10.8, 14.3].forEach((r, idx) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.05, r + 0.05, 80),
        new THREE.MeshBasicMaterial({
          color: 0xe8c589,
          transparent: true,
          opacity: idx === 0 ? 0.5 : 0.25,
          side: THREE.DoubleSide,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.015;
      scene.add(ring);
    });

    // 2. Enclosed Circular Museum Rotunda Walls
    const wallTex = createGalleryWallTexture();
    const rotundaWall = new THREE.Mesh(
      new THREE.CylinderGeometry(rotundaRadius, rotundaRadius, wallHeight, 64, 1, true),
      new THREE.MeshStandardMaterial({
        map: wallTex,
        roughness: 0.72,
        metalness: 0.12,
        side: THREE.BackSide,
      })
    );
    rotundaWall.position.y = wallHeight / 2;
    scene.add(rotundaWall);

    // Upper Cornice Gold Trim Ring
    const cornice = new THREE.Mesh(
      new THREE.TorusGeometry(rotundaRadius - 0.15, 0.18, 16, 96),
      new THREE.MeshStandardMaterial({ color: 0xe8c589, metalness: 0.75, roughness: 0.28 })
    );
    cornice.rotation.x = Math.PI / 2;
    cornice.position.y = wallHeight;
    scene.add(cornice);

    // 3. Domed Glass & Brass Skylight Ceiling
    const domeGeo = new THREE.SphereGeometry(
      rotundaRadius,
      48,
      20,
      0,
      Math.PI * 2,
      0.24,
      Math.PI / 2 - 0.24
    );
    const domeMat = new THREE.MeshStandardMaterial({
      color: 0x1e1924,
      roughness: 0.6,
      metalness: 0.25,
      side: THREE.BackSide,
    });
    const dome = new THREE.Mesh(domeGeo, domeMat);
    dome.position.y = wallHeight - 0.2;
    dome.scale.set(1, 0.38, 1);
    scene.add(dome);

    // Luminous Oculus Skylight at Top of Dome
    const oculus = new THREE.Mesh(
      new THREE.CircleGeometry(3.8, 48),
      new THREE.MeshBasicMaterial({
        color: 0xf7e3be,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      })
    );
    oculus.rotation.x = Math.PI / 2;
    oculus.position.y = wallHeight + 5.1;
    scene.add(oculus);

    const oculusRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.8, 0.14, 16, 64),
      new THREE.MeshStandardMaterial({ color: 0xe8c589, metalness: 0.8, roughness: 0.22 })
    );
    oculusRing.rotation.x = Math.PI / 2;
    oculusRing.position.y = wallHeight + 5.05;
    scene.add(oculusRing);

    // Dome Rib Arches
    for (let r = 0; r < 8; r++) {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(rotundaRadius * 0.99, 0.08, 10, 48, Math.PI * 0.42),
        new THREE.MeshStandardMaterial({ color: 0xc9a86a, metalness: 0.7, roughness: 0.3 })
      );
      rib.position.y = wallHeight - 0.2;
      rib.scale.set(1, 0.38, 1);
      rib.rotation.y = (r / 8) * Math.PI * 2;
      scene.add(rib);
    }

    // 4. Grand Central Pedestal & Golden Heart Sculpture
    const plinthGroup = new THREE.Group();
    const baseStep = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.75, 0.25, 8),
      new THREE.MeshStandardMaterial({ color: 0x26202a, roughness: 0.3, metalness: 0.3 })
    );
    baseStep.position.y = 0.125;
    plinthGroup.add(baseStep);

    const pedestalCol = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 1.05, 1.35, 8),
      new THREE.MeshStandardMaterial({ color: 0x1a151e, roughness: 0.25, metalness: 0.4 })
    );
    pedestalCol.position.y = 0.9;
    plinthGroup.add(pedestalCol);

    const pedestalCap = new THREE.Mesh(
      new THREE.CylinderGeometry(1.08, 0.95, 0.14, 8),
      new THREE.MeshStandardMaterial({ color: 0xe8c589, metalness: 0.8, roughness: 0.22 })
    );
    pedestalCap.position.y = 1.62;
    plinthGroup.add(pedestalCap);

    // Sculptural interlocking golden museum rings + crystal core
    const sculpture = new THREE.Group();
    sculpture.position.y = 2.55;
    const scRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.04, 16, 48),
      new THREE.MeshStandardMaterial({
        color: 0xe8c589,
        metalness: 0.9,
        roughness: 0.15,
        emissive: 0x443010,
      })
    );
    const scRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.035, 16, 48),
      new THREE.MeshStandardMaterial({
        color: 0xc96a6b,
        metalness: 0.8,
        roughness: 0.2,
        emissive: 0x3b1216,
      })
    );
    scRing2.rotation.x = Math.PI / 3;
    const crystalCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfff3db,
        emissive: 0xe8c589,
        emissiveIntensity: 0.65,
        roughness: 0.1,
        metalness: 0.4,
      })
    );
    sculpture.add(scRing1, scRing2, crystalCore);
    plinthGroup.add(sculpture);

    // Velvet Stanchion Posts around Central Sculpture
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      const sx = Math.sin(a) * 2.4;
      const sz = -Math.cos(a) * 2.4;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.045, 0.95, 12),
        new THREE.MeshStandardMaterial({ color: 0xe8c589, metalness: 0.85, roughness: 0.2 })
      );
      post.position.set(sx, 0.48, sz);
      plinthGroup.add(post);

      const finial = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xe8c589, metalness: 0.85, roughness: 0.2 })
      );
      finial.position.set(sx, 0.98, sz);
      plinthGroup.add(finial);
    }
    scene.add(plinthGroup);

    // 5. Classical Marble Columns & Framed Wall Artworks between the 8 Doors
    const totalDoors = 8;
    const doorDist = rotundaRadius - 0.65;
    const colMat = new THREE.MeshStandardMaterial({
      color: 0x2a232d,
      roughness: 0.38,
      metalness: 0.2,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe8c589,
      metalness: 0.8,
      roughness: 0.22,
    });

    const uploadedPhotos = exhibits.filter((e) => e.imageData);

    for (let i = 0; i < totalDoors; i++) {
      // Midpoint between adjacent doors
      const midAngle = ((i - 3 + 0.5) / totalDoors) * Math.PI * 2;
      const colRadius = rotundaRadius - 1.25;

      // Fluted Column Pair flanking each inter-door bay
      [-0.11, 0.11].forEach((offset) => {
        const ca = midAngle + offset;
        const cx = Math.sin(ca) * colRadius;
        const cz = -Math.cos(ca) * colRadius;

        const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.75), brassMat);
        colBase.position.set(cx, 0.225, cz);
        scene.add(colBase);

        const shaft = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.33, wallHeight - 0.9, 16),
          colMat
        );
        shaft.position.set(cx, wallHeight / 2, cz);
        scene.add(shaft);

        const capital = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.42, 0.78), brassMat);
        capital.position.set(cx, wallHeight - 0.22, cz);
        scene.add(capital);
      });

      // Framed Wall Artwork centered in the bay between doors
      const artGroup = new THREE.Group();
      const ax = Math.sin(midAngle) * (rotundaRadius - 0.28);
      const az = -Math.cos(midAngle) * (rotundaRadius - 0.28);
      artGroup.position.set(ax, 3.1, az);
      artGroup.lookAt(0, 3.1, 0);

      const outerFrame = new THREE.Mesh(new THREE.BoxGeometry(2.05, 2.55, 0.14), brassMat);
      artGroup.add(outerFrame);

      const photoItem = uploadedPhotos[i % Math.max(uploadedPhotos.length, 1)];
      const artMat = new THREE.MeshStandardMaterial({
        map: createArtworkTexture(photoItem?.title || `Memory ${i + 1}`, i),
        roughness: 0.4,
      });
      if (photoItem?.imageData) {
        const loader = new THREE.TextureLoader();
        loader.load(photoItem.imageData, (loadedTex) => {
          loadedTex.colorSpace = THREE.SRGBColorSpace;
          artMat.map = loadedTex;
          artMat.needsUpdate = true;
        });
      }
      const canvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 2.28), artMat);
      canvasMesh.position.z = 0.08;
      artGroup.add(canvasMesh);

      // Picture Light Bar above Frame
      const picLightBar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 8), brassMat);
      picLightBar.rotation.z = Math.PI / 2;
      picLightBar.position.set(0, 1.48, 0.25);
      artGroup.add(picLightBar);

      scene.add(artGroup);
    }

    // 6. Eight Ornate Museum Doorways (7 Rooms + 1 Secret Vault)
    const clickableMeshes: THREE.Mesh[] = [];
    const doorGroups: {
      id: string;
      panel: THREE.Mesh;
      glowMat: THREE.MeshBasicMaterial;
      targetAngle: number;
    }[] = [];

    for (let i = 0; i < totalDoors; i++) {
      // Room 04 straight ahead at angle 0 when i=3 -> i=0..6 span front & sides, i=7 behind
      const angle = ((i - 3) / totalDoors) * Math.PI * 2;
      const isSecret = i === 7;
      const room = isSecret ? null : ROOMS[i];
      const doorId = isSecret ? 'secret' : room!.id;

      const group = new THREE.Group();
      const x = Math.sin(angle) * doorDist;
      const z = -Math.cos(angle) * doorDist;
      group.position.set(x, 0, z);
      group.lookAt(0, 0, 0);

      const frameMaterial = new THREE.MeshStandardMaterial({
        color: isSecret ? 0xc96a6b : 0xe8c589,
        metalness: 0.78,
        roughness: 0.24,
      });

      // Ornate Stepped Doorway Pillars + Archway Header
      const leftP = new THREE.Mesh(new THREE.BoxGeometry(0.38, 4.7, 0.55), frameMaterial);
      leftP.position.set(-1.55, 2.35, 0);
      group.add(leftP);

      const rightP = new THREE.Mesh(new THREE.BoxGeometry(0.38, 4.7, 0.55), frameMaterial);
      rightP.position.set(1.55, 2.35, 0);
      group.add(rightP);

      const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.45, 0.65), frameMaterial);
      lintel.position.set(0, 4.82, 0.05);
      group.add(lintel);

      // Glowing Inner Gallery Portal Glow
      const glowColor = isSecret ? 0xc96a6b : new THREE.Color(room!.doorGlow).getHex();
      const glowMat = new THREE.MeshBasicMaterial({
        color: glowColor,
        transparent: true,
        opacity: 0.34,
      });
      const innerPortal = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 4.45), glowMat);
      innerPortal.position.set(0, 2.25, -0.14);
      group.add(innerPortal);

      // Double Museum Doors (subtle brass handles & inset panels)
      const doorLeafMat = new THREE.MeshStandardMaterial({
        color: isSecret ? 0x221017 : 0x1c1620,
        roughness: 0.38,
        metalness: 0.32,
      });
      const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(2.62, 4.38, 0.16), doorLeafMat);
      doorPanel.position.set(0, 2.22, 0.04);
      doorPanel.userData = {
        doorId,
        label: isSecret
          ? 'The Secret Exhibition'
          : `Room ${room!.number} — ${room!.title}`,
      };
      group.add(doorPanel);
      clickableMeshes.push(doorPanel);

      // Brass center seam & handles
      [-0.14, 0.14].forEach((hx) => {
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.48, 0.08), frameMaterial);
        handle.position.set(hx, 1.95, 0.15);
        group.add(handle);
      });

      // Twin Glowing Brass Wall Sconces flanking the door
      [-2.15, 2.15].forEach((sx) => {
        const sconceBody = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.12, 0.36, 12),
          new THREE.MeshBasicMaterial({ color: 0xffe4b5 })
        );
        sconceBody.position.set(sx, 2.9, 0.25);
        group.add(sconceBody);
      });

      // Carpet Runner extending from Central Medallion to the Door
      const carpetMat = new THREE.MeshStandardMaterial({
        color: isSecret ? 0x451721 : 0x2e1720,
        roughness: 0.85,
      });
      const carpet = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 7.6), carpetMat);
      carpet.rotation.x = -Math.PI / 2;
      carpet.position.set(0, 0.02, 4.1);
      group.add(carpet);

      const carpetTrim = new THREE.Mesh(
        new THREE.PlaneGeometry(1.82, 7.6),
        new THREE.MeshBasicMaterial({ color: isSecret ? 0xc96a6b : 0xe8c589, transparent: true, opacity: 0.35 })
      );
      carpetTrim.rotation.x = -Math.PI / 2;
      carpetTrim.position.set(0, 0.017, 4.1);
      group.add(carpetTrim);

      // Illuminated Plaque Above Door
      const plaqueTex = isSecret ? createSecretPlaqueTexture() : createPlaqueTexture(room!);
      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(3.0, 1.3),
        new THREE.MeshBasicMaterial({ map: plaqueTex })
      );
      plaque.position.set(0, 5.85, 0.18);
      plaque.userData = doorPanel.userData;
      group.add(plaque);
      clickableMeshes.push(plaque);

      scene.add(group);
      doorGroups.push({
        id: doorId,
        panel: doorPanel,
        glowMat,
        targetAngle: angle,
      });
    }

    // Floating Warm Golden Dust Motes
    const moteCount = 220;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 24;
      motePos[i * 3 + 1] = 0.4 + Math.random() * 9.5;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 24;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const motes = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: 0xf4d8a3,
        size: 0.055,
        transparent: true,
        opacity: 0.55,
      })
    );
    scene.add(motes);

    // Interactive First-Person Museum Walk & Look State
    let yaw = 0;
    let targetYaw = 0;
    let pitch = 0.03;
    let targetPitch = 0.03;
    let isDragging = false;
    let dragDistance = 0;
    let prevX = 0;
    let prevY = 0;
    let activeHover: string | null = null;
    let enteringDoor: { id: string; angle: number } | null = null;

    const keys: Record<string, boolean> = {};
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keys[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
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
        targetYaw -= dx * 0.005;
        targetPitch = THREE.MathUtils.clamp(targetPitch - dy * 0.0028, -0.35, 0.45);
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
            }, 560);
          }
        }
      }
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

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

      // Rotate centerpiece sculpture gently
      sculpture.rotation.y += 0.006;
      scRing1.rotation.z += 0.004;
      scRing2.rotation.y -= 0.007;
      motes.rotation.y += 0.0004;

      if (enteringDoor) {
        const destX = Math.sin(enteringDoor.angle) * (doorDist - 2.2);
        const destZ = -Math.cos(enteringDoor.angle) * (doorDist - 2.2);
        camera.position.x += (destX - camera.position.x) * 0.085;
        camera.position.z += (destZ - camera.position.z) * 0.085;
        const lookX = Math.sin(enteringDoor.angle) * doorDist;
        const lookZ = -Math.cos(enteringDoor.angle) * doorDist;
        camera.lookAt(lookX, 2.25, lookZ);
      } else {
        // Turn controls
        const turnInput =
          (keys['KeyQ'] ? -1 : 0) +
          (keys['KeyE'] ? 1 : 0) +
          moveStateRef.current.turn;
        targetYaw += turnInput * 0.028;

        yaw += (targetYaw - yaw) * 0.1;
        pitch += (targetPitch - pitch) * 0.1;

        // Walk movement (WASD / Arrow keys / HUD)
        const fwd =
          (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
          (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) +
          moveStateRef.current.forward;
        const str =
          (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
          (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) +
          moveStateRef.current.strafe;

        if (fwd !== 0 || str !== 0) {
          const speed = 0.085;
          const nextX =
            camera.position.x +
            (Math.sin(yaw) * fwd + Math.cos(yaw) * str) * speed;
          const nextZ =
            camera.position.z +
            (-Math.cos(yaw) * fwd + Math.sin(yaw) * str) * speed;
          const r = Math.hypot(nextX, nextZ);
          // Keep outside central pedestal (r > 2.7) and inside rotunda walls (r < 12.2)
          if (r > 2.7 && r < 12.2) {
            camera.position.x = nextX;
            camera.position.z = nextZ;
          }
        }

        const lookDist = 10;
        camera.lookAt(
          camera.position.x + Math.sin(yaw) * lookDist,
          2.15 + Math.sin(pitch) * 6,
          camera.position.z - Math.cos(yaw) * lookDist
        );

        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        const nextHover =
          hits.length > 0 ? (hits[0].object.userData.label as string) : null;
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
        const targetGlow = isHovered ? 0.65 : 0.34;
        d.glowMat.opacity += (targetGlow - d.glowMat.opacity) * 0.14;
      });

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (domEl.parentNode === container) {
        container.removeChild(domEl);
      }
    };
  }, [exhibits]);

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
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-[#E8C589]/25 bg-[#131018] shadow-2xl">
      <div ref={mountRef} className="h-full w-full" />

      {/* Top Museum HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-4 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
        <div className="rounded-full border border-[#E8C589]/30 bg-[#09080A]/75 px-4 py-1.5 backdrop-blur-md">
          <span className="text-[11px] tracking-[0.2em] text-[#E8C589] uppercase">
            Grand Rotunda · Drag to Look · WASD / Arrows to Walk · Click Any Door
          </span>
        </div>
        {hoveredDoor && (
          <div className="rounded-full border border-[#E8C589]/60 bg-[#121015]/95 px-4 py-1.5 shadow-lg backdrop-blur-md">
            <span className="font-serif-museum text-sm text-[#F7F1E5]">
              Step Inside {hoveredDoor} →
            </span>
          </div>
        )}
      </div>

      {/* On-Screen Walk Controls for Mouse & Touch */}
      <div className="absolute right-4 bottom-4 flex items-center gap-1.5 rounded-2xl border border-[#E8C589]/25 bg-[#09080A]/80 p-2 backdrop-blur-md">
        <button
          type="button"
          aria-label="Turn left"
          onPointerDown={() => (moveStateRef.current.turn = -1)}
          onPointerUp={() => (moveStateRef.current.turn = 0)}
          onPointerLeave={() => (moveStateRef.current.turn = 0)}
          className="rounded-xl border border-white/10 p-2 text-[#E8C589] hover:bg-[#E8C589]/15"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            aria-label="Walk forward"
            onPointerDown={() => (moveStateRef.current.forward = 1)}
            onPointerUp={() => (moveStateRef.current.forward = 0)}
            onPointerLeave={() => (moveStateRef.current.forward = 0)}
            className="rounded-xl border border-white/10 p-2 text-[#E8C589] hover:bg-[#E8C589]/15"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Walk backward"
            onPointerDown={() => (moveStateRef.current.forward = -1)}
            onPointerUp={() => (moveStateRef.current.forward = 0)}
            onPointerLeave={() => (moveStateRef.current.forward = 0)}
            className="rounded-xl border border-white/10 p-2 text-[#E8C589] hover:bg-[#E8C589]/15"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
        </div>
        <button
          type="button"
          aria-label="Turn right"
          onPointerDown={() => (moveStateRef.current.turn = 1)}
          onPointerUp={() => (moveStateRef.current.turn = 0)}
          onPointerLeave={() => (moveStateRef.current.turn = 0)}
          className="rounded-xl border border-white/10 p-2 text-[#E8C589] hover:bg-[#E8C589]/15"
        >
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
