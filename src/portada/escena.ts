/*
 * Módulo pesado de la portada: se carga con import() después del primer pintado.
 *
 *   · Lenis (scroll suave) alimentando a GSAP ScrollTrigger.
 *   · WebGL con three.js: racimo en el hero, fondo de hileras detrás de
 *     «Trazabilidad» y botella que se llena en «Del viñedo a la botella».
 *   · El mapa real de la app (45 fotogramas) al ritmo del scroll.
 *   · Contadores, trazos del río y paralaje de los móviles.
 *
 * Portado del concepto «Datuva Signature» con sus reducciones: en modo ligero
 * (táctil, < 860 px, ahorro de datos) sin Lenis, menos geometría, sin sombras
 * proyectadas, sin fondo animado y la mitad de fotogramas; con
 * prefers-reduced-motion, sin Lenis ni animaciones de entrada; sin WebGL, los
 * respaldos en CSS (.no-webgl).
 *
 * `iniciarPortada` devuelve una función que lo desmonta todo (navegación SPA a
 * las páginas legales).
 */
import * as THREE from "three";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { crearBotella } from "./botella";
import { crearAmbiente, crearEstudio, crearRacimo } from "./racimo";

gsap.registerPlugin(ScrollTrigger);

interface Opciones {
  lite: boolean;
  reduce: boolean;
  /** URL del logo (lockup) para la etiqueta de la botella. */
  logo: string;
  /** import.meta.env.BASE_URL */
  base: string;
}

export function iniciarPortada(raiz: HTMLElement, { lite, reduce, logo, base }: Opciones) {
  const $ = <T extends Element = HTMLElement>(s: string) => raiz.querySelector(s) as T | null;
  const $$ = <T extends Element = HTMLElement>(s: string) => [...raiz.querySelectorAll(s)] as T[];
  const limpiezas: (() => void)[] = [];
  const escuchar = (
    t: EventTarget,
    ev: string,
    fn: EventListenerOrEventListenerObject,
    o?: AddEventListenerOptions,
  ) => {
    t.addEventListener(ev, fn, o);
    limpiezas.push(() => t.removeEventListener(ev, fn, o));
  };
  const ctx = gsap.context(() => {}, raiz);
  const tactil = matchMedia("(pointer: coarse)").matches;
  raiz.classList.add("animada");
  // en el móvil solo se lee el paso actual («ahora»); en grande se van acumulando («on»)
  const marcarPasos = (p: number) => {
    const ult = Math.max(0, [0, 0.5, 0.74].filter((x) => p >= x).length - 1);
    $$("#pasos li").forEach((li, i) => {
      li.classList.toggle("on", i <= ult);
      li.classList.toggle("ahora", i === ult);
    });
  };
  marcarPasos(0);

  if (tactil) {
    const h = $("#hud-pista");
    if (h) h.innerHTML = "Desliza · <b>baja</b>";
  }

  /* ---------------- scroll: Lenis alimenta a ScrollTrigger ---------------- */
  let lenis: Lenis | null = null;
  let tickLenis: ((t: number) => void) | null = null;
  if (!reduce && !lite) {
    lenis = new Lenis({ lerp: 0.1 });
    lenis.on("scroll", ScrollTrigger.update);
    tickLenis = (t: number) => lenis!.raf(t * 1000);
    gsap.ticker.add(tickLenis);
    gsap.ticker.lagSmoothing(0);
    // Si un diálogo de Radix bloquea el scroll del body, Lenis también se para.
    const obs = new MutationObserver(() => {
      if (document.body.hasAttribute("data-scroll-locked")) lenis!.stop();
      else lenis!.start();
    });
    obs.observe(document.body, { attributes: true, attributeFilter: ["data-scroll-locked", "style"] });
    limpiezas.push(() => obs.disconnect());
  }
  $$<HTMLAnchorElement>('a[href^="#"]').forEach((a) =>
    escuchar(a, "click", (e) => {
      const d = raiz.querySelector(a.getAttribute("href")!) as HTMLElement | null;
      if (!d) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(d, { duration: 1.6 });
      else d.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    }),
  );

  ctx.add(() => {
    /* nav con velo solo sobre secciones DOM */
    ["#traza", "#app", "#cifras", "#bierzo", "#faq", "#demo"].forEach((s) => {
      if (!$(s)) return;
      ScrollTrigger.create({
        trigger: $(s),
        start: "top 60",
        end: "bottom 60",
        onToggle: (st) => raiz.classList.toggle("nav-solida", st.isActive),
      });
    });
  });

  /* ---------------- WebGL ---------------- */
  const canvas = $<HTMLCanvasElement>("#gl")!;
  let renderer: THREE.WebGLRenderer | null = null;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: lite ? "low-power" : "high-performance",
    });
  } catch {
    renderer = null;
  }
  if (!renderer) raiz.classList.add("no-webgl");

  let raf = 0;
  const css = getComputedStyle(raiz);
  const col = (v: string) => new THREE.Color(css.getPropertyValue(v).trim() || "#000");
  const ORO = col("--oro"),
    VINO = col("--vino"),
    CREMA = col("--crema"),
    NEGRO = col("--negro");

  if (renderer) {
    const R = renderer;
    R.setPixelRatio(Math.min(devicePixelRatio, lite ? 1.5 : 2));
    R.outputColorSpace = THREE.SRGBColorSpace;
    R.toneMapping = THREE.ACESFilmicToneMapping;
    R.toneMappingExposure = 1.05;
    R.localClippingEnabled = true;
    R.setClearColor(NEGRO, 1);
    R.shadowMap.enabled = !lite;
    R.shadowMap.type = THREE.PCFSoftShadowMap;
    const estudio = crearEstudio(R);

    /* ===== 1 · el racimo ===== */
    const hero = new THREE.Scene();
    hero.environment = estudio.texture;
    const camHero = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camHero.position.set(0, 0, 9);
    const { grupo: racimo, mover: moverRacimo, soltar: soltarRacimo } = crearRacimo({ lite });
    hero.add(racimo);
    const ambiente = crearAmbiente({ lite });
    hero.add(ambiente.grupo);

    const clave = new THREE.DirectionalLight(0xffe9cc, 3.4);
    clave.position.set(4, 5.5, 5);
    if (!lite) {
      clave.castShadow = true;
      clave.shadow.mapSize.set(2048, 2048);
      Object.assign(clave.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 });
      clave.shadow.bias = -0.0006;
      clave.shadow.normalBias = 0.02;
      clave.shadow.radius = 5;
    }
    hero.add(clave, clave.target);
    const contra = new THREE.DirectionalLight(0xffb545, 4.2);
    contra.position.set(-5, 2, -4);
    hero.add(contra);
    hero.add(new THREE.AmbientLight(0xbfc6ff, 0.12));
    racimo.position.set(1.15, -0.1, 0);

    // muelle: tensión 170, fricción 26
    const muelle = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
    let ultimoToque = 0;
    let arrastre: { x: number; y: number; tx: number; ty: number } | null = null;
    escuchar(window, "pointermove", ((e: PointerEvent) => {
      if (e.pointerType === "touch" && !arrastre) return;
      if (arrastre) {
        muelle.tx = arrastre.tx + ((e.clientX - arrastre.x) / innerWidth) * 1.6;
        muelle.ty = arrastre.ty + ((e.clientY - arrastre.y) / innerHeight) * 1.2;
      } else {
        muelle.tx = (e.clientX / innerWidth - 0.5) * 0.9;
        muelle.ty = (e.clientY / innerHeight - 0.5) * 0.55;
      }
      ultimoToque = performance.now();
    }) as EventListener, { passive: true });
    escuchar($("#hero")!, "pointerdown", ((e: PointerEvent) => {
      if (e.pointerType === "touch") arrastre = { x: e.clientX, y: e.clientY, tx: muelle.tx, ty: muelle.ty };
    }) as EventListener);
    escuchar(window, "pointerup", () => {
      arrastre = null;
    });

    /* ===== 2 · fondo de hileras (detrás de Trazabilidad): un único shader ===== */
    const zoom = new THREE.Scene();
    const camOrto = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const uZoom = {
      uRes: { value: new THREE.Vector2(1, 1) }, uLog: { value: 3.2 }, uTime: { value: 0 }, uVino: { value: 0 }, uFondo: { value: 0 },
      cOro: { value: ORO }, cVino: { value: VINO }, cNegro: { value: NEGRO }, cCrema: { value: CREMA },
    };
    const matZoom = new THREE.ShaderMaterial({
      uniforms: uZoom,
      depthTest: false,
      depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform vec2 uRes; uniform float uLog, uTime, uVino, uFondo;
      uniform vec3 cOro, cVino, cNegro, cCrema;
      float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
      float ns(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
        return mix(mix(h1(i),h1(i+vec2(1,0)),u.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),u.x),u.y); }
      float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*ns(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }
      vec3 vor(vec2 x){
        vec2 n=floor(x), f=fract(x), mg=vec2(0.), mr=vec2(0.); float md=8.; vec2 id=vec2(0.);
        for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); vec2 r=g+h2(n+g)-f; float d=dot(r,r);
          if(d<md){ md=d; mr=r; mg=g; id=n+g; } }
        float me=8.;
        for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec2 g=mg+vec2(float(i),float(j)); vec2 r=g+h2(n+g)-f;
          if(dot(mr-r,mr-r)>1e-5) me=min(me, dot(.5*(mr+r), normalize(r-mr))); }
        return vec3(sqrt(md), me, h1(id));
      }
      vec3 parcelas(vec2 p){
        vec3 v=vor(p/220.);
        vec3 verde=vec3(.20,.25,.12), ocre=vec3(.36,.28,.17), bosque=vec3(.10,.14,.09);
        vec3 c = v.z<.55 ? mix(verde,vec3(.27,.30,.15),fract(v.z*7.)) : (v.z<.8 ? ocre : bosque);
        float ang=v.z*6.283; vec2 d=vec2(cos(ang),sin(ang));
        c*= .82+.18*sin(dot(p,d)/2.4*6.283);
        c*= .7+.6*fbm(p/90.);
        c=mix(c, cOro, smoothstep(2.4/220.,0.,v.y)*.9);
        return c;
      }
      vec3 hileras(vec2 p){
        float fila=abs(fract(p.x/2.4)-.5);
        float copa=smoothstep(.27,.16, fila + .07*(fbm(p*.9)-.5));
        vec3 suelo=mix(vec3(.30,.22,.14),vec3(.42,.33,.21),fbm(p*.35));
        vec3 hoja=mix(vec3(.12,.20,.08),vec3(.30,.38,.15),fbm(p*2.2));
        vec3 c=mix(suelo,hoja,copa);
        float poste=smoothstep(.09,.05,length(vec2(fract(p.x/2.4)-.5, (fract(p.y/6.)-.5)*2.4)));
        c=mix(c,cOro*.7,poste);
        return c*(.85+.3*fbm(p*.12));
      }
      vec3 cepa(vec2 p){
        vec3 v=vor(p*2.6);
        vec3 c=mix(vec3(.10,.18,.07),vec3(.32,.40,.16),v.z);
        c*= .55+.45*smoothstep(0.,.18,v.y);
        float nervio=smoothstep(.03,0.,abs(fract(atan(v.x,v.y)*1.2)-.5)*v.x*.6);
        c+=nervio*.05;
        float tronco=smoothstep(.07,.03,abs(p.x+.12*sin(p.y*2.3)+.05*fbm(p*6.)));
        c=mix(c,vec3(.27,.19,.12)*(.7+.5*fbm(p*14.)),tronco);
        vec3 r=vor(p*1.1+3.);
        float rac=smoothstep(.34,.27,r.x)*step(r.z,.3);
        c=mix(c,cVino*.45*(.6+.6*fbm(p*30.)),rac);
        return c;
      }
      vec3 racimo(vec2 p){
        vec3 v=vor(p/.016);
        float r=.46;
        float n=clamp(1.-pow(v.x/r,2.),0.,1.);
        vec3 piel=mix(vec3(.10,.02,.05),cVino*.75,.3+.5*v.z);
        vec3 c=piel*(.25+.85*sqrt(n));
        vec2 off=fract(p/.016)-.5;
        c+=vec3(.75,.78,.85)*smoothstep(.2,.0,length(off-vec2(-.16,.17)))*n*.35;
        c=mix(c,vec3(.55,.58,.66),.18*n*fbm(p*900.));
        c*=smoothstep(.0,.06,r-v.x+.05);
        return c;
      }
      vec3 baya(vec2 p){
        vec3 v=vor(p/.00055);
        vec3 c=mix(cVino*.55,cVino*.95,v.z);
        c*= .7+.3*smoothstep(0.,.12,v.y);
        float pruina=smoothstep(.55,.85,fbm(p/.0011+uTime*.02));
        c=mix(c,vec3(.62,.64,.72),pruina*.35);
        vec2 q=(vUv-.5)*vec2(uRes.x/uRes.y,1.);
        c+=vec3(1.,.9,.85)*smoothstep(.6,.0,length(q-vec2(-.25,.22)))*.22;
        return c;
      }
      void main(){
        float W=pow(10.,uLog);
        vec2 q=(vUv-.5)*vec2(uRes.x/uRes.y,1.);
        vec2 p=q*W + vec2(13.7,-8.2);
        float L=uLog;
        float w0=exp(-pow((L-3.0)/.42,2.)), w1=exp(-pow((L-1.6)/.42,2.)), w2=exp(-pow((L-.3)/.38,2.)),
              w3=exp(-pow((L+1.0)/.36,2.)),  w4=exp(-pow((L+2.2)/.42,2.));
        float s=w0+w1+w2+w3+w4+1e-4;
        vec3 c=vec3(0.);
        if(w0>.01) c+=parcelas(p)*w0;
        if(w1>.01) c+=hileras(p)*w1;
        if(w2>.01) c+=cepa(p)*w2;
        if(w3>.01) c+=racimo(p)*w3;
        if(w4>.01) c+=baya(p)*w4;
        c/=s;
        vec3 vino=mix(cVino*1.05, cVino*.5, vUv.y*.6+.2*fbm(q*3.+uTime*.05));
        c=mix(c,vino,uVino);
        if(uFondo>0.){
          float pulso=smoothstep(.985,1.,sin((p.y*.35 - uTime*1.6) + floor(p.x/2.4)*1.7));
          float fila=smoothstep(.06,.0,abs(fract(p.x/2.4)-.5)-.0);
          c=mix(c, c*.28 + cOro*pulso*fila*.9, uFondo);
        }
        float vig=smoothstep(1.2,.25,length(q));
        c*=mix(.55,1.,vig);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    });
    zoom.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), matZoom));

    /* ===== 3 · la botella ===== */
    const camBot = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    const { esc: bot, mover: moverBotella, soltar: soltarBotella } = crearBotella({ lite, logo, renderer: R });

    /* ===== estado de scroll ===== */
    const est = { bot: 0 };
    ctx.add(() => {
      ScrollTrigger.create({ trigger: $("#botella"), start: "top top", end: "bottom bottom", onUpdate: (s) => (est.bot = s.progress) });
    });

    const secc = { hero: $("#hero")!, escala: $("#escala")!, traza: $("#traza")!, botella: $("#botella")! };
    const enVista = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight;
    };

    const tam = () => {
      const w = innerWidth, h = innerHeight;
      R.setSize(w, h, false);
      camHero.aspect = camBot.aspect = w / h;
      camHero.updateProjectionMatrix();
      camBot.updateProjectionMatrix();
      uZoom.uRes.value.set(w, h);
      racimo.position.x = w < 860 ? 0.42 : 1.78;
      racimo.position.y = w < 860 ? 0.42 : -0.12;
      racimo.scale.setScalar(w < 860 ? 0.54 : 0.9);
    };
    escuchar(window, "resize", tam);
    tam();

    const reloj = new THREE.Clock();
    let ant = performance.now();
    const cuadro = () => {
      const ahora = performance.now();
      const dt = Math.min(0.05, (ahora - ant) / 1000);
      ant = ahora;
      const t = reloj.getElapsedTime();
      uZoom.uTime.value = t;

      let modo = "nada";
      if (enVista(secc.hero) && secc.hero.getBoundingClientRect().bottom > innerHeight * 0.35) modo = "hero";
      else if (enVista(secc.escala) && secc.escala.getBoundingClientRect().bottom > innerHeight * 0.5) modo = "zoom";
      else if (enVista(secc.traza)) modo = "fondo";
      else if (enVista(secc.botella)) modo = "botella";

      if (modo === "hero") {
        // si nadie toca, se mece sola
        if (performance.now() - ultimoToque > 2500) {
          muelle.tx = Math.sin(t * 0.5) * 0.22;
          muelle.ty = Math.sin(t * 0.37) * 0.08;
        }
        const k = 170, c = 26;
        muelle.vx += (k * (muelle.tx - muelle.x) - c * muelle.vx) * dt;
        muelle.vy += (k * (muelle.ty - muelle.y) - c * muelle.vy) * dt;
        muelle.x += muelle.vx * dt;
        muelle.y += muelle.vy * dt;
        racimo.rotation.y = muelle.x * 1.1 + (reduce ? 0 : Math.sin(t * 0.16) * 0.35);
        racimo.rotation.x = muelle.y * 0.6;
        racimo.rotation.z = -muelle.x * 0.15 + Math.sin(t * 0.9) * 0.02;
        const salida = Math.max(0, -secc.hero.getBoundingClientRect().top / innerHeight);
        camHero.position.z = 9 - salida * 4;
        moverRacimo(reduce ? 0 : t);
        ambiente.mover(reduce ? 0 : t, R.getPixelRatio());
        canvas.style.opacity = "1";
        R.render(hero, camHero);
      } else if (modo === "zoom") {
        // la sección del mapa es solo el mapa real: el lienzo WebGL no dibuja nada
        canvas.style.opacity = "0";
      } else if (modo === "fondo" && lite) {
        canvas.style.opacity = "0";
      } else if (modo === "fondo") {
        uZoom.uLog.value = 1.35 + Math.sin(t * 0.05) * 0.05;
        uZoom.uVino.value = 0;
        uZoom.uFondo.value = 1;
        canvas.style.opacity = "0.55";
        R.render(zoom, camOrto);
      } else if (modo === "botella") {
        const p = est.bot;
        const ang = -0.9 + p * 1.5 + (reduce ? 0 : Math.sin(t * 0.3) * 0.03);
        const mov = innerWidth < 860;
        const dist = mov ? 10.6 - p * 0.5 : 7.6 - p * 1.2;
        camBot.position.set(Math.sin(ang) * dist, 1.6 + p * 0.3, Math.cos(ang) * dist);
        camBot.lookAt(mov ? 0 : -0.75, mov ? 1.5 : 1.4, 0);
        moverBotella(p, reduce ? 0 : t, camBot);
        marcarPasos(p);
        canvas.style.opacity = "1";
        R.render(bot, camBot);
      } else {
        canvas.style.opacity = "0";
      }
      raf = requestAnimationFrame(cuadro);
    };
    raf = requestAnimationFrame(cuadro);

    limpiezas.push(() => {
      cancelAnimationFrame(raf);
      [hero, zoom, bot].forEach((esc) =>
        esc.traverse((o: THREE.Object3D) => {
          const m = o as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
          const mat = m.material as THREE.Material | THREE.Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
          else mat?.dispose();
        }),
      );
      soltarBotella();
      soltarRacimo();
      estudio.dispose();
      R.dispose();
    });
  } else {
    // sin WebGL los pasos de la botella siguen al scroll igualmente
    ctx.add(() => {
      ScrollTrigger.create({
        trigger: $("#botella"), start: "top top", end: "bottom bottom",
        onUpdate: (s) => marcarPasos(s.progress),
      });
    });
  }

  /* ---------------- el mapa real de la app, al ritmo del scroll ----------------
     45 fotogramas del Mapa de Parcelas 3D (de zoom 6 a 17). El acercamiento termina
     en el viñedo 3D: el último fotograma se mantiene en el tramo final. */
  const MAPA_N = 45;
  const mapaCv = $<HTMLCanvasElement>("#mapa")!;
  const mapaCtx = mapaCv.getContext("2d")!;
  const panelMapa = $("#pantalla-mapa")!;
  const fotos: (HTMLImageElement | null)[] = [];
  let idxMapa = 0;
  // en modo ligero, la mitad de los fotogramas (≈ 1,3 MB en vez de 2,6 MB); el primero y el último siempre
  const pasoMapa = lite ? 2 : 1;
  const cargarFotos = () => {
    if (fotos.length) return;
    for (let i = 0; i < MAPA_N; i++) {
      if (i % pasoMapa && i !== MAPA_N - 1) {
        fotos.push(null);
        continue;
      }
      const im = new Image();
      im.decoding = "async";
      im.onload = () => {
        if (Math.abs(i - idxMapa) < 3) pintarMapa(idxMapa);
      };
      im.src = `${base}portada/mapa/m${String(i).padStart(2, "0")}.webp`;
      fotos.push(im);
    }
  };
  const lista = (im: HTMLImageElement | null | undefined) => !!(im && im.complete && im.naturalWidth);
  function pintarMapa(i: number) {
    idxMapa = i;
    let im = fotos[i];
    for (let d = 1; !lista(im) && d < MAPA_N; d++) im = lista(fotos[i - d]) ? fotos[i - d] : fotos[i + d];
    if (!lista(im)) return;
    const r = mapaCv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2);
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (!W || !H) return;
    if (mapaCv.width !== W || mapaCv.height !== H) {
      mapaCv.width = W;
      mapaCv.height = H;
    }
    const k = Math.max(W / im!.naturalWidth, H / im!.naturalHeight), w = im!.naturalWidth * k, h = im!.naturalHeight * k;
    mapaCtx.drawImage(im!, (W - w) / 2, (H - h) / 2, w, h);
  }

  const numEl = $("#esc-num")!, txtEl = $("#esc-txt")!, aumEl = $("#aum")!;
  const barraT = $("#barra-t")!, barraI = $("#barra-i")!;
  const etapasEl = $$("#etapas li");
  const TEXTOS = [
    "<b>El mapa de la app.</b> Tus parcelas sobre la foto de satélite, con los límites del Catastro.",
    "<b>Parcelas.</b> La app las busca en el Catastro por su polígono y parcela y las coloca en el mapa.",
    "<b>Viñedo en 3D.</b> Toca la parcela y apunta allí mismo un trabajo, un tratamiento o una muestra.",
  ];
  const fmt = (v: number, d: number) => v.toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d });
  const medida = (m: number): [string, string] => {
    if (m >= 1000) return [fmt(m / 1000, m < 10000 ? 1 : 0), "km"];
    if (m >= 1) return [fmt(m, m < 10 ? 1 : 0), "m"];
    if (m >= 0.01) return [fmt(m * 100, m < 0.1 ? 1 : 0), "cm"];
    return [fmt(m * 1000, 1), "mm"];
  };
  const ANCHO_INICIAL = (360 * 116800) / 64; // metros que cubre la pantalla del móvil a zoom 6 en Roa (lat. 41,7°)
  let etapaActual = 0;
  const escala = (p: number) => {
    const f = Math.min(1, p / 0.85);
    pintarMapa(Math.round(f * (MAPA_N - 1)));
    const z = 6 + 11 * f;
    const W = (360 * 116800) / Math.pow(2, z);
    const etapa = f < 0.34 ? 0 : f < 0.72 ? 1 : 2;
    const pxPorM = (panelMapa.getBoundingClientRect().width || innerWidth) / W;
    const [n, u] = medida(W);
    numEl.innerHTML = `≈ ${n} <small>${u}</small>`;
    aumEl.textContent = "×" + fmt(ANCHO_INICIAL / W, 0);
    const obj = Math.pow(10, Math.floor(Math.log10(W / 5)));
    const [bn, bu] = medida(obj);
    barraT.textContent = `${bn} ${bu}`;
    barraI.style.width = Math.min(240, obj * pxPorM) + "px";
    if (etapa !== etapaActual) {
      etapaActual = etapa;
      etapasEl.forEach((li, i) => li.classList.toggle("on", i === etapa));
      txtEl.innerHTML = TEXTOS[etapa];
      if (!reduce) gsap.fromTo(txtEl, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" });
    }
  };
  ctx.add(() => {
    ScrollTrigger.create({ trigger: $("#escala"), start: "top 250%", once: true, onEnter: cargarFotos });
    ScrollTrigger.create({
      trigger: $("#escala"), start: "top top", end: "bottom bottom",
      onUpdate: (st) => escala(st.progress), onRefresh: (st) => escala(st.progress),
    });
  });
  escuchar(window, "resize", () => pintarMapa(idxMapa));

  ctx.add(() => {
    if (reduce) return;
    /* trazabilidad: los pasos se encienden al entrar (desde un estado visible) */
    gsap.fromTo("#traza .recorrido li", { opacity: 0.35, x: -8 }, {
      opacity: 1, x: 0, duration: 0.6, stagger: 0.12, ease: "power2.out",
      scrollTrigger: { trigger: "#traza .recorrido", start: "top 80%", once: true },
    });

    /* cifras */
    $$(".cifra").forEach((c) => {
      const span = c.querySelector("[data-n]") as HTMLElement, fin = +span.dataset.n!;
      ScrollTrigger.create({
        trigger: c, start: "top 85%", once: true,
        onEnter: () => {
          gsap.fromTo({ v: 0 }, { v: 0 }, {
            v: fin, duration: 1.6, ease: "power3.out",
            onUpdate() { span.textContent = String(Math.round(this.targets()[0].v)); },
          });
        },
      });
    });
    /* el río se traza */
    $$(".mapa .rio").forEach((r) => {
      gsap.set(r, { strokeDasharray: 1, strokeDashoffset: 1 });
      ScrollTrigger.create({
        trigger: "#bierzo", start: "top 70%", once: true,
        onEnter: () => gsap.to(r, { strokeDashoffset: 0, duration: 2.2, ease: "power2.inOut" }),
      });
    });
    /* la app: los móviles flotan a distinta velocidad */
    if (innerWidth >= 860) {
      $$(".movil").forEach((m, i) => {
        gsap.fromTo(m, { y: 60 + i * 18 }, {
          y: -40 - i * 10, ease: "none",
          scrollTrigger: { trigger: "#app", start: "top bottom", end: "bottom top", scrub: true },
        });
      });
    }
  });

  // Las imágenes con loading="lazy" y el FAQ cambian alturas: recalcular al cargar.
  const refrescar = () => ScrollTrigger.refresh();
  escuchar(window, "load", refrescar);
  const tRefresco = window.setTimeout(refrescar, 600);
  limpiezas.push(() => window.clearTimeout(tRefresco));

  return () => {
    limpiezas.forEach((f) => f());
    ctx.revert();
    if (tickLenis) gsap.ticker.remove(tickLenis);
    lenis?.destroy();
    raiz.classList.remove("animada", "nav-solida", "no-webgl");
  };
}
