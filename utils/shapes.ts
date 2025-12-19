
import * as THREE from 'three';
import { ShapeType } from '../types';

export const generateParticles = (shape: ShapeType, count: number): { positions: Float32Array, colors: Float32Array } => {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const color = new THREE.Color();

  const setColor = (idx: number, h: number, s: number, l: number, variation: number = 0.1) => {
    color.setHSL(h, s, l + (Math.random() - 0.5) * variation);
    colors[idx] = color.r;
    colors[idx + 1] = color.g;
    colors[idx + 2] = color.b;
  };

  for (let i = 0; i < count; i++) {
    const idx = i * 3;
    let x = 0, y = 0, z = 0;

    switch (shape) {
      case ShapeType.SWARM: {
        // Formless Energy Cloud - fluid and organic
        const r = 2.0 * Math.random();
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        
        // Bias towards center for glow effect
        const dist = Math.pow(Math.random(), 2) * 2.5;
        
        x = dist * Math.sin(phi) * Math.cos(theta);
        y = dist * Math.sin(phi) * Math.sin(theta);
        z = dist * Math.cos(phi);
        
        // Electric Blue / White
        setColor(idx, 0.6, 0.9, 0.7 + Math.random() * 0.3);
        break;
      }

      case ShapeType.HEART: {
        // Parametric Heart - Denser shell
        const t = Math.random() * Math.PI * 2;
        const u = Math.random(); // volume fill
        const r = 0.3 + Math.pow(u, 0.3) * 0.1; // thickness
        
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = 13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t);
        
        const scale = 0.2;
        x = hx * scale;
        y = hy * scale;
        z = (Math.random() - 0.5) * 2.0;

        // Apply slight noise to z to give volume
        z *= (1 - Math.abs(y)*0.1); 

        // Deep Red / Neon Pink
        setColor(idx, 0.95 + Math.random() * 0.05, 1.0, 0.5);
        break;
      }

      case ShapeType.FLOWER: {
        // 3D Lotus Flower
        const petals = 7;
        const t = Math.random() * Math.PI * 2;
        const u = Math.random();
        
        const r = 2.5 * Math.sqrt(u);
        const k = petals;
        const petalShape = Math.abs(Math.cos(k * t * 0.5));
        
        // Curve petals up
        const height = Math.pow(petalShape, 2) * 2;
        
        x = r * Math.cos(t) * petalShape;
        y = r * Math.sin(t) * petalShape;
        z = height * 0.5 - 1.0 + (Math.random()-0.5)*0.2;
        
        // Magenta / Purple / Gold center
        if (r < 0.5) {
             setColor(idx, 0.15, 1.0, 0.6); // Gold center
        } else {
             setColor(idx, 0.85, 0.8, 0.6); // Pink petals
        }
        break;
      }

      case ShapeType.SPIRAL: {
        // Galaxy Spiral
        const arms = 3;
        const armOffset = (Math.floor(Math.random() * arms) / arms) * Math.PI * 2;
        const dist = Math.pow(Math.random(), 2) * 3.5;
        const angle = dist * 2 + armOffset;
        
        x = dist * Math.cos(angle);
        y = dist * Math.sin(angle);
        z = (Math.random() - 0.5) * (0.5 + dist * 0.2); // Thicker at center
        
        // Galaxy colors: Purple to Blue to White
        const hue = 0.7 + dist * 0.05;
        setColor(idx, hue, 0.8, 0.5 + Math.random()*0.5);
        break;
      }
      
      case ShapeType.CUBE: {
         // Tech Cube with glowing edges
         const size = 2.5;
         // Pick a face
         const face = Math.floor(Math.random() * 6);
         const u = (Math.random() - 0.5) * size;
         const v = (Math.random() - 0.5) * size;
         const d = size * 0.5;

         if (face === 0) { x=d; y=u; z=v; }
         else if (face === 1) { x=-d; y=u; z=v; }
         else if (face === 2) { x=u; y=d; z=v; }
         else if (face === 3) { x=u; y=-d; z=v; }
         else if (face === 4) { x=u; y=v; z=d; }
         else { x=u; y=v; z=-d; }

         // Matrix Green
         setColor(idx, 0.35, 1.0, 0.5);
         break;
      }

      case ShapeType.URANUS: {
          // Planet + Ring
          if (Math.random() > 0.4) {
             // Ring
             const ang = Math.random() * Math.PI * 2;
             const rad = 3.0 + Math.random() * 0.8;
             x = rad * Math.cos(ang);
             z = rad * Math.sin(ang);
             y = (Math.random()-0.5) * 0.1;
             setColor(idx, 0.55, 0.8, 0.8); // Cyan ring
          } else {
             // Planet
             const r = 1.5;
             const theta = Math.random() * Math.PI * 2;
             const phi = Math.acos(2 * Math.random() - 1);
             x = r * Math.sin(phi) * Math.cos(theta);
             y = r * Math.sin(phi) * Math.sin(theta);
             z = r * Math.cos(phi);
             setColor(idx, 0.65, 0.6, 0.4); // Blue planet
          }
          break;
      }

      default: {
        // Star / Atomic
        const r = Math.pow(Math.random(), 1/3) * 2.5;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        
        // Spikes
        const spike = Math.pow(Math.sin(theta * 5) * Math.sin(phi * 5), 2);
        const radius = r * (0.5 + spike);

        x = radius * Math.sin(phi) * Math.cos(theta);
        y = radius * Math.sin(phi) * Math.sin(theta);
        z = radius * Math.cos(phi);
        
        // Golden
        setColor(idx, 0.12, 1.0, 0.6 + Math.random() * 0.4);
      }
    }

    positions[idx] = x;
    positions[idx + 1] = y;
    positions[idx + 2] = z;
  }

  return { positions, colors };
};
