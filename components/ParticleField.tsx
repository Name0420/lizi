
import React, { useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { generateParticles } from '../utils/shapes';
import { HandData, ShapeType } from '../types';

interface ParticleFieldProps {
  handsRef: React.MutableRefObject<HandData[]>;
}

export const ParticleField: React.FC<ParticleFieldProps> = ({ handsRef }) => {
  const { viewport } = useThree();
  const meshRef = useRef<THREE.Points>(null);
  const materialRef = useRef<THREE.PointsMaterial>(null);
  
  // -- GAME STATE --
  const [isActive, setIsActive] = useState(false);
  const isDissolving = useRef(false);
  const dissolveTime = useRef(0);
  
  const targetShapeType = useRef<ShapeType>(ShapeType.HEART);
  
  const particleCount = 4500; 

  // Physics Core
  const corePos = useRef(new THREE.Vector3(0,0,0));
  const coreVel = useRef(new THREE.Vector3(0,0,0));
  const coreRot = useRef(new THREE.Quaternion());
  
  // Smoothing State
  const currentScale = useRef(0.0);
  const currentExpansion = useRef(0.0);
  
  // Interaction State
  const lastClapTime = useRef(0);

  // Pre-generate all shapes and dissolve vectors
  const { shapesCache, dissolveVectors } = useMemo(() => {
    const shapes: Record<string, Float32Array> = {};
    const colors: Record<string, Float32Array> = {};
    const allTypes = Object.values(ShapeType).filter(t => t !== ShapeType.SWARM);
    
    allTypes.forEach(t => {
       const data = generateParticles(t, particleCount);
       shapes[t] = data.positions;
       colors[t] = data.colors;
    });

    // Generate random direction vectors for dissolution
    const dVectors = new Float32Array(particleCount * 3);
    for(let i=0; i<particleCount; i++) {
        const v = new THREE.Vector3(Math.random()-0.5, Math.random()-0.5, Math.random()-0.5).normalize();
        dVectors[i*3] = v.x;
        dVectors[i*3+1] = v.y;
        dVectors[i*3+2] = v.z;
    }

    return { shapesCache: { shapes, colors }, dissolveVectors: dVectors };
  }, []);

  useFrame((state, delta) => {
    if (!meshRef.current) return;
    const hands = handsRef.current;
    const time = state.clock.elapsedTime;
    
    // 1. Process Hand Data
    let activeHands: { pos: THREE.Vector3, rot: THREE.Quaternion, vel: THREE.Vector3, id: number, pinch: number }[] = [];
    
    if (hands.length > 0) {
      hands.forEach(h => {
        const x = -(h.position.x - 0.5) * viewport.width;
        const y = -(h.position.y - 0.5) * viewport.height;
        const z = -h.position.z * 5; 
        
        const vx = -h.velocity.x * viewport.width;
        const vy = -h.velocity.y * viewport.height;
        
        activeHands.push({
          pos: new THREE.Vector3(x, y, z),
          rot: h.rotation,
          vel: new THREE.Vector3(vx, vy, 0),
          id: h.id,
          pinch: h.pinchDistance 
        });
      });
    }

    // 2. State Machine Logic
    let targetScaleValue = 0.0;
    
    // -- DISSOLVE SEQUENCE --
    if (isDissolving.current) {
        dissolveTime.current += delta;
        
        // 2s Dissolve Duration
        const duration = 2.0;
        const progress = Math.min(dissolveTime.current / duration, 1.0);
        
        // Linear fade opacity: 0.9 -> 0.0
        if (materialRef.current) {
            materialRef.current.opacity = THREE.MathUtils.lerp(0.9, 0.0, progress);
        }

        // End of Dissolve
        if (dissolveTime.current >= duration) {
            isDissolving.current = false;
            setIsActive(false);
            dissolveTime.current = 0;
            // Reset material for next time
            if (materialRef.current) {
                materialRef.current.opacity = 0.9;
            }
        }
    } 
    // -- NORMAL OPERATION --
    else if (!isActive) {
       // --- SYSTEM IS OFF ---
       // Check for Activation: 2 Hands, Both Open
       if (activeHands.length === 2) {
           const hand1Open = activeHands[0].pinch > 0.6;
           const hand2Open = activeHands[1].pinch > 0.6;
           
           if (hand1Open && hand2Open) {
               setIsActive(true);
               // Snap to center
               const center = new THREE.Vector3().addVectors(activeHands[0].pos, activeHands[1].pos).multiplyScalar(0.5);
               corePos.current.copy(center);
               // Reset material just in case
               if (materialRef.current) materialRef.current.opacity = 0.9;
           }
       }
       targetScaleValue = 0.0;

    } else {
       // --- SYSTEM IS ON ---
       
       // Deactivation Logic: Both Hands Fisted (Pinch < 0.4)
       // Changed: Trigger immediately if both hands are fisted
       let handsFisted = false;
       if (activeHands.length === 2) {
           const isFist1 = activeHands[0].pinch < 0.4;
           const isFist2 = activeHands[1].pinch < 0.4;
           
           if (isFist1 && isFist2) {
               handsFisted = true;
           }
       }

       if (handsFisted) {
           if (!isDissolving.current) {
               isDissolving.current = true;
               dissolveTime.current = 0;
           }
       }

       // 3. Physics Logic (Only update core physics if not dissolving)
       let targetPos = new THREE.Vector3();
       let targetRot = new THREE.Quaternion();
       let targetExpansionValue = 0.0;
       
       if (activeHands.length === 2) {
          // --- TWO HANDS ---
          const dist = activeHands[0].pos.distanceTo(activeHands[1].pos);
          
          if (dist < 1.0 && (time - lastClapTime.current > 1.0)) {
              lastClapTime.current = time;
              const types = Object.values(ShapeType).filter(t => t !== ShapeType.SWARM);
              const currentIdx = types.indexOf(targetShapeType.current);
              const next = types[(currentIdx + 1) % types.length];
              targetShapeType.current = next;
              
              const colorsAttr = meshRef.current.geometry.attributes.color;
              colorsAttr.array.set(shapesCache.colors[next]);
              colorsAttr.needsUpdate = true;
          }
          
          targetPos.addVectors(activeHands[0].pos, activeHands[1].pos).multiplyScalar(0.5);
          
          const diff = new THREE.Vector3().subVectors(activeHands[1].pos, activeHands[0].pos);
          const angle = Math.atan2(diff.y, diff.x);
          targetRot.setFromAxisAngle(new THREE.Vector3(0,0,1), angle);
          
          targetScaleValue = Math.max(0.6, dist / 1.5); 
          coreVel.current.lerp(new THREE.Vector3(0,0,0), 0.2);

       } else if (activeHands.length === 1) {
          // --- ONE HAND ---
          const hand = activeHands[0];
          targetPos.copy(hand.pos);
          targetRot.copy(hand.rot);
          
          const pinch = hand.pinch;
          const openRatio = (pinch - 0.3) / (1.0 - 0.3);
          const clampedRatio = Math.max(0, Math.min(1, openRatio));
          
          targetScaleValue = 0.8 + clampedRatio * 0.8; 
          targetExpansionValue = clampedRatio * 0.6; 
          coreVel.current.lerp(hand.vel, 0.5);

       } else {
          // --- DRIFT ---
          targetPos.copy(corePos.current).add(coreVel.current.clone().multiplyScalar(delta));
          coreVel.current.multiplyScalar(0.96);
          if (Math.abs(targetPos.x) > viewport.width/2) coreVel.current.x *= -0.8;
          if (Math.abs(targetPos.y) > viewport.height/2) coreVel.current.y *= -0.8;
          targetScaleValue = 0.8;
       }

       // Apply physics if not dissolving
       if (!isDissolving.current) {
           const moveLerp = activeHands.length > 0 ? 5.0 * delta : 2.0 * delta;
           corePos.current.lerp(targetPos, moveLerp);
           coreRot.current.slerp(targetRot, moveLerp);

           const scaleLerp = 4.0 * delta; 
           currentScale.current += (targetScaleValue - currentScale.current) * scaleLerp;
           currentExpansion.current += (targetExpansionValue - currentExpansion.current) * scaleLerp;
       }
    }

    // --- RENDER ---
    // If not active and not animating dissolve, hide
    if (!isActive && !isDissolving.current) {
        if (meshRef.current.visible) meshRef.current.visible = false;
        return;
    } 
    meshRef.current.visible = true;

    const targetGeometry = shapesCache.shapes[targetShapeType.current];
    const targetColors = shapesCache.colors[targetShapeType.current];
    const positionsAttr = meshRef.current.geometry.attributes.position;
    const colorsAttr = meshRef.current.geometry.attributes.color;
    
    if (!colorsAttr.array[0]) {
        colorsAttr.array.set(targetColors);
        colorsAttr.needsUpdate = true;
    }

    const array = positionsAttr.array as Float32Array;
    const s = currentScale.current;
    const exp = currentExpansion.current;
    
    // Core transforms
    const rx = coreRot.current.x, ry = coreRot.current.y, rz = coreRot.current.z, rw = coreRot.current.w;
    const cx = corePos.current.x, cy = corePos.current.y, cz = corePos.current.z;

    // Dissolve parameters
    const dissolving = isDissolving.current;
    const dTime = dissolveTime.current;
    const dSpeed = 2.0; // Explosion speed

    for (let i = 0; i < particleCount; i++) {
       const idx = i * 3;
       
       // Base shape position
       const bx = targetGeometry[idx];
       const by = targetGeometry[idx+1];
       const bz = targetGeometry[idx+2];

       const offset = (i % 2 === 0 ? 1 : -1) * exp * 0.5;
       const spread = 1.0 + (exp * 1.2) + (bx * offset);

       const lx = bx * spread * s;
       const ly = by * spread * s;
       const lz = bz * spread * s;

       // Rotate
       const ix = rw * lx + ry * lz - rz * ly;
       const iy = rw * ly + rz * lx - rx * lz;
       const iz = rw * lz + rx * ly - ry * lx;
       const iw = -rx * lx - ry * ly - rz * lz;

       // Translate
       let px = ix * rw + iw * -rx + iy * -rz - iz * -ry + cx;
       let py = iy * rw + iw * -ry + iz * -rx - ix * -rz + cy;
       let pz = iz * rw + iw * -rz + ix * -ry - iy * -rx + cz;

       // Apply Dissolve Displacements
       if (dissolving) {
           const dx = dissolveVectors[idx];
           const dy = dissolveVectors[idx+1];
           const dz = dissolveVectors[idx+2];
           
           px += dx * dSpeed * dTime;
           py += dy * dSpeed * dTime;
           pz += dz * dSpeed * dTime;
       }

       array[idx]   = px;
       array[idx+1] = py;
       array[idx+2] = pz;
    }

    positionsAttr.needsUpdate = true;
  });

  return (
    <points ref={meshRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={particleCount}
          array={new Float32Array(particleCount * 3)}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-color"
          count={particleCount}
          array={new Float32Array(particleCount * 3)}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        ref={materialRef}
        size={0.08} 
        vertexColors
        transparent
        opacity={0.9}
        sizeAttenuation
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};
    