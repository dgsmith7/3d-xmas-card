import test from 'node:test';
import assert from 'node:assert/strict';
import { DURATION, FRISCO, flightState } from '../src/flight.js';

test('flight rotates and descends together throughout one complete spiral into Frisco', () => {
  assert.equal(flightState(0).radius, 19);
  const start = flightState(0);
  const orbitEnd = flightState(DURATION * 0.745);
  assert.equal(start.longitude - orbitEnd.longitude, 360);
  for (let step = 1; step <= 100; step++) {
    const previous = flightState(DURATION * 0.745 * (step - 1) / 100);
    const current = flightState(DURATION * 0.745 * step / 100);
    assert.ok(current.longitude < previous.longitude);
    assert.ok(current.radius < previous.radius);
    const rotationFraction = (start.longitude - current.longitude) / 360;
    const descentFraction = (start.radius - current.radius) / (start.radius - orbitEnd.radius);
    assert.ok(Math.abs(rotationFraction - descentFraction) < 0.00001);
  }
  const approach = flightState(DURATION * 0.745);
  assert.ok(Math.abs(approach.latitude - FRISCO.latitude) < 0.00001);
  assert.ok(Math.abs((approach.longitude + 360) - FRISCO.longitude) < 0.00001);
  assert.ok(Math.abs(approach.radius - 5.12) < 0.00001);
  assert.equal(approach.local, false);
  assert.equal(flightState(DURATION).landing, 1);
  assert.equal(flightState(DURATION).local, true);
});

test('city-light glow builds on approach, hides the studio scene cut, then clears', () => {
  const glow = (progress) => flightState(DURATION * progress).arrivalGlow;
  assert.equal(glow(0.70), 0);
  assert.ok(glow(0.72) > 0);
  assert.ok(glow(0.74) > glow(0.72));
  for (const progress of [0.749, 0.75, 0.751]) {
    assert.equal(glow(progress), 1);
  }
  assert.ok(glow(0.79) < glow(0.77));
  assert.equal(glow(0.81), 0);
  assert.equal(glow(0), 0);
  assert.equal(glow(1), 0);
});

test('clouds remain prominent in orbit and soften during descent', () => {
  const orbit = flightState(DURATION * 0.4);
  const descending = flightState(DURATION * 0.65);
  const approach = flightState(DURATION * 0.745);
  assert.ok(orbit.cloudOpacity >= 0.9);
  assert.ok(descending.cloudOpacity < orbit.cloudOpacity);
  assert.ok(approach.cloudOpacity < 0.2);
});

test('timeline clamps endpoints', () => {
  assert.equal(flightState(-10).progress, 0);
  assert.equal(flightState(DURATION + 10).progress, 1);
});
