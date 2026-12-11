const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

// Live clock & pointer coordinate telemetry
const clockEl = document.getElementById('clock-readout');
const coordEl = document.getElementById('coord-readout');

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
  (e) => {
    targetPx = e.clientX / Math.max(window.innerWidth, 1);
    targetPy = e.clientY / Math.max(window.innerHeight, 1);
    if (coordEl) {
      const xStr = String(Math.round(e.clientX)).padStart(4, '0');
      const yStr = String(Math.round(e.clientY)).padStart(4, '0');
      coordEl.textContent = `X:${xStr} Y:${yStr}`;
    }
  },
  { passive: true }
);

// 3D tilt on phosphor collage window for fine pointers
const phosphorWindow = document.querySelector('.phosphor-window');
if (phosphorWindow && canHover && !reduceMotion) {
  phosphorWindow.addEventListener('pointermove', (e) => {
    const rect = phosphorWindow.getBoundingClientRect();
    const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -8;
    const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 10;
    phosphorWindow.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
  });
  phosphorWindow.addEventListener('pointerleave', () => {
    phosphorWindow.style.transform = 'rotateX(0deg) rotateY(0deg)';
  });
}

// Dynamic Vectorheart Spline Ribbons + Traveling Signal Pulses Canvas (Phosphor Olive Tune)
const canvas = document.getElementById('spline-canvas');
const decodeEl = document.getElementById('decode-status');
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789//';

function scrambleText(el, finalText) {
  if (!el || reduceMotion) {
    if (el) el.textContent = finalText;
    return;
  }
  let frame = 0;
  const total = 14;
  const timer = setInterval(() => {
    frame += 1;
    const settled = Math.floor((frame / total) * finalText.length);
    let out = '';
    for (let i = 0; i < finalText.length; i++) {
      if (i < settled || finalText[i] === ' ') {
        out += finalText[i];
      } else {
        out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      }
    }
    el.textContent = out;
    if (frame >= total) {
      clearInterval(timer);
      el.textContent = finalText;
    }
  }, 24);
}

if (canvas) {
  const ctx = canvas.getContext('2d');
  let w = 0;
  let h = 0;
  let t = 0;
  let rafId = null;
  let isVisible = true;

  const packets = Array.from({ length: 10 }, (_, idx) => ({
    ribbon: (idx * 2) % 18,
    progress: Math.random(),
    speed: 0.0022 + Math.random() * 0.0028,
    burst: false
  }));

  const burstBtn = document.getElementById('emitPulse');
  if (burstBtn) {
    burstBtn.addEventListener('click', () => {
      for (let i = 0; i < 18; i++) {
        packets.push({
          ribbon: i,
          progress: 0,
          speed: 0.011 + Math.random() * 0.006,
          burst: true
        });
      }
      scrambleText(decodeEl, 'SYS // SIGNAL-BURST');
    });
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function cubicPoint(p0, p1, p2, p3, u) {
    const m = 1 - u;
    return {
      x: m * m * m * p0.x + 3 * m * m * u * p1.x + 3 * m * u * u * p2.x + u * u * u * p3.x,
      y: m * m * m * p0.y + 3 * m * m * u * p1.y + 3 * m * u * u * p2.y + u * u * u * p3.y
    };
  }

  function drawSplines() {
    ctx.clearRect(0, 0, w, h);

    px += (targetPx - px) * 0.08;
    py += (targetPy - py) * 0.08;

    const originX = w * (0.64 + (px - 0.5) * 0.14);
    const originY = h * (0.36 + (py - 0.5) * 0.14);

    const ribbonCount = 18;
    const curves = [];

    for (let i = 0; i < ribbonCount; i++) {
      const ratio = i / ribbonCount;
      const spread = (ratio - 0.5) * 300;
      const wave = Math.sin(t * 1.2 + i * 0.38) * 44;

      const p0 = { x: -80, y: h * 0.94 + spread * 0.55 };
      const p1 = { x: w * 0.3, y: h * 0.66 + spread + wave };
      const p2 = { x: originX - 110, y: originY + spread * 0.42 - wave };
      const p3 = { x: w + 100, y: h * 0.05 + spread * 0.72 };
      curves.push([p0, p1, p2, p3]);

      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);

      if (i % 4 === 0) {
        ctx.strokeStyle = 'rgba(82, 125, 24, 0.28)';
        ctx.lineWidth = 1.4;
      } else {
        ctx.strokeStyle = 'rgba(21, 26, 18, 0.10)';
        ctx.lineWidth = 0.85;
      }
      ctx.stroke();
    }

    for (let idx = packets.length - 1; idx >= 0; idx--) {
      const pkt = packets[idx];
      if (!reduceMotion) {
        pkt.progress += pkt.speed;
        if (pkt.progress >= 1) {
          if (pkt.burst) {
            packets.splice(idx, 1);
            continue;
          }
          pkt.progress %= 1;
        }
      }
      const c = curves[pkt.ribbon];
      if (!c) continue;
      const pt = cubicPoint(c[0], c[1], c[2], c[3], pkt.progress);
      ctx.fillStyle = pkt.burst ? '#8EC639' : '#527D18';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pkt.burst ? 3.8 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.beginPath();
    ctx.moveTo(originX - 260, 0);
    ctx.lineTo(originX + 190, h);
    ctx.moveTo(0, originY + 150);
    ctx.lineTo(w, originY - 150);
    ctx.strokeStyle = 'rgba(82, 125, 24, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(82, 125, 24, 0.38)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(originX - 40, originY, 16 + Math.sin(t * 2) * 3, 0, Math.PI * 2);
    ctx.stroke();

    if (!reduceMotion && isVisible) {
      t += 0.018;
      rafId = requestAnimationFrame(drawSplines);
    }
  }

  document.addEventListener('visibilitychange', () => {
    isVisible = !document.hidden;
    if (isVisible && !reduceMotion) {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(drawSplines);
    }
  });

  window.addEventListener('resize', resize);
  resize();
  drawSplines();
}

// Dossier tab switching + decode trigger
const tabs = document.querySelectorAll('.tab-item');
const panels = document.querySelectorAll('.dossier-panel');
const TAB_LABELS = {
  bio: 'SYS // JUNAYET-BIO',
  project: 'SYS // POTATO-LINUX-OS',
  certs: 'SYS // WIZ-CISCO-CERT'
};

tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    const key = tab.getAttribute('data-tab');
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
    panels.forEach((p) => {
      const active = p.id === `panel-${key}`;
      p.classList.toggle('active', active);
      p.hidden = !active;
    });
    if (key && TAB_LABELS[key]) {
      scrambleText(decodeEl, TAB_LABELS[key]);
    }
  });
});

// One-time scroll entrance for dossier section
const dossierLayout = document.querySelector('.dossier-layout');
if (dossierLayout) {
  if (reduceMotion || !('IntersectionObserver' in window)) {
    dossierLayout.classList.add('in-view');
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            dossierLayout.classList.add('in-view');
            observer.disconnect();
          }
        }
      },
      { threshold: 0.14 }
    );
    observer.observe(dossierLayout);
  }
}

// In-place confirmation feedback on copy controls
document.querySelectorAll('[data-copy]').forEach((btn) => {
  let resetTimer;
  btn.addEventListener('click', async () => {
    const val = btn.getAttribute('data-copy') || '';
    const original = btn.getAttribute('data-default-label') || btn.textContent;
    const targetEl = btn.querySelector('.ch-val') || btn;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(val);
      }
    } catch {
      // Clipboard may be restricted in preview sandbox
    }

    targetEl.textContent = 'COPIED ✓';
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => {
      targetEl.textContent = original;
    }, 1600);
  });
});
