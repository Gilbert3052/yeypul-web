// Fondo ambiental 3D (Three.js) para el Hero de Yeypul.
// Carga asíncrona bajo demanda, se pausa al salir del viewport o cambiar de pestaña,
// respeta prefers-reduced-motion y adapta sus colores al tema oscuro/claro.

(function () {
  const hero = document.querySelector('.hero');
  const contenedor = document.getElementById('hero-bg-layer');
  if (!hero || !contenedor) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visibleEnPantalla = true;
  let mouseX = 0;
  let mouseY = 0;

  const esClaro = () => document.documentElement.getAttribute('data-theme') === 'light';

  const coloresTema = () => (esClaro()
    ? { primario: '#5e4db2', secundario: '#0e7a6d', opWire: 0.10, opPts: 0.22 }
    : { primario: '#9588e2', secundario: '#45c4b0', opWire: 0.12, opPts: 0.28 });

  window.addEventListener('pointermove', (e) => {
    const rect = hero.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    mouseX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    mouseY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
  }, { passive: true });

  const io = new IntersectionObserver((entries) => {
    visibleEnPantalla = Boolean(entries[0]?.isIntersecting);
  }, { threshold: 0.05 });
  io.observe(hero);

  async function iniciar() {
    let THREE;
    try {
      THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
    } catch {
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.className = 'hero-bg-canvas';
    contenedor.appendChild(canvas);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      contenedor.innerHTML = '';
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 3.6, 8.2);
    camera.lookAt(0, -0.4, 0);

    const segX = window.innerWidth < 700 ? 28 : 48;
    const segY = window.innerWidth < 700 ? 18 : 28;
    const geo = new THREE.PlaneGeometry(18, 10, segX, segY);
    geo.rotateX(-Math.PI * 0.44);

    const posAttr = geo.attributes.position;
    const baseY = new Float32Array(posAttr.count);
    for (let i = 0; i < posAttr.count; i++) baseY[i] = posAttr.getY(i);

    const palInit = coloresTema();
    const wireMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(palInit.primario),
      wireframe: true,
      transparent: true,
      opacity: palInit.opWire
    });
    const mesh = new THREE.Mesh(geo, wireMat);
    mesh.position.set(1.2, -1.65, -0.6);
    scene.add(mesh);

    const ptsMat = new THREE.PointsMaterial({
      color: new THREE.Color(palInit.secundario),
      size: 0.055,
      transparent: true,
      opacity: palInit.opPts
    });
    const puntos = new THREE.Points(geo, ptsMat);
    puntos.position.copy(mesh.position);
    scene.add(puntos);

    const obsTema = new MutationObserver(() => {
      const pal = coloresTema();
      wireMat.color.set(pal.primario);
      wireMat.opacity = pal.opWire;
      ptsMat.color.set(pal.secundario);
      ptsMat.opacity = pal.opPts;
    });
    obsTema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const redimensionar = () => {
      const rect = hero.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    redimensionar();
    window.addEventListener('resize', redimensionar, { passive: true });

    let tiempo = 0;
    let sx = 0;
    let sy = 0;

    const animar = () => {
      requestAnimationFrame(animar);
      if (!visibleEnPantalla || document.hidden) return;

      tiempo += reduceMotion ? 0 : 0.011;
      sx += (mouseX - sx) * 0.035;
      sy += (mouseY - sy) * 0.035;

      for (let i = 0; i < posAttr.count; i++) {
        const x = posAttr.getX(i);
        const z = posAttr.getZ(i);
        const onda = Math.sin(x * 0.45 + tiempo) * 0.32 + Math.cos(z * 0.55 + tiempo * 0.8) * 0.24;
        posAttr.setY(i, baseY[i] + onda);
      }
      posAttr.needsUpdate = true;

      mesh.rotation.z = sx * 0.06;
      puntos.rotation.z = sx * 0.06;
      camera.position.x = sx * 0.45;
      camera.position.y = 3.6 - sy * 0.25;
      camera.lookAt(0, -0.4, 0);

      renderer.render(scene, camera);
    };
    animar();
  }

  iniciar();
})();
