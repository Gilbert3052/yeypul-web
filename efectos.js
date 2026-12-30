// Comparador en vivo de fondos ambientales para el Hero de Yeypul:
// - "threejs": malla 3D topográfica con partículas (Three.js cargado bajo demanda)
// - "canvas":  constelación 3D ligera en Canvas 2D puro (<3 kB, sin librerías)
// - "ninguno": solo degradado CSS estático
//
// Respeta prefers-reduced-motion, pausa al salir del viewport o cambiar de pestaña
// y adapta los colores automáticamente al cambiar entre tema oscuro y claro.

(function () {
  const hero = document.querySelector('.hero');
  const contenedor = document.getElementById('hero-bg-layer');
  const botones = document.querySelectorAll('[data-efecto-btn]');
  if (!hero || !contenedor) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let modoActual = 'ninguno';
  let cleanupActual = null;
  let visibleEnPantalla = true;
  let mouseX = 0;
  let mouseY = 0;

  const esClaro = () => document.documentElement.getAttribute('data-theme') === 'light';

  const coloresTema = () => (esClaro()
    ? { primario: '#5e4db2', secundario: '#0e7a6d', opacidadLinea: 0.16, opacidadPunto: 0.42 }
    : { primario: '#9588e2', secundario: '#45c4b0', opacidadLinea: 0.22, opacidadPunto: 0.55 });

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

  function detenerActual() {
    if (typeof cleanupActual === 'function') {
      cleanupActual();
      cleanupActual = null;
    }
    contenedor.innerHTML = '';
  }

  // --------------------------------------------------------------------------
  // OPCIÓN 2: Canvas 2D ligero (<3 kB, sin dependencias)
  // Red geométrica con proyección en perspectiva 3D y paralaje suave.
  // --------------------------------------------------------------------------
  function iniciarCanvas2D() {
    const canvas = document.createElement('canvas');
    canvas.className = 'hero-bg-canvas';
    contenedor.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => {};

    let w = 0;
    let h = 0;
    let dpr = 1;
    let rafId = 0;
    let activo = true;
    let t = 0;
    let sx = 0;
    let sy = 0;

    const N = window.innerWidth < 700 ? 34 : 58;
    const nodos = Array.from({ length: N }, (_, i) => ({
      x: (Math.random() - 0.5) * 2.2,
      y: (Math.random() - 0.5) * 1.4,
      z: 0.25 + Math.random() * 1.15,
      vx: (Math.random() - 0.5) * 0.00055,
      vy: (Math.random() - 0.5) * 0.00045,
      fase: i * 0.7,
      secundario: i % 4 === 0
    }));

    const redimensionar = () => {
      const rect = hero.getBoundingClientRect();
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    redimensionar();
    window.addEventListener('resize', redimensionar, { passive: true });

    const dibujar = () => {
      if (!activo) return;
      rafId = requestAnimationFrame(dibujar);
      if (!visibleEnPantalla || document.hidden) return;

      t += reduceMotion ? 0 : 0.008;
      sx += (mouseX - sx) * 0.04;
      sy += (mouseY - sy) * 0.04;

      const pal = coloresTema();
      ctx.clearRect(0, 0, w, h);

      const proyectados = [];
      for (const n of nodos) {
        if (!reduceMotion) {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x > 1.15) n.x = -1.15;
          if (n.x < -1.15) n.x = 1.15;
          if (n.y > 0.8) n.y = -0.8;
          if (n.y < -0.8) n.y = 0.8;
        }
        const escala = 1 / (0.65 + n.z * 0.75);
        const px = w * 0.5 + (n.x * w * 0.52 + sx * 26 * escala) * escala;
        const py = h * 0.5 + (n.y * h * 0.55 + Math.sin(t + n.fase) * 8 + sy * 18 * escala) * escala;
        proyectados.push({ x: px, y: py, escala, secundario: n.secundario });
      }

      const maxDist = Math.min(w, h) * 0.28;
      const maxDist2 = maxDist * maxDist;

      ctx.lineWidth = 1;
      for (let i = 0; i < proyectados.length; i++) {
        const a = proyectados[i];
        for (let j = i + 1; j < proyectados.length; j++) {
          const b = proyectados[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < maxDist2) {
            const alpha = (1 - Math.sqrt(d2) / maxDist) * pal.opacidadLinea;
            ctx.strokeStyle = a.secundario || b.secundario ? pal.secundario : pal.primario;
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      for (const p of proyectados) {
        ctx.fillStyle = p.secundario ? pal.secundario : pal.primario;
        ctx.globalAlpha = pal.opacidadPunto * Math.min(1, p.escala);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.5 + p.escala * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    dibujar();

    return () => {
      activo = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', redimensionar);
    };
  }

  // --------------------------------------------------------------------------
  // OPCIÓN 1: Three.js 3D (malla de ondas topográficas estilo Stripe/Linear)
  // Carga asíncrona desde CDN solo cuando el usuario elige esta opción.
  // --------------------------------------------------------------------------
  let threePromise = null;
  function cargarThree() {
    if (!threePromise) {
      threePromise = import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
    }
    return threePromise;
  }

  async function iniciarThreeJS(token) {
    let THREE;
    try {
      THREE = await cargarThree();
    } catch {
      return;
    }
    if (token !== modoToken) return;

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

    const wireMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(coloresTema().primario),
      wireframe: true,
      transparent: true,
      opacity: esClaro() ? 0.10 : 0.12
    });
    const mesh = new THREE.Mesh(geo, wireMat);
    mesh.position.set(1.2, -1.65, -0.6);
    scene.add(mesh);

    const ptsMat = new THREE.PointsMaterial({
      color: new THREE.Color(coloresTema().secundario),
      size: 0.055,
      transparent: true,
      opacity: esClaro() ? 0.22 : 0.28
    });
    const puntos = new THREE.Points(geo, ptsMat);
    puntos.position.copy(mesh.position);
    scene.add(puntos);

    const actualizarColores = () => {
      const pal = coloresTema();
      wireMat.color.set(pal.primario);
      wireMat.opacity = esClaro() ? 0.10 : 0.12;
      ptsMat.color.set(pal.secundario);
      ptsMat.opacity = esClaro() ? 0.22 : 0.28;
    };

    const obsTema = new MutationObserver(actualizarColores);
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

    let activo = true;
    let rafId = 0;
    let tiempo = 0;
    let sx = 0;
    let sy = 0;

    const animar = () => {
      if (!activo) return;
      rafId = requestAnimationFrame(animar);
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

    cleanupActual = () => {
      activo = false;
      cancelAnimationFrame(rafId);
      obsTema.disconnect();
      window.removeEventListener('resize', redimensionar);
      geo.dispose();
      wireMat.dispose();
      ptsMat.dispose();
      renderer.dispose();
    };
  }

  let modoToken = 0;

  function activarModo(modo) {
    modoToken += 1;
    const token = modoToken;
    modoActual = modo;
    detenerActual();

    botones.forEach((b) => {
      const activo = b.getAttribute('data-efecto-btn') === modo;
      b.classList.toggle('activo', activo);
      b.setAttribute('aria-pressed', activo ? 'true' : 'false');
    });

    try { localStorage.setItem('yeypul-web-efecto', modo); } catch {}

    if (modo === 'canvas') {
      cleanupActual = iniciarCanvas2D();
    } else if (modo === 'threejs') {
      iniciarThreeJS(token);
    }
  }

  botones.forEach((b) => {
    b.addEventListener('click', () => activarModo(b.getAttribute('data-efecto-btn')));
  });

  const params = new URLSearchParams(window.location.search);
  const inicial = params.get('efecto')
    || (() => { try { return localStorage.getItem('yeypul-web-efecto'); } catch { return null; } })()
    || 'threejs';

  activarModo(['threejs', 'canvas', 'ninguno'].includes(inicial) ? inicial : 'threejs');
})();
