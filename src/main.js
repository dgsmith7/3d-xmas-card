import * as THREE from 'three';
import earthImage from '../assets/earth-blue-marble.jpg';
import earthNightImage from '../assets/earth-night.jpg';
import { DURATION, flightState, smoothstep } from './flight.js';

const $ = (id) => document.getElementById(id);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let renderer, globeScene, cityScene, camera, clouds, snow;
let globeTarget, cityTarget, blendScene, blendCamera, blendMaterial;
let globeCaptured = false;
let ready = false;
let elapsed = 0;
let mode = 'intro';
let paused = false;
let lastTime = 0;
let frame = 0;
const progressBar = document.querySelector('[role="progressbar"]');
if (reducedMotion && $('duration')) {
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

function buildCity(glow, logo) {
  cityScene = new THREE.Scene();
  cityScene.background = canvasTexture(4, 512, (ctx, width, height) => {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#08121e');
    sky.addColorStop(0.55, '#172838');
    sky.addColorStop(1, '#3a4951');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
  });
  cityScene.fog = new THREE.FogExp2(0x1b2b37, 0.008);
  cityScene.add(stars(glow));
  cityScene.add(new THREE.HemisphereLight(0xabc4d5, 0x1f282b, 1.5));
  const moon = new THREE.DirectionalLight(0xc1d4e0, 1.4);
  moon.position.set(-20, 35, 18);
  cityScene.add(moon);
  const groundMaterial = new THREE.MeshStandardMaterial({ color: 0x647780, roughness: 0.95 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x8c9290, roughness: 0.9 });
  const charcoal = new THREE.MeshStandardMaterial({ color: 0x202c30, roughness: 0.8 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x1c2528, metalness: 0.5, roughness: 0.5 });
  const planting = new THREE.MeshStandardMaterial({ color: 0x253d39, roughness: 1 });
  const warmLight = new THREE.MeshBasicMaterial({ color: 0xffd7a2 });
  const ground = mesh(new THREE.PlaneGeometry(650, 650), groundMaterial, cityScene, 0, -0.04, 0);
  ground.rotation.x = -Math.PI / 2;

  const office = new THREE.Group();
  office.position.z = -4;
  cityScene.add(office);
  box(office, 0, 3.6, 0, 21, 7.2, 8, stone);
  box(office, 0, 7.35, 0.7, 22, 0.3, 9.6, charcoal);
  box(office, 0, 0.12, 4.7, 23, 0.24, 3, charcoal);

  const wood = canvasTexture(512, 512, (ctx, width, height) => {
    ctx.fillStyle = '#493e35';
    ctx.fillRect(0, 0, width, height);
    for (let x = 0; x < width; x += 20) {
      ctx.fillStyle = x % 40 ? '#57483b' : '#4e4036';
      ctx.fillRect(x + 2, 0, 16, height);
      ctx.fillStyle = '#2c2d2b';
      ctx.fillRect(x, 0, 2, height);
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = `rgba(218,184,140,${0.025 + random() * 0.045})`;
        ctx.fillRect(x + 3 + random() * 12, 0, 0.5, height);
      }
    }
  });
  wood.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  mesh(new THREE.PlaneGeometry(8, 6.7), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.9 }), office, -5.8, 3.6, 4.12);

  const interior = canvasTexture(1024, 512, (ctx, width, height) => {
    const light = ctx.createLinearGradient(0, 0, 0, height);
    light.addColorStop(0, '#423c38');
    light.addColorStop(0.48, '#806b53');
    light.addColorStop(1, '#3d3c38');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#2d3434';
    ctx.fillRect(0, 360, width, 152);
    ctx.fillStyle = '#554f42';
    ctx.fillRect(110, 75, 12, 285);
    ctx.fillRect(520, 75, 12, 285);
    for (const y of [140, 230, 320]) ctx.fillRect(110, y, 422, 7);
    for (let i = 0; i < 26; i++) {
      const x = 130 + (i % 9) * 43;
      const y = 105 + Math.floor(i / 9) * 90;
      ctx.fillStyle = i % 3 === 0 ? '#aaa085' : '#5d665a';
      ctx.fillRect(x, y, 9 + (i % 3) * 3, 35);
    }
    ctx.fillStyle = '#252d2d';
    ctx.fillRect(620, 320, 260, 18);
    ctx.fillRect(645, 338, 12, 48);
    ctx.fillRect(842, 338, 12, 48);
    for (const x of [295, 745]) {
      const glowGradient = ctx.createRadialGradient(x, 108, 4, x, 108, 105);
      glowGradient.addColorStop(0, 'rgba(255,218,156,.65)');
      glowGradient.addColorStop(1, 'rgba(255,218,156,0)');
      ctx.fillStyle = glowGradient;
      ctx.fillRect(x - 105, 3, 210, 210);
      ctx.fillStyle = '#252d2d';
      ctx.fillRect(x - 1, 0, 2, 78);
      ctx.beginPath();
      ctx.ellipse(x, 83, 24, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f6d2a0';
      ctx.fillRect(x - 15, 87, 30, 3);
    }
  });
  interior.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  mesh(new THREE.PlaneGeometry(11, 5.6), new THREE.MeshBasicMaterial({ map: interior }), office, 3.8, 3.45, 4.12);
  for (const x of [-1.7, 0.5, 2.7, 4.9, 7.1, 9.3]) {
    box(office, x, 3.45, 4.3, 0.09, 5.7, 0.14, metal);
  }
  for (const y of [0.65, 6.25]) box(office, 3.8, y, 4.4, 11.1, 0.1, 0.14, metal);
  box(office, 3.8, 2.0, 4.4, 11.1, 0.07, 0.14, metal);
  box(office, 8.65, 2.4, 4.5, 0.055, 0.55, 0.08, warmLight);

  const sign = canvasTexture(1024, 256, (ctx, width, height) => {
    ctx.fillStyle = '#1c282b';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#e8c88a';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, width - 20, height - 20);
    ctx.drawImage(logo, 48, 74, 270, 108);
    const textCenter = 660;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff2d2';
    ctx.font = '68px Georgia';
    ctx.fillText('DGS Creative, LLC', textCenter, 112, 620);
    ctx.fillStyle = '#e8c88a';
    ctx.font = 'bold 36px Arial';
    ctx.fillText('FRISCO, TEXAS', textCenter, 179);
  });
  sign.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  mesh(new THREE.PlaneGeometry(7.2, 1.8), new THREE.MeshBasicMaterial({ map: sign }), office, -5.8, 4.6, 4.22);
  box(office, -5.8, 6.65, 4.32, 7.5, 0.045, 0.08, warmLight);

  for (const x of [-12.5, 12.5]) {
    box(cityScene, x, 0.35, 1.5, 4, 0.7, 2.5, charcoal);
    for (let i = 0; i < 18; i++) {
      const shrub = mesh(new THREE.SphereGeometry(0.4, 8, 6), planting, cityScene,
        x + (random() - 0.5) * 3.2, 0.9 + random() * 0.4, 1.5 + (random() - 0.5) * 1.5);
      shrub.scale.set(1, 0.65 + random() * 0.35, 0.8);
    }
  }
  const positions = [];
  for (let i = 0; i < 400; i++) positions.push((random() - 0.5) * 100, random() * 55, (random() - 0.5) * 110);
  const snowGeometry = new THREE.BufferGeometry();
  snowGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  snow = new THREE.Points(snowGeometry, new THREE.PointsMaterial({
    color: 0xd9e6ef, size: 0.1, map: glow, transparent: true, opacity: 0.45, depthWrite: false,
  }));
  cityScene.add(snow);
}

function updateUI(state) {
  const percent = Math.round(state.progress * 100);
  $('progress-fill').style.width = `${state.progress * 100}%`;
  progressBar.setAttribute('aria-valuenow', String(percent));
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
  globeCaptured = false;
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
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  globeTarget.setSize(size.x, size.y);
  cityTarget.setSize(size.x, size.y);
  globeCaptured = false;
}

function renderGlobe(state, time, mobile) {
  const idle = mode === 'intro' && !reducedMotion ? Math.sin(time * 0.00012) * 4 : 0;
  const radius = state.radius + (mobile ? 10 * (1 - smoothstep(0, 0.3, state.progress)) : 0);
  camera.position.copy(latLon(state.latitude, state.longitude + idle, radius));
  camera.lookAt(0, 0, 0);
  const intro = mode === 'intro';
  const offsetX = intro && !mobile ? -innerWidth * 0.21 : 0;
  const offsetY = intro && mobile ? innerHeight * 0.23 : 0;
  camera.setViewOffset(innerWidth, innerHeight, offsetX, offsetY, innerWidth, innerHeight);
  renderer.render(globeScene, camera);
}

function renderCity(state, mobile) {
  const landing = mode === 'arrived' ? 1 : state.landing;
  const arrivalDistance = mobile ? 64 : 36;
  camera.position.set(-4 * (1 - landing), 6 + 6 * (1 - landing), arrivalDistance + 10 * (1 - landing));
  camera.lookAt(0, 3.8, -4);
  camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * (mobile ? 0.2 : 0.16), innerWidth, innerHeight);
  renderer.render(cityScene, camera);
}

function prepareTransition() {
  // Allocate targets and compile both output paths before the flight begins.
  const state = flightState(DURATION * 0.8);
  const mobile = innerWidth <= 700;
  renderer.setRenderTarget(globeTarget);
  renderGlobe(state, 0, mobile);
  renderer.setRenderTarget(cityTarget);
  renderCity(state, mobile);
  renderer.setRenderTarget(null);
  renderCity(state, mobile);
  blendMaterial.uniforms.blend.value = 0.5;
  renderer.render(blendScene, blendCamera);
  renderGlobe(flightState(0), 0, mobile);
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
  const mobile = innerWidth <= 700;
  if (state.studioBlend > 0 && moving) {
    const positions = snow.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      let y = positions.getY(i) - dt * (0.35 + (i % 7) * 0.07);
      if (y < 0) y += 55;
      positions.setY(i, y);
    }
    positions.needsUpdate = true;
  }
  if (state.studioBlend <= 0) {
    renderGlobe(state, time, mobile);
  } else if (state.studioBlend >= 1) {
    renderCity(state, mobile);
  } else {
    if (!globeCaptured) {
      // The globe is nearly stationary here, so one frame avoids a second 3D render per frame.
      renderer.setRenderTarget(globeTarget);
      renderGlobe(state, time, mobile);
      globeCaptured = true;
    }
    renderer.setRenderTarget(cityTarget);
    renderCity(state, mobile);
    renderer.setRenderTarget(null);
    blendMaterial.uniforms.blend.value = state.studioBlend;
    renderer.render(blendScene, blendCamera);
  }
}

function showError(error) {
  console.error('Christmas card rendering failed:', error);
  cancelAnimationFrame(frame);
  ready = false;
  globeTarget?.dispose();
  cityTarget?.dispose();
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
    camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.25, 700);
    globeTarget = new THREE.WebGLRenderTarget(1, 1);
    cityTarget = new THREE.WebGLRenderTarget(1, 1);
    globeTarget.texture.colorSpace = THREE.SRGBColorSpace;
    cityTarget.texture.colorSpace = THREE.SRGBColorSpace;
    blendCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    blendMaterial = new THREE.ShaderMaterial({
      uniforms: {
        globe: { value: globeTarget.texture },
        city: { value: cityTarget.texture },
        blend: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D globe;
        uniform sampler2D city;
        uniform float blend;
        varying vec2 vUv;
        void main() {
          gl_FragColor = mix(texture2D(globe, vUv), texture2D(city, vUv), blend);
          #include <colorspace_fragment>
        }`,
    });
    blendScene = new THREE.Scene();
    mesh(new THREE.PlaneGeometry(2, 2), blendMaterial, blendScene);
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
    prepareTransition();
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
