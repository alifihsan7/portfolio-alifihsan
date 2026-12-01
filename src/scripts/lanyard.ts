/* The ID card in the hero, hanging from a lanyard.
   Ported from the "Lanyard Badge" component on 21st.dev to plain TypeScript, so the site needs no React.
   Two strands meet at a buckle; a short strap and a ring hold the card. The strap is a verlet rope drawn on a canvas.
   The card is HTML turned with CSS: drag it and the strap pulls taut, flick it and it spins, tap or press Enter to flip it. */

type Pt = { x: number; y: number; px: number; py: number; w: number };
type Link = [number, number, number];
type Spin = { a: number; v: number };

/** Verlet step. `w` is inverse mass; 0 pins a point in place. */
function integrate(pts: Pt[], dt: number, gravity: number, damping: number) {
  for (const p of pts) {
    if (!p.w) continue;
    const vx = (p.x - p.px) * damping;
    const vy = (p.y - p.py) * damping;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + gravity * dt * dt;
  }
}

/** Relax distance constraints, heavier points moving less. */
function solve(pts: Pt[], links: Link[], iterations: number) {
  for (let k = 0; k < iterations; k++) {
    for (const [i, j, rest] of links) {
      const a = pts[i];
      const b = pts[j];
      const ws = a.w + b.w;
      if (!ws) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1e-6;
      const f = (d - rest) / (d * ws);
      a.x += dx * f * a.w;
      a.y += dy * f * a.w;
      b.x -= dx * f * b.w;
      b.y -= dy * f * b.w;
    }
  }
}

/** The card's turn on the ring: the strap's twist springs it back to `target`, `drive` is whatever twists it now. */
function spinStep(s: Spin, target: number, dt: number, drive: number) {
  s.v += (-(s.a - target) * 18 - s.v * 3.2 + drive) * dt;
  s.a += s.v * dt;
}

/** The printed strap, `length` css px long, laid out along the canvas height so each rope segment crops its own slice. */
function makeStrap(length: number, width: number, dpr: number, color: string, ink: string, text: string) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(width * dpr));
  c.height = Math.max(1, Math.round(length * dpr));
  const ctx = c.getContext("2d")!;
  // Strap space: x runs down the strap, y runs across it.
  ctx.setTransform(0, dpr, -dpr, 0, c.width, 0);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, length, width);
  ctx.fillStyle = ctx.strokeStyle = ink;
  if (text) {
    ctx.textBaseline = "middle";
    ctx.font = `700 ${Math.round(width * 0.42)}px Manrope, "Segoe UI", sans-serif`;
    const step = ctx.measureText(text).width + width * 1.6;
    for (let x = width * 0.8; x < length; x += step) ctx.fillText(text, x, width * 0.54);
  }
  // Woven edges catch a little light.
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 1.5);
  ctx.lineTo(length, 1.5);
  ctx.moveTo(0, width - 1.5);
  ctx.lineTo(length, width - 1.5);
  ctx.stroke();
  return c;
}

const STEP = 1 / 120;
const GRAVITY = 2400;
const ITER = 18;
const N = 14;

export function startLanyard(root: HTMLElement) {
  const canvas = root.querySelector("canvas");
  const card = root.querySelector<HTMLElement>("[data-card]");
  const inner = root.querySelector<HTMLElement>("[data-card-inner]");
  const ctx = canvas?.getContext("2d");
  if (!canvas || !card || !inner || !ctx) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const strapColor = root.dataset.strap || "#1f4fe0";
  const strapInk = root.dataset.ink || "#ffffff";
  const strapText = root.dataset.text || "";

  let pts: Pt[] = [];
  let links: Link[] = [];
  let left: number[] = [];
  let right: number[] = [];
  let low: number[] = [];
  let iB = 0, iT = 0, iC = 0;
  let strandRest = 1, lowLen = 1, dpr = 1, W = 1, H = 1;
  // The canvas reaches past the frame to both edges of the screen and below it, so the card can be pulled anywhere on screen.
  let OL = 0, OR = 0, OB = 0;
  // How far the ring hangs below the top when nothing pulls it, so a pull can be held to a believable stretch.
  let hang = 1;
  let cw = 220, ch = 330, ringR = 8, clipH = 22, sw = 22;
  let strapTex: HTMLCanvasElement | null = null;
  let plainTex: HTMLCanvasElement | null = null;
  const spin: Spin = { a: 0, v: 0 };
  let spinTarget = 0;

  const add = (x: number, y: number, w: number) => {
    pts.push({ x, y, px: x, py: y, w });
    return pts.length - 1;
  };
  const strand = (from: number, to: number, n: number, slack: number) => {
    const a = pts[from];
    const b = pts[to];
    const rest = (Math.hypot(b.x - a.x, b.y - a.y) * slack) / n;
    const ids = [from];
    for (let i = 1; i < n; i++) ids.push(add(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, 1));
    ids.push(to);
    for (let i = 0; i < n; i++) links.push([ids[i], ids[i + 1], rest]);
    return { ids, rest };
  };

  const build = (enter: boolean) => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = Math.max(1, root.clientWidth);
    H = Math.max(1, root.clientHeight);
    const box = root.getBoundingClientRect();
    OL = Math.max(0, Math.ceil(box.left));
    OR = Math.max(0, Math.ceil(document.documentElement.clientWidth - box.right));
    OB = Math.round(Math.max(240, innerHeight * 0.5));
    canvas.style.left = -OL + "px";
    canvas.style.width = W + OL + OR + "px";
    canvas.style.height = H + OB + "px";
    canvas.width = Math.round((W + OL + OR) * dpr);
    canvas.height = Math.round((H + OB) * dpr);

    // The card scales with the space it hangs in; its faces are laid out in em against --cw.
    // At most 15rem, so the card grows with the rest of the page on large monitors.
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    // It must also hang fully inside the frame's height: strap, buckle, ring and card come to about 1.9 card widths.
    cw = Math.round(Math.min(15 * rem, (H * 0.84 - 28) / 1.9, Math.max(170, W * 0.42)));
    ch = Math.round(cw * 1.5);
    ringR = Math.max(7, Math.round(cw * 0.036));
    clipH = Math.round(cw * 0.1);
    sw = Math.max(14, Math.round(cw * 0.1));
    lowLen = sw * 2.2;
    root.style.setProperty("--cw", cw + "px");
    card.style.width = cw + "px";
    card.style.height = ch + ringR + clipH + "px";
    inner.style.top = ringR + clipH * 0.6 + "px";
    inner.style.height = ch + "px";

    pts = [];
    links = [];
    const cx = W / 2;
    const spread = Math.min(W * 0.16, cw * 0.55);
    const top = -sw * 2;
    const arm = ringR * 2 + clipH + ch * 0.55;
    // Hang the buckle so the whole card fits, but never above a sixth of the frame.
    const bY = Math.max(H * 0.16, Math.min(H * 0.42, H - (lowLen + ringR * 2 + clipH + ch) - 28));

    const aL = add(cx - spread, top, 0);
    iB = add(cx, bY, 1.4);
    const l = strand(aL, iB, N, 1.03);
    const aR = add(cx + spread, top, 0);
    const r = strand(aR, iB, N, 1.03);
    iT = add(cx, bY + lowLen, 0.8);
    hang = bY + lowLen + sw * 2;
    const lo = strand(iB, iT, 3, 1);
    iC = add(cx, bY + lowLen + arm, 0.25);
    links.push([iT, iC, arm]);
    left = l.ids;
    right = r.ids;
    low = lo.ids;
    strandRest = l.rest;

    strapTex = makeStrap(strandRest * N + 4, sw, dpr, strapColor, strapInk, strapText);
    plainTex = makeStrap(lowLen + 4, sw * 0.8, dpr, strapColor, strapInk, "");

    if (reduced || !enter) {
      for (let i = 0; i < 900; i++) {
        integrate(pts, STEP, GRAVITY, 0.98);
        solve(pts, links, ITER);
      }
    } else {
      // Enter mid-swing, as if someone just let go of it.
      pts[iC].x += cw * 0.55;
      pts[iC].px = pts[iC].x - 2;
      spin.v = 5;
    }
  };

  const ribbon = (ids: number[], tex: HTMLCanvasElement, rest: number, light: number) => {
    const Wt = tex.width;
    for (let i = 0; i < ids.length - 1; i++) {
      const a = pts[ids[i]];
      const b = pts[ids[i + 1]];
      const dx = (b.x - a.x) * dpr;
      const dy = (b.y - a.y) * dpr;
      const len = Math.hypot(dx, dy) || 1e-6;
      const tx = dx / len;
      const ty = dy / len;
      // Glyph tops face +n; this pairing keeps the print readable, not mirrored.
      const nx = ty;
      const ny = -tx;
      const v0 = i * rest * dpr;
      const dv = rest * dpr;
      const k = len / dv;
      ctx.setTransform(nx, ny, tx * k, ty * k, (a.x + OL) * dpr - (nx * Wt) / 2 - tx * k * v0, a.y * dpr - (ny * Wt) / 2 - ty * k * v0);
      // +1.5 overlaps the next slice, so bends never show a hairline seam.
      const src = Math.min(dv + 1.5, tex.height - v0);
      if (src > 0) ctx.drawImage(tex, 0, v0, Wt, src, 0, v0, Wt, src);
      // A strand turned away from the light reads darker.
      const shade = 0.22 * (1 - Math.max(0, nx * light));
      ctx.fillStyle = `rgba(0,0,0,${shade.toFixed(3)})`;
      ctx.fillRect(0, v0, Wt, dv + 1);
    }
  };

  const metal = (x0: number, y0: number, x1: number, y1: number) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, "#f2f2f4");
    g.addColorStop(0.45, "#b4b5bc");
    g.addColorStop(0.55, "#8a8b93");
    g.addColorStop(1, "#e6e6ea");
    return g;
  };

  const draw = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!strapTex || !plainTex) return;
    ribbon(left, strapTex, strandRest, -1);
    ribbon(right, strapTex, strandRest, 1);
    ribbon(low, plainTex, lowLen / 3, 0);

    // Side-release buckle, turned to follow the short strap.
    const B = pts[iB];
    const T = pts[iT];
    const ang = Math.atan2(T.x - B.x, T.y - B.y);
    const u = sw / 20;
    ctx.setTransform(dpr, 0, 0, dpr, (B.x + OL) * dpr, B.y * dpr);
    ctx.rotate(-ang);
    ctx.shadowColor = "rgba(0,0,0,0.3)";
    ctx.shadowBlur = 6 * dpr;
    ctx.shadowOffsetY = 2 * dpr;
    ctx.fillStyle = metal(-16 * u, 0, 16 * u, 0);
    ctx.beginPath();
    ctx.roundRect(-15 * u, -14 * u, 30 * u, 17 * u, 3 * u);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-11 * u, 1 * u, 22 * u, 15 * u, [2 * u, 2 * u, 6 * u, 6 * u]);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = "rgba(30,30,36,0.55)";
    ctx.fillRect(-10 * u, -9 * u, 20 * u, 2.2 * u);
    ctx.fillRect(-5 * u, 6 * u, 10 * u, 3 * u);

    // Split ring.
    ctx.setTransform(dpr, 0, 0, dpr, (T.x + OL) * dpr, (T.y + ringR * 0.8) * dpr);
    ctx.lineWidth = Math.max(2.5, ringR * 0.38);
    ctx.strokeStyle = metal(-ringR, -ringR, ringR, ringR);
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();
  };

  const place = () => {
    const T = pts[iT];
    const C = pts[iC];
    const swing = Math.atan2(C.x - T.x, C.y - T.y);
    card.style.transform = `translate3d(${(T.x - cw / 2).toFixed(2)}px,${(T.y + ringR).toFixed(2)}px,0) rotate(${(-swing).toFixed(4)}rad)`;
    inner.style.transform = `perspective(1100px) rotateY(${spin.a.toFixed(4)}rad)`;
    const edge = 1 - Math.abs(Math.cos(spin.a));
    inner.style.setProperty("--dim", (edge * 0.5).toFixed(3));
    inner.style.setProperty("--shine", (50 + Math.sin(spin.a) * 70 + swing * 90).toFixed(1) + "%");
  };

  // Interaction
  type Drag = { id: number; ox: number; oy: number; tx: number; ty: number; sx: number; sy: number; moved: boolean; view: DOMRect };
  let drag: Drag | null = null;
  const local = (e: PointerEvent) => {
    const r = root.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const flip = () => {
    spinTarget = spinTarget === 0 ? Math.PI : 0;
    card.setAttribute("aria-pressed", String(spinTarget !== 0));
    if (reduced) {
      spin.a = spinTarget;
      spin.v = 0;
    }
    wake();
  };
  // The browser's own drag of the photo would pull a ghost image away instead of swinging the card.
  card.addEventListener("dragstart", (e) => e.preventDefault());
  card.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    const [x, y] = local(e);
    const T = pts[iT];
    drag = { id: e.pointerId, ox: T.x - x, oy: T.y - y, tx: T.x, ty: T.y, sx: x, sy: y, moved: false, view: root.getBoundingClientRect() };
    pts[iT].w = 0;
    card.setPointerCapture(e.pointerId);
    card.classList.add("grabbing");
    wake();
  });
  card.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const [x, y] = local(e);
    // Free across the screen, with three limits: the strap stretches to at most twice its length,
    // the whole card stays on screen, and the ring stays where the strap can be drawn.
    let tx = x + drag.ox;
    let ty = y + drag.oy;
    const reach = hang * 2;
    const dx = tx - W / 2;
    const dy = ty + sw * 2;
    const d = Math.hypot(dx, dy);
    if (d > reach) {
      tx = W / 2 + (dx * reach) / d;
      ty = -sw * 2 + (dy * reach) / d;
    }
    const v = drag.view;
    const fit = (n: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, n)));
    drag.tx = fit(tx, Math.max(-OL, -v.left) + cw / 2 + 8, Math.min(W + OR, document.documentElement.clientWidth - v.left) - cw / 2 - 8);
    drag.ty = fit(ty, sw, Math.min(H + OB, innerHeight - v.top) - (ringR + clipH + ch) - 8);
    if (Math.hypot(x - drag.sx, y - drag.sy) > 5) drag.moved = true;
  });
  const up = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved) flip();
    drag = null;
    pts[iT].w = 0.8;
    card.classList.remove("grabbing");
  };
  card.addEventListener("pointerup", up);
  card.addEventListener("pointercancel", up);
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      flip();
    }
  });

  // Loop. It runs only while the card is on screen; with reduced motion it stops once everything is still.
  let raf = 0;
  let visible = true;
  let acc = 0;
  let last = performance.now();
  let t = 0;
  const tick = (now: number) => {
    raf = 0;
    acc += Math.min(0.05, (now - last) / 1000);
    last = now;
    let steps = 0;
    while (acc >= STEP && steps < 8) {
      acc -= STEP;
      steps++;
      t += STEP;
      if (drag) {
        const T = pts[iT];
        T.px = T.x;
        T.py = T.y;
        T.x += (drag.tx - T.x) * 0.35;
        T.y += (drag.ty - T.y) * 0.35;
      }
      const C = pts[iC];
      // A draught in the room, so the card is never perfectly still.
      if (!reduced && !drag) C.x += (22 * Math.sin(t * 0.7) + 12 * Math.sin(t * 1.9)) * STEP * STEP;
      integrate(pts, STEP, GRAVITY, 0.992);
      solve(pts, links, ITER);
      const vx = (C.x - C.px) / STEP;
      spinStep(spin, spinTarget, STEP, vx * 0.03 + (reduced ? 0 : 0.6 * Math.sin(t * 0.5)));
    }
    draw();
    place();
    const C = pts[iC];
    const still = Math.abs(C.x - C.px) + Math.abs(C.y - C.py) < 0.01 && Math.abs(spin.v) < 0.001 && Math.abs(spin.a - spinTarget) < 0.001;
    if (visible && (!reduced || drag || !still)) raf = requestAnimationFrame(tick);
  };
  function wake() {
    if (!raf && visible) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  const start = () => {
    build(true);
    draw();
    place();
    root.classList.add("ready");
    wake();
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    }).observe(root);
    const rebuild = () => {
      build(false);
      draw();
      place();
      wake();
    };
    new ResizeObserver(() => {
      if (Math.abs(root.clientWidth - W) < 1 && Math.abs(root.clientHeight - H) < 1) return;
      rebuild();
    }).observe(root);
    // The canvas also spans the screen beside the frame, so a wider window needs it redrawn even when the frame keeps its size.
    let lastWidth = document.documentElement.clientWidth;
    addEventListener("resize", () => {
      const now = document.documentElement.clientWidth;
      if (now === lastWidth) return;
      lastWidth = now;
      rebuild();
    }, { passive: true });
  };
  // The strap prints in Manrope, so wait for the font before drawing it.
  document.fonts.ready.then(start);
}
