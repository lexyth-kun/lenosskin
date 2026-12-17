import './gallery.css';

function setupReels() {
  const player = document.querySelector('.reels');
  const video = player.querySelector('video');
  const choices = player.querySelectorAll('[data-reel]');
  const play = player.querySelector('.reels__play');
  const sound = player.querySelector('.reels__sound');
  const fallback = player.querySelector('.note');
  const direct = fallback.querySelector('a');

  function select(choice) {
    video.pause();
    if (video.hasAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    }
    const path = '/assets/reels/' + choice.dataset.reel;
    video.poster = path + '.webp';
    direct.href = path + '.mp4';
    video.setAttribute('aria-label', 'Reels ' + choice.dataset.title);
    play.setAttribute('aria-label', 'Putar Reels ' + choice.dataset.title);
    for (const item of choices) item.setAttribute('aria-pressed', String(item === choice));
    video.controls = false;
    fallback.hidden = true;
    play.hidden = false;
  }

  for (const choice of choices) {
    choice.addEventListener('click', () => {
      if (choice.getAttribute('aria-pressed') !== 'true') select(choice);
    });
  }

  function showFallback() {
    fallback.hidden = false;
    play.hidden = false;
    video.controls = false;
  }
  play.addEventListener('click', async () => {
    fallback.hidden = true;
    play.hidden = true;
    video.controls = true;
    if (!video.hasAttribute('src') || video.error) video.src = direct.href;
    try {
      await video.play();
    } catch (error) {
      if (error.name !== 'AbortError') showFallback();
    }
  });
  video.addEventListener('error', showFallback);
  video.addEventListener('ended', () => {
    video.controls = false;
    play.hidden = false;
  });
  sound.addEventListener('click', () => { video.muted = !video.muted; });
  video.addEventListener('volumechange', () => {
    sound.classList.toggle('audible', !video.muted);
    sound.setAttribute('aria-label', video.muted ? 'Aktifkan suara' : 'Bisukan suara');
  });
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) video.pause();
  });
  observer.observe(video);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) video.pause();
  });
  return video;
}

export function initGallery(lenis) {
  const video = setupReels();
  const viewer = document.querySelector('.viewer');
  if (!viewer.showModal) return; // Older browsers can still open the full-size links.
  const cards = [...document.querySelectorAll('.design')];
  const zoom = viewer.querySelector('.viewer__zoom');
  const pane = viewer.querySelector('.viewer__image');
  const photo = new Image();
  let index = 0;

  function setZoom(on) {
    pane.classList.toggle('zoomed', on);
    zoom.setAttribute('aria-pressed', String(on));
    zoom.textContent = on ? 'Perkecil' : 'Perbesar';
    pane.scrollTop = 0;
    pane.scrollLeft = (pane.scrollWidth - pane.clientWidth) / 2;
  }
  function display(i) {
    index = (i + cards.length) % cards.length;
    const card = cards[index];
    photo.src = card.href;
    photo.alt = card.querySelector('img').alt;
    if (!photo.isConnected) pane.append(photo);
    viewer.querySelector('#design-title').textContent = card.textContent.trim();
    setZoom(false);
  }
  cards.forEach((card, i) => card.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    video.pause();
    display(i);
    lenis?.stop();
    viewer.showModal();
  }));
  for (const button of viewer.querySelectorAll('[data-step]')) {
    button.addEventListener('click', () => display(index + Number(button.dataset.step)));
  }
  viewer.addEventListener('keydown', (event) => {
    if (event.target === pane && pane.classList.contains('zoomed')) return;
    if (event.key === 'ArrowRight') display(index + 1);
    if (event.key === 'ArrowLeft') display(index - 1);
  });
  function toggleZoom() { setZoom(!pane.classList.contains('zoomed')); }
  zoom.addEventListener('click', toggleZoom);
  photo.addEventListener('click', toggleZoom);
  viewer.querySelector('.viewer__close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', (event) => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener('close', () => lenis?.start());
}
