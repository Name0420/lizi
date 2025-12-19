
import React, { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { HandData } from '../types';
import * as THREE from 'three';

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4], 
  [0, 5], [5, 6], [6, 7], [7, 8], 
  [0, 9], [9, 10], [10, 11], [11, 12], 
  [0, 13], [13, 14], [14, 15], [15, 16], 
  [0, 17], [17, 18], [18, 19], [19, 20]
];

interface HandVisualizerProps {
  handsRef: React.MutableRefObject<HandData[]>;
}

export const HandVisualizer: React.FC<HandVisualizerProps> = ({ handsRef }) => {
  const { viewport } = useThree();
  const jointsRef = useRef<THREE.InstancedMesh>(null);
  const bonesRef = useRef<THREE.InstancedMesh>(null);

  const maxJoints = 42;
  const maxBones = 40;

  useFrame(() => {
    if (!jointsRef.current || !bonesRef.current) return;

    const hands = handsRef.current;
    let jointIndex = 0;
    let boneIndex = 0;
    const dummy = new THREE.Object3D();

    hands.forEach(hand => {
      // Mirror Map
      const worldPoints = hand.landmarks.map(l => {
        const x = -(l.x - 0.5) * viewport.width; 
        const y = -(l.y - 0.5) * viewport.height;
        const z = -l.z * 5; 
        return new THREE.Vector3(x, y, z);
      });

      // Joints
      worldPoints.forEach(p => {
        dummy.position.copy(p);
        dummy.scale.setScalar(1);
        dummy.rotation.set(0,0,0);
        dummy.updateMatrix();
        jointsRef.current!.setMatrixAt(jointIndex++, dummy.matrix);
      });

      // Bones
      CONNECTIONS.forEach(([startIdx, endIdx]) => {
        const start = worldPoints[startIdx];
        const end = worldPoints[endIdx];
        
        const dist = start.distanceTo(end);
        const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
        
        dummy.position.copy(mid);
        dummy.lookAt(end);
        dummy.scale.set(1, 1, dist); 
        dummy.updateMatrix();
        
        bonesRef.current!.setMatrixAt(boneIndex++, dummy.matrix);
      });
    });

    // Hide unused
    for (let i = jointIndex; i < maxJoints; i++) {
       dummy.scale.set(0,0,0);
       dummy.updateMatrix();
       jointsRef.current.setMatrixAt(i, dummy.matrix);
    }
    for (let i = boneIndex; i < maxBones; i++) {
        dummy.scale.set(0,0,0);
        dummy.updateMatrix();
        bonesRef.current.setMatrixAt(i, dummy.matrix);
     }

    jointsRef.current.instanceMatrix.needsUpdate = true;
    bonesRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      {/* Cyan Joints - Small & Sharp */}
      <instancedMesh ref={jointsRef} args={[undefined, undefined, maxJoints]}>
        <sphereGeometry args={[0.04, 8, 8]} />
        <meshBasicMaterial color="#00ffff" toneMapped={false} /> 
      </instancedMesh>
      
      {/* Thin White Bones */}
      <instancedMesh ref={bonesRef} args={[undefined, undefined, maxBones]}>
        <boxGeometry args={[0.015, 0.015, 1]} /> 
        <meshBasicMaterial color="#ffffff" transparent opacity={0.4} toneMapped={false} />
      </instancedMesh>
    </group>
  );
};
