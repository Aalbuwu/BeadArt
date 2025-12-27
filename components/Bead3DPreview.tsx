import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import { ProcessedPixel, BeadType } from '../types';
import { TRANSPARENT_BEAD_CODE } from '../constants';
import { useLanguage } from '../contexts/LanguageContext';
import { Sparkles } from 'lucide-react';

interface Bead3DPreviewProps {
  grid: ProcessedPixel[][];
  size: number;
  beadSize: BeadType;
}

const Bead3DPreview: React.FC<Bead3DPreviewProps> = ({ grid, size, beadSize }) => {
  const { t } = useLanguage();
  const mountRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  
  const [isIroned, setIsIroned] = useState(false);

  const beadDiameterMm = beadSize === 'midi' ? 5.0 : 2.6;
  const gridHeight = grid.length;
  const gridWidth = grid[0]?.length || size;

  // --- HELPER FUNCTIONS FOR 3D OBJECTS ---

  const createRuler = (boardUnits: number, mmPerUnit: number, vertical: boolean = false) => {
    const rulerGroup = new THREE.Group();
    const totalMm = boardUnits * mmPerUnit;
    const rulerLenMm = totalMm + 20; 
    const rulerLenUnits = rulerLenMm / mmPerUnit;
    const rulerWidthUnits = 10 / mmPerUnit;
    const rulerThickUnits = 1 / mmPerUnit;
    const geometry = new THREE.BoxGeometry(rulerLenUnits, rulerThickUnits, rulerWidthUnits);
    const material = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.2, metalness: 0.1 });
    const body = new THREE.Mesh(geometry, material);
    rulerGroup.add(body);

    const canvas = document.createElement('canvas');
    canvas.width = 1024; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        ctx.fillStyle = '#e5e7eb'; ctx.fillRect(0,0,1024,128);
        ctx.fillStyle = '#000000'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.font = 'bold 24px Arial';
        const pixelsPerMm = 1024 / rulerLenMm;
        for(let mm = 0; mm <= rulerLenMm; mm++) {
            const x = mm * pixelsPerMm;
            let height = 20; if (mm % 10 === 0) height = 50; else if (mm % 5 === 0) height = 35;
            ctx.fillRect(x - 1, 0, 2, height);
            if (mm % 10 === 0) ctx.fillText((mm / 10).toString(), x, 60);
        }
    }
    const texture = new THREE.CanvasTexture(canvas);
    const labelMat = new THREE.MeshBasicMaterial({ map: texture, transparent: true });
    const labelGeo = new THREE.PlaneGeometry(rulerLenUnits, rulerWidthUnits);
    labelGeo.rotateX(-Math.PI/2);
    const labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.position.y = rulerThickUnits / 2 + 0.01;
    rulerGroup.add(labelMesh);
    if (vertical) rulerGroup.rotation.y = Math.PI / 2;
    return rulerGroup;
  };

  const createEraser = (mmPerUnit: number) => {
     // Dimensions in MM converted to Units
     const width = 45 / mmPerUnit;
     const depth = 22 / mmPerUnit;
     const height = 12 / mmPerUnit;
     
     const group = new THREE.Group();

     // Pink Body with slight roundedness (box for now)
     const geo = new THREE.BoxGeometry(width, height, depth);
     const matPink = new THREE.MeshStandardMaterial({ color: 0xff6b81, roughness: 0.9 });
     const body = new THREE.Mesh(geo, matPink);
     
     // Cardboard Sleeve
     const sleeveGeo = new THREE.BoxGeometry(width * 0.55, height * 1.05, depth * 1.05);
     const matWhite = new THREE.MeshStandardMaterial({ color: 0xf3f4f6, roughness: 0.8 });
     const sleeve = new THREE.Mesh(sleeveGeo, matWhite);
     
     // Label text on sleeve
     const canvas = document.createElement('canvas');
     canvas.width = 128; canvas.height = 64;
     const ctx = canvas.getContext('2d');
     if(ctx) {
         ctx.fillStyle = '#f3f4f6'; ctx.fillRect(0,0,128,64);
         ctx.fillStyle = '#1f2937'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
         ctx.fillText('ERASER', 64, 32);
     }
     const tex = new THREE.CanvasTexture(canvas);
     const matLabel = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
     const labelPlane = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.5, depth * 0.8), matLabel);
     labelPlane.rotation.x = -Math.PI/2;
     labelPlane.position.y = (height * 1.05) / 2 + 0.01;
     sleeve.add(labelPlane);

     group.add(body);
     group.add(sleeve);
     return group;
  };

  const createCoin = (mmPerUnit: number) => {
      // 1 Euro coin approx: 23.25mm diameter
      const radius = (23.25 / 2) / mmPerUnit;
      const thickness = 2.33 / mmPerUnit;
      
      const group = new THREE.Group();

      // Outer Ring (Gold)
      const outerGeo = new THREE.CylinderGeometry(radius, radius, thickness, 32);
      const outerMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.8, roughness: 0.3 });
      const outer = new THREE.Mesh(outerGeo, outerMat);
      outer.rotation.x = Math.PI / 2;
      group.add(outer);

      // Inner Core (Silver)
      const innerRadius = radius * 0.65;
      const innerGeo = new THREE.CylinderGeometry(innerRadius, innerRadius, thickness + 0.02, 32);
      const innerMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.8, roughness: 0.3 });
      const inner = new THREE.Mesh(innerGeo, innerMat);
      inner.rotation.x = Math.PI / 2;
      group.add(inner);

      group.rotation.x = -Math.PI/2;
      return group;
  };

  const createPencil = (mmPerUnit: number) => {
      const group = new THREE.Group();
      
      // Pencil dimensions
      const bodyRadius = 3.5 / mmPerUnit; // ~7mm thick
      const bodyLen = 150 / mmPerUnit; // 15cm long
      
      // Body (Hexagonal yellow)
      const bodyGeo = new THREE.CylinderGeometry(bodyRadius, bodyRadius, bodyLen, 6);
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b }); // Amber-500
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.rotation.z = Math.PI / 2;
      group.add(body);

      // Wood Cone
      const coneLen = 15 / mmPerUnit;
      const coneGeo = new THREE.CylinderGeometry(1 / mmPerUnit, bodyRadius, coneLen, 32);
      const coneMat = new THREE.MeshStandardMaterial({ color: 0xfde68a }); // Amber-100
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.rotation.z = Math.PI / 2;
      cone.position.x = -bodyLen / 2 - coneLen / 2;
      group.add(cone);

      // Lead Tip
      const leadLen = 4 / mmPerUnit;
      const leadGeo = new THREE.ConeGeometry(1 / mmPerUnit, leadLen, 32);
      const leadMat = new THREE.MeshStandardMaterial({ color: 0x1f2937 }); // Gray-800
      const lead = new THREE.Mesh(leadGeo, leadMat);
      lead.rotation.z = Math.PI / 2;
      lead.position.x = -bodyLen / 2 - coneLen - leadLen / 2 + (1/mmPerUnit); // Slight overlap
      group.add(lead);

      // Ferrule (Metal part)
      const ferruleLen = 10 / mmPerUnit;
      const ferruleGeo = new THREE.CylinderGeometry(bodyRadius, bodyRadius, ferruleLen, 32);
      const ferruleMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.6, roughness: 0.4 });
      const ferrule = new THREE.Mesh(ferruleGeo, ferruleMat);
      ferrule.rotation.z = Math.PI / 2;
      ferrule.position.x = bodyLen / 2 + ferruleLen / 2;
      group.add(ferrule);

      // Eraser
      const eraserLen = 8 / mmPerUnit;
      const eraserGeo = new THREE.CylinderGeometry(bodyRadius, bodyRadius, eraserLen, 32);
      const eraserMat = new THREE.MeshStandardMaterial({ color: 0xfca5a5 }); // Red-300
      const eraser = new THREE.Mesh(eraserGeo, eraserMat);
      eraser.rotation.z = Math.PI / 2;
      eraser.position.x = bodyLen / 2 + ferruleLen + eraserLen / 2;
      group.add(eraser);

      return group;
  };

  const createGroundPlane = () => {
      // Create a large plane
      const geometry = new THREE.PlaneGeometry(500, 500);
      
      // Create a texture for the gradient
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const context = canvas.getContext('2d');
      if (context) {
          // Radial gradient: Black center to Transparent edge
          const gradient = context.createRadialGradient(256, 256, 0, 256, 256, 256);
          gradient.addColorStop(0, 'rgba(0, 0, 0, 0.4)'); // Semi-transparent black in middle
          gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');   // Transparent at edges
          context.fillStyle = gradient;
          context.fillRect(0, 0, 512, 512);
      }
      
      const texture = new THREE.CanvasTexture(canvas);
      const material = new THREE.MeshBasicMaterial({ 
          map: texture, 
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false, // Don't block other transparent objects
      });
      
      const mesh = new THREE.Mesh(geometry, material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = -0.5; // Slightly below everything
      return mesh;
  };

  // --- INITIALIZATION EFFECT (Runs Once) ---
  useEffect(() => {
    if (!mountRef.current) return;

    // SCENE
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // RENDERER
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight);
    renderer.setClearColor(0x000000, 0); 
    mountRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // CAMERA
    const camera = new THREE.PerspectiveCamera(45, mountRef.current.clientWidth / mountRef.current.clientHeight, 0.1, 1000);
    camera.position.set(0, 50, 50);
    cameraRef.current = camera;

    // CONTROLS
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2;
    controlsRef.current = controls;

    // LIGHTS
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(15, 30, 20);
    scene.add(dirLight);

    // Stronger Rim Light
    const rimLight = new THREE.DirectionalLight(0xbadfff, 1.5);
    rimLight.position.set(-20, 10, -30);
    scene.add(rimLight);
    
    // Additional Back Light for dramatic effect
    const backLight = new THREE.PointLight(0xffffff, 0.8);
    backLight.position.set(0, 20, -20);
    scene.add(backLight);

    // GROUND (Permanent)
    const ground = createGroundPlane();
    scene.add(ground);

    // ANIMATION LOOP
    let animationId: number;
    const animate = () => {
      animationId = requestAnimationFrame(animate);
      if (controlsRef.current) controlsRef.current.update();
      if (rendererRef.current && sceneRef.current && cameraRef.current) {
         rendererRef.current.render(sceneRef.current, cameraRef.current);
      }
    };
    animate();

    const handleResize = () => {
      if (!mountRef.current || !cameraRef.current || !rendererRef.current) return;
      cameraRef.current.aspect = mountRef.current.clientWidth / mountRef.current.clientHeight;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
      if (rendererRef.current) rendererRef.current.dispose();
      if (mountRef.current && renderer.domElement) mountRef.current.removeChild(renderer.domElement);
    };
  }, []); 

  // --- CAMERA ADJUSTMENT EFFECT ---
  useEffect(() => {
      if (!cameraRef.current || !controlsRef.current) return;
      const maxDim = Math.max(gridWidth, gridHeight);
      const currentDist = cameraRef.current.position.length();
      if (currentDist < maxDim) {
          cameraRef.current.position.set(0, maxDim * 1.5, maxDim * 1.2);
      }
  }, [gridWidth, gridHeight]);

  // --- MESH UPDATE EFFECT ---
  useEffect(() => {
    if (!sceneRef.current) return;
    const scene = sceneRef.current;

    // Clear dynamic objects (Meshes and Groups, but exclude Lights and Ground Plane)
    // We identify lights by type and ground by specific property or just checking
    const objectsToRemove = scene.children.filter(c => 
        !(c instanceof THREE.Light) && 
        !(c instanceof THREE.Mesh && (c.material as THREE.Material).transparent === true && (c.geometry instanceof THREE.PlaneGeometry))
    );
    
    objectsToRemove.forEach(obj => {
        scene.remove(obj);
        // Traverse and dispose geometry/material to prevent leaks
        obj.traverse((child) => {
            if (child instanceof THREE.Mesh) {
                if (child.geometry) child.geometry.dispose();
                if (child.material) {
                    if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
                    else child.material.dispose();
                }
            }
        });
    });

    // GEOMETRY
    let geometry;
    if (isIroned) {
        geometry = new THREE.CylinderGeometry(0.48, 0.48, 0.6, 16); 
    } else {
        const shape = new THREE.Shape();
        shape.absarc(0, 0, 0.42, 0, Math.PI * 2, false);
        const holePath = new THREE.Path();
        holePath.absarc(0, 0, 0.22, 0, Math.PI * 2, true);
        shape.holes.push(holePath);
        geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.85, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, curveSegments: 12 });
        geometry.rotateX(Math.PI / 2);
    }

    const material = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, 
      roughness: isIroned ? 0.6 : 0.3,
      metalness: 0.0,
      clearcoat: isIroned ? 0.1 : 0.8,
      clearcoatRoughness: 0.1,
    });

    const maxCount = gridWidth * gridHeight;
    const mesh = new THREE.InstancedMesh(geometry, material, maxCount);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    meshRef.current = mesh;

    // DECORATORS
    const offsetX = gridWidth / 2;
    const offsetY = gridHeight / 2;
    
    // Rulers
    const rulerH = createRuler(gridWidth, beadDiameterMm); 
    rulerH.position.set(0, 0, offsetY + 2); 
    scene.add(rulerH);

    const rulerV = createRuler(gridHeight, beadDiameterMm, true); 
    rulerV.position.set(-offsetX - 2, 0, 0); 
    scene.add(rulerV);

    // Eraser
    const eraser = createEraser(beadDiameterMm); 
    eraser.position.set(-offsetX - 5, 0.5, offsetY + 5); 
    eraser.rotation.y = Math.PI / 6; 
    scene.add(eraser);
    
    // Pencil
    const pencil = createPencil(beadDiameterMm);
    // Position it diagonally somewhere pleasing
    pencil.position.set(offsetX + 5, 1, offsetY + 5);
    pencil.rotation.y = -Math.PI / 4;
    pencil.rotation.x = 0.1; // Slight tilt
    scene.add(pencil);

    // Coin
    const coin = createCoin(beadDiameterMm);
    coin.position.set(offsetX + 8, 0.1, -offsetY - 2);
    scene.add(coin);

    // UPDATE BEAD INSTANCES
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let instanceIdx = 0;
    
    const startX = -gridWidth / 2 + 0.5;
    const startY = -gridHeight / 2 + 0.5;

    for (let y = 0; y < gridHeight; y++) {
      for (let x = 0; x < gridWidth; x++) {
        if (grid[y] && grid[y][x]) {
            const pixel = grid[y][x];
            if (pixel.color.code !== TRANSPARENT_BEAD_CODE) {
                dummy.position.set(startX + x, 0, startY + y);
                
                if (isIroned) {
                     dummy.rotation.y = (Math.random() - 0.5) * 0.2;
                     dummy.scale.set(1 + Math.random()*0.05, 1, 1 + Math.random()*0.05);
                } else {
                     dummy.rotation.set(0,0,0);
                     dummy.scale.set(1,1,1);
                }
                dummy.updateMatrix();
                mesh.setMatrixAt(instanceIdx, dummy.matrix);
                
                color.set(pixel.color.hex);
                mesh.setColorAt(instanceIdx, color);
                
                instanceIdx++;
            }
        }
      }
    }
    
    for (let i = instanceIdx; i < maxCount; i++) {
        dummy.position.set(0, -1000, 0);
        dummy.scale.set(0,0,0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
    }
    
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  }, [grid, isIroned, gridWidth, gridHeight, beadDiameterMm]);

  return (
    <div className="relative w-full h-full group overflow-hidden rounded-xl">
        <div 
            ref={mountRef} 
            className="w-full h-full cursor-move relative z-10"
        />

        <button 
            onClick={() => setIsIroned(!isIroned)}
            className={`absolute bottom-4 right-4 z-20 px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-2 shadow-lg transition-all hover:scale-105 active:scale-95 ${isIroned ? 'bg-[var(--primary)] text-white' : 'bg-white text-slate-600'}`}
        >
            <Sparkles size={14} /> {t('ironedView')}
        </button>
    </div>
  );
};

export default Bead3DPreview;