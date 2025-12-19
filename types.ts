import * as THREE from 'three';

export enum ShapeType {
  SWARM = 'Swarm', // New formless state
  HEART = 'Heart',
  FLOWER = 'Flower',
  URANUS = 'Uranus',
  SPIRAL = 'Spiral',
  CUBE = 'Cube',
  STAR = 'Star',
  ATOMIC = 'Atomic',
  DIAMOND = 'Diamond'
}

export interface HandData {
  id: number;
  handedness: 'Left' | 'Right';
  position: { x: number; y: number; z: number }; // Normalized 0-1
  velocity: { x: number; y: number; z: number };
  landmarks: { x: number; y: number; z: number }[]; // Raw landmarks 0-1
  rotation: THREE.Quaternion; // Hand orientation
  isPinching: boolean;
  pinchDistance: number;
  isGrabbing: boolean;
}