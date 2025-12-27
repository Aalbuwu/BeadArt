import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { BeadColor } from '../types';

interface BeadItem {
  id: string;
  color: BeadColor;
  element: HTMLElement | null;
}

interface BeadListRendererProps {
  items: BeadItem[];
  containerRef: React.RefObject<HTMLElement | null>; // The fixed viewport wrapper
  scrollRef: React.RefObject<HTMLElement | null>; // The scrolling content div
}

const BeadListRenderer: React.FC<BeadListRendererProps> = ({ items, containerRef, scrollRef }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;

    const canvas = canvasRef.current;
    // Set up renderer with alpha for transparency
    const renderer = new THREE.WebGLRenderer({ 
      canvas, 
      alpha: true, 
      antialias: true 
    });
    
    // Scene Setup
    const scene = new THREE.Scene();
    
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0, 3.5); 
    camera.lookAt(0, 0, 0);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(5, 5, 5);
    scene.add(dirLight);
    
    // Strong Back light for edge definition
    const backLight = new THREE.DirectionalLight(0xcceeff, 2.0); // Increased intensity
    backLight.position.set(-5, 5, -10);
    scene.add(backLight);

    // Bead Geometry
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 0.8, 0, Math.PI * 2, false);
    const holePath = new THREE.Path();
    holePath.absarc(0, 0, 0.45, 0, Math.PI * 2, true);
    shape.holes.push(holePath);

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: 1.6,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      curveSegments: 16
    });
    geometry.center();

    const material = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.3,
      metalness: 0.1,
      clearcoat: 0.8,
      clearcoatRoughness: 0.1,
    });

    const beadMesh = new THREE.Mesh(geometry, material);
    scene.add(beadMesh);

    const colorHelper = new THREE.Color();
    let frameId = 0;

    const render = (time: number) => {
      if (!canvas || !containerRef.current) return;
      
      const containerRect = containerRef.current.getBoundingClientRect();
      
      if (canvas.width !== containerRect.width || canvas.height !== containerRect.height) {
        renderer.setSize(containerRect.width, containerRect.height, false);
        canvas.width = containerRect.width;
        canvas.height = containerRect.height;
      }
      
      renderer.setScissorTest(false);
      renderer.clear();
      renderer.setScissorTest(true);

      const t = time * 0.001; 
      const viewportHeight = containerRect.height;
      
      items.forEach((item, index) => {
        if (!item.element) return;

        const rect = item.element.getBoundingClientRect();
        
        const relativeTop = rect.top - containerRect.top;
        const relativeBottom = rect.bottom - containerRect.top;

        if (relativeBottom < 0 || relativeTop > viewportHeight) {
          return;
        }

        const width = rect.width;
        const height = rect.height;
        const left = rect.left - containerRect.left;
        const bottom = viewportHeight - relativeBottom;

        renderer.setScissor(left, bottom, width, height);
        renderer.setViewport(left, bottom, width, height);

        colorHelper.set(item.color.hex);
        material.color.copy(colorHelper);
        
        const seed = index * 137.5; 
        const speedX = (0.3 + Math.sin(seed) * 0.2); 
        const speedY = (0.3 + Math.cos(seed * 0.5) * 0.2);
        const speedZ = (0.3 + Math.sin(seed * 0.2) * 0.2);
        const dir = index % 2 === 0 ? 1 : -1;

        beadMesh.rotation.x = t * speedX * dir + seed;
        beadMesh.rotation.y = t * speedY * dir + seed;
        beadMesh.rotation.z = t * speedZ * dir + seed;
        
        renderer.render(scene, camera);
      });

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(frameId);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    };
  }, [items, containerRef, scrollRef]);

  return (
    <canvas 
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none z-20"
      style={{ width: '100%', height: '100%' }}
    />
  );
};

export default BeadListRenderer;