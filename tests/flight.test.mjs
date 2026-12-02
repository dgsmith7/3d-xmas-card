import test from 'node:test';
import assert from 'node:assert/strict';
import { DURATION, FRISCO, flightState } from '../src/flight.js';

test('flight descends from northeastern North America toward Frisco', () => {
  assert.equal(flightState(0).radius, 19);
  const start = flightState(0);
  assert.equal(start.latitude, 45);
  assert.equal(start.longitude, -73);
  const approachEnd = flightState(DURATION * 0.79);
  assert.ok(Math.abs(approachEnd.latitude - FRISCO.latitude) < 0.00001);
  assert.ok(Math.abs(approachEnd.longitude - FRISCO.longitude) < 0.00001);
  for (let step = 1; step <= 100; step++) {
    const previous = flightState(DURATION * 0.79 * (step - 1) / 100);
    const current = flightState(DURATION * 0.79 * step / 100);
    assert.ok(current.longitude < previous.longitude);
    assert.ok(current.radius < previous.radius);
    assert.ok(current.radius >= 7.8);
    const rotationFraction = (start.longitude - current.longitude) / (start.longitude - FRISCO.longitude);
    const descentFraction = (start.radius - current.radius) / (start.radius - approachEnd.radius);
    assert.ok(Math.abs(rotationFraction - descentFraction) < 0.00001);
  }
  assert.ok(Math.abs(approachEnd.radius - 7.8) < 0.00001);
  assert.ok(approachEnd.studioBlend > 0 && approachEnd.studioBlend < 1);
  assert.equal(flightState(DURATION).landing, 1);
  assert.equal(flightState(DURATION).studioBlend, 1);
});

test('studio gradually crossfades over the globe without a flash or scene cut', () => {
  const blend = (progress) => flightState(DURATION * progress).studioBlend;
  assert.equal(blend(0.75), 0);
  assert.ok(blend(0.77) > 0);
  assert.ok(blend(0.79) > blend(0.77));
  assert.ok(blend(0.8) > 0 && blend(0.8) < 1);
  assert.ok(blend(0.84) > blend(0.8));
  assert.equal(blend(0.86), 1);
  assert.equal(blend(0), 0);
  assert.equal(blend(1), 1);
});

test('clouds remain prominent at high altitude and soften during descent', () => {
  const orbit = flightState(DURATION * 0.4);
  const descending = flightState(DURATION * 0.65);
  const approach = flightState(DURATION * 0.79);
  assert.ok(orbit.cloudOpacity >= 0.9);
  assert.ok(descending.cloudOpacity < orbit.cloudOpacity);
  assert.ok(approach.cloudOpacity < 0.2);
});

test('studio approach is shorter and begins after the globe transition', () => {
  assert.ok(DURATION < 24);
  assert.ok(DURATION * 0.2 < 24 * 0.2);
  assert.ok(flightState(DURATION * 0.8).landing < 0.00001);
  assert.ok(flightState(DURATION * 0.8).studioBlend > 0);
  assert.equal(flightState(DURATION).landing, 1);
});

test('timeline clamps endpoints', () => {
  assert.equal(flightState(-10).progress, 0);
  assert.equal(flightState(DURATION + 10).progress, 1);
});
