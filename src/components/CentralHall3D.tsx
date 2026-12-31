import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { ChevronLeft, ChevronRight, Compass, Lock, Pause, Play } from 'lucide-react';
import { ExhibitItem, ROOMS, RoomId, RoomMetadata } from '../data/museumContent';

interface CentralHall3DProps {
  exhibits: ExhibitItem[];
  onSelectRoom: (roomId: RoomId) => void;
  onOpenSecret: () => void;
}

function createArchShape(width: number, height: number, thickness: number): THREE.Shape {
  const hw = width / 2;
  const r = hw;
  const straightH = height - r;

  const outer = new THREE.Shape();
  outer.moveTo(-hw - thickness, 0);
  outer.lineTo(-hw - thickness, straightH);
  outer.absarc(0, straightH, r + thickness, Math.PI, 0, true);
  outer.lineTo(hw + thickness, 0);
  outer.lineTo(hw, 0);
  outer.lineTo(hw, straightH);
  outer.absarc(0, straightH, r, 0, Math.PI, false);
  outer.lineTo(-hw, 0);
  outer.closePath();

  return outer;
}

function createPortalInnerShape(width: number, height: number): THREE.Shape {
  const hw = width / 2;
  const r = hw;
  const straightH = height - r;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-hw, straightH);
  shape.absarc(0, straightH, r, Math.PI, 0, true);
  shape.lineTo(hw, 0);
  shape.closePath();
  return shape;
}

function createMinimalPlaqueTexture(
  eyebrow: string,
  title: string,
  subtitle: string,
  accentHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 768, 320);

  ctx.fillStyle = 'rgba(10, 8, 12, 0.78)';
  ctx.beginPath();
  ctx.roundRect(24, 24, 720, 272, 24);
  ctx.fill();

  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = accentHex;
  ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(eyebrow.toUpperCase(), 384, 92);

  ctx.fillStyle = '#F7F1E5';
  ctx.font = '400 54px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(title, 384, 168);

  ctx.fillStyle = 'rgba(247, 241, 229, 0.68)';
  ctx.font = '300 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 384, 232);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createVolumetricBeamMaterial(hexColor: string, opacity = 0.14): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        float fresnel = pow(abs(dot(normalize(vNormal), viewDir)), 1.6);
        float vFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float alpha = fresnel * vFade * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

export function CentralHall3D({
  exhibits,
  onSelectRoom,
  onOpenSecret,
}: CentralHall3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [hoveredRoom, setHoveredRoom] = useState<{
    id: string;
    eyebrow: string;
    title: string;
    subtitle: string;
    count: number;
  } | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [guidedTour, setGuidedTour] = useState(true);
  const guidedTourRef = useRef(true);
  guidedTourRef.current = guidedTour;

  const targetYawRef = useRef(0);
  const enterDoorRef = useRef<((doorId: string) => void) | null>(null);

  const onSelectRoomRef = useRef(onSelectRoom);
  const onOpenSecretRef = useRef(onOpenSecret);
  onSelectRoomRef.current = onSelectRoom;
  onOpenSecretRef.current = onOpenSecret;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060508);
    scene.fog = new THREE.FogExp2(0x060508, 0.022);

    const camera = new THREE.PerspectiveCamera(
      48,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      100
    );
    camera.position.set(0, 2.05, 5.4);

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
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.6;

    const ambient = new THREE.AmbientLight(0xffe7c7, 0.35);
    scene.add(ambient);

    const keyLight = new THREE.SpotLight(0xf6d598, 95, 36, Math.PI / 3.2, 0.7, 1.3);
    keyLight.position.set(0, 12, 2);
    scene.add(keyLight);

    // Mirror-Polished Black Obsidian Floor
    const reflector = new Reflector(new THREE.CircleGeometry(24, 64), {
      clipBias: 0.003,
      textureWidth: Math.min(window.innerWidth * window.devicePixelRatio, 1024),
      textureHeight: Math.min(window.innerHeight * window.devicePixelRatio, 1024),
      color: 0x2a2430,
    });
    reflector.rotation.x = -Math.PI / 2;
    scene.add(reflector);

    const smokedGlassFloor = new THREE.Mesh(
      new THREE.CircleGeometry(24, 64),
      new THREE.MeshPhysicalMaterial({
        color: 0x08070b,
        transparent: true,
        opacity: 0.66,
        roughness: 0.12,
        metalness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
      })
    );
    smokedGlassFloor.rotation.x = -Math.PI / 2;
    smokedGlassFloor.position.y = 0.004;
    scene.add(smokedGlassFloor);

    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe8c589,
      metalness: 0.92,
      roughness: 0.16,
      clearcoat: 0.85,
    });

    [3.8, 7.6, 12.2].forEach((r, idx) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.014, r + 0.014, 128),
        new THREE.MeshBasicMaterial({
          color: 0xe8c589,
          transparent: true,
          opacity: idx === 1 ? 0.35 : 0.18,
          side: THREE.DoubleSide,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.009;
      scene.add(ring);
    });

    // Sleek Curved Architectural Pavilion Backdrop
    const pavilionRadius = 15.6;
    const pavilionWall = new THREE.Mesh(
      new THREE.CylinderGeometry(pavilionRadius, pavilionRadius, 12, 96, 1, true),
      new THREE.MeshPhysicalMaterial({
        color: 0x0d0b10,
        roughness: 0.55,
        metalness: 0.15,
        side: THREE.BackSide,
      })
    );
    pavilionWall.position.y = 5.5;
    scene.add(pavilionWall);

    // Overhead Architectural Halo Oculus & Volumetric Skylight Shaft
    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(6.8, 0.045, 24, 128),
      new THREE.MeshBasicMaterial({ color: 0xf4d498, transparent: true, opacity: 0.7 })
    );
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.y = 9.2;
    scene.add(haloRing);

    const outerHalo = new THREE.Mesh(
      new THREE.TorusGeometry(11.6, 0.03, 20, 128),
      brassMat
    );
    outerHalo.rotation.x = Math.PI / 2;
    outerHalo.position.y = 8.4;
    scene.add(outerHalo);

    const centerBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 3.6, 9.4, 48, 1, true),
      createVolumetricBeamMaterial('#e8c589', 0.14)
    );
    centerBeam.position.y = 4.7;
    scene.add(centerBeam);

    // Minimalist Floating Kinetic Sculpture in Center
    const kineticGroup = new THREE.Group();
    kineticGroup.position.set(0, 2.35, 0);

    const gRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.018, 24, 96), brassMat);
    const gRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.015, 24, 96), brassMat);
    gRing2.rotation.x = Math.PI / 3;
    const gRing3 = new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.014, 24, 96),
      new THREE.MeshPhysicalMaterial({
        color: 0xc96a6b,
        metalness: 0.85,
        roughness: 0.15,
        clearcoat: 1,
      })
    );
    gRing3.rotation.y = Math.PI / 4;

    const glassHeartCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.24, 1),
      new THREE.MeshPhysicalMaterial({
        color: 0xfff5e4,
        emissive: 0xe8c589,
        emissiveIntensity: 0.5,
        roughness: 0.05,
        metalness: 0.1,
        transmission: 0.65,
        thickness: 0.6,
      })
    );
    kineticGroup.add(gRing1, gRing2, gRing3, glassHeartCore);
    scene.add(kineticGroup);

    // Two Sleek Minimalist Museum Gallery Benches flanking the center
    const benchVelvetMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a141d,
      roughness: 0.72,
      metalness: 0.08,
    });
    [-3.1, 3.1].forEach((bx) => {
      const bench = new THREE.Group();
      bench.position.set(bx, 0, 0);
      bench.rotation.y = Math.PI / 2;

      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.68), benchVelvetMat);
      seat.position.y = 0.48;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.03, 0.72), brassMat);
      trim.position.y = 0.42;
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.56), brassMat);
      legL.position.set(-0.82, 0.21, 0);
      const legR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.56), brassMat);
      legR.position.set(0.82, 0.21, 0);

      bench.add(seat, trim, legL, legR);
      scene.add(bench);
    });

    // Light Curtain Shader
    const makeLightCurtainMaterial = (hexColor: string) =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: new THREE.Color(hexColor) },
          uTime: { value: 0 },
          uIntensity: { value: 0.55 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uTime;
          uniform float uIntensity;
          varying vec2 vUv;
          void main() {
            float verticalFade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
            float centerGlow = 1.0 - abs(vUv.x - 0.5) * 1.8;
            float shimmer = 0.88 + 0.12 * sin(uTime * 1.4 + vUv.y * 5.0);
            float alpha = clamp(verticalFade * max(centerGlow, 0.15) * uIntensity * shimmer, 0.0, 0.92);
            gl_FragColor = vec4(uColor * (0.9 + 0.35 * vUv.y), alpha);
          }
        `,
      });

    const totalDoors = 8;
    const portalRadius = 11.8;
    const archOuterShape = createArchShape(2.35, 4.35, 0.09);
    const archGeo = new THREE.ExtrudeGeometry(archOuterShape, {
      depth: 0.32,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 4,
      curveSegments: 40,
    });
    archGeo.center();

    const innerPortalGeo = new THREE.ShapeGeometry(
      createPortalInnerShape(2.32, 4.32),
      40
    );

    const clickableMeshes: THREE.Mesh[] = [];
    const portalEntries: {
      id: string;
      eyebrow: string;
      title: string;
      subtitle: string;
      count: number;
      angle: number;
      curtainMat: THREE.ShaderMaterial;
      spotlightMat: THREE.MeshBasicMaterial;
      beamMat: THREE.ShaderMaterial;
    }[] = [];

    const uploadedPhotos = exhibits.filter((e) => e.imageData);

    for (let i = 0; i < totalDoors; i++) {
      const angle = ((i - 3) / totalDoors) * Math.PI * 2;
      const isSecret = i === 7;
      const room: RoomMetadata | null = isSecret ? null : ROOMS[i];
      const doorId = isSecret ? 'secret' : room!.id;
      const eyebrow = isSecret ? 'Private Vault' : `Room ${room!.number}`;
      const doorTitle = isSecret ? 'The Secret Exhibition' : room!.title;
      const doorSubtitle = isSecret ? 'Passcode Protected · For Maroua' : room!.subtitle;
      const accentHex = isSecret ? '#C96A6B' : room!.doorGlow;
      const count = isSecret
        ? 1
        : exhibits.filter((e) => e.roomId === room!.id).length;

      const group = new THREE.Group();
      const x = Math.sin(angle) * portalRadius;
      const z = -Math.cos(angle) * portalRadius;
      group.position.set(x, 0, z);
      group.lookAt(0, 0, 0);

      const monolithMat = new THREE.MeshPhysicalMaterial({
        color: 0x0e0c12,
        roughness: 0.3,
        metalness: 0.25,
        clearcoat: 0.65,
      });
      const leftFin = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.1, 0.42), monolithMat);
      leftFin.position.set(-1.45, 2.55, -0.08);
      const rightFin = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.1, 0.42), monolithMat);
      rightFin.position.set(1.45, 2.55, -0.08);
      group.add(leftFin, rightFin);

      const archMesh = new THREE.Mesh(
        archGeo,
        isSecret
          ? new THREE.MeshPhysicalMaterial({
              color: 0xc96a6b,
              metalness: 0.88,
              roughness: 0.16,
              clearcoat: 0.9,
            })
          : brassMat
      );
      archMesh.position.set(0, 2.22, 0.02);
      group.add(archMesh);

      const curtainMat = makeLightCurtainMaterial(accentHex);
      const curtain = new THREE.Mesh(innerPortalGeo, curtainMat);
      curtain.position.set(0, 0.02, -0.04);
      curtain.userData = {
        doorId,
        eyebrow,
        title: doorTitle,
        subtitle: doorSubtitle,
        count,
      };
      group.add(curtain);
      clickableMeshes.push(curtain);

      const previewExhibit = !isSecret
        ? uploadedPhotos.find((e) => e.roomId === room!.id)
        : undefined;
      if (previewExhibit?.imageData) {
        const previewMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.62,
        });
        new THREE.TextureLoader().load(previewExhibit.imageData, (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          previewMat.map = tex;
          previewMat.needsUpdate = true;
        });
        const previewPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(1.5, 1.9),
          previewMat
        );
        previewPlane.position.set(0, 2.05, -0.32);
        group.add(previewPlane);
      }

      // Volumetric Spotlight Cone in front of each Portal
      const beamMat = createVolumetricBeamMaterial(accentHex, 0.1);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 2.1, 7.2, 32, 1, true),
        beamMat
      );
      beam.position.set(0, 3.6, 1.25);
      group.add(beam);

      const floorPoolMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(accentHex),
        transparent: true,
        opacity: 0.16,
      });
      const floorPool = new THREE.Mesh(new THREE.CircleGeometry(1.85, 48), floorPoolMat);
      floorPool.rotation.x = -Math.PI / 2;
      floorPool.scale.set(1, 1.6, 1);
      floorPool.position.set(0, 0.012, 1.4);
      group.add(floorPool);

      const plaqueTex = createMinimalPlaqueTexture(
        eyebrow,
        doorTitle,
        doorSubtitle,
        accentHex
      );
      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(2.65, 1.1),
        new THREE.MeshBasicMaterial({ map: plaqueTex, transparent: true })
      );
      plaque.position.set(0, 5.15, 0.14);
      plaque.userData = curtain.userData;
      group.add(plaque);
      clickableMeshes.push(plaque);

      const slitAngle = angle + Math.PI / totalDoors;
      const sx = Math.sin(slitAngle) * (pavilionRadius - 0.12);
      const sz = -Math.cos(slitAngle) * (pavilionRadius - 0.12);
      const slit = new THREE.Mesh(
        new THREE.PlaneGeometry(0.06, 7.6),
        new THREE.MeshBasicMaterial({
          color: 0xe8c589,
          transparent: true,
          opacity: 0.25,
          side: THREE.DoubleSide,
        })
      );
      slit.position.set(sx, 4.0, sz);
      slit.lookAt(0, 4.0, 0);
      scene.add(slit);

      scene.add(group);
      portalEntries.push({
        id: doorId,
        eyebrow,
        title: doorTitle,
        subtitle: doorSubtitle,
        count,
        angle,
        curtainMat,
        spotlightMat: floorPoolMat,
        beamMat,
      });
    }

    const moteCount = 150;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 24;
      motePos[i * 3 + 1] = 0.4 + Math.random() * 8.5;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 24;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const motes = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: 0xf4d8a3,
        size: 0.036,
        transparent: true,
        opacity: 0.45,
      })
    );
    scene.add(motes);

    let yaw = 0;
    let pitch = 0.03;
    let targetPitch = 0.03;
    let pointerParallaxX = 0;
    let pointerParallaxY = 0;
    let isDragging = false;
    let dragDistance = 0;
    let prevX = 0;
    let prevY = 0;
    let activeHoverId: string | null = null;
    let flyingToDoor: { id: string; angle: number } | null = null;

    enterDoorRef.current = (doorId: string) => {
      const target = portalEntries.find((p) => p.id === doorId);
      if (!target) return;
      setGuidedTour(false);
      targetYawRef.current = target.angle;
      flyingToDoor = { id: target.id, angle: target.angle };
      window.setTimeout(() => {
        if (target.id === 'secret') {
          onOpenSecretRef.current();
        } else {
          onSelectRoomRef.current(target.id as RoomId);
        }
        flyingToDoor = null;
      }, 650);
    };

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const updatePointer = (cx: number, cy: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((cx - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((cy - rect.top) / rect.height) * 2 + 1;
      pointerParallaxX = pointer.x * 0.35;
      pointerParallaxY = pointer.y * 0.14;
    };

    const onDown = (e: PointerEvent) => {
      isDragging = true;
      dragDistance = 0;
      prevX = e.clientX;
      prevY = e.clientY;
    };

    const onMove = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);
      if (isDragging && !flyingToDoor) {
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        dragDistance += Math.hypot(dx, dy);
        if (dragDistance > 6) setGuidedTour(false);
        targetYawRef.current -= dx * 0.0042;
        targetPitch = THREE.MathUtils.clamp(targetPitch - dy * 0.0022, -0.14, 0.28);
        prevX = e.clientX;
        prevY = e.clientY;
      }
    };

    const onUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      if (dragDistance < 8 && !flyingToDoor) {
        updatePointer(e.clientX, e.clientY);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        if (hits.length > 0) {
          const doorId = hits[0].object.userData.doorId as string;
          enterDoorRef.current?.(doorId);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (flyingToDoor) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        setGuidedTour(false);
        targetYawRef.current += e.deltaX * 0.0018;
      }
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onDown);
    domEl.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(container.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      gRing1.rotation.y = t * 0.28;
      gRing2.rotation.z = t * 0.22;
      gRing3.rotation.x = -t * 0.34;
      glassHeartCore.rotation.y = -t * 0.4;
      motes.rotation.y = t * 0.018;

      if (flyingToDoor) {
        const destX = Math.sin(flyingToDoor.angle) * (portalRadius - 1.6);
        const destZ = -Math.cos(flyingToDoor.angle) * (portalRadius - 1.6);
        camera.position.x += (destX - camera.position.x) * 0.075;
        camera.position.z += (destZ - camera.position.z) * 0.075;
        camera.position.y += (2.1 - camera.position.y) * 0.075;
        camera.lookAt(
          Math.sin(flyingToDoor.angle) * portalRadius,
          2.2,
          -Math.cos(flyingToDoor.angle) * portalRadius
        );
      } else {
        if (guidedTourRef.current && !isDragging && !activeHoverId) {
          targetYawRef.current += 0.0014;
        }
        yaw += (targetYawRef.current - yaw) * 0.065;
        pitch += (targetPitch - pitch) * 0.065;

        const camOrbit = 4.9;
        camera.position.x +=
          (-Math.sin(yaw) * camOrbit + pointerParallaxX - camera.position.x) * 0.08;
        camera.position.z +=
          (Math.cos(yaw) * camOrbit - camera.position.z) * 0.08;
        camera.position.y += (2.05 + pointerParallaxY - camera.position.y) * 0.08;

        const lookRadius = 11.8;
        camera.lookAt(
          Math.sin(yaw) * lookRadius,
          2.25 + Math.sin(pitch) * 4.5,
          -Math.cos(yaw) * lookRadius
        );

        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        const hitData = hits.length > 0 ? hits[0].object.userData : null;
        const nextHoverId = hitData ? (hitData.doorId as string) : null;
        if (nextHoverId !== activeHoverId) {
          activeHoverId = nextHoverId;
          setHoveredRoom(
            hitData
              ? {
                  id: hitData.doorId as string,
                  eyebrow: hitData.eyebrow as string,
                  title: hitData.title as string,
                  subtitle: hitData.subtitle as string,
                  count: hitData.count as number,
                }
              : null
          );
          domEl.style.cursor = nextHoverId ? 'pointer' : 'grab';
        }
      }

      portalEntries.forEach((p) => {
        p.curtainMat.uniforms.uTime.value = t;
        const isHot = activeHoverId === p.id || flyingToDoor?.id === p.id;
        const targetInt = isHot ? 0.94 : 0.48;
        p.curtainMat.uniforms.uIntensity.value +=
          (targetInt - p.curtainMat.uniforms.uIntensity.value) * 0.1;
        const targetPool = isHot ? 0.36 : 0.16;
        p.spotlightMat.opacity += (targetPool - p.spotlightMat.opacity) * 0.1;
        const targetBeam = isHot ? 0.24 : 0.09;
        p.beamMat.uniforms.uOpacity.value +=
          (targetBeam - p.beamMat.uniforms.uOpacity.value) * 0.1;
      });

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      domEl.removeEventListener('pointerdown', onDown);
      domEl.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', onResize);
      pmrem.dispose();
      envTex.dispose();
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
    <div className="relative h-full w-full overflow-hidden rounded-3xl border border-[#E8C589]/25 bg-[#060508] shadow-[0_30px_90px_rgba(0,0,0,0.9)]">
      <div ref={mountRef} className="h-full w-full" />

      {/* Minimal Architectural HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-5 flex flex-wrap items-start justify-between gap-3 px-5 sm:px-8">
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="rounded-full border border-[#E8C589]/25 bg-[#09080A]/70 px-4 py-1.5 backdrop-blur-xl">
            <span className="flex items-center gap-2 text-[11px] tracking-[0.2em] text-[#E8C589]/90 uppercase">
              <Compass className="h-3.5 w-3.5" />
              Drag to Look · Click Any Portal
            </span>
          </div>
          <button
            type="button"
            onClick={() => setGuidedTour((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E8C589]/30 bg-[#09080A]/75 px-3.5 py-1.5 text-[11px] tracking-[0.16em] text-[#F7F1E5] uppercase backdrop-blur-xl transition hover:border-[#E8C589]"
          >
            {guidedTour ? (
              <>
                <Pause className="h-3 w-3 text-[#E8C589]" />
                Tour On
              </>
            ) : (
              <>
                <Play className="h-3 w-3 text-[#E8C589]" />
                Guided Tour
              </>
            )}
          </button>
        </div>

        {hoveredRoom && (
          <div className="rounded-2xl border border-[#E8C589]/55 bg-[#0c0a0e]/90 px-5 py-3 shadow-2xl backdrop-blur-xl">
            <p className="text-[10px] tracking-[0.24em] text-[#E8C589] uppercase">
              {hoveredRoom.eyebrow}
            </p>
            <p className="font-serif-museum text-xl text-[#F7F1E5]">
              {hoveredRoom.title}
            </p>
            <p className="mt-0.5 text-xs text-[#A69B8D]">
              {hoveredRoom.subtitle} · Click to Enter →
            </p>
          </div>
        )}
      </div>

      {/* Sleek Bottom Rotunda Compass Strip */}
      <div className="absolute inset-x-4 bottom-4 flex items-center justify-between gap-2 rounded-2xl border border-[#E8C589]/20 bg-[#09080A]/75 px-3 py-2 backdrop-blur-xl sm:inset-x-8">
        <button
          type="button"
          onClick={() => {
            setGuidedTour(false);
            targetYawRef.current -= Math.PI / 4;
          }}
          aria-label="Rotate left"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-[#E8C589] transition hover:border-[#E8C589]/50 hover:bg-[#E8C589]/10"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1.5 overflow-x-auto px-1 py-0.5">
          {ROOMS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => enterDoorRef.current?.(r.id)}
              className="shrink-0 rounded-full border border-white/10 bg-[#121015]/80 px-3 py-1.5 text-[11px] tracking-[0.14em] text-[#F7F1E5]/85 uppercase transition hover:border-[#E8C589] hover:text-[#E8C589]"
            >
              {r.number} · {r.title.replace('The ', '')}
            </button>
          ))}
          <button
            type="button"
            onClick={() => enterDoorRef.current?.('secret')}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#C96A6B]/45 bg-[#1b1015]/90 px-3 py-1.5 text-[11px] tracking-[0.14em] text-[#DF9596] uppercase transition hover:border-[#C96A6B] hover:text-[#F7F1E5]"
          >
            <Lock className="h-3 w-3" />
            Secret
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setGuidedTour(false);
            targetYawRef.current += Math.PI / 4;
          }}
          aria-label="Rotate right"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-[#E8C589] transition hover:border-[#E8C589]/50 hover:bg-[#E8C589]/10"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
