export const cameraDefaults = {
  sensitivity: 1,
  distance: 4.85,
  fov: 64,
  shake: 0.35,
  dynamicFov: true,
  firstPerson: false,
  steady: true,
  invert: false,
  side: 1,
  shoulder: 0.38,
  motionBlur: false,
};
export type CameraSettings = typeof cameraDefaults;
