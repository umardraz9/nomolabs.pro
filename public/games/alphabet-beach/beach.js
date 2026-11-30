const gallery = document.querySelector('.beach-gallery');
const lightbox = document.querySelector('.beach-lightbox');

if (gallery && lightbox && typeof lightbox.showModal === 'function') {
  const enlargedImage = lightbox.querySelector('img');
  const caption = lightbox.querySelector('figcaption');

  gallery.addEventListener('click', (event) => {
    const link = event.target.closest('figure a');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    const thumbnail = link.querySelector('img');
    event.preventDefault();
    enlargedImage.src = link.href;
    enlargedImage.alt = thumbnail.alt;
    caption.textContent = link.closest('figure').querySelector('figcaption').textContent;
    lightbox.showModal();
  });
}

const stack = document.querySelector('.beach-stack');

if (stack) {
  const cards = [...stack.querySelectorAll('.beach-stack-card')];
  const outro = stack.querySelector('.beach-stack-outro');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const preview = new URLSearchParams(location.search).has('card');
  const screenshots = document.querySelector('.beach-all-screenshots');
  let frame = 0;
  let startedAt = null;

  function renderStack(progress) {
    const position = progress * cards.length;
    const active = Math.min(Math.floor(position), cards.length - 1);
    const step = position - active;
    outro.hidden = active !== cards.length - 1 || step < 0.55;

    cards.forEach((card, index) => {
      const depth = index - active - step;
      card.style.visibility = index > active + 3 ? "hidden" : "";
      if (index < active) {
        card.style.transform = 'translate(-50%, -250%) rotateX(35deg)';
      } else if (index === active) {
        card.style.transform = `translate(-50%, ${-50 - step * 150}%) rotateX(${step * 35}deg)`;
      } else {
        card.style.transform = `translate(-50%, ${-50 + depth * 5}%) scale(${1 - depth * 0.075})`;
      }
    });
  }

  function drawStack(time) {
    frame = 0;
    if (preview) {
      startedAt ??= time;
      renderStack(Math.min(((time - startedAt) % 7000) / 6000, 1));
      frame = requestAnimationFrame(drawStack);
    } else {
      const bounds = stack.getBoundingClientRect();
      const distance = Math.max(bounds.height - innerHeight, 1);
      renderStack(Math.max(0, Math.min(-bounds.top / distance, 1)));
    }
  }

  function scheduleStack() {
    if (!frame && !reducedMotion.matches) frame = requestAnimationFrame(drawStack);
  }

  function configureStack() {
    cancelAnimationFrame(frame);
    frame = 0;
    startedAt = null;
    document.body.classList.toggle('beach-stack-preview', preview);
    stack.hidden = reducedMotion.matches && !preview;
    screenshots.querySelector(".beach-screenshot-category").open = stack.hidden;
    screenshots.open = stack.hidden || location.hash === '#all-game-screenshots';
    renderStack(0);
    scheduleStack();
  }

  stack.querySelectorAll('a[href="#all-game-screenshots"]').forEach((link) => {
    link.addEventListener('click', () => { screenshots.open = true; });
  });
  addEventListener('scroll', scheduleStack, { passive: true });
  addEventListener('resize', scheduleStack);
  reducedMotion.addEventListener('change', configureStack);
  configureStack();
}
