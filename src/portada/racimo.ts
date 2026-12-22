/*
 * Racimo de uva tinta en 3D para la portada, hecho por código (sin modelos ni texturas externas).
 *
 *   · Las bayas se colocan y luego se «empujan» hasta tocarse, como en un racimo apretado.
 *   · Cada baya sabe quiénes son sus seis vecinas y se oscurece donde la tapan: son las sombras
 *     de contacto, calculadas en el vértice (baratas también en el móvil).
 *   · Piel con pruina (el velo mate azulado), más limpia donde rozan, y borde rojizo a contraluz.
 *   · Sarmiento con nudos, raspón, zarcillo y hojas con nervios y borde aserrado.
 */
import * as THREE from "three";

const azarDe = (semilla: number) => {
  let s = semilla;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
};

type Panel = [color: number, fuerza: number, ancho: number, alto: number, pos: [number, number, number]];

/** Plató de luces para los reflejos: paneles luminosos alrededor de un fondo oscuro. */
export function crearEntorno(renderer: THREE.WebGLRenderer, fondo: number, paneles: Panel[], difuso = 0.015) {
  const esc = new THREE.Scene();
  esc.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: fondo, side: THREE.BackSide })));
  paneles.forEach(([color, fuerza, w, h, pos]) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(fuerza), side: THREE.DoubleSide }),
    );
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    esc.add(m);
  });
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(esc, difuso);
  esc.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    (m.material as THREE.Material | undefined)?.dispose();
  });
  pmrem.dispose();
  return rt;
}

/** Ventana de luz arriba, tira dorada detrás y suelo oscuro. */
export const crearEstudio = (renderer: THREE.WebGLRenderer) =>
  crearEntorno(renderer, 0x0b0a12, [
    [0xfff1dc, 15, 4.5, 3.2, [5, 7, 6]],
    [0xdfe7ff, 3.2, 3, 6, [-8, 3, 5]],
    [0xffb648, 9, 2, 8, [-7, 2, -7]],
    [0xffd9a0, 5, 2, 7, [8, 1, -6]],
    [0x5a2030, 1.4, 14, 14, [0, -9, 0]],
  ]);

interface Baya { p: THREE.Vector3; r: number; ancla: THREE.Vector3 }

/** Coloca las bayas en la forma del racimo (hombros arriba, punta abajo) y las aprieta sin que se atraviesen. */
function colocarBayas(n: number, azar: () => number): Baya[] {
  const perfil = (t: number) => 0.98 * (t < 0.2 ? 0.62 + 1.9 * t : 1 - 0.84 * Math.pow((t - 0.2) / 0.8, 1.2));
  const bayas: Baya[] = [];
  const nAla = Math.round(n * 0.12);
  for (let i = 0; i < n; i++) {
    const r = 0.2 + azar() * 0.052;
    const a = i * 2.39996 + azar() * 0.5;
    if (i < nAla) {
      // el «ala»: el racimillo que cuelga de un hombro
      const t = i / nAla;
      const c = new THREE.Vector3(-0.98 - 0.12 * t, 1.08 - t * 0.78, 0.18);
      const d = 0.26 * (1 - t * 0.6);
      const p = c.clone().add(new THREE.Vector3(Math.cos(a) * d, (azar() - 0.5) * 0.1, Math.sin(a) * d));
      bayas.push({ p, r: r * 0.94, ancla: p.clone() });
      continue;
    }
    const t = Math.pow((i - nAla + 0.5) / (n - nAla), 1.12);
    const y = 1.36 - t * 3.25;
    const dentro = azar() < 0.16 ? 0.35 : 0.9 + azar() * 0.16;
    const R = Math.max(0.03, perfil(t) * dentro - r * 0.35);
    const p = new THREE.Vector3(Math.cos(a) * R, y + (azar() - 0.5) * 0.12, Math.sin(a) * R);
    bayas.push({ p, r, ancla: p.clone() });
  }
  const d = new THREE.Vector3();
  for (let paso = 0; paso < 90; paso++) {
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = bayas[i], b = bayas[j];
        d.subVectors(b.p, a.p);
        const l = d.length() || 1e-3, min = (a.r + b.r) * 0.955;
        if (l < min) {
          d.multiplyScalar(((min - l) / l) * 0.5);
          a.p.sub(d);
          b.p.add(d);
        }
      }
    }
    if (paso < 74) bayas.forEach((b) => b.p.lerp(b.ancla, 0.035));
  }
  return bayas;
}

const RUIDO = /* glsl */ `
float hB(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float nB(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hB(i),hB(i+vec3(1,0,0)),f.x),mix(hB(i+vec3(0,1,0)),hB(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hB(i+vec3(0,0,1)),hB(i+vec3(1,0,1)),f.x),mix(hB(i+vec3(0,1,1)),hB(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;

function materialUva() {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.4, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.22, envMapIntensity: 0.95, ior: 1.42,
  });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec4 v0; attribute vec4 v1; attribute vec4 v2; attribute vec4 v3; attribute vec4 v4; attribute vec4 v5;
        attribute float aSem;
        varying float vTapa; varying vec3 vLoc; varying float vSem; varying vec3 vArriba;
        float tapa(vec4 v, vec3 P, vec3 N){ vec3 D=v.xyz-P; float l=length(D); return clamp(dot(N,D/l)*.5+.42,0.,1.)*clamp(v.w*v.w/(l*l),0.,1.); }`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec3 Pg=(instanceMatrix*vec4(position,1.)).xyz; vec3 Ng=normalize(mat3(instanceMatrix)*normal);
        float oc=1.;
        oc*=1.-.92*tapa(v0,Pg,Ng); oc*=1.-.92*tapa(v1,Pg,Ng); oc*=1.-.92*tapa(v2,Pg,Ng);
        oc*=1.-.92*tapa(v3,Pg,Ng); oc*=1.-.92*tapa(v4,Pg,Ng); oc*=1.-.92*tapa(v5,Pg,Ng);
        vTapa=oc; vLoc=position; vSem=aSem; vArriba=Ng;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying float vTapa; varying vec3 vLoc; varying float vSem; varying vec3 vArriba;\nfloat gPruina; float gTapa;\n${RUIDO}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        gTapa=smoothstep(.05,.95,vTapa);
        vec3 q=vLoc*2.1+vSem*37.;
        float n1=nB(q)*.6+nB(q*2.7)*.28+nB(q*7.)*.12;
        float roce=smoothstep(.62,.72,nB(vLoc*1.7+vSem*91.+4.));
        gPruina=smoothstep(.3,.68,n1)*(.5+.5*smoothstep(-.7,.8,vArriba.y))*(1.-.75*roce)*smoothstep(.12,.6,vTapa);
        vec3 piel=mix(vec3(.020,.0045,.020),vec3(.050,.006,.022),fract(vSem*7.3)*fract(vSem*7.3));
        vec3 velo=mix(vec3(.085,.095,.165),vec3(.125,.110,.165),fract(vSem*3.1));
        diffuseColor.rgb=mix(piel,velo,gPruina*.62);
        float mota=smoothstep(.93,1.,nB(vLoc*26.+vSem*11.));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.10,.07),mota*.35);
        float ombligo=smoothstep(.095,.05,length(vLoc.xz))*step(0.,vLoc.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.045,.025),ombligo);`,
      )
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\nroughnessFactor=mix(.24,.66,gPruina);`)
      .replace("#include <clearcoat_normal_fragment_begin>", `#include <clearcoat_normal_fragment_begin>`)
      .replace(
        "#include <lights_physical_fragment>",
        `#include <lights_physical_fragment>\nmaterial.clearcoat*=(1.-.8*gPruina);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float borde=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6);
        totalEmissiveRadiance+=vec3(.13,.009,.022)*borde*gTapa*(.35+.65*fract(vSem*5.7));`,
      )
      .replace(
        "#include <aomap_fragment>",
        `#include <aomap_fragment>
        reflectedLight.indirectDiffuse*=gTapa; reflectedLight.indirectSpecular*=gTapa*gTapa;
        reflectedLight.directDiffuse*=mix(.25,1.,gTapa); reflectedLight.directSpecular*=gTapa;
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect*=gTapa*gTapa; clearcoatSpecularDirect*=gTapa;
        #endif`,
      );
  };
  return m;
}

/* ---------------- hoja de vid ---------------- */
// ángulo desde el lóbulo central (rad) → radio: puntas y senos de una hoja de cinco lóbulos
const NUDOS: [number, number][] = [[0, 1], [0.2, 0.86], [0.42, 0.6], [0.62, 0.74], [0.9, 0.93], [1.15, 0.78], [1.42, 0.56], [1.68, 0.66], [2.0, 0.76], [2.35, 0.68], [2.75, 0.55], [3.0, 0.36], [Math.PI, 0.05]];
const NERVIOS = [0, 0.9, -0.9, 2.0, -2.0];
const radioHoja = (ang: number, dientes: boolean) => {
  const a = Math.abs(ang);
  let i = 1;
  while (i < NUDOS.length - 1 && a > NUDOS[i][0]) i++;
  const [a0, r0] = NUDOS[i - 1], [a1, r1] = NUDOS[i];
  const k = (a - a0) / (a1 - a0), s = k * k * (3 - 2 * k);
  let r = r0 + (r1 - r0) * s;
  if (dientes) {
    const f = (a * 11.5) % 1, g = (a * 27 + 0.3) % 1;
    r *= 1 + 0.075 * (f < 0.7 ? f / 0.7 : (1 - f) / 0.3) + 0.022 * g - 0.045;
  }
  return r;
};

function pintarHoja(tam: number, azar: () => number) {
  const hacer = () => {
    const c = document.createElement("canvas");
    c.width = c.height = tam;
    return [c, c.getContext("2d")!] as const;
  };
  const [cColor, g] = hacer(), [cRelieve, b] = hacer();
  // uv → 0,5 es el punto del pecíolo; la hoja mide 1,12 de radio
  const px = (x: number, y: number): [number, number] => [(x / 2.24 + 0.5) * tam, (0.5 - y / 2.24) * tam];
  const fondo = g.createRadialGradient(tam / 2, tam / 2, 0, tam / 2, tam / 2, tam * 0.47);
  fondo.addColorStop(0, "#5f7a2c");
  fondo.addColorStop(0.55, "#486524");
  fondo.addColorStop(0.86, "#5c6a23");
  fondo.addColorStop(1, "#97792a");
  g.fillStyle = fondo;
  g.fillRect(0, 0, tam, tam);
  b.fillStyle = "#808080";
  b.fillRect(0, 0, tam, tam);
  for (let i = 0; i < 900; i++) {
    const r = tam * (0.004 + azar() * 0.022), x = azar() * tam, y = azar() * tam;
    g.fillStyle = azar() > 0.5 ? "rgba(35,58,14,.10)" : "rgba(150,165,70,.09)";
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
    b.fillStyle = azar() > 0.5 ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.07)";
    b.beginPath();
    b.arc(x, y, r, 0, 7);
    b.fill();
  }
  // tono de otoño en los bordes
  for (let i = 0; i < 70; i++) {
    const a = (azar() - 0.5) * 6, r = radioHoja(a, false) * (0.86 + azar() * 0.16), [x, y] = px(Math.sin(a) * r, Math.cos(a) * r), R = tam * (0.015 + azar() * 0.05);
    const m = g.createRadialGradient(x, y, 0, x, y, R);
    m.addColorStop(0, azar() > 0.55 ? "rgba(140,62,30,.55)" : "rgba(190,150,45,.5)");
    m.addColorStop(1, "rgba(160,110,40,0)");
    g.fillStyle = m;
    g.fillRect(x - R, y - R, R * 2, R * 2);
  }
  const nervio = (x0: number, y0: number, ang: number, largo: number, ancho: number, nivel: number) => {
    const N = 14;
    let x = x0, y = y0, a = ang;
    const curva = (azar() - 0.5) * 0.05;
    for (let i = 0; i < N; i++) {
      const nx = x + (Math.sin(a) * largo) / N, ny = y + (Math.cos(a) * largo) / N, w = ancho * (1 - (i / N) * 0.8);
      [[g, "rgba(196,200,120,.85)"], [b, "rgba(20,20,20,.9)"]].forEach(([k, color]) => {
        const c = k as CanvasRenderingContext2D;
        c.strokeStyle = color as string;
        c.lineWidth = Math.max(0.6, w * tam);
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(...px(x, y));
        c.lineTo(...px(nx, ny));
        c.stroke();
      });
      if (nivel < 2 && i > 0 && i % (nivel ? 3 : 2) === 0) {
        const l = largo * (nivel ? 0.32 : 0.42) * (1 - (i / N) * 0.6);
        nervio(nx, ny, a + 0.75, l, w * 0.5, nivel + 1);
        nervio(nx, ny, a - 0.75, l, w * 0.5, nivel + 1);
      }
      x = nx;
      y = ny;
      a += curva;
    }
  };
  NERVIOS.forEach((a) => nervio(0, 0, a, radioHoja(a, false) * 0.97, 0.011, 0));
  const color = new THREE.CanvasTexture(cColor), relieve = new THREE.CanvasTexture(cRelieve);
  color.colorSpace = THREE.SRGBColorSpace;
  color.anisotropy = relieve.anisotropy = 8;
  return { color, relieve };
}

function geometriaHoja(nAng: number, nRad: number, semilla: number) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= nAng; i++) {
    const a = -Math.PI + (i / nAng) * Math.PI * 2, R = radioHoja(a, true);
    const cerca = Math.min(...NERVIOS.map((n) => Math.abs(a - n)));
    for (let j = 0; j <= nRad; j++) {
      const k = j / nRad, r = R * k, x = Math.sin(a) * r, y = Math.cos(a) * r;
      // abombada entre nervios, bordes caídos y ondulados
      const z = 0.13 * k * Math.min(1, cerca * 2.2) * (1 - k * 0.5) - 0.24 * r * r + 0.05 * k * k * Math.sin(a * 5 + semilla) + 0.06 * x * Math.sin(semilla * 2.3) * r;
      pos.push(x, y, z);
      uv.push(x / 2.24 + 0.5, y / 2.24 + 0.5);
      if (i < nAng && j < nRad) {
        const p = i * (nRad + 1) + j;
        idx.push(p, p + 1, p + nRad + 1, p + 1, p + nRad + 2, p + nRad + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Tubo con grosor variable (sarmiento con nudos, raspón que adelgaza). */
function tubo(puntos: [number, number, number][], tramos: number, lados: number, grosor: (t: number, a: number) => number) {
  const curva = new THREE.CatmullRomCurve3(puntos.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curva, tramos, 1, lados, false);
  const p = g.attributes.position as THREE.BufferAttribute, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= tramos; i++) {
    curva.getPointAt(i / tramos, c);
    for (let j = 0; j <= lados; j++) {
      const k = i * (lados + 1) + j;
      v.fromBufferAttribute(p, k).sub(c).normalize().multiplyScalar(grosor(i / tramos, (j % lados) / lados)).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}

export function crearRacimo({ lite }: { lite: boolean }) {
  const azar = azarDe(23);
  const grupo = new THREE.Group();
  const texturas: THREE.Texture[] = [];

  /* bayas */
  const N = lite ? 132 : 184;
  const bayas = colocarBayas(N, azar);
  const geo = lite ? new THREE.SphereGeometry(1, 24, 18) : new THREE.SphereGeometry(1, 40, 30);
  const uvas = new THREE.InstancedMesh(geo, materialUva(), N);
  const vecinas = Array.from({ length: 6 }, () => new Float32Array(N * 4)), sem = new Float32Array(N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Vector3(), arriba = new THREE.Vector3(0, 1, 0), fuera = new THREE.Vector3();
  const raspa = (y: number) => new THREE.Vector3(0, Math.min(1.5, y + 0.35), 0);
  bayas.forEach((b, i) => {
    fuera.subVectors(b.p, raspa(b.p.y)).normalize();
    q.setFromUnitVectors(arriba, fuera);
    e.set(b.r * (0.97 + azar() * 0.05), b.r * (1.03 + azar() * 0.07), b.r);
    uvas.setMatrixAt(i, m4.compose(b.p, q, e));
    sem[i] = azar();
    bayas
      .map((o, j) => ({ o, d: j === i ? 1e9 : o.p.distanceTo(b.p) - o.r }))
      .sort((x, y) => x.d - y.d)
      .slice(0, 6)
      .forEach(({ o }, k) => vecinas[k].set([o.p.x, o.p.y, o.p.z, o.r], i * 4));
  });
  vecinas.forEach((v, k) => geo.setAttribute(`v${k}`, new THREE.InstancedBufferAttribute(v, 4)));
  geo.setAttribute("aSem", new THREE.InstancedBufferAttribute(sem, 1));
  uvas.frustumCulled = false;
  uvas.castShadow = uvas.receiveShadow = !lite;
  grupo.add(uvas);

  /* gotas de rocío en las bayas de fuera */
  if (!lite) {
    const altas = bayas.filter((b) => b.p.z > 0.25 && b.p.y > -1.4);
    const gotas = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.2, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 1.8, depthWrite: false }),
      46,
    );
    for (let i = 0; i < 46; i++) {
      const b = altas[Math.floor(azar() * altas.length)];
      const n = new THREE.Vector3((azar() - 0.5) * 1.3, 0.1 + azar() * 0.9, 0.5 + azar()).normalize();
      const r = 0.008 + azar() * azar() * 0.02;
      q.setFromUnitVectors(arriba, n);
      gotas.setMatrixAt(i, m4.compose(n.multiplyScalar(b.r * 1.02).add(b.p), q, e.set(r, r * 0.55, r)));
    }
    grupo.add(gotas);
  }

  /* madera: raspón, pedicelos y sarmiento */
  const verdeRaspa = new THREE.MeshStandardMaterial({ color: 0x6d6a2c, roughness: 0.75 });
  const corteza = new THREE.MeshStandardMaterial({ color: 0x6b4527, roughness: 0.88 });
  grupo.add(new THREE.Mesh(tubo([[0, -1.5, 0], [0, 0, 0.02], [0, 1.35, 0], [0.04, 1.78, -0.04], [0.16, 2.2, -0.16]], 60, 10, (t) => 0.022 + 0.034 * t), verdeRaspa));
  grupo.add(new THREE.Mesh(tubo([[0, 1.3, 0], [-0.4, 1.38, 0.06], [-0.9, 1.3, 0.14], [-1.02, 0.95, 0.18]], 30, 8, () => 0.026), verdeRaspa));
  const palitos = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.011, 0.016, 1, 6), verdeRaspa, N);
  bayas.forEach((b, i) => {
    const o = raspa(b.p.y), d = new THREE.Vector3().subVectors(b.p, o), l = d.length();
    q.setFromUnitVectors(arriba, d.clone().normalize());
    palitos.setMatrixAt(i, m4.compose(o.addScaledVector(d, 0.5), q, e.set(1, l, 1)));
  });
  grupo.add(palitos);
  const nudo = (t: number, c: number) => Math.exp(-Math.pow((t - c) / 0.022, 2));
  const sarmiento = new THREE.Mesh(
    tubo([[-2.5, 2.02, -0.5], [-1.4, 2.16, -0.3], [-0.4, 2.24, -0.2], [0.5, 2.22, -0.18], [1.1, 2.32, -0.3], [1.62, 2.28, -0.45]], lite ? 90 : 180, 14,
      (t, a) => Math.min(1, Math.sqrt(Math.min(t, 1 - t) * 160)) * (0.066 + 0.035 * (nudo(t, 0.2) + nudo(t, 0.52) + nudo(t, 0.78)) + 0.006 * Math.sin(a * 6.283 * 5 + t * 9) + 0.004 * Math.sin(t * 190 + a * 20))),
    corteza,
  );
  grupo.add(sarmiento);
  // zarcillo
  const rizo: [number, number, number][] = [];
  for (let i = 0; i <= 46; i++) {
    const k = i / 46, a = k * k * 20, r = 0.03 + 0.12 * Math.sin(Math.PI * Math.min(1, k * 1.1)) * k;
    rizo.push([1.02 + k * 0.42 + Math.cos(a) * r, 2.25 - k * 0.95 + Math.sin(a) * r * 0.4, -0.15 + Math.sin(a) * r + k * 0.2]);
  }
  grupo.add(new THREE.Mesh(tubo(rizo, 150, 7, (t) => 0.016 * (1 - t * 0.65)), verdeRaspa));

  /* hojas */
  const { color, relieve } = pintarHoja(lite ? 512 : 1024, azar);
  texturas.push(color, relieve);
  const matHoja = new THREE.MeshPhysicalMaterial({
    map: color, bumpMap: relieve, bumpScale: lite ? 2 : 3.2, roughness: 0.52, clearcoat: 0.18, clearcoatRoughness: 0.45, side: THREE.DoubleSide,
    // algo de luz pasa a través de la hoja
    emissive: 0x6f7a30, emissiveMap: color, emissiveIntensity: 0.22, envMapIntensity: 0.8,
  });
  const hojas: THREE.Object3D[] = [];
  const poner = (s: number, pos: [number, number, number], rot: [number, number, number], semilla: number, nacer: [number, number, number]) => {
    const h = new THREE.Mesh(geometriaHoja(lite ? 150 : 300, lite ? 9 : 18, semilla), matHoja);
    h.scale.setScalar(s);
    h.position.set(...pos);
    h.rotation.set(...rot);
    h.userData.rot = rot;
    h.castShadow = h.receiveShadow = !lite;
    hojas.push(h);
    grupo.add(h);
    const medio: [number, number, number] = [(pos[0] + nacer[0]) / 2, (pos[1] + nacer[1]) / 2 + 0.12, (pos[2] + nacer[2]) / 2];
    grupo.add(new THREE.Mesh(tubo([nacer, medio, pos], 20, 7, (t) => 0.026 - 0.01 * t), verdeRaspa));
  };
  poner(1.12, [-0.86, 1.95, 0.22], [-0.35, -0.35, 2.25], 1.3, [-0.45, 2.24, -0.2]);
  poner(0.92, [0.98, 1.98, -0.32], [-0.5, 0.45, -2.35], 4.1, [0.52, 2.22, -0.18]);
  if (!lite) poner(0.7, [-1.75, 1.85, -0.75], [-0.2, 0.3, 2.9], 2.6, [-1.55, 2.14, -0.33]);

  return {
    grupo,
    /** Las hojas se mueven un poco con el aire. */
    mover(t: number) {
      hojas.forEach((h, i) => {
        const r = h.userData.rot as [number, number, number];
        h.rotation.x = r[0] + Math.sin(t * 0.8 + i * 2) * 0.03;
        h.rotation.z = r[2] + Math.sin(t * 0.55 + i) * 0.02;
      });
    },
    soltar: () => texturas.forEach((x) => x.dispose()),
  };
}

/** Halo de vino detrás del racimo y motas doradas flotando. */
export function crearAmbiente({ lite }: { lite: boolean }) {
  const grupo = new THREE.Group();
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 16),
    new THREE.ShaderMaterial({
      depthWrite: false,
      vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      // tramado para que el degradado oscuro no haga bandas
      fragmentShader: `varying vec2 vUv; void main(){ vec2 q=(vUv-.5)*vec2(1.6,1.);
        float d=length(q-vec2(.06,.0)); vec3 c=vec3(.0034,.0030,.0070)+vec3(.017,.0035,.0045)*exp(-d*d*20.)+vec3(.008,.005,.001)*exp(-pow(length(q-vec2(-.05,.2)),2.)*26.);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.; }`,
    }),
  );
  halo.position.z = -5;
  grupo.add(halo);
  const n = lite ? 26 : 70, pos = new Float32Array(n * 3), fase = new Float32Array(n), azar = azarDe(77);
  for (let i = 0; i < n; i++) {
    pos.set([(azar() - 0.5) * 11, (azar() - 0.5) * 6, (azar() - 0.62) * 7], i * 3);
    fase[i] = azar();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("fase", new THREE.BufferAttribute(fase, 1));
  const uT = { value: 0 }, uPx = { value: 1 };
  const motas = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uT, uPx }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float fase; uniform float uT, uPx; varying float vA;
        void main(){ vec3 p=position; p.y=mod(p.y+uT*(.04+.05*fase)+3.,6.)-3.; p.x+=sin(uT*.25+fase*40.)*.25;
        vec4 mv=modelViewMatrix*vec4(p,1.); float lejos=abs(-mv.z-9.); vA=(.10+.35*fase)/(1.+lejos*.9)*(.6+.4*sin(uT*.8+fase*60.));
        gl_PointSize=uPx*(5.+lejos*9.)*(.5+fase)*4./-mv.z; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: "varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.74,.32),smoothstep(.5,.1,d)*vA); }",
    }),
  );
  motas.frustumCulled = false;
  grupo.add(motas);
  return { grupo, mover: (t: number, px: number) => { uT.value = t; uPx.value = px; } };
}
