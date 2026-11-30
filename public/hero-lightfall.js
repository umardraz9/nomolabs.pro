(() => {
  const stage = document.querySelector('.hero-stage');
  if (!stage) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'hero-lightfall';
  canvas.setAttribute('aria-hidden', 'true');
  stage.prepend(canvas);
  const context = canvas.getContext('2d');
  if (!context) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0, height = 0, frame = 0, visible = false;
  const trails = Array.from({length: 40}, (_, index) => ({
    x: (index + 0.5) / 40,
    phase: (index * 0.618) % 1,
    speed: 0.035 + (index % 5) * 0.006,
    length: 0.22 + (index % 4) * 0.045
  }));
  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    paint(0);
  }
  function position(trail, progress, time = 0) {
    const bend = (trail.x - 0.5) * width * 0.38;
    const sway = Math.sin(time * 0.00022 + trail.phase * Math.PI * 2) * width * 0.018;
    return [trail.x * width + bend * progress * progress + sway * progress, progress * height];
  }
  function paint(time) {
    context.clearRect(0, 0, width, height);
    const clock = reduced.matches ? 0 : time;
    const sourceX = width * (0.5 + Math.sin(clock * 0.00012) * 0.12);
    const halo = context.createRadialGradient(sourceX, 0, 0, sourceX, 0, width * 0.65);
    halo.addColorStop(0, 'rgba(133,167,222,.20)');
    halo.addColorStop(0.4, 'rgba(173,157,214,.08)');
    halo.addColorStop(1, 'rgba(173,157,214,0)');
    context.fillStyle = halo;
    context.fillRect(0, 0, width, height);
    trails.forEach((trail, index) => {
      const progress = reduced.matches ? trail.phase : (trail.phase + time * 0.001 * trail.speed) % 1.3;
      const start = Math.max(0, progress - trail.length);
      const end = Math.min(1, progress);
      if (start >= end) return;
      const from = position(trail, start, clock), to = position(trail, end, clock);
      const gradient = context.createLinearGradient(...from, ...to);
      const color = index % 2 ? '93,105,193' : '72,139,151';
      gradient.addColorStop(0, 'rgba(' + color + ',0)');
      gradient.addColorStop(1, 'rgba(' + color + ',.44)');
      context.strokeStyle = gradient;
      context.lineWidth = index % 4 === 0 ? 1.6 : 0.8;
      context.beginPath();
      for (let step = 0; step <= 16; step++) {
        const point = position(trail, start + (end - start) * step / 16, clock);
        if (step === 0) context.moveTo(...point);
        else context.lineTo(...point);
      }
      context.stroke();
      const glow = context.createRadialGradient(...to, 0, ...to, 12);
      glow.addColorStop(0, 'rgba(' + color + ',.28)');
      glow.addColorStop(1, 'rgba(' + color + ',0)');
      context.fillStyle = glow;
      context.fillRect(to[0] - 12, to[1] - 12, 24, 24);
      context.fillStyle = 'rgba(' + color + ',.48)';
      context.beginPath();
      context.arc(...to, 1.5, 0, Math.PI * 2);
      context.fill();
    });
  }
  function tick(time) {
    frame = 0;
    paint(time);
    if (visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (visible && !document.hidden) {
      if (reduced.matches) paint(0);
      else frame = requestAnimationFrame(tick);
    }
  }
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; sync(); }).observe(stage);
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
})();
