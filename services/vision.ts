import { FilesetResolver, HandLandmarker, HandLandmarkerResult } from "@mediapipe/tasks-vision";

let handLandmarker: HandLandmarker | null = null;
let lastVideoTime = -1;

export const initializeHandLandmarker = async () => {
  if (handLandmarker) return handLandmarker;

  // Use the exact version matching the importmap (0.10.12) to prevent WASM fetch errors
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.12/wasm"
  );
  
  handLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
      delegate: "GPU"
    },
    runningMode: "VIDEO",
    numHands: 2
  });

  return handLandmarker;
};

export const detectHands = (video: HTMLVideoElement): HandLandmarkerResult | null => {
  if (!handLandmarker || video.currentTime === lastVideoTime) return null;
  lastVideoTime = video.currentTime;
  return handLandmarker.detectForVideo(video, performance.now());
};