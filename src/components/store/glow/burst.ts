const COLORS = ["#A8975E", "#C4B07A", "#DDD0A6", "#F1E3B8", "#FFFFFF"];

/** The celebration: a burst of fine gold, champagne and white rays from a point. size 1 = the big one. Nothing for people who turned motion off. */
export function goldBurst(x: number, y: number, size = 1) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const [w, h, dpr] = [window.innerWidth, window.innerHeight, Math.min(2, window.devicePixelRatio || 1)];
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "glow-burst";
  document.body.appendChild(canvas);
  ctx.scale(dpr, dpr);

  const lift = Math.min(1.25, Math.max(0.75, h / 800)) * Math.sqrt(size);
  const bits = Array.from({ length: Math.round((w < 600 ? 80 : 120) * size) }, (_, i) => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.5;
    const v = (460 + Math.random() * 820) * lift;
    return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, turn: Math.random() * 6.3, spin: (Math.random() - 0.5) * 9, dot: i % 4 === 0, size: 0.7 + Math.random() * 0.6, color: COLORS[i % COLORS.length] };
  });
  const LIFE = 2100;
  const start = performance.now();
  let last = start;
  const frame = (now: number) => {
    const age = now - start;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, w, h);
    for (const b of bits) {
      const slow = Math.exp(-1.9 * dt);
      b.vx *= slow;
      b.vy = b.vy * slow + 620 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.turn += b.spin * dt;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, (LIFE - age) / 700));
      ctx.fillStyle = b.color;
      ctx.translate(b.x, b.y);
      if (b.dot) { ctx.beginPath(); ctx.arc(0, 0, 2.6 * b.size, 0, 6.3); ctx.fill(); }
      else { ctx.rotate(b.turn); ctx.fillRect(-1.2, -8 * b.size, 2.4, 16 * b.size); }
      ctx.restore();
    }
    if (age < LIFE) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
}
