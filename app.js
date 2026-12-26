import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
window.THREE = { ...T };

const WEB = 'https://website-online-342e5a.netlify.app/';            // enlace del botón "Ir a la web"
const TAMANO = 1.6;               // ancho de la PC respecto al ancho del flyer

// Cada parte: nombre, explicación, piezas del modelo y cuánto se separa
const PARTES = [
  ['Fuente de alimentación', 'Convierte la corriente alterna del enchufe en corriente continua para los componentes.', ['powerSupply_0'], .6],
  ['Placa base', 'Conecta y comunica todos los componentes del ordenador.', ['baseMB_13'], 0],
  ['Procesador (CPU)', 'Ejecuta las instrucciones de los programas. Va debajo del disipador.', ['CPU_17'], .45],
  ['Disipador y ventilador', 'Sacan el calor del procesador para que no se sobrecaliente.', ['coolerRad_16','cpuHeadCooler_18','cuperTubes_29','fan2_32','Holder_low_33'], .95],
  ['Memoria RAM', 'Guarda temporalmente los datos de los programas abiertos.', ['ram_41','ram.001_42'], .55],
  ['Tarjeta gráfica', 'Genera las imágenes que ves en el monitor, clave en juegos y diseño.', ['Plane.001_10','Plane.002_11'], .75],
  ['Unidades SSD', 'Almacenan el sistema, los programas y tus archivos.', ['ssd_3','ssd.001_4'], .6],
  ['Ventilador del gabinete', 'Expulsa el aire caliente fuera del equipo.', ['fan1_1'], .4],
];

const $ = (s) => document.querySelector(s);
const canvas = $('#cam'), ancla = new T.Group(), giro = new T.Group();
ancla.add(giro); ancla.visible = false;
let camara, modelo, desde = 0, separado = false;
const partes = [], cables = [];
$('#web').href = WEB;

function crearMarca(numero) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fillStyle = '#07182b'; g.fill();
  g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = '#fff'; g.font = 'bold 66px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(numero, 64, 68);
  const textura = new T.CanvasTexture(c); textura.colorSpace = T.SRGBColorSpace;
  const marca = new T.Sprite(new T.SpriteMaterial({ map: textura, depthTest: false, toneMapped: false }));
  marca.scale.setScalar(.11); marca.renderOrder = 10;
  return marca;
}

new GLTFLoader().load('assets/pc.glb', (gltf) => {
  modelo = gltf.scene;
  const buscar = (n) => modelo.getObjectByName(T.PropertyBinding.sanitizeNodeName(n));
  modelo.updateMatrixWorld(true);
  PARTES.forEach(([titulo, texto, nombres, salida], i) => {
    const objs = nombres.map(buscar).filter(Boolean);
    if (!objs.length) return;
    const caja = new T.Box3(); objs.forEach((o) => caja.expandByObject(o));
    const marca = crearMarca(i + 1); modelo.add(marca);
    marca.position.copy(caja.getCenter(new T.Vector3())); marca.position.z = caja.max.z + .03;
    if (i === 2) marca.position.y = caja.min.y;   // CPU y disipador quedan juntos: separa sus números
    if (i === 3) marca.position.y = caja.max.y;
    marca.userData = { titulo, texto };
    // desplazamiento hacia el frente, en coordenadas del padre de cada pieza
    const piezas = objs.map((o) => {
      const p = o.getWorldPosition(new T.Vector3());
      const fin = o.parent.worldToLocal(p.add(new T.Vector3(0, 0, salida)));
      return { o, ini: o.position.clone(), fin };
    });
    partes.push({ marca, piezas, z: marca.position.z, salida });
  });
  modelo.traverse((o) => { if (o.isMesh && /wire/.test(o.material.name)) cables.push(o); });
  giro.add(modelo);
  listo();
}, (e) => { if (e.total) $('#estado').textContent = `Cargando PC… ${Math.round(e.loaded / e.total * 100)} %`; },
  () => { $('#estado').textContent = 'No se pudo cargar el modelo. Recarga la página.'; });

let motor = !!window.XR8;
window.addEventListener('xrloaded', () => { motor = true; listo(); });
function listo() {
  if (!motor || !modelo) return;
  $('#estado').textContent = 'Toca Comenzar y permite el uso de la cámara y los sensores.';
  $('#comenzar').disabled = false;
}

// Coloca la PC donde está el flyer; después queda fija en ese sitio
function colocar({ detail: d }) {
  if (!desde) desde = performance.now();
  if (performance.now() - desde > 1500) return;
  const caja = new T.Box3(new T.Vector3(-1.04, 0, -.42), new T.Vector3(1.06, 1.85, .41));
  const ancho = d.scale * (d.scaledWidth || .75);
  const s = ancho * TAMANO / (caja.max.x - caja.min.x);
  const q = new T.Quaternion(d.rotation.x, d.rotation.y, d.rotation.z, d.rotation.w);
  const normal = new T.Vector3(0, 0, 1).applyQuaternion(q);
  ancla.position.copy(d.position);
  if (Math.abs(normal.y) < .7) {          // flyer en una pared o pantalla
    ancla.position.y -= caja.max.y * s / 2;
    ancla.position.addScaledVector(normal, .45 * s);
  }
  ancla.scale.setScalar(s);
  ancla.rotation.set(0, Math.atan2(camara.position.x - d.position.x, camara.position.z - d.position.z), 0);
  if (!ancla.visible) {
    ancla.visible = true; $('#barra').hidden = false;
    $('#ayuda').textContent = 'Gira con un dedo · Zoom con dos';
  }
}

// Zoom de cámara: 0 = imagen completa, 1 = pantalla llena, 2 = doble
let zoom = 1;
const ajustar = () => {
  const completo = Math.min(innerHeight, innerWidth * (innerHeight > innerWidth ? 4 / 3 : 3 / 4));
  const alto = Math.round(completo + (innerHeight - completo) * Math.min(zoom, 1));
  canvas.style.setProperty('--alto', `${alto}px`);
  canvas.style.setProperty('--arriba', `${Math.round((innerHeight - alto) / 2)}px`);
  canvas.style.setProperty('--zoom', Math.max(zoom, 1));
  canvas.width = Math.round(canvas.clientWidth * devicePixelRatio);
  canvas.height = Math.round(alto * devicePixelRatio);
};
$('#zoom input').oninput = (e) => { zoom = Number(e.target.value); ajustar(); };

const app = {
  name: 'armakore',
  onStart: () => {
    const { scene, camera, renderer } = XR8.Threejs.xrScene();
    camara = camera;
    scene.add(ancla, new T.HemisphereLight(0xffffff, 0x334466, 1));
    const sol = new T.DirectionalLight(0xffffff, 1.5); sol.position.set(2, 4, 3); scene.add(sol);
    scene.environment = new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
    camera.position.set(0, 2, 2);
    XR8.XrController.updateCameraProjectionMatrix({ origin: camera.position, facing: camera.quaternion });
    $('#inicio').hidden = true; $('#ayuda').hidden = false; $('#zoom').hidden = false;
  },
  onUpdate: () => {
    if (!modelo) return;
    for (const p of partes) {
      for (const { o, ini, fin } of p.piezas) o.position.lerp(separado ? fin : ini, .12);
      p.marca.position.z += (p.z + (separado ? p.salida : 0) - p.marca.position.z) * .12;
    }
  },
  onException: (e) => {
    console.error(e);
    const nombres = { camera: 'la cámara', devicemotion: 'los sensores de movimiento', deviceorientation: 'los sensores de orientación', microphone: 'el micrófono', prompt: 'el permiso solicitado' };
    let texto = e?.message || JSON.stringify(e);
    if (e?.type === 'permission') texto = `Falta permitir ${nombres[e.permission] || e.permission}. Actívalo en los permisos del sitio, usa Chrome (Android) o Safari (iPhone) y recarga la página.`;
    $('#inicio').hidden = false; $('#comenzar').hidden = true; $('#estado').textContent = texto;
  },
  listeners: [
    { event: 'reality.imagefound', process: colocar },
    { event: 'reality.imageupdated', process: colocar },
  ],
};

$('#comenzar').onclick = async () => {
  $('#comenzar').disabled = true;
  try {
    if (window.DeviceMotionEvent?.requestPermission) await DeviceMotionEvent.requestPermission();
    if (window.DeviceOrientationEvent?.requestPermission) await DeviceOrientationEvent.requestPermission();
    // Pide la cámara aquí para que el navegador muestre el aviso de permiso
    try {
      const video = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      video.getTracks().forEach((t) => t.stop());
    } catch (e) {
      const motivos = {
        NotAllowedError: 'El navegador tiene bloqueada la cámara. Toca el icono junto a la dirección, permite la cámara y recarga. Revisa también que el celular permita la cámara a este navegador.',
        NotFoundError: 'No se encontró ninguna cámara en este dispositivo.',
        NotReadableError: 'Otra aplicación está usando la cámara. Ciérrala y recarga.',
      };
      throw new Error(motivos[e.name] || `No se pudo abrir la cámara (${e.name}). Usa Chrome o Safari y el enlace con https.`);
    }
    const objetivo = await (await fetch('targets/flyer.json')).json();
    ajustar(); addEventListener('resize', ajustar);
    XR8.XrController.configure({ disableWorldTracking: false, imageTargetData: [objetivo] });
    XR8.addCameraPipelineModules([XR8.GlTextureRenderer.pipelineModule(), XR8.Threejs.pipelineModule(),
      XR8.XrController.pipelineModule(), app]);
    XR8.run({ canvas, allowedDevices: XR8.XrConfig.device().ANY });
  } catch (e) { app.onException(e); }
};

// Gestos: un dedo gira, dos dedos cambian el tamaño
const dedos = new Map();
const distancia = () => { const [a, b] = [...dedos.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
canvas.addEventListener('pointerdown', (e) => dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }));
canvas.addEventListener('pointermove', (e) => {
  const d = dedos.get(e.pointerId); if (!d) return;
  if (dedos.size === 1) giro.rotation.y += (e.clientX - d.x) * .01;
  const antes = dedos.size === 2 ? distancia() : 0;
  d.x = e.clientX; d.y = e.clientY;
  if (antes) ancla.scale.multiplyScalar(distancia() / antes);
});
// Un toque (sin arrastrar) sobre un número abre su explicación
let toque = null;
canvas.addEventListener('pointerdown', (e) => { toque = dedos.size === 1 ? { x: e.clientX, y: e.clientY } : null; });
canvas.addEventListener('pointerup', (e) => {
  if (!toque || !ancla.visible || Math.hypot(e.clientX - toque.x, e.clientY - toque.y) > 10) return;
  const marco = canvas.getBoundingClientRect();
  let elegida = null, menor = 36;
  for (const { marca } of partes) {
    const v = marca.getWorldPosition(new T.Vector3()).project(camara);
    const d = Math.hypot(marco.left + (v.x + 1) / 2 * marco.width - e.clientX, marco.top + (1 - v.y) / 2 * marco.height - e.clientY);
    if (v.z < 1 && d < menor) { menor = d; elegida = marca; }
  }
  if (!elegida) { $('#ficha').hidden = true; return; }
  $('#ficha h2').textContent = elegida.userData.titulo;
  $('#ficha p').textContent = elegida.userData.texto;
  $('#ficha').hidden = false;
});
for (const t of ['pointerup', 'pointercancel', 'pointerleave']) canvas.addEventListener(t, (e) => dedos.delete(e.pointerId));

$('#cerrar').onclick = () => { $('#ficha').hidden = true; };
$('#separar').onclick = (e) => {
  separado = !separado; cables.forEach((c) => { c.visible = !separado; });
  e.target.textContent = separado ? 'Unir piezas' : 'Separar piezas';
};
$('#recolocar').onclick = () => {
  desde = 0; ancla.visible = false; giro.rotation.y = 0; $('#barra').hidden = true; $('#ficha').hidden = true;
  $('#ayuda').textContent = 'Apunta la cámara al flyer';
  XR8.XrController.recenter();
};
