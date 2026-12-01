export const DURATION = 18;
export const FRISCO = { latitude: 33.1507, longitude: -96.8236 };

export function smoothstep(start, end, value) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function flightState(seconds) {
  const progress = Math.max(0, Math.min(1, seconds / DURATION));
  const approach = smoothstep(0, 0.79, progress);
  const landing = smoothstep(0.8, 1, progress);
  return {
    progress,
    latitude: 45 + (FRISCO.latitude - 45) * approach,
    longitude: -73 + (FRISCO.longitude + 73) * approach,
    radius: 19 - 11.2 * approach,
    cloudOpacity: 0.95 - 0.79 * smoothstep(0.55, 0.95, approach),
    landing,
    local: progress >= 0.8,
    arrivalGlow: smoothstep(0.75, 0.799, progress) * (1 - smoothstep(0.801, 0.86, progress)),
  };
}
