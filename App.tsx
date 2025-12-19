
import React, { useRef, useState, useCallback, Suspense } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { HandManager } from './components/HandManager';
import { ParticleField } from './components/ParticleField';
import { HandVisualizer } from './components/HandVisualizer';
import { HandData } from './types';
import * as THREE from 'three';

const VideoBackground: React.FC<{ texture: THREE.VideoTexture | null }> = ({ texture }) => {
  const { viewport } = useThree();
  
  if (!texture) return null;

  // STRICT COVER LOGIC
  const videoAspect = texture.image.videoWidth / texture.image.videoHeight;
  const viewportAspect = viewport.width / viewport.height;
  
  let scaleX, scaleY;
  
  if (viewportAspect > videoAspect) {
     scaleX = viewport.width;
     scaleY = viewport.width / videoAspect;
  } else {
     scaleY = viewport.height;
     scaleX = viewport.height * videoAspect;
  }

  // Mirror X scale for selfie mode
  return (
    <mesh position={[0, 0, -10]} scale={[-scaleX, scaleY, 1]}>
      <planeGeometry />
      <meshBasicMaterial 
        map={texture} 
        toneMapped={false} 
        depthWrite={false}
      />
    </mesh>
  );
};

const App: React.FC = () => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const handsRef = useRef<HandData[]>([]);
  const [videoTexture, setVideoTexture] = useState<THREE.VideoTexture | null>(null);

  const handleHandUpdate = useCallback((hands: HandData[]) => {
    handsRef.current = hands;
  }, []);

  const handleVideoReady = (video: HTMLVideoElement) => {
    const texture = new THREE.VideoTexture(video);
    texture.colorSpace = THREE.SRGBColorSpace;
    setVideoTexture(texture);
  };
  
  return (
    <div className="relative w-full h-full overflow-hidden cursor-none bg-black">
      <HandManager 
        onHandsUpdate={handleHandUpdate} 
        onVideoReady={handleVideoReady} 
        onError={setErrorMsg}
        smoothingFactor={0.7}
      />

      <Canvas
        camera={{ position: [0, 0, 10], fov: 60 }}
        dpr={[1, 1.5]}
        gl={{ 
          antialias: true, 
          alpha: true, 
        }}
      >
        <VideoBackground texture={videoTexture} />
        
        <ambientLight intensity={1.5} />
        <pointLight position={[10, 10, 10]} intensity={1} />
        
        <Suspense fallback={null}>
          <HandVisualizer handsRef={handsRef} />
          <ParticleField handsRef={handsRef} />
        </Suspense>
      </Canvas>
      
      {errorMsg && (
        <div className="absolute top-10 left-1/2 -translate-x-1/2 bg-red-600/90 text-white px-6 py-2 rounded shadow-xl z-50">
          <p>{errorMsg}</p>
        </div>
      )}
    </div>
  );
};

export default App;
