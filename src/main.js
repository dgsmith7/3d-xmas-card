import * as THREE from 'three';
import earthImage from '../assets/earth-blue-marble.jpg';
import earthNightImage from '../assets/earth-night.jpg';
import { DURATION, flightState, smoothstep } from './flight.js';

const $ = (id) => document.getElementById(id);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let renderer, globeScene, cityScene, camera, clouds, snow;
let ready = false;
let elapsed = 0;
let mode = 'intro';
let paused = false;
let lastTime = 0;
let frame = 0;
const progressBar = document.querySelector('[role="progressbar"]');
$('year').textContent = String(new Date().getFullYear());
if (reducedMotion) {
  $('duration').textContent = 'Reduced motion enabled. Open the greeting without the flight.';
}

function randomGenerator(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const random = randomGenerator(1225);

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Your browser could not create the artwork textures.');
  draw(context, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function radialTexture() {
  return canvasTexture(64, 64, (ctx) => {
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.15, 'rgba(255,255,255,.8)');
    gradient.addColorStop(0.5, 'rgba(255,255,255,.12)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
  });
}

function cloudTexture() {
  const layers = [8, 16, 32, 64, 128].map((size) => ({
    size,
    values: Float32Array.from({ length: size * size }, () => random()),
  }));
  function noise(layer, u, v) {
    const x = ((u % 1 + 1) % 1) * layer.size;
    const y = ((v % 1 + 1) % 1) * layer.size;
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = smoothstep(0, 1, x - ix), fy = smoothstep(0, 1, y - iy);
    const at = (dx, dy) => layer.values[((iy + dy) % layer.size) * layer.size + (ix + dx) % layer.size];
    return THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(at(0, 0), at(1, 0), fx),
      THREE.MathUtils.lerp(at(0, 1), at(1, 1), fx), fy,
    );
  }
  return canvasTexture(1024, 512, (ctx, width, height) => {
    const image = ctx.createImageData(width, height);
    const weights = [0.42, 0.25, 0.17, 0.1, 0.06];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const u = x / width + Math.sin(y / height * 20) * 0.04;
        const v = y / height + Math.sin(x / width * Math.PI * 4) * 0.025;
        const density = layers.reduce((sum, layer, i) => sum + noise(layer, u, v) * weights[i], 0);
        const index = (y * width + x) * 4;
        image.data[index] = image.data[index + 1] = image.data[index + 2] = 255;
        image.data[index + 3] = smoothstep(0.46, 0.66, density) * 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  });
}

function latLon(latitude, longitude, radius) {
  const lat = THREE.MathUtils.degToRad(latitude);
  const lon = THREE.MathUtils.degToRad(longitude);
  return new THREE.Vector3(
    radius * Math.cos(lat) * Math.cos(lon),
    radius * Math.sin(lat),
    -radius * Math.cos(lat) * Math.sin(lon),
  );
}

function stars(texture) {
  const positions = [];
  const colors = [];
  for (let i = 0; i < 2200; i++) {
    const point = latLon(Math.asin(random() * 2 - 1) * 180 / Math.PI, random() * 360, 180 + random() * 70);
    positions.push(point.x, point.y, point.z);
    const color = new THREE.Color().setHSL(0.1 + random() * 0.5, 0.2, 0.55 + random() * 0.45);
    colors.push(color.r, color.g, color.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({
    size: 1.3, map: texture, transparent: true, depthWrite: false, vertexColors: true,
    blending: THREE.AdditiveBlending,
  }));
}

function mesh(geometry, material, parent, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function box(parent, x, y, z, width, height, depth, material) {
  return mesh(new THREE.BoxGeometry(width, height, depth), material, parent, x, y, z);
}

function buildGlobe(texture, nightTexture, glow) {
  globeScene = new THREE.Scene();
  globeScene.add(stars(glow));
  globeScene.add(new THREE.AmbientLight(0x9ac8ed, 0.6));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
  sun.position.copy(latLon(18, 38, 30));
  globeScene.add(sun);
  const earthMaterial = new THREE.MeshPhongMaterial({
    map: texture, shininess: 12, specular: 0x183247,
    emissiveMap: nightTexture, emissive: 0xffffff, emissiveIntensity: 6,
  });
  earthMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.sunDirection = { value: sun.position.clone().normalize() };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSurfaceNormal;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSurfaceNormal = normalize(mat3(modelMatrix) * normal);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSurfaceNormal;
        uniform vec3 sunDirection;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float night = 1.0 - smoothstep(-0.2, 0.15, dot(normalize(vSurfaceNormal), sunDirection));
        // Remove the night image's blue terrain, leaving warm city lights.
        float cityLight = max(totalEmissiveRadiance.r - totalEmissiveRadiance.b * 1.2, 0.0);
        totalEmissiveRadiance = vec3(1.0, 0.62, 0.25) * cityLight * night;`);
  };
  mesh(new THREE.SphereGeometry(5, 128, 96), earthMaterial, globeScene);

  const atmosphere = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.BackSide,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-p.xyz);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 3.0);
        gl_FragColor = vec4(0.15, 0.5, 1.0, rim * 0.55);
      }`,
  });
  mesh(new THREE.SphereGeometry(5.13, 96, 64), atmosphere, globeScene);
  const cloudMap = cloudTexture();
  clouds = mesh(new THREE.SphereGeometry(5.055, 96, 64), new THREE.MeshPhongMaterial({
    map: cloudMap, transparent: true, opacity: 0.95, depthWrite: false,
  }), globeScene);
}

function buildingTexture() {
  return canvasTexture(256, 512, (ctx, width, height) => {
    ctx.fillStyle = '#152c40';
    ctx.fillRect(0, 0, width, height);
    for (let y = 12; y < height; y += 27) {
      for (let x = 10; x < width; x += 26) {
        ctx.fillStyle = random() > 0.35 ? (random() > 0.5 ? '#efca82' : '#a2c0cd') : '#22374b';
        ctx.fillRect(x, y, 10, 15);
      }
    }
  });
}

function buildCity(glow, logo) {
  cityScene = new THREE.Scene();
  cityScene.fog = new THREE.FogExp2(0x0b192b, 0.006);
  cityScene.add(stars(glow));
  cityScene.add(new THREE.HemisphereLight(0xb7dcff, 0x27344a, 2.5));
  const moon = new THREE.DirectionalLight(0xc7dfff, 2);
  moon.position.set(-30, 55, 15);
  cityScene.add(moon);
  const warm = new THREE.PointLight(0xffc779, 160, 55, 1.5);
  warm.position.set(0, 10, 12);
  cityScene.add(warm);
  const snowMaterial = new THREE.MeshStandardMaterial({ color: 0xd1dce7, roughness: 0.95 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x14283a, roughness: 0.8 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x42566a, metalness: 0.5, roughness: 0.5 });
  const gold = new THREE.MeshBasicMaterial({ color: 0xffd493 });
  const evergreen = new THREE.MeshStandardMaterial({ color: 0x123f39, roughness: 0.9 });
  const ground = mesh(new THREE.PlaneGeometry(650, 650), snowMaterial, cityScene, 0, -0.04, 0);
  ground.rotation.x = -Math.PI / 2;

  const windows = buildingTexture();
  const cityMaterial = new THREE.MeshStandardMaterial({
    map: windows, emissiveMap: windows, emissive: 0xffd8a0, emissiveIntensity: 0.45, roughness: 0.8,
  });
  for (let i = 0; i < 48; i++) {
    const x = (random() - 0.5) * 170;
    const z = -38 - random() * 85;
    const h = 5 + random() * 23;
    box(cityScene, x, h / 2, z, 4 + random() * 6, h, 5 + random() * 6, cityMaterial);
  }
  const office = new THREE.Group();
  office.position.z = -4;
  cityScene.add(office);
  box(office, 0, 5, 0, 13, 10, 8, dark);
  box(office, 0, 10.05, 0, 13.6, 0.3, 8.6, snowMaterial);
  box(office, 0, 0.15, 5, 16, 0.3, 5, trim);
  const glass = new THREE.MeshStandardMaterial({
    color: 0xf1c888, emissive: 0xffba58, emissiveIntensity: 0.65, roughness: 0.25, metalness: 0.2,
  });
  for (const x of [-4.8, -2.6, 2.6, 4.8]) {
    for (const y of [2.3, 5.3]) box(office, x, y, 4.03, 1.55, 1.9, 0.06, glass);
  }
  box(office, 0, 1.7, 4.06, 2, 3.4, 0.1, glass);
  box(office, 0, 1.7, 4.14, 0.1, 3.4, 0.05, trim);
  const sign = canvasTexture(1024, 256, (ctx, width, height) => {
    ctx.fillStyle = '#102133';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#e8c88a';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, width - 20, height - 20);
    ctx.drawImage(logo, 48, 74, 270, 108);
    const textCenter = 660;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff2d2';
    ctx.font = '54px Georgia';
    ctx.fillText('DGS Creative LLC', textCenter, 92);
    ctx.fillStyle = '#e8c88a';
    ctx.font = 'bold 36px Arial';
    ctx.fillText('WITH GRATITUDE', textCenter, 154);
    ctx.fillText('FRISCO, TEXAS', textCenter, 203);
  });
  sign.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  mesh(new THREE.PlaneGeometry(10.5, 2.625), new THREE.MeshBasicMaterial({ map: sign }), office, 0, 8, 4.08);
  for (let x = -6.5; x <= 6.5; x += 0.5) {
    mesh(new THREE.SphereGeometry(0.055, 6, 4), gold, office, x, 10.3, 4.25);
  }
  const wreath = mesh(new THREE.TorusGeometry(0.7, 0.18, 8, 24), evergreen, office, 0, 4.7, 4.18);
  mesh(new THREE.SphereGeometry(0.15, 8, 6), new THREE.MeshBasicMaterial({ color: 0xc64b49 }), wreath, 0, -0.6, 0.12);
  function tree(x, z, height) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    cityScene.add(group);
    mesh(new THREE.CylinderGeometry(0.18, 0.25, 1.2, 8), trim, group, 0, 0.6, 0);
    for (let tier = 0; tier < 3; tier++) {
      const y = height * (0.3 + tier * 0.23);
      const radius = height * (0.29 - tier * 0.065);
      mesh(new THREE.ConeGeometry(radius, height * 0.5, 12), evergreen, group, 0, y, 0);
      mesh(new THREE.ConeGeometry(radius * 0.84, height * 0.35, 12), snowMaterial, group, 0, y + height * 0.08, 0);
      for (let i = 0; i < 14; i++) {
        const angle = i / 14 * Math.PI * 2;
        mesh(new THREE.SphereGeometry(0.065, 6, 4), gold, group, Math.cos(angle) * radius * 0.87, y - height * 0.15, Math.sin(angle) * radius * 0.87);
      }
    }
    mesh(new THREE.OctahedronGeometry(0.25), gold, group, 0, height * 1.02, 0);
  }
  tree(-10, 4, 8);
  tree(10, 4, 8);
  tree(-17, -10, 5);
  tree(17, -12, 6);
  for (const x of [-8, 8]) {
    for (const z of [12, 28, 44]) {
      mesh(new THREE.CylinderGeometry(0.06, 0.1, 3.5, 8), trim, cityScene, x, 1.75, z);
      mesh(new THREE.SphereGeometry(0.28, 12, 8), gold, cityScene, x, 3.5, z);
    }
  }
  const positions = [];
  for (let i = 0; i < 900; i++) positions.push((random() - 0.5) * 100, random() * 55, (random() - 0.5) * 110);
  const snowGeometry = new THREE.BufferGeometry();
  snowGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  snow = new THREE.Points(snowGeometry, new THREE.PointsMaterial({
    color: 0xffffff, size: 0.17, map: glow, transparent: true, opacity: 0.7, depthWrite: false,
  }));
  cityScene.add(snow);
}

function updateUI(state) {
  const percent = Math.round(state.progress * 100);
  $('progress-fill').style.width = `${state.progress * 100}%`;
  progressBar.setAttribute('aria-valuenow', String(percent));
  $('arrival-glow').style.opacity = String(state.arrivalGlow);
}

function finish() {
  elapsed = DURATION;
  mode = 'arrived';
  paused = false;
  document.body.classList.remove('flying');
  document.body.classList.add('arrived');
  $('pause').hidden = true;
  $('replay').hidden = !ready || reducedMotion;
  if (ready && !reducedMotion) $('replay').focus({ preventScroll: true });
}

function start() {
  if (!ready) return;
  if (reducedMotion) { finish(); return; }
  elapsed = 0;
  mode = 'flying';
  paused = false;
  document.body.classList.remove('arrived');
  document.body.classList.add('flying');
  $('pause').textContent = 'Pause';
  $('pause').hidden = false;
  $('replay').hidden = true;
  $('pause').focus({ preventScroll: true });
}

function resize() {
  if (!renderer) return;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}

function animate(time) {
  frame = requestAnimationFrame(animate);
  const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.1) : 0;
  lastTime = time;
  if (document.hidden) return;
  const moving = !paused && !reducedMotion;
  if (mode === 'flying' && moving) {
    elapsed = Math.min(DURATION, elapsed + dt);
    if (elapsed === DURATION) finish();
  }
  const state = flightState(elapsed);
  updateUI(state);
  clouds.material.opacity = state.cloudOpacity;
  if (moving) {
    clouds.rotation.y += dt * 0.003;
  }
  const local = state.local || mode === 'arrived';
  const mobile = innerWidth <= 700;
  if (local) {
    const landing = mode === 'arrived' ? 1 : state.landing;
    const arrivalDistance = mobile ? 70 : 36;
    camera.position.set(-22 * (1 - landing), 7.5 + 42 * (1 - landing), arrivalDistance + 55 * (1 - landing));
    camera.lookAt(0, 5.8, -4);
    camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * (mobile ? 0.2 : 0.16), innerWidth, innerHeight);
    if (moving) {
      const positions = snow.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        let y = positions.getY(i) - dt * (0.8 + (i % 7) * 0.14);
        if (y < 0) y += 55;
        positions.setY(i, y);
      }
      positions.needsUpdate = true;
    }
    renderer.render(cityScene, camera);
  } else {
    const idle = mode === 'intro' && !reducedMotion ? Math.sin(time * 0.00012) * 4 : 0;
    const radius = state.radius + (mobile ? 10 * (1 - smoothstep(0, 0.3, state.progress)) : 0);
    camera.position.copy(latLon(state.latitude, state.longitude + idle, radius));
    camera.lookAt(0, 0, 0);
    const intro = mode === 'intro';
    const offsetX = intro && innerWidth > 700 ? -innerWidth * 0.21 : 0;
    const offsetY = intro && innerWidth <= 700 ? innerHeight * 0.23 : 0;
    camera.setViewOffset(innerWidth, innerHeight, offsetX, offsetY, innerWidth, innerHeight);
    renderer.render(globeScene, camera);
  }
}

function showError(error) {
  console.error('Christmas card rendering failed:', error);
  cancelAnimationFrame(frame);
  ready = false;
  renderer?.dispose();
  $('scene').replaceChildren();
  $('error').textContent = 'The 3D journey could not load in this browser. Your Christmas greeting is still here below.';
  $('error').hidden = false;
  document.body.classList.add('fallback');
  finish();
  updateUI(flightState(DURATION));
}

$('start').addEventListener('click', start);
$('replay').addEventListener('click', start);
$('pause').addEventListener('click', () => {
  paused = !paused;
  $('pause').textContent = paused ? 'Resume' : 'Pause';
});
addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => { lastTime = 0; });

async function initialize() {
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.02, 700);
    $('scene').appendChild(renderer.domElement);
    renderer.domElement.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      showError(new Error('WebGL context lost.'));
    });
    resize();
    const loader = new THREE.TextureLoader();
    const logo = document.querySelector('.brand-mark');
    const [texture, nightTexture] = await Promise.all([
      loader.loadAsync(earthImage),
      loader.loadAsync(earthNightImage),
      logo.decode(),
    ]);
    for (const map of [texture, nightTexture]) {
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    }
    const glow = radialTexture();
    buildGlobe(texture, nightTexture, glow);
    buildCity(glow, logo);
    ready = true;
    $('start').disabled = false;
    $('start').innerHTML = reducedMotion ? 'Open your greeting <span class="arrow" aria-hidden="true">&#8594;</span>' : 'Begin the journey <span class="arrow" aria-hidden="true">&#8594;</span>';
    if (mode === 'arrived' && !reducedMotion) $('replay').hidden = false;
    frame = requestAnimationFrame(animate);
  } catch (error) {
    showError(error);
  }
}
initialize();
