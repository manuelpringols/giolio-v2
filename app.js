/* ==========================================================
   Giolio — interazioni
   1. Petali che planano (reagiscono al puntatore, si sbriciolano al tocco)
   2. Shatter: i disegni stessi diventano sagome che si spezzano e si ricompongono
   3. Rivelazioni, tilt, lightbox, navigazione
   ========================================================== */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const lite = !fine;                                   // telefoni/tablet: effetti più leggeri
  if (lite) document.documentElement.classList.add('lite');

  /* ------------------------------------------------------------
     1. PETALI
  ------------------------------------------------------------ */
  const Petals = (() => {
    const cvs = $('#petals');
    const ctx = cvs.getContext('2d');
    const LEAF = new Path2D('M0,-1 C0.66,-0.66 0.82,0.08 0.1,1 C0.05,1.1 -0.05,1.1 -0.1,1 C-0.82,0.08 -0.66,-0.66 0,-1Z');
    const COLORS_L = ['#5b3f9c', '#5b3f9c', '#7b5cc4', '#9b7ed2', '#b9a4e0', '#e064c6'];
    const COLORS_D = ['#e064c6', '#e064c6', '#f5a2ec', '#b79be0', '#9b7ed2', '#f0a0dc', '#7f95d6'];
    const dark = () => document.documentElement.dataset.theme === 'dark';
    const COLORS = { get length() { return (dark() ? COLORS_D : COLORS_L).length; } };
    const colAt = i => (dark() ? COLORS_D : COLORS_L)[i];
    const petals = [];
    const frags = [];
    const ptr = { x: -999, y: -999 };
    let W = 0, H = 0, DPR = 1, last = performance.now(), scrollY = 0, running = false;

    function resize() {
      DPR = lite ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
      W = innerWidth; H = innerHeight;
      cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR);
      const want = reduce ? 8 : lite ? 9 : clamp(Math.round((W * H) / 56000), 12, 34);
      while (petals.length < want) petals.push(make(true));
      petals.length = want;
    }

    function make(anywhere) {
      const z = rand(.35, 1);
      return {
        x: rand(0, W || 1000), y: anywhere ? rand(0, H || 800) : -30,
        z, s: rand(6, 20) * (.55 + z * .6),
        a: rand(0, Math.PI * 2), va: rand(-.8, .8),
        fl: rand(0, 6), vf: rand(1.2, 3.2),
        ph: rand(0, 6), col: colAt((Math.random() * COLORS.length) | 0),
        al: rand(.35, .85) * (.5 + z * .5), ex: 0, ey: 0, dead: 0, fade: 1
      };
    }

    function screenY(p) {
      const span = H + 80;
      return ((((p.y - scrollY * .26 * p.z) % span) + span) % span) - 40;
    }

    function burst(x, y, n = 8, power = 1, col) {
      for (let i = 0; i < n; i++) {
        const ang = rand(0, Math.PI * 2), sp = rand(70, 260) * power;
        frags.push({
          x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 40,
          a: rand(0, 6.3), va: rand(-9, 9), s: rand(3.5, 9) * (.7 + power * .3),
          col: col || colAt((Math.random() * COLORS.length) | 0),
          life: 1, dur: rand(.9, 1.7), fl: rand(0, 6)
        });
      }
      wake();
    }

    /* click: ritorna true se ha colpito un petalo */
    function click(x, y) {
      for (const p of petals) {
        if (p.dead) continue;
        const sx = p.x, sy = screenY(p), r = p.s * 1.05 + 12;
        if ((sx - x) ** 2 + (sy - y) ** 2 < r * r) {
          burst(sx, sy, 10, 1.1, p.col);
          p.dead = rand(2.5, 4.5);
          return true;
        }
      }
      return false;
    }

    function step(now) {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      scrollY = window.scrollY;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const t = now / 1000;

      for (const p of petals) {
        if (p.dead > 0) {
          p.dead -= dt;
          if (p.dead <= 0) { p.dead = 0; p.y = scrollY * .26 * p.z - 30; p.x = rand(0, W); p.fade = 0; }
          continue;
        }
        if (p.fade < 1) p.fade = Math.min(1, p.fade + dt * .6);
        p.x += ((-5 + Math.sin(t * .55 + p.ph) * 12) * p.z + p.ex) * dt;
        p.y += ((13 + Math.cos(t * .4 + p.ph) * 5) * p.z + p.ey) * dt;
        p.a += p.va * dt * .5; p.fl += p.vf * dt;
        p.ex *= Math.exp(-2.4 * dt); p.ey *= Math.exp(-2.4 * dt);
        if (p.x < -40) p.x = W + 30; else if (p.x > W + 40) p.x = -30;

        const sy = screenY(p);
        if (fine) {
          const dx = p.x - ptr.x, dy = sy - ptr.y, d2 = dx * dx + dy * dy;
          if (d2 < 150 * 150 && d2 > 1) {
            const d = Math.sqrt(d2), f = (1 - d / 150) * 520;
            p.ex += (dx / d) * f * dt * 3; p.ey += (dy / d) * f * dt * 3;
            p.va += (dx > 0 ? 1 : -1) * dt * 6;
          }
        }
        ctx.save();
        ctx.translate(p.x, sy);
        ctx.rotate(p.a + Math.sin(t * .9 + p.ph) * .35);
        ctx.scale(.4 + .6 * Math.abs(Math.cos(p.fl)), 1);
        ctx.scale(p.s, p.s);
        ctx.globalAlpha = p.al * p.fade;
        ctx.fillStyle = p.col;
        ctx.fill(LEAF);
        ctx.restore();
      }

      for (let i = frags.length - 1; i >= 0; i--) {
        const f = frags[i];
        f.life -= dt / f.dur;
        if (f.life <= 0) { frags.splice(i, 1); continue; }
        f.vx *= Math.exp(-1.8 * dt); f.vy = f.vy * Math.exp(-1.8 * dt) + 70 * dt;
        f.x += f.vx * dt; f.y += f.vy * dt; f.a += f.va * dt; f.fl += 4 * dt;
        ctx.save();
        ctx.translate(f.x, f.y); ctx.rotate(f.a);
        ctx.scale(.35 + .65 * Math.abs(Math.cos(f.fl)), 1); ctx.scale(f.s, f.s);
        ctx.globalAlpha = Math.min(1, f.life * 1.6) * .9;
        ctx.fillStyle = f.col; ctx.fill(LEAF);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (running) requestAnimationFrame(step);
    }

    function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); } }

    resize();
    addEventListener('resize', resize);
    addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; }, { passive: true });
    addEventListener('pointerleave', () => { ptr.x = ptr.y = -999; });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) running = false; else wake();
    });
    wake();
    return { burst, click, wake };
  })();

  /* ------------------------------------------------------------
     2. SHATTER — il disegno si spezza in schegge e si ricompone
  ------------------------------------------------------------ */
  class Shatter {
    static all = [];
    static loop = null;
    static active = new Set();

    constructor(el) {
      this.el = el;
      this.cv = $('canvas', el);
      this.useGL = lite || /[?&]gl=1/.test(location.search);
      this.gl = null; this.ctx = null;
      if (this.useGL) this.glSetup();
      if (!this.gl) this.ctx = this.cv.getContext('2d');
      this.mode = el.dataset.mode || 'alpha';
      const narrow = innerWidth < 700;
      this.cols = Math.round((+el.dataset.cols || 12) * (narrow ? .75 : 1));
      this.rows = Math.round((+el.dataset.rows || 16) * (narrow ? .75 : 1));
      this.pad = .55;
      this.shards = [];
      this.settled = true;
      this.hold = 0;
      this.alpha = 0;
      this.fadeIn = false;
      this.visible = false;
      this.ready = false;
      this.introView = el.hasAttribute('data-intro-view');
      this.introNow = el.hasAttribute('data-intro');
      Shatter.all.push(this);

      const load = () => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => this.setup(img);
        img.src = el.dataset.src;
      };
      const near = new IntersectionObserver(([en]) => { if (en.isIntersecting) { near.disconnect(); load(); } }, { rootMargin: '900px 0px' });
      near.observe(el);

      new IntersectionObserver(([en]) => {
        this.visible = en.isIntersecting;
        if (this.visible && this.ready && this.introView && !this.introDone) this.intro();
        if (this.visible && !this.settled) Shatter.wake(this);
      }, { threshold: .2 }).observe(el);
      new ResizeObserver(() => this.layout()).observe(el);
    }

    setup(img) {
      const S = this.S = +this.el.dataset.scale || 1;
      const w = Math.round(img.naturalWidth * S), h = Math.round(img.naturalHeight * S);
      this.sw = w; this.sh = h;
      const src = document.createElement('canvas');
      src.width = w; src.height = h;
      const sc = src.getContext('2d', { willReadFrequently: true });
      sc.imageSmoothingEnabled = true; sc.imageSmoothingQuality = 'high';
      sc.drawImage(img, 0, 0, w, h);
      const data = sc.getImageData(0, 0, w, h);
      const px = data.data;
      this.alphaMap = new Uint8Array(w * h);

      if (this.mode === 'lineart') {
        /* carta bianca -> trasparente: restano solo il tratto e i petali,
           così il disegno galleggia sullo sfondo lilla come una sagoma */
        for (let i = 0; i < px.length; i += 4) {
          const m = Math.min(px[i], px[i + 1], px[i + 2]);
          let a = (255 - m) / 255;
          if (a < .02) { px[i + 3] = 0; continue; }
          const inv = 1 / a;
          px[i] = clamp(px[i] * inv - (255 * (1 - a)) * inv, 0, 255);
          px[i + 1] = clamp(px[i + 1] * inv - (255 * (1 - a)) * inv, 0, 255);
          px[i + 2] = clamp(px[i + 2] * inv - (255 * (1 - a)) * inv, 0, 255);
          const x = ((i >> 2) % w) / w, y = Math.floor((i >> 2) / w) / h;
          const e = Math.min(x / .07, (1 - x) / .035, y / .06, (1 - y) / .06, 1);
          const edge = e * e * (3 - 2 * e);
          px[i + 3] = clamp(Math.pow(a, S > 1 ? .62 : .72) * 255 * (S > 1 ? 1.5 : 1.35) * edge, 0, 255);
        }
        sc.putImageData(data, 0, 0);
      }
      if (this.mode === 'knockout') {
        /* il bianco di fondo diventa trasparente, i biglietti restano sagome pulite */
        for (let i = 0; i < px.length; i += 4) {
          const m = Math.min(px[i], px[i + 1], px[i + 2]);
          if (m > 232) px[i + 3] = px[i + 3] * clamp((249 - m) / 17, 0, 1);
        }
        sc.putImageData(data, 0, 0);
      }
      for (let i = 0, j = 3; i < this.alphaMap.length; i++, j += 4) this.alphaMap[i] = px[j];
      this.src = src; this.srcLight = src;
      if (this.gl) this.glTexture();
      this.buildShards();
      this.ready = true;
      this.layout();
      this.applyTheme();
      if (this.introNow) this.intro();
      else if (this.introView) { this.alpha = 0; this.draw(); if (this.visible) this.intro(); }
      else { this.alpha = 1; this.draw(); }
    }

    /* ---- rendering WebGL: tutte le schegge in un'unica chiamata alla GPU (molto più fluido su telefono) ---- */
    glSetup() {
      const gl = this.cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
      if (!gl) return;
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;attribute vec2 uv;attribute float a;varying vec2 vuv;varying float va;void main(){gl_Position=vec4(p,0.,1.);vuv=uv;va=a;}'));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 vuv;varying float va;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,vuv)*va;}'));
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
      gl.useProgram(pr);
      this.gl = gl; this.glp = pr;
      this.glbuf = gl.createBuffer();
      this.glloc = { p: gl.getAttribLocation(pr, 'p'), uv: gl.getAttribLocation(pr, 'uv'), a: gl.getAttribLocation(pr, 'a') };
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.cv.addEventListener('webglcontextlost', e => e.preventDefault());
      this.cv.addEventListener('webglcontextrestored', () => { this.gl = null; this.glSetup(); if (this.gl && this.src) { this.glTexture(); this.layout(); } });
    }

    glTexture() {
      const gl = this.gl;
      if (this.gltex) gl.deleteTexture(this.gltex);
      this.gltex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.gltex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.src);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }

    drawGL() {
      const gl = this.gl;
      if (!gl || !this.cssW || gl.isContextLost()) return;
      const cv = this.cv, cw = this.cssW + this.padX * 2, ch = this.cssH + this.padY * 2, k = this.k;
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const X = x => (this.padX + x * k) / cw * 2 - 1, Y = y => 1 - (this.padY + y * k) / ch * 2;
      const sw = this.sw, sh = this.sh;
      let n;
      if (this.settled) {
        const q = [[0, 0], [sw, 0], [sw, sh], [0, 0], [sw, sh], [0, sh]];
        n = 6; if (!this.fbuf || this.fbuf.length < n * 5) this.fbuf = new Float32Array(n * 5);
        q.forEach((v, i) => { const o = i * 5; this.fbuf[o] = X(v[0]); this.fbuf[o + 1] = Y(v[1]); this.fbuf[o + 2] = v[0] / sw; this.fbuf[o + 3] = v[1] / sh; this.fbuf[o + 4] = this.alpha; });
      } else {
        const size = Math.max(sw, sh), S = this.shards;
        n = S.length * 3; if (!this.fbuf || this.fbuf.length < n * 5) this.fbuf = new Float32Array(n * 5);
        const f = this.fbuf; let o = 0;
        for (const s of S) {
          const far = Math.hypot(s.ox, s.oy) / size, al = this.alpha * clamp(1 - far * .9, .3, 1), cs = Math.cos(s.r), sn = Math.sin(s.r);
          for (let v = 0; v < 3; v++) {
            const rx = s.rel[v][0], ry = s.rel[v][1];
            const px = s.cx + s.ox + rx * cs - ry * sn, py = s.cy + s.oy + rx * sn + ry * cs;
            f[o++] = X(px); f[o++] = Y(py); f[o++] = (s.cx + rx) / sw; f[o++] = (s.cy + ry) / sh; f[o++] = al;
          }
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.glbuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.fbuf.subarray(0, n * 5), gl.DYNAMIC_DRAW);
      const L = this.glloc, st = 20;
      gl.enableVertexAttribArray(L.p); gl.vertexAttribPointer(L.p, 2, gl.FLOAT, false, st, 0);
      gl.enableVertexAttribArray(L.uv); gl.vertexAttribPointer(L.uv, 2, gl.FLOAT, false, st, 8);
      gl.enableVertexAttribArray(L.a); gl.vertexAttribPointer(L.a, 1, gl.FLOAT, false, st, 16);
      gl.drawArrays(gl.TRIANGLES, 0, n);
    }

    /* tema scuro: colori originali, ma tratto più opaco */
    applyTheme() {
      if (!this.ready || this.mode !== 'lineart') return;
      const dark = document.documentElement.dataset.theme === 'dark';
      if (dark && !this.srcDark) {
        const c = document.createElement('canvas'); c.width = this.srcLight.width; c.height = this.srcLight.height;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(this.srcLight, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height), q = d.data;
        for (let i = 0; i < q.length; i += 4) {
          if (q[i + 3] < 3) continue;
          q[i + 3] = 255 * Math.pow(q[i + 3] / 255, .6);   /* stessi colori, tratto più opaco: i dettagli non si perdono sul fondo scuro */
        }
        x.putImageData(d, 0, 0);
        this.srcDark = c;
      }
      const target = dark ? this.srcDark : this.srcLight;
      if (target === this.src) return;
      this.src = target;
      if (this.gl) this.glTexture();
      this.draw();
    }

    buildShards() {
      const { sw: w, sh: h, cols, rows } = this;
      const cw = w / cols, ch = h / rows;
      const pts = [];
      for (let j = 0; j <= rows; j++) {
        pts[j] = [];
        for (let i = 0; i <= cols; i++) {
          let x = i * cw, y = j * ch;
          if (i > 0 && i < cols) x += rand(-.3, .3) * cw;
          if (j > 0 && j < rows) y += rand(-.3, .3) * ch;
          pts[j][i] = [x, y];
        }
      }
      const tris = [];
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const a = pts[j][i], b = pts[j][i + 1], c = pts[j + 1][i + 1], d = pts[j + 1][i];
          if (Math.random() < .5) { tris.push([a, b, c]); tris.push([a, c, d]); }
          else { tris.push([a, b, d]); tris.push([b, c, d]); }
        }
      }
      this.shards = [];
      for (const t of tris) {
        if (!this.hasInk(t)) continue;
        const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3;
        const xs = t.map(p => p[0]), ys = t.map(p => p[1]);
        const bx = clamp(Math.floor(Math.min(...xs)) - 1, 0, w - 1), by = clamp(Math.floor(Math.min(...ys)) - 1, 0, h - 1);
        const bx2 = clamp(Math.ceil(Math.max(...xs)) + 1, 1, w), by2 = clamp(Math.ceil(Math.max(...ys)) + 1, 1, h);
        this.shards.push({
          cx, cy, rel: t.map(p => [p[0] - cx, p[1] - cy]),
          bx, by, bw: bx2 - bx, bh: by2 - by,
          ox: 0, oy: 0, vx: 0, vy: 0, r: 0, vr: 0
        });
      }
    }

    hasInk(t) {
      const { sw: w, sh: h } = this;
      const minx = Math.max(0, Math.floor(Math.min(t[0][0], t[1][0], t[2][0])));
      const maxx = Math.min(w - 1, Math.ceil(Math.max(t[0][0], t[1][0], t[2][0])));
      const miny = Math.max(0, Math.floor(Math.min(t[0][1], t[1][1], t[2][1])));
      const maxy = Math.min(h - 1, Math.ceil(Math.max(t[0][1], t[1][1], t[2][1])));
      const sx = Math.max(1, (maxx - minx) >> 3), sy = Math.max(1, (maxy - miny) >> 3);
      for (let y = miny; y <= maxy; y += sy)
        for (let x = minx; x <= maxx; x += sx)
          if (this.alphaMap[y * w + x] > 10) return true;
      return false;
    }

    layout() {
      if (!this.ready) return;
      const r = this.el.getBoundingClientRect();
      this.cssW = this.el.clientWidth; this.cssH = this.el.clientHeight;
      if (!this.cssW) return;
      this.dpr = Math.min(this.gl ? 1.6 : lite ? 1.25 : 2, window.devicePixelRatio || 1);
      this.padX = this.cssW * this.pad; this.padY = this.cssH * this.pad;
      const cw = this.cssW + this.padX * 2, ch = this.cssH + this.padY * 2;
      const s = this.cv.style;
      s.left = -this.padX + 'px'; s.top = -this.padY + 'px'; s.width = cw + 'px'; s.height = ch + 'px';
      this.cv.width = Math.round(cw * this.dpr); this.cv.height = Math.round(ch * this.dpr);
      this.k = this.cssW / this.sw;
      this.draw();
    }

    /* ---- disegno ---- */
    draw() {
      if (!this.ready || !this.cssW) return;
      if (this.gl) return this.drawGL();
      const c = this.ctx;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, this.cv.width, this.cv.height);
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.translate(this.padX, this.padY);
      c.scale(this.k, this.k);
      c.imageSmoothingQuality = 'high';
      if (this.settled) {
        c.globalAlpha = this.alpha;
        c.drawImage(this.src, 0, 0);
        c.globalAlpha = 1;
        return;
      }
      const size = Math.max(this.sw, this.sh);
      for (const s of this.shards) {
        const far = Math.hypot(s.ox, s.oy) / size;
        c.save();
        c.translate(s.cx + s.ox, s.cy + s.oy);
        c.rotate(s.r);
        c.beginPath();
        c.moveTo(s.rel[0][0], s.rel[0][1]); c.lineTo(s.rel[1][0], s.rel[1][1]); c.lineTo(s.rel[2][0], s.rel[2][1]);
        c.closePath(); c.clip();
        c.globalAlpha = this.alpha * clamp(1 - far * .9, .3, 1);
        c.drawImage(this.src, s.bx, s.by, s.bw, s.bh, s.bx - s.cx, s.by - s.cy, s.bw, s.bh);
        c.restore();
      }
    }

    /* ---- fisica ---- */
    update(dt) {
      let moving = false;
      this.hold = Math.max(0, this.hold - dt);
      const k = this.hold > 0 ? 2.1 : 13, c = this.hold > 0 ? 1.4 : 3.5, kr = this.hold > 0 ? 2 : 15, cr = this.hold > 0 ? 1.2 : 3.6;
      for (const s of this.shards) {
        s.vx += (-k * s.ox - c * s.vx) * dt; s.vy += (-k * s.oy - c * s.vy) * dt; s.vr += (-kr * s.r - cr * s.vr) * dt;
        s.ox += s.vx * dt; s.oy += s.vy * dt; s.r += s.vr * dt;
        if (Math.abs(s.ox) + Math.abs(s.oy) + Math.abs(s.vx) * .05 + Math.abs(s.vy) * .05 + Math.abs(s.r) * 40 + Math.abs(s.vr) * 4 > .35 * this.S) moving = true;
        else { s.ox = s.oy = s.vx = s.vy = s.r = s.vr = 0; }
      }
      if (this.fadeIn) { this.alpha = Math.min(1, this.alpha + dt * 1.6); if (this.alpha >= 1) this.fadeIn = false; else moving = true; }
      if (!moving && this.hold <= 0) { this.settled = true; this.alpha = 1; if (this.introNow && this.introDone && !this.coverDone) { this.coverDone = true; dispatchEvent(new Event('coverdone')); } }
    }

    toLocal(cx, cy) {
      const r = this.el.getBoundingClientRect();
      return { x: (cx - r.left) / this.k, y: (cy - r.top) / this.k, inside: cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom, r };
    }

    /* il puntatore sfiora: le schegge vicine si scostano appena */
    onMove(e) {
      if (!this.ready || !this.visible || reduce) return;
      const p = this.toLocal(e.clientX, e.clientY);
      const R = Math.max(this.sw, this.sh) * .13;
      const near = p.x > -R && p.x < this.sw + R && p.y > -R && p.y < this.sh + R;
      if (!near) return;
      let touched = false;
      for (const s of this.shards) {
        const dx = s.cx - p.x, dy = s.cy - p.y, d2 = dx * dx + dy * dy;
        if (d2 > R * R) continue;
        const d = Math.sqrt(d2) || 1, f = (1 - d / R) ** 2;
        s.vx += (dx / d) * 95 * this.S * f; s.vy += (dy / d) * 95 * this.S * f; s.vr += (dx > 0 ? 1 : -1) * f * .5;
        touched = true;
      }
      if (touched) this.start();
    }

    /* tocco/click: esplosione */
    explode(cx, cy) {
      if (!this.ready) return;
      const p = this.toLocal(cx, cy);
      const size = Math.max(this.sw, this.sh), maxD = Math.hypot(this.sw, this.sh);
      const power = reduce ? .35 : 1;
      for (const s of this.shards) {
        let dx = s.cx - p.x, dy = s.cy - p.y, d = Math.hypot(dx, dy);
        if (d < 1) { dx = rand(-1, 1); dy = rand(-1, 1); d = Math.hypot(dx, dy) || 1; }
        const fall = 1.25 - .75 * (d / maxD);
        const mag = size * rand(.3, .72) * fall * power;
        s.vx += (dx / d) * mag + rand(-40, 40) * this.S; s.vy += (dy / d) * mag + rand(-40, 40) * this.S - size * .08;
        s.vr += rand(-6, 6) * power;
      }
      this.hold = .42;
      this.start();
      Petals.burst(cx, cy, 9, 1);
    }

    intro() {
      if (!this.ready) return;
      this.introDone = true;
      const size = Math.max(this.sw, this.sh);
      for (const s of this.shards) {
        const ang = rand(0, Math.PI * 2), d = size * rand(.35, 1.15);
        s.ox = Math.cos(ang) * d; s.oy = Math.sin(ang) * d * .9 + size * .15; s.r = rand(-2.6, 2.6);
        s.vx = s.vy = s.vr = 0;
      }
      this.alpha = 0; this.fadeIn = true; this.hold = .05;
      this.start();
    }

    start() { this.settled = false; Shatter.wake(this); }

    contains(cx, cy) { const r = this.el.getBoundingClientRect(); return cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom; }

    /* ---- loop condiviso ---- */
    static wake(inst) {
      Shatter.active.add(inst);
      if (Shatter.loop) return;
      let last = performance.now();
      const tick = now => {
        const dt = Math.min(.04, (now - last) / 1000); last = now;
        for (const s of Shatter.active) {
          if (!s.visible) { if (s.settled) Shatter.active.delete(s); continue; }
          s.update(dt); s.draw();
          if (s.settled) { s.draw(); Shatter.active.delete(s); }
        }
        if (Shatter.active.size && !document.hidden) Shatter.loop = requestAnimationFrame(tick);
        else Shatter.loop = null;
      };
      Shatter.loop = requestAnimationFrame(tick);
    }
  }

  $$('.shatter').forEach(el => new Shatter(el));
  new MutationObserver(() => Shatter.all.forEach(s => s.applyTheme())).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  addEventListener('pointermove', e => { for (const s of Shatter.all) s.onMove(e); }, { passive: true });
  /* telefono: trascinare il dito su un disegno lo scompone come il puntatore del mouse e NON conta come tocco (niente esplosione al rilascio) */
  let down = null, dragged = false;
  addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; dragged = false; }, { passive: true, capture: true });
  addEventListener('pointermove', e => { if (down && !dragged && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) dragged = true; }, { passive: true, capture: true });
  addEventListener('click', e => {
    if (!dragged) return;
    dragged = false;
    if (e.target.closest && e.target.closest('.shatter')) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) for (const s of Shatter.all) if (!s.settled) Shatter.wake(s);
  });

  /* click globale: petali, petali decorativi e disegni */
  addEventListener('click', e => {
    if (!lb.hidden) return;
    const leaf = e.target.closest && e.target.closest('.leaf-deco');
    if (leaf) {
      const r = leaf.getBoundingClientRect();
      Petals.burst(r.left, r.top, 9, 1.1, getComputedStyle(leaf).getPropertyValue('--lc').trim() || undefined);
      leaf.classList.add('gone');
      setTimeout(() => leaf.classList.remove('gone'), 2600);
      return;
    }
    if (Petals.click(e.clientX, e.clientY)) return;
    for (const s of Shatter.all) if (s.visible && s.contains(e.clientX, e.clientY)) { s.explode(e.clientX, e.clientY); return; }
    if (!e.target.closest('a, button, .lightbox')) Petals.burst(e.clientX, e.clientY, 5, .7);
  });

  /* petali colorati statici, incollati al foglio della tavola */
  (function () {
    const mul = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const COLS = ['#3f2a7a', '#5b3f9c', '#7b5cc4', '#9b7ed2', '#b9a4e0', '#e064c6', '#f0a0dc'];
    function cluster(rnd, n, size) {
      let g = '';
      for (let i = 0; i < n; i++) {
        const t = Math.pow(rnd(), 1.6), ang = Math.PI * (1 + rnd() * .5), dist = t * 270;
        const x = 300 + Math.cos(ang) * dist * (1 + rnd() * .15), y = 300 + Math.sin(ang) * dist * (.9 + rnd() * .3);
        const s = 6 + (1 - t) * size * (.5 + rnd() * .7);
        g += `<use href="#leaf" x="${-s}" y="${-s * 1.2}" width="${s * 2}" height="${s * 2.4}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(rnd() * 360) | 0})" fill="${COLS[(rnd() * COLS.length) | 0]}" opacity="${(.6 + rnd() * .38).toFixed(2)}"/>`;
      }
      return `<svg viewBox="0 0 300 300">${g}</svg>`;
    }
    $$('.panel').forEach((p, i) => {
      const rnd = mul(31 + i * 613), flip = i % 2 === 1;
      const d = document.createElement('div');
      d.className = 'petal-sheet' + (flip ? ' flip' : '');
      d.setAttribute('aria-hidden', 'true');
      d.innerHTML = `<div class="pc pc-a">${cluster(rnd, 26, 26)}</div><div class="pc pc-b">${cluster(rnd, 9, 16)}</div>`;
      p.prepend(d);
    });
  })();

  /* il foglio: bordo leggermente irregolare (tagliato a mano), angolo piegato, lieve inclinazione */
  (function () {
    const mul = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    $$('.panel').forEach((p, i) => {
      const flip = i % 2 === 1, seed = 97 + i * 211;
      const paper = document.createElement('div');
      paper.className = 'paper' + (flip ? ' fr' : '');
      paper.setAttribute('aria-hidden', 'true');
      paper.style.setProperty('--tilt', ([-.28, .22, -.18, .3, -.24, .2][i % 6]) + 'deg');
      paper.innerHTML = '<div class="drop"></div><div class="sheet"></div><div class="crease"></div><div class="fold"></div>';
      p.prepend(paper);
      const sheet = paper.querySelector('.sheet');
      function shape() {
        const w = p.offsetWidth, h = p.offsetHeight, f = clamp(Math.round(w * .045), 26, 46), rnd = mul(seed), j = 1.4, step = 9;
        paper.style.setProperty('--f', f + 'px');
        const pts = [];
        const edge = (x0, y0, x1, y1, nx, ny) => {
          const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(len / step));
          for (let k = 0; k < n; k++) { const t = k / n, o = rnd() * j; pts.push([x0 + (x1 - x0) * t + nx * o, y0 + (y1 - y0) * t + ny * o]); }
        };
        if (!flip) {
          edge(0, 0, w, 0, 0, 1); edge(w, 0, w, h, -1, 0); edge(w, h, f, h, 0, -1);
          pts.push([f, h]); pts.push([0, h - f]);
          edge(0, h - f, 0, 0, 1, 0);
        } else {
          edge(0, 0, w, 0, 0, 1); edge(w, 0, w, h - f, -1, 0);
          pts.push([w, h - f]); pts.push([w - f, h]);
          edge(w - f, h, 0, h, 0, -1); edge(0, h, 0, 0, 1, 0);
        }
        if (lite) {                                       // pochi punti: niente bordo irregolare
          pts.length = 0;
          const base = !flip ? [[0, 0], [w, 0], [w, h], [f, h], [0, h - f]] : [[0, 0], [w, 0], [w, h - f], [w - f, h], [0, h]];
          for (let i = 0; i < base.length; i++) {          // lati suddivisi: servono punti da spostare per il bordo strappato
            const p0 = base[i], p1 = base[(i + 1) % base.length], n = Math.max(1, Math.round(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / 34));
            for (let k = 0; k < n; k++) pts.push([p0[0] + (p1[0] - p0[0]) * k / n, p0[1] + (p1[1] - p0[1]) * k / n]);
          }
        }
        const poly = arr => 'polygon(' + arr.map(q => q[0].toFixed(1) + 'px ' + q[1].toFixed(1) + 'px').join(',') + ')';
        let crum = null;
        {                                                 // foglio accartocciato: bordo che rientra a lobi irregolari
          const cx = w / 2, cy = h / 2, r2 = mul(seed + 7), amp = Math.min(w, h) * (lite ? .035 : .02), ph = r2() * 6.28, fq = .07 + r2() * .06;
          crum = pts.map((q, n) => {
            const k = (lite ? .07 : .05) + (lite ? .11 : .085) * Math.abs(Math.sin(n * fq * (lite ? 1.9 : 1) + ph)) + .03 * Math.abs(Math.sin(n * fq * 2.7 + ph * 1.7));
            return [cx + (q[0] - cx) * (1 - k) + (r2() - .5) * amp * (lite ? 1.7 : .6), cy + (q[1] - cy) * (1 - k * 1.2) + (r2() - .5) * amp * (lite ? 1.7 : .6)];
          });
        }
        paper._geo = { flat: pts, crum };
        paper._flatPoly = poly(pts);
        paper.style.setProperty('--clip', paper._flatPoly);
        p._shaped = true;
        if (p._refresh) p._refresh();
      }
      shape();
      new ResizeObserver(shape).observe(p);
    });
  })();

  /* carta stropicciata: mappa di rilievo con centinaia di pieghe sovrapposte (onde triangolari periodiche a tre scale),
     illuminata da una luce radente. Dà facce di luce/ombra irregolari e rughe fini; si ripete senza giunture. Cotta una volta, a riposo. */
  (function () {
    const bake = () => {
      const dk = document.documentElement.dataset.theme === 'dark';   // tema scuro: facce grigio antracite, non lilla
      const S = lite ? 420 : 560;
      const cv = document.createElement('canvas'); cv.width = cv.height = S;
      const g = cv.getContext('2d');
      let seed = 4242; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const LX = -.62, LY = -.55, LZ = .56;                       // luce radente, dall'alto a sinistra
      /* maglia periodica di vertici con altezza casuale: ogni triangolo e' una faccetta piana, la sua luce dipende
         dalla normale, quindi facce vicine hanno chiari/scuri coerenti e le pieghe sono creste nette */
      const mesh = (G, amp, aMax, lineA) => {
        const c = S / G, V = [];
        for (let j = 0; j < G; j++) for (let i = 0; i < G; i++)
          V.push([(i + .5 + (rnd() - .5) * .95) * c, (j + .5 + (rnd() - .5) * .95) * c, (rnd() - .5) * amp * c]);
        const v = (i, j) => V[((j % G) + G) % G * G + ((i % G) + G) % G];
        const draw = (p0, p1, p2) => {
          const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], wx = p2[0] - p0[0], wy = p2[1] - p0[1], wz = p2[2] - p0[2];
          let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const m = Math.hypot(nx, ny, nz) || 1, l = (nx * LX + ny * LY + nz * LZ) / m - .5;   // >0 chiaro, <0 scuro
          const al = Math.min(aMax, Math.abs(l) * aMax * 2.4);
          g.fillStyle = dk ? (l > 0 ? 'rgba(168,175,186,' + (al * .6).toFixed(3) + ')' : 'rgba(6,7,9,' + (al * 1.05).toFixed(3) + ')') : (l > 0 ? 'rgba(255,255,255,' + al.toFixed(3) + ')' : 'rgba(72,52,130,' + (al * .78).toFixed(3) + ')');
          g.strokeStyle = dk ? 'rgba(6,7,9,' + (lineA * 1.1).toFixed(3) + ')' : 'rgba(72,52,130,' + (lineA * .8).toFixed(3) + ')'; g.lineWidth = 1;
          for (let oy = -S; oy <= S; oy += S) for (let ox = -S; ox <= S; ox += S) {
            const xs = [p0[0] + ox, p1[0] + ox, p2[0] + ox], ys = [p0[1] + oy, p1[1] + oy, p2[1] + oy];
            if (Math.max(...xs) < -2 || Math.min(...xs) > S + 2 || Math.max(...ys) < -2 || Math.min(...ys) > S + 2) continue;
            g.beginPath(); g.moveTo(xs[0], ys[0]); g.lineTo(xs[1], ys[1]); g.lineTo(xs[2], ys[2]); g.closePath(); g.fill(); g.stroke();
          }
        };
        for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
          const a0 = v(i, j), a1 = v(i + 1, j), a2 = v(i, j + 1), a3 = v(i + 1, j + 1);
          const A = [a0, a1, a2, a3].map((p, k) => [p[0] + (k & 1 ? (i + 1 >= G ? S : 0) : 0) - 0, p[1] + (k & 2 ? (j + 1 >= G ? S : 0) : 0), p[2]]);
          // coordinate non avvolte: sposta di una tessera i vertici oltre il bordo
          const fix = (p, di, dj) => [p[0] + (i + di >= G ? S : 0), p[1] + (j + dj >= G ? S : 0), p[2]];
          const P0 = fix(a0, 0, 0), P1 = fix(a1, 1, 0), P2 = fix(a2, 0, 1), P3 = fix(a3, 1, 1);
          if (rnd() < .5) { draw(P0, P1, P2); draw(P1, P3, P2); } else { draw(P0, P1, P3); draw(P0, P3, P2); }
        }
      };
      mesh(lite ? 9 : 11, 2.6, .4, .26);                          // grandi pieghe
      mesh(lite ? 20 : 25, 2.2, .22, .15);                        // pieghe medie
      mesh(lite ? 40 : 52, 1.8, .12, .07);                       // rughe fini
      cv.toBlob(b => { if (b) document.documentElement.style.setProperty('--tex-crease', 'url(' + URL.createObjectURL(b) + ')'); });
    };
    (window.requestIdleCallback || (f => setTimeout(f, 400)))(bake, { timeout: 1500 });
    new MutationObserver(() => setTimeout(bake, 60)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  })();

  /* disegni in bianco e nero: ingrandimento a passi + curva dei livelli, per bordi netti invece di sfocati */
  (function () {
    function enhance(img) {
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || img.dataset.bwDone) return;
      img.dataset.bwDone = 1;
      const target = Math.min(4, Math.max(2, Math.round(1000 / Math.max(w, h))));
      let src = img, cw = w, ch = h;
      let cv = document.createElement('canvas'), cx;
      while (cw < w * target) {                       // passi da 2x (o meno): interpolazione più morbida
        const nw = Math.min(w * target, cw * 2), nh = Math.round(ch * nw / cw);
        cv = document.createElement('canvas'); cv.width = nw; cv.height = nh;
        cx = cv.getContext('2d'); cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
        cx.drawImage(src, 0, 0, nw, nh);
        src = cv; cw = nw; ch = nh;
      }
      cx = cv.getContext('2d');
      const bl = document.createElement('canvas'); bl.width = cw; bl.height = ch;
      const bx = bl.getContext('2d'); bx.filter = 'blur(' + (target * .9).toFixed(1) + 'px)'; bx.drawImage(cv, 0, 0);
      const d = cx.getImageData(0, 0, cw, ch), px = d.data, bp = bx.getImageData(0, 0, cw, ch).data;
      for (let i = 0; i < px.length; i += 4) {          // maschera di contrasto: i bordi si accentuano, i tratti sottili restano
        const l = px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11, b = bp[i] * .3 + bp[i + 1] * .59 + bp[i + 2] * .11;
        let v = l + 1.5 * (l - b);
        v = (v - 22) * (255 / 205);                      // un po' più di contrasto
        v = v < 0 ? 0 : v > 255 ? 255 : v;
        px[i] = px[i + 1] = px[i + 2] = v;
      }
      cx.putImageData(d, 0, 0);
      cv.toBlob(b => { if (b) img.src = URL.createObjectURL(b); }, 'image/png');
    }
    const go = img => { if (img.complete && img.naturalWidth) enhance(img); else img.addEventListener('load', () => enhance(img), { once: true }); };
    const nearBW = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { nearBW.unobserve(en.target); go(en.target); } }), { rootMargin: '700px 0px' });
    $$('img[data-bw]').forEach(img => nearBW.observe(img));
  })();

  /* "FISSION MAILED": ciclo automatico e lento, lettera per lettera. Si scambiano di posto SOLO le lettere già presenti
     (nessun carattere nuovo); poi tutto torna a posto piano. Se il mouse passa sopra il titolo, si ripristina subito. */
  (function () {
    const h = $('.thanks');
    if (!h) return;
    h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
    const lines = $$('span', h);
    lines.forEach(line => {
      line.setAttribute('aria-hidden', 'true');
      line.innerHTML = line.textContent.trim().split(/\s+/).map(t => `<b class="w">${[...t].map(c => `<i class="ch">${c}</i>`).join('')}</b>`).join(' ');
    });
    const words = $$('.w', h).map(w => ({ chs: $$('.ch', w) }));
    const all = words.flatMap(w => w.chs);
    const letters = all.filter(c => /\p{L}/u.test(c.textContent));
    const stack = [];                                          // scambi fatti: [lettera1, lettera2]
    let gen = 0, timer = 0, inView = false, hovering = false;
    const wait = (ms, fn) => { const g = gen; clearTimeout(timer); timer = setTimeout(() => { if (g === gen) fn(); }, ms); };
    const rnd = (a, b) => a + Math.random() * (b - a);
    const pick = arr => arr[(Math.random() * arr.length) | 0];
    const jolt = c => { c.style.left = rnd(-5, 5).toFixed(1) + 'px'; c.style.top = rnd(-3, 3).toFixed(1) + 'px'; setTimeout(() => { c.style.left = c.style.top = ''; }, 140); };
    const pulse = ms => { h.classList.add('glitch'); clearTimeout(pulse.t); pulse.t = setTimeout(() => h.classList.remove('glitch'), ms); };
    const swap = (a, b) => { const t = a.textContent; a.textContent = b.textContent; b.textContent = t; };
    function doSwap(a, b) { swap(a, b); stack.push([a, b]); jolt(a); jolt(b); }
    function undo() { const [a, b] = stack.pop(); swap(a, b); jolt(a); jolt(b); }

    function cycle() {
      if (!inView || hovering) return;
      wait(rnd(4200, 6800), () => {
        let k = 0, total = 4;
        (function corrupt() {                                  // fase 1: coppie di lettere che si scambiano, una alla volta
          if (k < total) {
            k++;
            let a = pick(letters), b = pick(letters), guard = 0;
            while ((b === a || a.textContent === b.textContent) && guard++ < 20) b = pick(letters);
            doSwap(a, b); pulse(160);
            wait(rnd(300, 520), corrupt);
          } else {                                             // poi lo scambio delle iniziali di due parole vicine
            const i = (Math.random() * (words.length - 1)) | 0;
            pulse(320); doSwap(words[i].chs[0], words[i + 1].chs[0]);
            h.classList.add('flip');
            wait(rnd(2600, 3400), slowRestore);
          }
        })();
      });
    }

    function slowRestore() {                                   // fase 2: si disfano gli scambi, uno alla volta
      (function next() {
        if (stack.length) { undo(); pulse(140); wait(rnd(480, 760), next); }
        else { h.classList.remove('flip'); cycle(); }
      })();
    }

    function fastRestore() {                                   // mouse sopra: via tutto, in fretta
      gen++; clearTimeout(timer);
      (function step() {
        if (!stack.length) { h.classList.remove('flip', 'glitch'); return; }
        undo(); if (stack.length) undo();
        pulse(90); setTimeout(step, 40);
      })();
    }

    if (!reduce) {
      h.addEventListener('pointerenter', () => { hovering = true; fastRestore(); });
      h.addEventListener('pointerleave', () => { hovering = false; if (inView) { gen++; wait(2500, cycle); } });
      if (!fine) h.addEventListener('pointerdown', () => { hovering = true; fastRestore(); setTimeout(() => { hovering = false; if (inView) { gen++; wait(1800, cycle); } }, 1500); });
      new IntersectionObserver(es => es.forEach(en => {
        inView = en.isIntersecting;
        if (inView && !hovering) { gen++; cycle(); }
        else if (!inView) { gen++; clearTimeout(timer); while (stack.length) undo(); h.classList.remove('flip', 'glitch'); }
      }), { threshold: .35 }).observe(h);
    }
  })();

  /* texture della carta: i filtri SVG vengono disegnati UNA volta su canvas e riusati come bitmap (molto più leggeri) */
  (function () {
    if (lite) return;
    const FIB = "<svg xmlns='http://www.w3.org/2000/svg' width='400' height='400'><filter id='f' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.75 .035' numOctaves='2' seed='11' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .32 0 0 0 0 .26 0 0 0 0 .5 0 0 0 9 -5.2'/></filter><rect width='100%' height='100%' filter='url(#f)' opacity='.05'/></svg>";
    const GRN = "<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='p' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.55' numOctaves='4' seed='3' stitchTiles='stitch' result='n'/><feDiffuseLighting in='n' lighting-color='#ffffff' surfaceScale='.9' diffuseConstant='1.16'><feDistantLight azimuth='48' elevation='62'/></feDiffuseLighting></filter><rect width='100%' height='100%' filter='url(#p)'/></svg>";
    function bake(svg, size, name) {
      const img = new Image();
      img.onload = () => {
        const cv = document.createElement('canvas'); cv.width = cv.height = size;
        cv.getContext('2d').drawImage(img, 0, 0, size, size);
        cv.toBlob(b => { if (b) document.documentElement.style.setProperty(name, 'url(' + URL.createObjectURL(b) + ')'); }, 'image/png');
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }
    bake(FIB, 400, '--tex-fib'); bake(GRN, 300, '--tex-grn');
  })();

  /* tavole fuori schermo: le animazioni decorative infinite vengono messe in pausa */
  (function () {
    const io = new IntersectionObserver(es => es.forEach(en => en.target.classList.toggle('vis', en.isIntersecting)), { rootMargin: '120px 0px' });
    $$('.panel').forEach(p => io.observe(p));
  })();

  /* tema chiaro / scuro */
  (function () {
    const root = document.documentElement, btn = $('.theme');
    if (!btn) return;
    const sync = () => {
      const d = root.dataset.theme === 'dark';
      const m = $('meta[name="theme-color"]'); if (m) m.content = d ? '#333333' : '#b9a6d6';
      btn.setAttribute('aria-pressed', d);
      btn.setAttribute('aria-label', d ? 'Passa al tema chiaro' : 'Passa al tema scuro');
    };
    sync();
    btn.addEventListener('click', () => {
      const d = root.dataset.theme !== 'dark';
      if (d) root.dataset.theme = 'dark'; else delete root.dataset.theme;
      try { localStorage.setItem('theme', d ? 'dark' : 'light'); } catch (e) {}
      sync();
    });
  })();

  /* ------------------------------------------------------------
     3. RIVELAZIONI, TILT, NAV, LIGHTBOX
  ------------------------------------------------------------ */
  // proporzioni per i mosaici (nessun ritaglio, nessuna distorsione)
  $$('.mosaic figure').forEach(f => {
    const im = $('img', f);
    if (im && im.getAttribute('width')) {
      f.style.setProperty('--ar', (im.getAttribute('width') / im.getAttribute('height')).toFixed(4));
      f.style.setProperty('--nw', im.getAttribute('width'));
    }
  });

  /* dettagli (stampe, titoli): entrano e escono con la posizione, simmetrici avanti e indietro */
  const ioItem = new IntersectionObserver(entries => {
    for (const en of entries) {
      if (en.isIntersecting) en.target.classList.add('in', 'seen');
      else en.target.classList.remove('in');
    }
    updateSide();
  }, { rootMargin: '0px 0px -2% 0px', threshold: .06 });
  const reveals = $$('[data-reveal]');
  let sideTick = false;
  function updateSide() {
    sideTick = false;
    const mid = innerHeight / 2;
    for (const el of reveals) if (!el.classList.contains('in')) {
      const above = el.getBoundingClientRect().top < mid;
      if (above !== el.classList.contains('up')) el.classList.toggle('up', above);
    }
  }
  addEventListener('scroll', () => { if (!sideTick) { sideTick = true; requestAnimationFrame(updateSide); } }, { passive: true });
  addEventListener('resize', updateSide);
  reveals.forEach(el => ioItem.observe(el));
  updateSide();

  /* ------------------------------------------------------------
     TAVOLE A SCORRIMENTO: l'avanzamento dell'animazione è legato alla posizione sullo schermo,
     non a un tempo fisso. Entrando la tavola è accartocciata e si stira man mano che sale;
     uscendo si accartoccia man mano che se ne va. Un filtro d'inerzia segue la velocità di
     scorrimento: lento = morbido e leggibile, veloce = rapido.
  ------------------------------------------------------------ */
  (function () {
    if (reduce) return;
    const mainEl = $('main');
    const panels = $$('.panel[data-crumple]');
    if (!panels.length) return;
    const S = panels.map(p => {
      const probe = document.createElement('i'); probe.className = 'probe'; probe.setAttribute('aria-hidden', 'true');
      mainEl.appendChild(probe);
      const s = { p, probe, paper: $('.paper', p), ce: 1, cx: 0, te: 1, tx: 0, key: '' };
      p._refresh = () => { s.key = ''; schedule(); };
      return s;
    });
    let docH = 0;
    /* geometria in cache: niente letture di layout (getBoundingClientRect/scrollHeight) a ogni fotogramma di scorrimento */
    const placeProbes = () => {
      for (const s of S) { s.probe.style.top = s.p.offsetTop + 'px'; s.probe.style.height = s.p.offsetHeight + 'px'; }
      const mt = mainEl.getBoundingClientRect().top + scrollY;
      for (const s of S) { s.pt = mt + s.p.offsetTop; s.pb = s.pt + s.p.offsetHeight; }
      docH = document.documentElement.scrollHeight;
    };
    const smooth = lite ? (t => t * t * t * (t * (6 * t - 15) + 10)) : (t => t * t * (3 - 2 * t));   // telefono: partenza e arrivo a velocita' e accelerazione zero, nessuno scatto quando il foglio si apre o si chiude
    const poly = (g, c) => {
      const f = g.flat, k = g.crum;
      let o = 'polygon(';
      for (let i = 0; i < f.length; i++) {
        o += (i ? ',' : '') + (f[i][0] + (k[i][0] - f[i][0]) * c).toFixed(1) + 'px ' + (f[i][1] + (k[i][1] - f[i][1]) * c).toFixed(1) + 'px';
      }
      return o + ')';
    };
    function targets() {
      const vh = innerHeight, sy = scrollY, maxScroll = Math.max(0, docH - vh);
      for (const s of S) {
        const r = { top: s.pt - sy, bottom: s.pb - sy };
        // le fasce si adattano a quanto la pagina può scorrere: a fine pagina l'ultima tavola deve poter arrivare distesa
        const restTop = s.pt - maxScroll, restBottom = s.pb - maxScroll;
        const endTop = Math.max(vh * (lite ? .09 : .39), restTop + 6);
        const spanE = Math.max(vh * .2, vh * .97 - endTop);
        const spanX = Math.max(vh * .1, Math.min(vh * (lite ? .86 : .66), restBottom - vh * .02 - 8));
        const e = clamp((vh * .97 - r.top) / spanE, 0, 1);
        const x = clamp((r.bottom - vh * .02) / spanX, 0, 1);
        s.te = 1 - smooth(e); s.tx = 1 - smooth(x);
      }
    }
    function apply(s) {
      const c = Math.max(s.ce, s.cx), key = s.ce.toFixed(3) + '|' + s.cx.toFixed(3);
      if (key === s.key) return; s.key = key;
      const p = s.p;
      if (c <= .001) {
        p.style.transform = ''; p.style.willChange = ''; p.style.removeProperty('--c'); p.style.opacity = ''; p.style.visibility = ''; s.cv = s.cq = null;
        if (s.paper._flatPoly) s.paper.style.setProperty('--clip', s.paper._flatPoly);
        return;
      }
      if (c < .6) p.classList.add('seen');
      const sc = 1 - c * (lite ? .17 : .15), scy = 1 - c * (lite ? .08 : .09);
      const ty = s.ce * (lite ? 46 : 60) - s.cx * (lite ? 32 : 44);
      const rx = s.ce * (lite ? 14 : 10) - s.cx * (lite ? 12 : 9), rz = (s.cx - s.ce) * (lite ? 1.6 : 1.1);
      const oy = s.ce + s.cx > 0 ? s.cx / (s.ce + s.cx) * 100 : 0;
      p.style.transformOrigin = '50% ' + oy.toFixed(1) + '%';
      p.style.transform = 'perspective(' + (lite ? 900 : 1500) + 'px) translate3d(0,' + ty.toFixed(1) + 'px,0) rotateX(' + rx.toFixed(2) + 'deg) ' + (lite ? 'skewX(' + ((s.ce - s.cx) * -2.2).toFixed(2) + 'deg) ' : '') + 'scale(' + sc.toFixed(4) + ',' + scy.toFixed(4) + ') rotate(' + rz.toFixed(3) + 'deg)';
      p.style.willChange = 'transform';
      if (lite) {                                        // telefono: le tavole piu' lontane (molto accartocciate) sfumano e spariscono, niente fogli sgualciti in fondo/in cima allo schermo
        const t = clamp((c - .55) / .32, 0, 1), op = 1 - t * t * (3 - 2 * t);
        p.style.opacity = op < .995 ? op.toFixed(3) : '';
        p.style.visibility = op < .01 ? 'hidden' : '';
      }
      const cv = Math.min(c, .66);                         // oltre .66 testo, ombre e piega fine non cambiano piu': niente ricalcoli di stile
      if (s.cv !== cv.toFixed(3)) { s.cv = cv.toFixed(3); p.style.setProperty('--c', s.cv); }
      const g = s.paper._geo;
      if (g && g.crum) {                                 // bordo strappato: su telefono si ridisegna a gradini di .015 (meno ripitture, stesso aspetto)
        const q = lite ? Math.round(c / .01) * .01 : c;
        if (s.cq !== q) { s.cq = q; s.paper.style.setProperty('--clip', poly(g, q)); }
      }
    }
    let raf = 0, lastT = 0;
    function frame(now) {
      raf = 0;
      const dt = Math.min(.05, (now - lastT) / 1000) || .016; lastT = now;
      targets();
      const k = 1 - Math.exp(-dt * (lite ? 22 : 15));                  // inerzia: segue la velocità di scorrimento
      let busy = false;
      for (const s of S) {
        s.ce += (s.te - s.ce) * k; s.cx += (s.tx - s.cx) * k;
        if (Math.abs(s.te - s.ce) < .002) s.ce = s.te;
        if (Math.abs(s.tx - s.cx) < .002) s.cx = s.tx;
        if (s.ce !== s.te || s.cx !== s.tx) busy = true;
        apply(s);
      }
      if (busy) raf = requestAnimationFrame(frame);
    }
    function schedule() { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(frame); } }
    placeProbes(); targets();
    for (const s of S) { s.ce = s.te; s.cx = s.tx; apply(s); }
    new ResizeObserver(() => { placeProbes(); schedule(); }).observe(mainEl);
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', () => { placeProbes(); schedule(); });
    addEventListener('load', () => { placeProbes(); schedule(); });
  })();

  /* telefono: la pagina non scorre finche' l'animazione d'ingresso della copertina non e' finita (rete di sicurezza: 7 s) */
  const lockedAtStart = lite && !reduce && scrollY < 40;
  if (lockedAtStart) {
    document.documentElement.classList.add('scrolllock');
    const stop = e => e.preventDefault();
    addEventListener('touchmove', stop, { passive: false });
    let freed = false;
    const unlock = () => {
      if (freed) return; freed = true;
      document.documentElement.classList.remove('scrolllock');
      removeEventListener('touchmove', stop);
      dispatchEvent(new Event('scrollfree'));
    };
    addEventListener('coverdone', () => setTimeout(unlock, 250), { once: true });
    setTimeout(unlock, 7000);
  }

  /* telefono: piccolo aiuto iniziale sopra la pagina (che sfuma); sparisce alla prima interazione */
  if (lite && !reduce) {
    const help = document.createElement('div');
    help.className = 'helpov'; help.setAttribute('role', 'status');
    help.innerHTML = '<div class="helpov-card"><span class="helpov-demo" aria-hidden="true"><i></i></span><b>Trascina il dito sull\u2019immagine</b><small>le schegge si muovono con te \u00b7 tocca per farla esplodere</small></div>';
    document.body.appendChild(help);
    let gone = false;
    const off = () => {
      if (gone) return; gone = true;
      help.classList.remove('on'); setTimeout(() => help.remove(), 500);
      removeEventListener('pointerdown', off, true); removeEventListener('scroll', onScr);
    };
    const onScr = () => { if (scrollY > 40) off(); };
    addEventListener('pointerdown', off, { capture: true, passive: true });
    addEventListener('scroll', onScr, { passive: true });
    const showHelp = () => { if (!gone && scrollY < 40) help.classList.add('on'); };   // subito alla fine dell'animazione principale
    if (lockedAtStart) { addEventListener('coverdone', showHelp, { once: true }); addEventListener('scrollfree', showHelp, { once: true }); } else showHelp();
  }

  // barra di avanzamento
  const bar = $('.progress i');
  let ticking = false;
  const onScroll = () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? clamp(scrollY / max, 0, 1) : 0})`;
      ticking = false;
    });
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // menu: sparisce scorrendo verso il basso, torna salendo (e in cima alla pagina)
  const navEl = $('.nav');
  let lastY = scrollY, navTick = false;
  addEventListener('scroll', () => {
    if (navTick) return; navTick = true;
    requestAnimationFrame(() => {
      const y = scrollY, d = y - lastY;
      if (y < 80 || d < -6) navEl.classList.remove('away');
      else if (d > 6) navEl.classList.add('away');
      if (Math.abs(d) > 6) lastY = y;
      navTick = false;
    });
  }, { passive: true });
  navEl.addEventListener('focusin', () => navEl.classList.remove('away'));

  // voce attiva nel menu
  const map = { bio: 'bio', ioggi: 'lavori', tassoni: 'lavori', locandine: 'lavori', digitali: 'lavori', contatti: 'contatti' };
  const links = $$('.nav nav a');
  const spy = new IntersectionObserver(entries => {
    for (const en of entries) if (en.isIntersecting) {
      const key = map[en.target.id];
      links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + key));
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  Object.keys(map).forEach(id => { const el = document.getElementById(id); if (el) spy.observe(el); });

  // tilt 3D leggero seguendo il puntatore
  if (fine && !reduce) {
    $$('[data-tilt]').forEach(host => {
      const t = $('.zoom', host) || $('.portrait-frame', host);
      if (!t) return;
      let raf = 0;
      host.addEventListener('pointermove', e => {
        const r = t.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          t.classList.add('tracking');
          t.style.setProperty('--ry', ((px - .5) * 9).toFixed(2) + 'deg');
          t.style.setProperty('--rx', ((.5 - py) * 9).toFixed(2) + 'deg');
          t.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
          t.style.setProperty('--my', (py * 100).toFixed(1) + '%');
        });
      });
      host.addEventListener('pointerleave', () => {
        cancelAnimationFrame(raf);
        t.classList.remove('tracking');
        t.style.setProperty('--rx', '0deg'); t.style.setProperty('--ry', '0deg');
      });
    });
  }

  // lightbox
  const lb = $('#lightbox'), lbImg = $('img', lb), lbCap = $('figcaption', lb);
  const items = $$('.zoom img');
  let cur = -1, lastFocus = null;
  function show(i) {
    cur = (i + items.length) % items.length;
    const im = items[cur];
    lbImg.src = im.currentSrc || im.src; lbImg.alt = im.alt;
    const cap = im.closest('figure').querySelector('figcaption');
    lbCap.textContent = cap ? cap.textContent + ' — ' + im.alt : im.alt;
  }
  function open(i) {
    lastFocus = document.activeElement;
    show(i); lb.hidden = false;
    requestAnimationFrame(() => lb.classList.add('open'));
    document.documentElement.style.overflow = 'hidden';
    $('.lb-close', lb).focus();
  }
  function close() {
    lb.classList.remove('open');
    document.documentElement.style.overflow = '';
    setTimeout(() => { lb.hidden = true; }, 330);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
    cur = -1;
  }
  $$('.zoom').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); open(items.indexOf($('img', b))); }));
  $('.lb-close', lb).addEventListener('click', close);
  $('.lb-prev', lb).addEventListener('click', () => show(cur - 1));
  $('.lb-next', lb).addEventListener('click', () => show(cur + 1));
  lb.addEventListener('click', e => { if (e.target === lb || e.target.tagName === 'FIGURE') close(); });
  addEventListener('keydown', e => {
    if (lb.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') show(cur - 1);
    else if (e.key === 'ArrowRight') show(cur + 1);
  });
  let sx = 0;
  lb.addEventListener('touchstart', e => { sx = e.changedTouches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1));
  }, { passive: true });
})();
