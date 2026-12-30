// Each thumbnail also links directly to the full-size still without JavaScript.
for (const reel of document.querySelectorAll('.reel')) {
  const items = [...reel.querySelectorAll('.reel-strip a')];
  const strip = reel.querySelector('.reel-strip');
  const zoom = reel.querySelector('.reel-view');
  const modal = reel.querySelector('dialog');
  const image = zoom.querySelector('img');
  const enlarged = modal.querySelector('img');
  let current = 0;

  function show(index) {
    items[current].removeAttribute('aria-current');
    current = (index + items.length) % items.length;
    const item = items[current];
    item.setAttribute('aria-current', 'true');
    image.src = item.href;
    image.alt = item.getAttribute('aria-label');
    if (modal.open) {
      enlarged.src = image.src;
      enlarged.alt = image.alt;
    }
    reel.querySelectorAll('[data-caption]').forEach((el) => (el.textContent = image.alt));
    reel
      .querySelectorAll('[data-counter]')
      .forEach((el) => (el.textContent = `${current + 1} / ${items.length}`));
    const offset = item.getBoundingClientRect().left - strip.getBoundingClientRect().left;
    if (offset < 0 || offset + item.offsetWidth > strip.clientWidth) {
      strip.scrollLeft += offset - (strip.clientWidth - item.offsetWidth) / 2;
    }
  }

  items.forEach((item, i) =>
    item.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(i);
    })
  );
  reel
    .querySelectorAll('[data-step]')
    .forEach((button) =>
      button.addEventListener('click', () => show(current + Number(button.dataset.step)))
    );
  zoom.addEventListener('click', () => {
    modal.showModal();
    show(current);
  });
  modal.querySelector('[data-close]').addEventListener('click', () => modal.close());
  modal.addEventListener('click', (event) => {
    if (event.target === modal && !modal.matches(':hover')) modal.close();
  });
  reel.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(current + (event.key === 'ArrowLeft' ? -1 : 1));
    if (strip.contains(event.target)) items[current].focus({ preventScroll: true });
  });
}
