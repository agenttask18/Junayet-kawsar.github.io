/* =========================================================
   Junayet Kawsar — interactions & canvas bloom
   ========================================================= */

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ---------- Live telemetry ---------- */

const clockEl = document.getElementById('clock');
const coordEl = document.getElementById('coords');

function updateClock() {
  if (!clockEl) return;
  try {
    clockEl.textContent = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).format(new Date());
  } catch {
    clockEl.textContent = 'UTC+06';
  }
}
updateClock();
setInterval(updateClock, 1000);

let px = 0.5;
let py = 0.5;
let targetPx = 0.5;
let targetPy = 0.5;

window.addEventListener(
  'pointermove',
  (event) => {
    targetPx = event.clientX / Math.max(window.innerWidth, 1);
    targetPy = event.clientY / Math.max(window.innerHeight, 1);

    if (coordEl) {
      const x = String(Math.round(event.clientX)).padStart(4, '0');
      const y = String(Math.round(event.clientY)).padStart(4, '0');
      coordEl.textContent = `X${x} Y${y}`;
    }
  },
  { passive: true }
);

/* ---------- Scroll progress ---------- */

const progressEl = document.getElementById('progress');
let scrollQueued = false;

function paintProgress() {
  scrollQueued = false;
  if (!progressEl) return;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const ratio = max > 0 ? window.scrollY / max : 0;
  progressEl.style.width = `${Math.min(100, Math.max(0, ratio * 100))}%`;
}

window.addEventListener(
  'scroll',
  () => {
    if (!scrollQueued) {
      scrollQueued = true;
      requestAnimationFrame(paintProgress);
    }
  },
  { passive: true }
);
paintProgress();

/* ---------- Pointer parallax on collage pieces ---------- */

if (canHover && !reduceMotion) {
  const layers = Array.from(document.querySelectorAll('[data-depth]'));

  window.addEventListener(
    'pointermove',
    (event) => {
      const nx = event.clientX / Math.max(window.innerWidth, 1) - 0.5;
      const ny = event.clientY / Math.max(window.innerHeight, 1) - 0.5;
      for (const layer of layers) {
        const depth = Number(layer.dataset.depth) || 0;
        layer.style.transform = `translate3d(${(nx * depth).toFixed(2)}px, ${(ny * depth).toFixed(2)}px, 0)`;
      }
    },
    { passive: true }
  );
}

/* ---------- Glyph scramble for the system readout ---------- */

const sysReadout = document.getElementById('sys-readout');
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789//';

function scramble(el, finalText) {
  if (!el) return;
  if (reduceMotion) {
    el.textContent = finalText;
    return;
  }
  let frame = 0;
  const total = 14;
  clearInterval(el._scrambleTimer);
  el._scrambleTimer = setInterval(() => {
    frame += 1;
    const settled = Math.floor((frame / total) * finalText.length);
    let out = '';
    for (let i = 0; i < finalText.length; i++) {
      out += i < settled || finalText[i] === ' ' ? finalText[i] : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
    }
    el.textContent = out;
    if (frame >= total) {
      clearInterval(el._scrambleTimer);
      el.textContent = finalText;
    }
  }, 24);
}

/* ---------- Dossier tabs (mouse, touch, keyboard) ---------- */

const tabs = Array.from(document.querySelectorAll('.tab'));
const panels = Array.from(document.querySelectorAll('.panel'));
const SYS_LABELS = {
  bio: 'SYS // JUNAYET-BIO',
  project: 'SYS // POTATO-LINUX-OS',
  certs: 'SYS // WIZ-CISCO-CERT'
};

function selectTab(tab, focus = false) {
  const key = tab.dataset.tab;

  for (const t of tabs) {
    const active = t === tab;
    t.setAttribute('aria-selected', String(active));
    t.tabIndex = active ? 0 : -1;
  }

  for (const panel of panels) {
    const active = panel.id === `panel-${key}`;
    panel.hidden = !active;
    panel.classList.toggle('is-active', active);
  }

  if (focus) tab.focus();
  if (key && SYS_LABELS[key]) scramble(sysReadout, SYS_LABELS[key]);
}

for (const tab of tabs) {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', (event) => {
    const index = tabs.indexOf(tab);
    let next = null;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = tabs[(index + 1) % tabs.length];
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = tabs[(index - 1 + tabs.length) % tabs.length];
    if (event.key === 'Home') next = tabs[0];
    if (event.key === 'End') next = tabs[tabs.length - 1];

    if (next) {
      event.preventDefault();
      selectTab(next, true);
    }
  });
}

/* ---------- Scroll reveal ---------- */

const revealItems = Array.from(document.querySelectorAll('.reveal'));

if (reduceMotion || !('IntersectionObserver' in window)) {
  revealItems.forEach((el) => el.classList.add('is-in'));
} else {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.16, rootMargin: '0px 0px -6% 0px' }
  );
  revealItems.forEach((el) => observer.observe(el));
}

/* ---------- Copy to clipboard ---------- */

document.querySelectorAll('[data-copy]').forEach((button) => {
  const labelEl = button.querySelector('.btn__label') || button.querySelector('.ch__val') || button;
  const original = button.dataset.defaultLabel || labelEl.textContent;
  let resetTimer;

  button.addEventListener('click', async () => {
    const value = button.dataset.copy || '';
    let copied = false;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
        copied = true;
      }
    } catch {
      /* clipboard may be blocked in sandboxed previews */
    }

    if (!copied) {
      const scratch = document.createElement('textarea');
      scratch.value = value;
      scratch.setAttribute('readonly', '');
      scratch.style.cssText = 'position:fixed;top:-999px;left:-999px;opacity:0;';
      document.body.appendChild(scratch);
      scratch.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
      document.body.removeChild(scratch);
    }

    labelEl.textContent = copied ? 'Copied ✓' : 'Select: ' + value;
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => {
      labelEl.textContent = original;
    }, 1800);
  });
});

/* ---------- Vector bloom canvas ---------- */

const canvas = document.getElementById('bloom');

if (canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const CURVES = 42;
  const packets = Array.from({ length: 9 }, () => ({
    curve: Math.floor(Math.random() * CURVES),
    progress: Math.random(),
    speed: 0.0014 + Math.random() * 0.0022
  }));

  let w = 0;
  let h = 0;
  let t = 0;
  let rafId = 0;
  let visible = true;
  let inView = true;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    w = rect.width;
    h = rect.height;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(a, b, c, u) {
    const m = 1 - u;
    return {
      x: m * m * a.x + 2 * m * u * b.x + u * u * c.x,
      y: m * m * a.y + 2 * m * u * b.y + u * u * c.y
    };
  }

  function buildCurves(originX, originY) {
    const curves = [];

    for (let i = 0; i < CURVES; i++) {
      const angle = (i / CURVES) * Math.PI * 2;
      const rx = w * (0.72 + Math.sin(i * 1.7) * 0.12);
      const ry = h * (0.62 + Math.cos(i * 1.3) * 0.14);
      const end = {
        x: originX + Math.cos(angle) * rx,
        y: originY + Math.sin(angle) * ry
      };

      const dx = end.x - originX;
      const dy = end.y - originY;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const wave = Math.sin(t * 0.7 + i * 0.42) * 0.16 + 0.2;
      const bow = wave * len;

      const ctrl = {
        x: originX + dx * 0.55 + nx * bow,
        y: originY + dy * 0.55 + ny * bow
      };

      curves.push({
        start: { x: originX, y: originY },
        ctrl,
        end,
        accent: i % 7 === 0,
        dark: i % 11 === 0
      });
    }

    return curves;
  }

  function draw() {
    if (w === 0 || h === 0) return;
    ctx.clearRect(0, 0, w, h);

    px += (targetPx - px) * 0.05;
    py += (targetPy - py) * 0.05;

    const originX = w * (0.72 + (px - 0.5) * 0.06);
    const originY = h * (0.5 + (py - 0.5) * 0.08);

    const glow = ctx.createRadialGradient(originX, originY, 0, originX, originY, Math.max(w, h) * 0.62);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
    glow.addColorStop(0.32, 'rgba(255, 255, 255, 0.06)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.lineCap = 'round';
    const curves = buildCurves(originX, originY);

    for (const curve of curves) {
      ctx.beginPath();
      ctx.moveTo(curve.start.x, curve.start.y);
      ctx.quadraticCurveTo(curve.ctrl.x, curve.ctrl.y, curve.end.x, curve.end.y);

      if (curve.dark) {
        ctx.strokeStyle = 'rgba(58, 0, 16, 0.34)';
        ctx.lineWidth = 1.4;
      } else if (curve.accent) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
        ctx.lineWidth = 1.5;
      } else {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 0.8;
      }
      ctx.stroke();
    }

    // Orbital rings
    ctx.save();
    ctx.translate(originX, originY);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 7]);
    ctx.rotate(t * 0.12);
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.4, h * 0.22, 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([14, 9]);
    ctx.rotate(-t * 0.2);
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.3, h * 0.34, -0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Traveling signal dots
    for (const packet of packets) {
      const curve = curves[packet.curve % curves.length];
      const point = quadPoint(curve.start, curve.ctrl, curve.end, packet.progress);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.beginPath();
      ctx.arc(point.x, point.y, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.beginPath();
      ctx.arc(point.x, point.y, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!reduceMotion) {
      t += 0.006;
      for (const packet of packets) {
        packet.progress += packet.speed;
        if (packet.progress > 1) {
          packet.progress %= 1;
          packet.curve = Math.floor(Math.random() * CURVES);
        }
      }
    }
  }

  function loop() {
    draw();
    if (!reduceMotion && visible && inView) rafId = requestAnimationFrame(loop);
  }

  window.addEventListener('resize', () => {
    resize();
    if (reduceMotion) draw();
  });

  document.addEventListener('visibilitychange', () => {
    visible = !document.hidden;
    if (visible && !reduceMotion) {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    }
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (inView && !reduceMotion) {
          cancelAnimationFrame(rafId);
          rafId = requestAnimationFrame(loop);
        }
      },
      { threshold: 0 }
    ).observe(canvas);
  }

  resize();
  loop();
}
