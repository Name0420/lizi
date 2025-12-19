
import React, { useEffect, useRef, useState } from 'react';
import { initializeHandLandmarker, detectHands } from '../services/vision';
import { HandData } from '../types';
import * as THREE from 'three';

interface HandManagerProps {
  onHandsUpdate: (hands: HandData[]) => void;
  onVideoReady: (video: HTMLVideoElement) => void;
  onError?: (error: string) => void;
  smoothingFactor?: number;
}

const lerpVector = (current: {x:number, y:number, z:number}, target: {x:number, y:number, z:number}, alpha: number) => {
  current.x += (target.x - current.x) * alpha;
  current.y += (target.y - current.y) * alpha;
  current.z += (target.z - current.z) * alpha;
  return current;
};

export const HandManager: React.FC<HandManagerProps> = ({ 
  onHandsUpdate, 
  onVideoReady, 
  onError,
  smoothingFactor = 0.6 
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const requestRef = useRef<number | null>(null);
  
  const smoothedLandmarks = useRef<Map<number, {x:number, y:number, z:number}[]>>(new Map());
  const previousPositions = useRef<Map<number, {x: number, y: number, time: number}>>(new Map());

  useEffect(() => {
    let stream: MediaStream | null = null;

    const setupCamera = async () => {
      try {
        const handLandmarker = await initializeHandLandmarker();
        handLandmarker.setOptions({ 
          numHands: 2, 
          minHandDetectionConfidence: 0.5, 
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5
        });
        
        const constraints = {
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            facingMode: 'user'
          }
        };

        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
        } catch (e) {
          stream = await navigator.mediaDevices.getUserMedia({ video: true });
        }
        
        if (videoRef.current && stream) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadeddata = () => {
            onVideoReady(videoRef.current!);
            videoRef.current?.play();
            predict();
          };
        }
      } catch (err: any) {
        console.error(err);
        if (onError) onError("Camera access denied.");
      }
    };

    setupCamera();

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, []);

  const predict = () => {
    if (videoRef.current && videoRef.current.readyState >= 2) {
      try {
        const results = detectHands(videoRef.current);
        const now = performance.now();
        const currentHands: HandData[] = [];

        if (results && results.landmarks && results.landmarks.length > 0) {
          
          results.landmarks.forEach((rawLandmarks, index) => {
            if (!Array.isArray(rawLandmarks) || rawLandmarks.length < 21) return;

            // Handedness check
            let handedness: 'Left' | 'Right' = 'Right';
            const handednessList = results.handedness?.[index];
            if (handednessList && handednessList.length > 0) {
               const cat = handednessList[0]?.categoryName;
               if (cat === 'Left' || cat === 'Right') {
                 handedness = cat;
               }
            }
            
            // Smoothing Logic
            let currentSmoothed = smoothedLandmarks.current.get(index);
            if (!currentSmoothed) {
              currentSmoothed = rawLandmarks.map(l => ({x: l.x, y: l.y, z: l.z}));
              smoothedLandmarks.current.set(index, currentSmoothed);
            }

            const alpha = Math.max(0.01, Math.min(1.0, smoothingFactor));
            const finalLandmarks: {x:number, y:number, z:number}[] = currentSmoothed; 
            
            for(let i=0; i<21; i++) {
                const raw = rawLandmarks[i];
                if (!raw) continue;
                lerpVector(finalLandmarks[i], raw, alpha);
            }

            // Calculate Center
            let cx = finalLandmarks[0].x;
            let cy = finalLandmarks[0].y;
            let cz = finalLandmarks[0].z;
            
            cx += finalLandmarks[5].x + finalLandmarks[9].x + finalLandmarks[13].x + finalLandmarks[17].x;
            cy += finalLandmarks[5].y + finalLandmarks[9].y + finalLandmarks[13].y + finalLandmarks[17].y;
            cz += finalLandmarks[5].z + finalLandmarks[9].z + finalLandmarks[13].z + finalLandmarks[17].z;

            const palmX = cx / 5;
            const palmY = cy / 5;
            const palmZ = cz / 5;

            // --- IMPROVED GESTURE METRICS ---
            // Calculate Hand Scale (Wrist to Middle Finger Knuckle)
            const wrist = finalLandmarks[0];
            const middleMCP = finalLandmarks[9];
            const scaleDx = wrist.x - middleMCP.x;
            const scaleDy = wrist.y - middleMCP.y;
            // Avoid division by zero, min scale
            const handScale = Math.sqrt(scaleDx*scaleDx + scaleDy*scaleDy) || 0.1;

            // Pinch: Thumb Tip (4) vs Index Tip (8)
            const thumbTip = finalLandmarks[4];
            const indexTip = finalLandmarks[8];
            const dx = thumbTip.x - indexTip.x;
            const dy = thumbTip.y - indexTip.y;
            const rawDist = Math.sqrt(dx*dx + dy*dy);
            
            // Normalize Pinch Distance relative to Hand Scale
            // Result: ~0.1 (Closed) to ~1.5 (Open)
            const normalizedPinch = rawDist / handScale;
            
            // Velocity
            let vx = 0, vy = 0, vz = 0;
            const prev = previousPositions.current.get(index);
            if (prev) {
              const dt = (now - prev.time) / 1000;
              if (dt > 0.005) { 
                vx = (palmX - prev.x) / dt;
                vy = (palmY - prev.y) / dt;
              }
            }
            previousPositions.current.set(index, { x: palmX, y: palmY, time: now });

            // Rotation
            const p0 = finalLandmarks[0];
            const p5 = finalLandmarks[5]; 
            const p17 = finalLandmarks[17]; 
            
            const v1 = new THREE.Vector3(p5.x - p0.x, p5.y - p0.y, p5.z - p0.z);
            const v2 = new THREE.Vector3(p17.x - p0.x, p17.y - p0.y, p17.z - p0.z);
            const normal = new THREE.Vector3().crossVectors(v1, v2).normalize();
            
            const quaternion = new THREE.Quaternion().setFromUnitVectors(
              new THREE.Vector3(0, 0, -1),
              normal
            );

            currentHands.push({
              id: index,
              handedness,
              position: { x: palmX, y: palmY, z: palmZ },
              velocity: { x: vx, y: vy, z: vz },
              landmarks: finalLandmarks,
              rotation: quaternion,
              isPinching: normalizedPinch < 0.5, 
              pinchDistance: normalizedPinch, // Using normalized value for consistent gestures
              isGrabbing: normalizedPinch < 0.5 
            });
          });
        }
        
        onHandsUpdate(currentHands);

      } catch (e) {
        console.error("Prediction error:", e);
      }
    }
    requestRef.current = requestAnimationFrame(predict);
  };

  return (
    <video
      ref={videoRef}
      className="hidden" 
      playsInline
      muted
      autoPlay
    />
  );
};
