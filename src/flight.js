export const DURATION = 38;
export const FRISCO = { latitude: 33.1507, longitude: -96.8236 };

export function smoothstep(start, end, value) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function flightState(seconds) {
  const progress = Math.max(0, Math.min(1, seconds / DURATION));
  const approach = smoothstep(0, 0.745, progress);
  const landing = smoothstep(0.73, 1, progress);
  return {
    progress,
    latitude: FRISCO.latitude + Math.sin(approach * Math.PI * 2) * 16,
    longitude: FRISCO.longitude - 360 * approach,
    radius: 19 - 13.88 * approach,
    cloudOpacity: 0.95 - 0.79 * smoothstep(0.55, 0.95, approach),
    landing,
    local: progress >= 0.75,
    arrivalGlow: smoothstep(0.70, 0.749, progress) * (1 - smoothstep(0.751, 0.81, progress)),
  };
}
