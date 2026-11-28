(() => {
  const holder = document.getElementById("field");
  if (!holder) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  holder.appendChild(canvas);
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: false });
  if (!gl) return;

  const mobile = window.matchMedia("(max-width: 760px)").matches;
  const COUNT = mobile ? 4200 : 14000;

  const vs = `
    attribute vec2 aPos;
    attribute vec3 aColor;
    uniform vec2 uRes;
    varying vec3 vColor;
    void main() {
      vec2 clip = (aPos / uRes) * 2.0 - 1.0;
      gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
      gl_PointSize = 2.8;
      vColor = aColor;
    }
  `;
  const fs = `
    precision mediump float;
    varying vec3 vColor;
    void main() {
      vec2 p = gl_PointCoord - vec2(0.5);
      if (dot(p, p) > 0.25) discard;
      gl_FragColor = vec4(vColor, 0.92);
    }
  `;

  function shader(type, source) {
    const item = gl.createShader(type);
    gl.shaderSource(item, source);
    gl.compileShader(item);
    return item;
  }

  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, vs));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  const posLoc = gl.getAttribLocation(program, "aPos");
  const colorLoc = gl.getAttribLocation(program, "aColor");
  const resLoc = gl.getUniformLocation(program, "uRes");

  const positions = new Float32Array(COUNT * 2);
  const colors = new Float32Array(COUNT * 3);
  const home = new Float32Array(COUNT * 2);
  const target = new Float32Array(COUNT * 2);
  const targetColor = new Float32Array(COUNT * 3);
  const phase = new Float32Array(COUNT);

  function scatter(width, height) {
    for (let i = 0; i < COUNT; i++) {
      const x = Math.random() * width;
      const y = Math.random() * height;
      home[i * 2] = x;
      home[i * 2 + 1] = y;
      if (!positions[i * 2] && !positions[i * 2 + 1]) {
        positions[i * 2] = x;
        positions[i * 2 + 1] = y;
      }
      phase[i] = Math.random() * Math.PI * 2;
    }
  }

  const posBuf = gl.createBuffer();
  const colorBuf = gl.createBuffer();
  const scaled = new Float32Array(COUNT * 2);
  let width = 1;
  let height = 1;
  let dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(resLoc, canvas.width, canvas.height);
    scatter(width, height);
  }

  resize();
  window.addEventListener("resize", resize);

  const samples = new Map();

  function sampleImage(img) {
    const maxW = 140;
    const scale = maxW / img.naturalWidth;
    const w = maxW;
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const scratch = document.createElement("canvas");
    scratch.width = w;
    scratch.height = h;
    const ctx = scratch.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    const pts = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (data[i + 3] < 16) continue;
        pts.push({
          u: (x + 0.5) / w,
          v: (y + 0.5) / h,
          r: Math.min(1, data[i] / 255 * 1.35 + 0.04),
          g: Math.min(1, data[i + 1] / 255 * 1.35 + 0.04),
          b: Math.min(1, data[i + 2] / 255 * 1.35 + 0.04)
        });
      }
    }
    for (let i = pts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const swap = pts[i];
      pts[i] = pts[j];
      pts[j] = swap;
    }
    return pts;
  }

  const frames = [...document.querySelectorAll("[data-field]")];
  frames.forEach((frame) => {
    const img = frame.querySelector("img");
    if (!img) return;
    const load = () => {
      if (!img.naturalWidth || samples.has(frame.dataset.field)) return;
      samples.set(frame.dataset.field, sampleImage(img));
    };
    if (img.complete) load();
    else img.addEventListener("load", load, { once: true });
  });

  function weight(rect) {
    if (rect.width < 8 || rect.height < 8) return 0;
    const mid = rect.top + rect.height / 2;
    const dist = Math.abs(mid - window.innerHeight / 2);
    return Math.max(0, 1 - dist / (window.innerHeight * 0.72));
  }

  let ready = false;
  const mouse = { x: width / 2, y: height / 2, on: false };
  window.addEventListener("pointermove", (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    mouse.on = true;
  });

  function frame() {
    let best = null;
    let bestWeight = 0;
    frames.forEach((node) => {
      const pts = samples.get(node.dataset.field);
      const img = node.querySelector("img");
      if (!pts || !pts.length || !img) return;
      const score = weight(img.getBoundingClientRect());
      if (score > bestWeight) {
        bestWeight = score;
        best = { pts, rect: img.getBoundingClientRect() };
      }
    });

    const pull = best ? Math.min(1, bestWeight) : 0;
    for (let i = 0; i < COUNT; i++) {
      const driftX = Math.sin(phase[i] + performance.now() * 0.00025) * 8;
      const driftY = Math.cos(phase[i] + performance.now() * 0.0002) * 8;
      let tx = home[i * 2] + driftX;
      let ty = home[i * 2 + 1] + driftY;
      let tr = 0.62;
      let tg = 0.75;
      let tb = 1;
      if (best && pull > 0.2) {
        const p = best.pts[i % best.pts.length];
        tx = best.rect.left + p.u * best.rect.width;
        ty = best.rect.top + p.v * best.rect.height;
        tr = p.r;
        tg = p.g;
        tb = p.b;
      } else {
        tx = i % 2 === 0 ? 10 + (i % 5) : width - 14 - (i % 5);
        ty = (i / COUNT) * height;
      }
      if (mouse.on) {
        const dx = tx - mouse.x;
        const dy = ty - mouse.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 90 && dist > 0.01) {
          const push = (1 - dist / 90) * 14 * (1 - pull * 0.75);
          tx += (dx / dist) * push;
          ty += (dy / dist) * push;
        }
      }
      target[i * 2] = tx;
      target[i * 2 + 1] = ty;
      targetColor[i * 3] = tr;
      targetColor[i * 3 + 1] = tg;
      targetColor[i * 3 + 2] = tb;
      const ease = 0.08 + pull * 0.05;
      positions[i * 2] += (target[i * 2] - positions[i * 2]) * ease;
      positions[i * 2 + 1] += (target[i * 2 + 1] - positions[i * 2 + 1]) * ease;
      colors[i * 3] += (targetColor[i * 3] - colors[i * 3]) * ease;
      colors[i * 3 + 1] += (targetColor[i * 3 + 1] - colors[i * 3 + 1]) * ease;
      colors[i * 3 + 2] += (targetColor[i * 3 + 2] - colors[i * 3 + 2]) * ease;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    for (let i = 0; i < COUNT * 2; i++) scaled[i] = positions[i] * dpr;
    gl.bufferData(gl.ARRAY_BUFFER, scaled, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, colorBuf);
    gl.bufferData(gl.ARRAY_BUFFER, colors, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(colorLoc);
    gl.vertexAttribPointer(colorLoc, 3, gl.FLOAT, false, 0, 0);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, COUNT);

    if (!ready && best && pull > 0.35) {
      ready = true;
      document.documentElement.classList.add("field-ready");
    }
    requestAnimationFrame(frame);
  }

  for (let i = 0; i < COUNT; i++) {
    colors[i * 3] = 0.55;
    colors[i * 3 + 1] = 0.7;
    colors[i * 3 + 2] = 1;
  }
  requestAnimationFrame(frame);
})();
