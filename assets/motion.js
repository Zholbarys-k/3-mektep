(() => {
  const canvas = document.getElementById('fx-canvas');
  const toggleBtn = document.getElementById('motion-toggle');
  const projectsSection = document.getElementById('projects');
  if (!canvas || !canvas.getContext) return;

  const ctx = canvas.getContext('2d', { alpha: true });
  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = 0;
  let isPaused = reduceQuery.matches;
  let isTabHidden = document.hidden;
  let time = 0;

  const ambientParticles = [];
  const trailPoints = [];
  const sparks = [];
  const ripples = [];

  const pointer = {
    x: -9999,
    y: -9999,
    lastX: -9999,
    lastY: -9999,
    active: false,
  };

  const PALETTE = [
    { r: 120, g: 146, b: 255 }, // royal indigo
    { r: 86, g: 213, b: 221 },  // bright cyan
    { r: 255, g: 209, b: 102 }, // emblem gold
    { r: 174, g: 186, b: 255 }, // soft periwinkle
  ];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initAmbientParticles();
  }

  function initAmbientParticles() {
    const targetCount = Math.max(28, Math.min(72, Math.floor((width * height) / 22000)));
    ambientParticles.length = 0;
    for (let i = 0; i < targetCount; i += 1) {
      const color = PALETTE[i % PALETTE.length];
      ambientParticles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.42,
        vy: (Math.random() - 0.5) * 0.36 - 0.08,
        radius: 1.2 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
        color,
        baseAlpha: 0.25 + Math.random() * 0.45,
      });
    }
  }

  function emitSparks(x, y, dx, dy, count) {
    for (let i = 0; i < count; i += 1) {
      const color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.4 + Math.random() * 1.9;
      sparks.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(angle) * speed + dx * 0.08,
        vy: Math.sin(angle) * speed + dy * 0.08,
        size: 1.4 + Math.random() * 2.8,
        life: 1,
        decay: 0.018 + Math.random() * 0.02,
        color,
      });
    }
    if (sparks.length > 180) {
      sparks.splice(0, sparks.length - 180);
    }
  }

  function onPointerMove(e) {
    if (isPaused) return;
    const x = e.clientX;
    const y = e.clientY;
    const dx = pointer.active ? x - pointer.lastX : 0;
    const dy = pointer.active ? y - pointer.lastY : 0;

    pointer.x = x;
    pointer.y = y;
    pointer.lastX = x;
    pointer.lastY = y;
    pointer.active = true;

    trailPoints.push({ x, y, life: 1 });
    if (trailPoints.length > 26) {
      trailPoints.shift();
    }

    const dist = Math.hypot(dx, dy);
    const sparkCount = dist > 18 ? 4 : dist > 5 ? 2 : 1;
    emitSparks(x, y, dx, dy, sparkCount);
  }

  function onPointerDown(e) {
    if (isPaused) return;
    ripples.push({
      x: e.clientX,
      y: e.clientY,
      radius: 4,
      maxRadius: 68,
      life: 1,
    });
    emitSparks(e.clientX, e.clientY, 0, 0, 10);
  }

  function onPointerLeave() {
    pointer.active = false;
  }

  function setupCardSpotlights() {
    const interactiveCards = document.querySelectorAll('.project-card, .stat');
    interactiveCards.forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const mx = ((e.clientX - rect.left) / rect.width) * 100;
        const my = ((e.clientY - rect.top) / rect.height) * 100;
        card.style.setProperty('--mx', `${mx.toFixed(1)}%`);
        card.style.setProperty('--my', `${my.toFixed(1)}%`);
      });
    });
  }

  function drawAuroraWaves() {
    const wave1X = width * (0.25 + 0.08 * Math.sin(time * 0.008));
    const wave1Y = height * (0.22 + 0.06 * Math.cos(time * 0.01));
    const g1 = ctx.createRadialGradient(wave1X, wave1Y, 0, wave1X, wave1Y, Math.max(width, height) * 0.42);
    g1.addColorStop(0, 'rgba(92, 122, 255, 0.11)');
    g1.addColorStop(1, 'rgba(92, 122, 255, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, width, height);

    const wave2X = width * (0.78 + 0.07 * Math.cos(time * 0.007));
    const wave2Y = height * (0.34 + 0.08 * Math.sin(time * 0.009));
    const g2 = ctx.createRadialGradient(wave2X, wave2Y, 0, wave2X, wave2Y, Math.max(width, height) * 0.36);
    g2.addColorStop(0, 'rgba(255, 209, 102, 0.075)');
    g2.addColorStop(0.5, 'rgba(86, 213, 221, 0.055)');
    g2.addColorStop(1, 'rgba(86, 213, 221, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, width, height);
  }

  function drawAmbientField() {
    const linkDist = 135;
    for (let i = 0; i < ambientParticles.length; i += 1) {
      const p = ambientParticles[i];
      p.x += p.vx + Math.sin(time * 0.012 + p.phase) * 0.18;
      p.y += p.vy + Math.cos(time * 0.01 + p.phase) * 0.14;

      if (p.x < -20) p.x = width + 20;
      if (p.x > width + 20) p.x = -20;
      if (p.y < -20) p.y = height + 20;
      if (p.y > height + 20) p.y = -20;

      // Soft attraction away from cursor so background responds subtly
      if (pointer.active) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const d = Math.hypot(dx, dy);
        if (d > 1 && d < 140) {
          const force = (1 - d / 140) * 0.45;
          p.x += (dx / d) * force;
          p.y += (dy / d) * force;
        }
      }

      const pulse = 0.72 + 0.28 * Math.sin(time * 0.03 + p.phase);
      const alpha = p.baseAlpha * pulse;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${p.color.r}, ${p.color.g}, ${p.color.b}, ${alpha.toFixed(3)})`;
      ctx.fill();

      for (let j = i + 1; j < ambientParticles.length; j += 1) {
        const q = ambientParticles[j];
        const dist = Math.hypot(p.x - q.x, p.y - q.y);
        if (dist < linkDist) {
          const lineAlpha = (1 - dist / linkDist) * 0.12;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = `rgba(142, 176, 255, ${lineAlpha.toFixed(3)})`;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }
    }
  }

  function drawPointerTrail() {
    if (pointer.active) {
      const aura = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 90);
      aura.addColorStop(0, 'rgba(86, 213, 221, 0.14)');
      aura.addColorStop(0.45, 'rgba(255, 209, 102, 0.06)');
      aura.addColorStop(1, 'rgba(86, 213, 221, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, 90, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = trailPoints.length - 1; i >= 0; i -= 1) {
      trailPoints[i].life -= 0.036;
      if (trailPoints[i].life <= 0) {
        trailPoints.splice(i, 1);
      }
    }

    if (trailPoints.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < trailPoints.length; i += 1) {
        const prev = trailPoints[i - 1];
        const curr = trailPoints[i];
        const t = i / trailPoints.length;
        const alpha = curr.life * t * 0.72;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.lineWidth = 1.5 + t * 6.5;
        ctx.strokeStyle = i > trailPoints.length * 0.6
          ? `rgba(255, 209, 102, ${alpha.toFixed(3)})`
          : `rgba(86, 213, 221, ${alpha.toFixed(3)})`;
        ctx.stroke();
      }
      ctx.restore();
    }

    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.96;
      s.vy *= 0.96;
      s.life -= s.decay;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * s.life, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${s.color.r}, ${s.color.g}, ${s.color.b}, ${(s.life * 0.85).toFixed(3)})`;
      ctx.fill();
    }

    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      const r = ripples[i];
      r.radius += (r.maxRadius - r.radius) * 0.14;
      r.life -= 0.035;
      if (r.life <= 0) {
        ripples.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 209, 102, ${(r.life * 0.45).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function frame() {
    if (!shouldRun()) {
      rafId = 0;
      return;
    }
    time += 1;
    ctx.clearRect(0, 0, width, height);
    drawAuroraWaves();
    drawAmbientField();
    drawPointerTrail();
    rafId = window.requestAnimationFrame(frame);
  }

  function shouldRun() {
    return !isPaused && !isTabHidden;
  }

  function syncMotionState() {
    document.body.classList.toggle('motion-paused', isPaused);
    document.body.classList.toggle('motion-forced', !isPaused && reduceQuery.matches);
    if (toggleBtn) {
      toggleBtn.textContent = isPaused ? '▶ Анимацияны қосу' : '⏸ Анимацияны тоқтату';
    }
    if (shouldRun()) {
      if (!rafId) {
        rafId = window.requestAnimationFrame(frame);
      }
    } else if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
      if (isPaused) {
        ctx.clearRect(0, 0, width, height);
      }
    }
  }

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      isPaused = !isPaused;
      syncMotionState();
    });
  }

  document.addEventListener('visibilitychange', () => {
    isTabHidden = document.hidden;
    syncMotionState();
  });

  if (projectsSection && 'contentVisibility' in document.documentElement.style) {
    projectsSection.addEventListener('contentvisibilityautostatechange', (event) => {
      projectsSection.classList.toggle('is-offscreen', Boolean(event.skipped));
    });
  }

  reduceQuery.addEventListener('change', (e) => {
    isPaused = e.matches;
    syncMotionState();
  });

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  document.addEventListener('mouseleave', onPointerLeave, { passive: true });

  resize();
  setupCardSpotlights();
  syncMotionState();
})();
