/*
 * Botella bordelesa en 3D para «Del viñedo a la botella», hecha por código.
 * Se llena con un chorro de vino, entra el corcho, se enrolla la etiqueta y baja la cápsula.
 * El vidrio no usa «transmission» (obligaría a dibujar la escena dos veces): es una piel
 * oscura que se cierra hacia los bordes y conserva los reflejos, y va igual en el móvil.
 */
import * as THREE from "three";
import { crearEntorno } from "./racimo";

const PERFIL = [[0.0, 0.055], [0.17, 0.045], [0.29, 0.0], [0.335, 0.002], [0.362, 0.02], [0.374, 0.055], [0.375, 0.12], [0.378, 1.5], [0.376, 1.58], [0.366, 1.66], [0.342, 1.75],
  [0.3, 1.835], [0.243, 1.905], [0.19, 1.965], [0.158, 2.03], [0.144, 2.11], [0.139, 2.2], [0.136, 2.6], [0.137, 2.625], [0.15, 2.632], [0.153, 2.65], [0.153, 2.69], [0.149, 2.705], [0.141, 2.712], [0.14, 2.735], [0.133, 2.745], [0.112, 2.742], [0.1, 2.7]];
const VINO_DENTRO = [[0, 0.075], [0.18, 0.066], [0.3, 0.035], [0.345, 0.06], [0.352, 0.12], [0.354, 1.5], [0.351, 1.58], [0.341, 1.655], [0.318, 1.74], [0.277, 1.822], [0.221, 1.892], [0.168, 1.955], [0.136, 2.025], [0.121, 2.11], [0.115, 2.2], [0.112, 2.5]];
const v2 = (a: number[][]) => a.map(([x, y]) => new THREE.Vector2(x, y));
const tramo = (p: number, a: number, b: number) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const suave = (k: number) => 1 - Math.pow(1 - k, 4);

function pintarEtiqueta(logo: HTMLImageElement, A: number) {
  const H = Math.round(A * 0.56), hacer = () => {
    const c = document.createElement("canvas");
    c.width = A;
    c.height = H;
    return [c, c.getContext("2d")!] as const;
  };
  const [papel, g] = hacer(), [metal, m] = hacer(), [relieve, b] = hacer();
  const e = A / 1024; // el dibujo se piensa a 1024 de ancho
  let s = 5;
  const az = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  return {
    papel, metal, relieve,
    pintar() {
      s = 5;
      [g, m, b].forEach((c) => c.setTransform(e, 0, 0, e, 0, 0));
      const h = H / e;
      g.fillStyle = "#F3ECDF";
      g.fillRect(0, 0, 1024, h);
      m.fillStyle = "#00c800"; // G = rugosidad, B = metal
      m.fillRect(0, 0, 1024, h);
      b.fillStyle = "#777";
      b.fillRect(0, 0, 1024, h);
      // fibra del papel verjurado
      for (let i = 0; i < 5200; i++) {
        const x = az() * 1024, y = az() * h, l = 3 + az() * 14;
        g.fillStyle = az() > 0.5 ? "rgba(120,95,60,.045)" : "rgba(255,255,255,.22)";
        g.fillRect(x, y, l, 0.8);
        b.fillStyle = az() > 0.5 ? "rgba(255,255,255,.16)" : "rgba(0,0,0,.16)";
        b.fillRect(x, y, l, 1);
      }
      const oro = (dibuja: (c: CanvasRenderingContext2D) => void) => {
        const gr = g.createLinearGradient(0, 0, 1024, h);
        ["#C9A227", "#E9CC6E", "#B8901C", "#E2C25A", "#C9A227"].forEach((c, i) => gr.addColorStop(i / 4, c));
        ([[g, gr], [m, "#0050ff"], [b, "#fff"]] as [CanvasRenderingContext2D, string | CanvasGradient][]).forEach(([c, color]) => {
          c.fillStyle = c.strokeStyle = color;
          dibuja(c);
        });
      };
      // laderas de viña grabadas
      const loma = (x: number, k: number) => 452 + k * 26 - Math.sin(x * 0.0062 + k * 1.3) * (34 - k * 5) - Math.sin(x * 0.015 + k * 2.1) * 9;
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.moveTo(0, h);
        for (let x = 0; x <= 1024; x += 8) g.lineTo(x, loma(x, k));
        g.lineTo(1024, h);
        g.fillStyle = "#F3ECDF";
        g.fill();
        g.strokeStyle = "#7C2D3E";
        g.lineWidth = 1.6;
        g.stroke();
        g.save();
        g.clip();
        g.lineWidth = 1;
        g.globalAlpha = 0.55;
        for (let i = -30; i < 60; i++) {
          g.beginPath();
          for (let y = 0; y <= 150; y += 10) {
            const x = 512 + (i * 22 - 330) * (1 + y / 90) + (k % 2 ? y * 0.9 : -y * 0.9);
            g.lineTo(x, loma(x, k) + y);
          }
          g.setLineDash([3, 4]);
          g.stroke();
        }
        g.setLineDash([]);
        g.restore();
      }
      g.fillStyle = "#0B0A14";
      g.fillRect(0, 40, 1024, 168);
      oro((c) => {
        c.fillRect(0, 26, 1024, 5);
        c.fillRect(0, 217, 1024, 5);
        c.fillRect(0, h - 22, 1024, 5);
      });
      g.textAlign = "center";
      if (logo.complete && logo.naturalWidth) {
        const al = 146, an = al * (logo.naturalWidth / logo.naturalHeight);
        g.drawImage(logo, 512 - an / 2, 51, an, al);
      } else {
        oro((c) => {
          c.textAlign = "center";
          c.font = '500 92px "Playfair Display", Georgia, serif';
          c.fillText("DATUVA", 512, 156);
        });
      }
      g.fillStyle = "#7C2D3E";
      g.font = 'italic 400 66px "Playfair Display", Georgia, serif';
      g.fillText("Vino tinto", 512, 292);
      oro((c) => {
        c.textAlign = "center";
        c.font = '500 40px "Playfair Display", Georgia, serif';
        c.fillText("2026", 512, 344);
        c.fillRect(376, 330, 70, 2);
        c.fillRect(578, 330, 70, 2);
      });
      g.fillStyle = "#3a352f";
      g.font = '500 23px "DM Mono", ui-monospace, monospace';
      g.fillText("LOTE L2026E1  ·  ETIQUETA DE EJEMPLO", 512, 392);
    },
  };
}

/** Tapa de barrica: duelas de roble que se pierden en la oscuridad. */
function pintarMadera() {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d")!;
  let s = 11;
  const az = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 9; i++) {
    const x = i * 114, l = 17 + az() * 8;
    g.fillStyle = `hsl(${24 + az() * 6} 42% ${l}%)`;
    g.fillRect(x, 0, 114, 1024);
    for (let k = 0; k < 120; k++) {
      const x0 = x + az() * 114, d = az() * 5;
      g.strokeStyle = az() > 0.45 ? `rgba(20,9,4,${0.08 + az() * 0.25})` : "rgba(200,140,80,.07)";
      g.lineWidth = 0.6 + az() * 1.8;
      g.beginPath();
      g.moveTo(x0, 0);
      g.bezierCurveTo(x0 + d, 340, x0 - d, 680, x0 + d * 0.5, 1024);
      g.stroke();
    }
    g.fillStyle = "rgba(0,0,0,.75)";
    g.fillRect(x, 0, 2.5, 1024);
  }
  g.globalCompositeOperation = "destination-in";
  const r = g.createRadialGradient(512, 512, 60, 512, 512, 505);
  r.addColorStop(0, "rgba(0,0,0,1)");
  r.addColorStop(0.45, "rgba(0,0,0,.75)");
  r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 1024, 1024);
  return c;
}

export function crearBotella({ lite, logo, renderer }: { lite: boolean; logo: string; renderer: THREE.WebGLRenderer }) {
  const esc = new THREE.Scene();
  // plató de producto: dos ventanas verticales largas que dibujan el perfil del vidrio
  const entorno = crearEntorno(renderer, 0x07060b, [
    [0xfff0da, 13, 1.7, 9, [6, 3, 4]],
    [0xffe2b8, 7, 0.8, 9, [-6, 3, 2.5]],
    [0xffb648, 10, 1.4, 9, [-4, 3, -7]],
    [0xffd9a0, 8, 1.4, 9, [6, 3, -6]],
    [0x4a2418, 0.8, 14, 14, [0, -8, 0]],
  ], 0.004);
  esc.environment = entorno.texture;
  const texturas: THREE.Texture[] = [];
  const tex = (c: HTMLCanvasElement, color = true) => {
    const t = new THREE.CanvasTexture(c);
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    texturas.push(t);
    return t;
  };
  const lados = lite ? 72 : 128;
  const botella = new THREE.Group();
  esc.add(botella);

  /* vidrio */
  const vidrioDe = (lado: THREE.Side, min: number) => {
    const m = new THREE.MeshPhysicalMaterial({
      color: 0x0d1a10, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1, ior: 1.52,
      transparent: true, depthWrite: false, side: lado,
    });
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `float cara=abs(dot(normalize(normal),normalize(vViewPosition)));
         float borde=pow(1.-cara,2.2);
         outgoingLight+=vec3(.030,.050,.020)*smoothstep(.0,.6,borde)*(1.-smoothstep(.75,1.,borde));
         float brillo=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
         diffuseColor.a=clamp(max(mix(${min.toFixed(2)},.93,borde),brillo*1.15),0.,1.);
         #include <opaque_fragment>`,
      );
    };
    return m;
  };
  const geoVidrio = new THREE.LatheGeometry(v2(PERFIL), lados);
  const detras = new THREE.Mesh(geoVidrio, vidrioDe(THREE.BackSide, 0.35));
  const delante = new THREE.Mesh(geoVidrio, vidrioDe(THREE.FrontSide, 0.16));
  detras.renderOrder = 1;
  delante.renderOrder = 3;
  botella.add(detras, delante);

  /* vino: casi negro en el centro, rubí donde el grosor es menor */
  const plano = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const nivel = { value: 0 };
  const matVino = new THREE.MeshPhysicalMaterial({ color: 0x120106, roughness: 0.2, envMapIntensity: 0.3, clippingPlanes: [plano], side: THREE.DoubleSide });
  matVino.onBeforeCompile = (s) => {
    s.uniforms.uNivel = nivel;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vY;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvY=position.y;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vY; uniform float uNivel;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float cv=abs(dot(normalize(normal),normalize(vViewPosition)));
        totalEmissiveRadiance+=vec3(.26,.008,.016)*pow(1.-cv,2.)+vec3(.017,.0008,.0016);
        totalEmissiveRadiance+=vec3(.55,.05,.07)*exp(-abs(uNivel-vY)*38.)*.3;`,
      );
  };
  const vino = new THREE.Mesh(new THREE.LatheGeometry(v2(VINO_DENTRO), lados), matVino);
  botella.add(vino);
  const matSup = new THREE.MeshPhysicalMaterial({ color: 0x4a0712, emissive: 0x3a0610, emissiveIntensity: 0.7, roughness: 0.12, clearcoat: 1 });
  const superficie = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), matSup);
  botella.add(superficie);
  const chorro = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.013, 1, 14, 24, true),
    new THREE.MeshPhysicalMaterial({ color: 0x5a0a18, emissive: 0x5a0a18, emissiveIntensity: 0.55, roughness: 0.08, clearcoat: 1 }),
  );
  const tiempo = { value: 0 };
  chorro.material.onBeforeCompile = (s) => {
    s.uniforms.uT = tiempo;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uT;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.xz*=1.+.22*sin(position.y*26.+uT*17.)*(.6-position.y); transformed.x+=.004*sin(position.y*9.+uT*7.);");
  };
  botella.add(chorro);
  const radioEn = (y: number) => {
    for (let i = 4; i < VINO_DENTRO.length; i++) {
      const [x0, y0] = VINO_DENTRO[i - 1], [x1, y1] = VINO_DENTRO[i];
      if (y <= y1) return x0 + (x1 - x0) * Math.max(0, (y - y0) / (y1 - y0));
    }
    return 0.112;
  };

  /* corcho */
  const corcho = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.36, 32), new THREE.MeshStandardMaterial({ color: 0xb98a55, roughness: 0.95 }));
  botella.add(corcho);

  /* etiqueta */
  const img = new Image();
  const et = pintarEtiqueta(img, lite ? 1024 : 2048);
  const tPapel = tex(et.papel), tMetal = tex(et.metal, false), tRelieve = tex(et.relieve, false);
  const repintar = () => {
    et.pintar();
    [tPapel, tMetal, tRelieve].forEach((t) => (t.needsUpdate = true));
  };
  img.onload = repintar;
  img.src = logo;
  repintar();
  document.fonts?.ready.then(repintar);
  const COLS = 120, abre = Math.PI * 1.12;
  const etiqueta = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3805, 0.3805, 0.75, COLS, 1, true, -abre / 2, abre),
    new THREE.MeshStandardMaterial({ map: tPapel, metalnessMap: tMetal, roughnessMap: tMetal, metalness: 1, roughness: 1, bumpMap: tRelieve, bumpScale: 1.2, envMapIntensity: 0.62 }),
  );
  etiqueta.position.y = 0.83;
  etiqueta.rotation.y = 0.42;
  botella.add(etiqueta);

  /* cápsula: sigue el gollete y lleva un filete dorado */
  const capsula = new THREE.Group();
  const matCap = new THREE.MeshPhysicalMaterial({ color: 0x5a1626, roughness: 0.34, metalness: 0.55, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const matOro = new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.26, metalness: 1 });
  capsula.add(new THREE.Mesh(new THREE.LatheGeometry(v2([[0.1445, 2.14], [0.1445, 2.2], [0.1415, 2.6], [0.143, 2.622], [0.1565, 2.632], [0.159, 2.65], [0.159, 2.7], [0.154, 2.73], [0.142, 2.753], [0.12, 2.758], [0, 2.758]]), lados), matCap));
  [2.17, 2.19].forEach((y) => capsula.add(new THREE.Mesh(new THREE.TorusGeometry(0.1452, 0.0028, 8, lados).rotateX(Math.PI / 2).translate(0, y, 0), matOro)));
  capsula.add(new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.0025, 8, 48).rotateX(Math.PI / 2).translate(0, 2.759, 0), matOro));
  botella.add(capsula);

  /* tapa de barrica, sombra y reflejo de vino */
  const mesa = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 64).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: tex(pintarMadera()), color: 0x9a8272, roughness: 0.82, transparent: true, depthWrite: false, envMapIntensity: 0.1 }),
  );
  mesa.rotation.y = 0.5;
  mesa.renderOrder = -2;
  esc.add(mesa);
  const mancha = (color: number, w: number, op: number) => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d")!, gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,255,255,.95)");
    gr.addColorStop(0.45, "rgba(255,255,255,.5)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = gr;
    x.fillRect(0, 0, 128, 128);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, w).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex(c), color, transparent: true, opacity: op, depthWrite: false }));
    p.renderOrder = -1;
    esc.add(p);
    return p;
  };
  mancha(0x000000, 1.5, 0.95).position.y = 0.002;
  const reflejo = mancha(0x8a1428, 1.3, 0);
  reflejo.position.set(-0.55, 0.004, 0.42);
  reflejo.scale.set(1.5, 1, 0.8);

  /* halo cálido detrás */
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 9),
    new THREE.ShaderMaterial({
      depthWrite: false, transparent: true,
      vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: `varying vec2 vUv; void main(){ vec2 q=(vUv-.5)*vec2(1.55,1.); float d=length(q);
        vec3 c=vec3(.0034,.0030,.0070)+vec3(.040,.011,.012)*exp(-d*d*34.)+vec3(.030,.018,.005)*exp(-d*d*90.);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.; }`,
    }),
  );
  halo.renderOrder = -3;
  esc.add(halo);

  const foco = new THREE.SpotLight(0xffe6c4, 34, 14, 0.42, 0.7);
  foco.position.set(2.8, 5, 3.4);
  foco.target.position.set(0, 0.9, 0);
  if (!lite) {
    foco.castShadow = true;
    foco.shadow.mapSize.set(1024, 1024);
    foco.shadow.bias = -0.0004;
    foco.shadow.radius = 7;
    vino.castShadow = etiqueta.castShadow = capsula.children[0].castShadow = true;
    mesa.receiveShadow = true;
  }
  esc.add(foco, foco.target);
  const contra = new THREE.DirectionalLight(0xffb648, 2.2);
  contra.position.set(-3, 2, -2.5);
  esc.add(contra);

  return {
    esc,
    /** p = avance del scroll en la sección (0–1), t = segundos, cam = cámara (el halo la mira). */
    mover(p: number, t: number, cam: THREE.Camera) {
      const lleno = tramo(p, 0.02, 0.5), y = 0.03 + lleno * 2.12;
      tiempo.value = t;
      nivel.value = plano.constant = y;
      vino.visible = superficie.visible = lleno > 0.012;
      superficie.position.y = y;
      const r = radioEn(y);
      superficie.scale.set(r, 1, r);
      const cae = lleno > 0.003 && lleno < 0.995;
      chorro.visible = cae;
      const alto = 3.7;
      chorro.scale.set(1, alto - y, 1);
      chorro.position.y = (alto + y) / 2;
      const cor = suave(tramo(p, 0.52, 0.62));
      corcho.visible = cor > 0;
      corcho.position.y = 2.545 + (1 - cor) * 1.6;
      const ab = suave(tramo(p, 0.58, 0.76));
      etiqueta.visible = ab > 0;
      etiqueta.geometry.setDrawRange(0, Math.round(ab * COLS) * 6);
      const ca = suave(tramo(p, 0.76, 0.92));
      capsula.visible = ca > 0;
      capsula.position.y = (1 - ca) * 1.6;
      (reflejo.material as THREE.MeshBasicMaterial).opacity = 0.34 * lleno;
      halo.position.copy(cam.position).multiplyScalar(-0.42).setY(1.5);
      halo.lookAt(cam.position.x, 1.5, cam.position.z);
    },
    soltar() {
      texturas.forEach((x) => x.dispose());
      entorno.dispose();
    },
  };
}
