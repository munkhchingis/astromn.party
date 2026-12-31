const byId = (id) => document.getElementById(id);
const modal = byId('modal');
const modalBody = byId('modal-body');
const modalBackdrop = byId('modal-backdrop');
const modalClose = modal.querySelector('.close');
const nativeDialog = typeof modal.showModal === 'function';
let modalTrigger;
const video = byId('hero-video');
const galleries = {image:byId('photos'), video:byId('videos')};
const currency = new Intl.NumberFormat('mn-MN');
const money = (price) => currency.format(price) + ' ₮';
let media = [];
let galleryLoaded = false;
try { localStorage.removeItem('astromn-cart'); } catch {}

function element(tag, className, content) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (content !== undefined) item.textContent = content;
  return item;
}

function show(title, ...children) {
  const heading = element('h2', '', title);
  heading.id = 'modal-title';
  modalBody.replaceChildren(heading, ...children);
  if (!modal.hasAttribute('open')) {
    if (nativeDialog) modal.showModal();
    else {
      modalTrigger = document.activeElement;
      modal.classList.add('modal-fallback');
      modal.setAttribute('open', '');
      modalBackdrop.hidden = false;
      modalClose.focus();
    }
  }
  modal.scrollTop = 0;
}

function pager(count, render, label) {
  const controls = element('div', 'slide-controls');
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', label);
  controls.hidden = count < 2;
  const previous = element('button', 'outline', 'Өмнөх');
  const next = element('button', 'outline', 'Дараах');
  previous.type = next.type = 'button';
  const position = element('span', 'muted');
  position.setAttribute('role', 'status');
  let current = 0;
  function go(index) {
    if (!count) return;
    current = (index + count) % count;
    position.textContent = (current + 1) + ' / ' + count;
    render(current);
  }
  previous.onclick = () => go(current - 1);
  next.onclick = () => go(current + 1);
  controls.append(previous, position, next);
  return {controls, go};
}

function openSlides(items, index, render, label) {
  const viewport = element('div', 'slide-viewport');
  const slides = pager(items.length, (current) => {
    const item = items[current];
    modalBody.querySelector('h2').textContent = item.title;
    viewport.querySelectorAll('audio, video').forEach((player) => player.pause());
    viewport.replaceChildren(...render(item));
  }, label);
  show(items[index].title, viewport, slides.controls);
  slides.go(index);
}

async function api(url, options) {
  const response = await fetch(url, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Үйлдэл амжилтгүй боллоо.');
  return result;
}

// Hero: the admin's hero videos play in the background, always starting with the one marked
// "plays first", then one after another. No controls. With "reduce motion" the video is never
// downloaded and the still space photo (CSS background) shows instead.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const mediaRequest = api('/api/media'); // shared with the gallery below
let heroClips = [];
let heroClip = 0;
let heroMode = 'none';

function playHero() {
  if (heroMode !== 'video' || reducedMotion.matches || document.hidden) return;
  if (!video.getAttribute('src')) video.src = heroClips[heroClip].src;
  video.play().catch(() => {
    // Autoplay blocked (e.g. battery saver): start on the visitor's first tap or key press.
    document.addEventListener('pointerdown', playHero, {once:true});
    document.addEventListener('keydown', playHero, {once:true});
  });
}

function stopHero() {
  video.pause();
  video.classList.remove('is-playing');
  video.removeAttribute('src');
  video.load();
}

video.addEventListener('playing', () => video.classList.add('is-playing'));
video.addEventListener('error', () => video.classList.remove('is-playing'));
video.addEventListener('ended', () => {
  heroClip = (heroClip + 1) % heroClips.length;
  video.src = heroClips[heroClip].src;
  playHero();
});
document.addEventListener('visibilitychange', playHero);
reducedMotion.addEventListener('change', () => reducedMotion.matches ? stopHero() : playHero());

api('/api/hero-videos').catch(() => [{src:'/hero-video'}]).then((clips) => {
  if (!clips.length) return;
  heroMode = 'video';
  heroClips = clips;
  video.loop = clips.length < 2;
  playHero();
});

function clearModal() {
  modalBody.querySelectorAll('audio, video').forEach((player) => player.pause());
  modalBody.replaceChildren();
}

function closeModal() {
  if (nativeDialog) modal.close();
  else {
    modal.removeAttribute('open');
    modalBackdrop.hidden = true;
    clearModal();
    modalTrigger?.focus();
  }
}

modalClose.onclick = modalBackdrop.onclick = closeModal;
modal.addEventListener('close', () => {
  if (!modal.hasAttribute('open')) clearModal();
});
if (!nativeDialog) {
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modal.hasAttribute('open')) closeModal();
  });
}
modal.addEventListener('click', (event) => {
  if (event.target !== modal) return;
  const box = modal.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) closeModal();
});

function mediaNode(item, preview, autoplay = false) {
  if (item.youtubeId) {
    if (preview) {
      const thumbnail = element('img', 'cover');
      thumbnail.src = 'https://i.ytimg.com/vi/' + item.youtubeId + '/hqdefault.jpg';
      thumbnail.alt = '';
      thumbnail.loading = 'lazy';
      thumbnail.addEventListener('error', () => thumbnail.removeAttribute('src'), {once:true});
      return thumbnail;
    }
    const frame = element('iframe', 'youtube-player');
    frame.src = 'https://www.youtube-nocookie.com/embed/' + item.youtubeId;
    frame.title = item.title;
    frame.allowFullscreen = true;
    frame.allow = 'encrypted-media; picture-in-picture';
    if (autoplay) {
      const options = new URLSearchParams({
        autoplay:'1', mute:'1', playsinline:'1', enablejsapi:'1', origin:location.origin
      });
      frame.src += '?' + options;
      frame.allow += '; autoplay';
    }
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    return frame;
  }
  const node = element(item.type === 'video' ? 'video' : 'img', preview ? 'cover' : '');
  if (item.type === 'video') {
    node.defaultMuted = autoplay;
    node.muted = preview || autoplay;
    node.autoplay = autoplay;
    node.playsInline = true;
    node.preload = autoplay ? 'auto' : 'metadata';
    node.controls = !preview;
  } else {
    node.alt = item.title;
    node.loading = preview ? 'lazy' : 'eager';
    node.classList.add('gallery-image');
    node.draggable = false;
    node.addEventListener('contextmenu', (event) => event.preventDefault());
  }
  node.src = item.src;
  return node;
}

function externalLink(url, label) {
  const link = element('a', 'outline', label);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function mediaSlide(item) {
  const details = element('div', 'media-details');
  const content = [mediaNode(item, false), element('p', 'muted', item.author)];
  if (item.youtubeId) {
    content.push(externalLink('https://www.youtube.com/watch?v=' + item.youtubeId, 'YouTube дээр үзэх'));
  }
  if (item.type === 'video' && item.id) content.push(videoShareControls(item.id, 'gallery-video', item.title));
  if (item.id) loadMediaDetails(item, details);
  return [...content, details];
}

const bortleLabels = {
  '1':'Онцгой харанхуй тэнгэр',
  '2':'Жинхэнэ харанхуй тэнгэр',
  '3':'Хөдөөний тэнгэр',
  '4':'Хөдөө / захын шилжилт',
  '5':'Хотын зах',
  '6':'Гэрэлтэй хотын зах',
  '7':'Хот / захын шилжилт',
  '8':'Хотын тэнгэр',
  '9':'Хотын төв',
};

function astroTechCard(data) {
  const rows = [
    ['Телескоп / Дуран', data.telescope],
    ['Камер', data.camera],
    ['Суурь (Mount)', data.mount],
    ['Шүүлтүүр / Нэмэлт', data.filters],
    ['Авалтын тохиргоо', data.exposure],
    ['Байршил', data.location],
    ['Авсан огноо', data.capturedDate ? data.capturedDate.replaceAll('-', '.') : ''],
    ['Гэрлийн бохирдол', data.bortle ? 'Bortle ' + data.bortle + (bortleLabels[data.bortle] ? ' — ' + bortleLabels[data.bortle] : '') : ''],
  ].filter(([, value]) => Boolean(value));
  if (!rows.length) return null;
  const card = element('section', 'astro-tech-card');
  const head = element('div', 'astro-tech-head');
  head.append(element('h3', '', 'Техник хангамж ба зураг авалт'));
  if (data.bortle) {
    const badge = element('span', 'bortle-badge', 'Bortle ' + data.bortle);
    badge.dataset.bortle = data.bortle;
    head.append(badge);
  }
  const grid = element('dl', 'astro-tech-grid');
  for (const [label, value] of rows) {
    const item = element('div', 'astro-tech-item');
    item.append(element('dt', '', label), element('dd', '', value));
    grid.append(item);
  }
  card.append(head, grid);
  return card;
}

async function loadMediaDetails(item, details) {
  try {
    const endpoint = '/api/media/' + item.id;
    const data = await api(endpoint);
    const {description, bank, holder, account, comments, primary, imageSrc, video, audioSrc} = data;
    if (!details.isConnected) return;
    if (item.type === 'image') {
      if (primary?.type === 'video') details.append(...videoContent(primary.youtubeId
        ? {type:'youtube',id:primary.youtubeId,url:'https://www.youtube.com/watch?v=' + primary.youtubeId}
        : {type:'file',url:primary.src}, item.title));
      else details.append(...videoContent(video, item.title));
    } else {
      const photo = primary?.type === 'image' ? primary.src : imageSrc;
      if (photo) details.append(mediaNode({type:'image',src:photo,title:item.title}, false));
    }
    const techCard = astroTechCard(data);
    if (techCard) details.append(techCard);
    if (description) details.append(element('p', 'preserve-lines', description));
    if (audioSrc) details.append(...audioContent(audioSrc));
    if (account) {
      const donation = element('section', 'donation-details');
      donation.append(element('h3', '', 'Хандивын данс'),
        element('p', 'muted', bank + ' · ' + holder),
        element('p', 'account-number', account));
      details.append(donation);
    }
    if (item.type === 'image') details.append(commentSection(comments || [], endpoint + '/comments'));
  } catch {
    details.textContent = 'Тайлбарыг ачаалж чадсангүй.';
  }
}

function audioContent(src) {
  if (!src) return [];
  const audio = element('audio', 'gallery-audio');
  audio.controls = true;
  audio.preload = 'none';
  audio.setAttribute('aria-label', 'Аудио тайлбар');
  audio.src = src;
  return [element('h3', '', 'Аудио тайлбар'), audio];
}

function videoShareControls(id, kind, title) {
  const url = new URL('/', location.origin);
  url.hash = new URLSearchParams({[kind]:id}).toString();
  const group = element('div', 'video-share-controls');
  const link = element('input');
  link.type = 'url';
  link.readOnly = true;
  link.value = url.href;
  link.setAttribute('aria-label', 'Видео үзэх холбоос');
  const copy = element('button', 'outline', 'Холбоос хуулах');
  const status = element('span', 'muted');
  status.setAttribute('role', 'status');
  if (['localhost','127.0.0.1','[::1]'].includes(url.hostname)) {
    group.append(element('p', 'muted', 'Өөр төхөөрөмжөөс үзэхийн тулд сайтыг сүлжээнд хандах хаягаар нээнэ үү.'));
  }
  link.onclick = () => link.select();
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(url.href);
      status.textContent = 'Холбоосыг хууллаа.';
    } catch {
      link.focus();
      link.select();
      status.textContent = 'Сонгосон холбоосыг хуулна уу.';
    }
  };
  group.append(link, copy);
  if (navigator.share) {
    const share = element('button', 'outline', 'Илгээх');
    share.onclick = async () => {
      try { await navigator.share({title, url:url.href}); }
      catch (error) {
        if (error.name !== 'AbortError') status.textContent = 'Холбоосыг хуулж илгээнэ үү.';
      }
    };
    group.append(share);
  }
  group.append(status);
  return group;
}

function showSharedVideo({id,title,src}) {
  show(title, mediaNode({type:'video',src,title}, false), videoShareControls(id, 'watch', title));
}

byId('share-video').onclick = () => {
  const form = element('form');
  const titleLabel = element('label', '', 'Видеоны нэр');
  const title = element('input');
  title.name = 'title';
  title.required = true;
  title.maxLength = 80;
  titleLabel.append(title);
  const videoLabel = element('label', '', 'MP4 эсвэл WebM видео · 50 МБ хүртэл');
  const file = element('input');
  file.type = 'file';
  file.name = 'video';
  file.accept = 'video/mp4,video/webm,.mp4,.webm';
  file.required = true;
  videoLabel.append(file);
  const submit = element('button', 'button primary', 'Байршуулж, холбоос авах');
  const status = element('p', 'muted');
  status.setAttribute('role', 'status');
  form.append(titleLabel, videoLabel, submit, status);
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (file.files[0].size > 50 * 1024 * 1024) {
      status.textContent = 'Видео 50 МБ-аас хэтэрсэн байна.';
      return;
    }
    submit.disabled = true;
    status.textContent = 'Видеог байршуулж байна…';
    try {
      const item = await api('/api/shared-videos', {method:'POST',body:new FormData(form)});
      if (form.isConnected) showSharedVideo(item);
    } catch (error) {
      status.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  };
  show('Видео илгээх', element('p', 'muted', 'Холбоосыг авсан хүн видеог сайтаас шууд үзнэ.'), form);
};

async function openVideoLink() {
  const hash = location.hash;
  const query = new URLSearchParams(hash.slice(1));
  const shared = query.get('watch');
  const gallery = query.get('gallery-video');
  if (!shared && !gallery) return;
  try {
    if (shared) {
      const item = await api('/api/shared-videos/' + encodeURIComponent(shared));
      if (location.hash === hash) showSharedVideo(item);
      return;
    }
    const item = await api('/api/media/' + encodeURIComponent(gallery)).then(({primary,video}) => {
        if (primary?.type === 'video') return primary;
        if (primary && video) return {...primary,type:'video',src:video.url,youtubeId:video.id};
      });
    if (!item) throw new Error('Видео олдсонгүй.');
    if (location.hash === hash) show(item.title, ...mediaSlide(item));
  } catch {
    if (location.hash === hash) show('Видео олдсонгүй.');
  }
}

window.addEventListener('hashchange', openVideoLink);

const galleryZoom = element('div', 'gallery-zoom');
galleryZoom.hidden = true;
galleryZoom.setAttribute('aria-hidden', 'true');
document.body.append(galleryZoom);

function hideGalleryZoom() {
  galleryZoom.hidden = true;
  galleryZoom.replaceChildren();
}

function showGalleryZoom(thumbnail, item) {
  const edge = 12;
  const box = thumbnail.getBoundingClientRect();
  const width = Math.min(box.width * 1.55, 620, window.innerWidth - edge * 2);
  const height = Math.min(width * 0.75, window.innerHeight - edge * 2);
  const left = Math.min(Math.max(edge, box.left + (box.width - width) / 2), window.innerWidth - width - edge);
  const top = Math.min(Math.max(edge, box.top + (box.height - height) / 2), window.innerHeight - height - edge);
  Object.assign(galleryZoom.style, {width:width + 'px', height:height + 'px', left:left + 'px', top:top + 'px'});
  const image = mediaNode(item, false);
  image.alt = '';
  galleryZoom.replaceChildren(image);
  galleryZoom.hidden = false;
}

window.addEventListener('scroll', hideGalleryZoom, {passive:true});
window.addEventListener('resize', hideGalleryZoom);

function renderGallery(type) {
  hideGalleryZoom();
  const section = galleries[type];
  const gallery = section.querySelector('.grid');
  const visible = media.filter((item) => item.type === type);
  const status = section.querySelector('[role=status]');
  if (!visible.length) {
    status.textContent = !galleryLoaded ? 'Уншиж байна…' : status.dataset.error ||
      (type === 'image' ? 'Одоогоор зураг нийтлээгүй байна.' : 'Одоогоор видео нийтлээгүй байна.');
  } else if (!status.dataset.error) status.textContent = '';
  const pageSize = 6;
  const pages = pager(Math.ceil(visible.length / pageSize), (page) => {
    const start = page * pageSize;
    gallery.replaceChildren(...visible.slice(start, start + pageSize).map((item, index) => {
      const card = element('article', 'card');
      const thumbnail = element('button', 'media');
      thumbnail.setAttribute('aria-label', item.title + ' үзэх');
      thumbnail.append(mediaNode(item, true));
      if (item.youtubeId) thumbnail.append(element('span', '', 'YouTube'));
      if (item.type === 'image') {
        thumbnail.classList.add('gallery-photo');
        thumbnail.addEventListener('pointerenter', (event) => {
          if (event.pointerType === 'mouse') showGalleryZoom(thumbnail, item);
        });
        thumbnail.addEventListener('pointerleave', hideGalleryZoom);
      }
      thumbnail.onclick = () => {
        hideGalleryZoom();
        openSlides(visible, start + index, mediaSlide, 'Галерейн бүтээл гүйлгэх');
      };
      const body = element('div', 'card-body');
      body.append(element('h3', '', item.title), element('p', '', item.author));
      const meta = [item.location, item.bortle ? 'Bortle ' + item.bortle : ''].filter(Boolean).join(' · ');
      if (meta) body.append(element('p', 'gallery-meta', meta));
      card.append(thumbnail, body);
      return card;
    }));
  }, 'Галерейн хуудас');
  gallery.replaceChildren();
  section.querySelector('.gallery-pages').replaceChildren(pages.controls);
  pages.go(0);
}

let publishedFreePhotos = [];
let freePhotoTimer;
let freePhotosPlaying = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function renderFreePhotos() {
  const photos = publishedFreePhotos.length ? publishedFreePhotos : media.filter((item) => item.type === 'image').slice(0, 4);
  const slideshow = byId('free-photo-slideshow');
  const button = byId('free-photo');
  const controls = byId('free-photo-controls');
  const toggle = byId('free-photo-play');
  let current = 0;

  clearInterval(freePhotoTimer);
  byId('free-photos-panel').hidden = !photos.length;
  slideshow.hidden = !photos.length;
  controls.hidden = photos.length < 2;
  if (!photos.length) return;

  function showPhoto(index) {
    current = (index + photos.length) % photos.length;
    const item = photos[current];
    button.setAttribute('aria-label', item.title + ' үзэх');
    button.replaceChildren(mediaNode(item, true));
  }

  function updatePlayback() {
    clearInterval(freePhotoTimer);
    toggle.textContent = freePhotosPlaying ? 'Түр зогсоох' : 'Тоглуулах';
    if (!freePhotosPlaying || photos.length < 2) return;
    freePhotoTimer = setInterval(() => {
      if (!document.hidden && !modal.hasAttribute('open') && !slideshow.matches(':hover, :focus-within')) {
        showPhoto(current + 1);
      }
    }, 5000);
  }

  button.onclick = () => openSlides(photos, current, mediaSlide, 'Чөлөөт зураг гүйлгэх');
  byId('free-photo-previous').onclick = () => showPhoto(current - 1);
  byId('free-photo-next').onclick = () => showPhoto(current + 1);
  toggle.onclick = () => {
    freePhotosPlaying = !freePhotosPlaying;
    updatePlayback();
  };
  showPhoto(Math.floor(Math.random() * photos.length)); // a different first photo each visit
  updatePlayback();
}

async function refreshGallery() {
  let message = '';
  try {
    media = await mediaRequest;
  } catch {
    message = 'Галерейг ачаалж чадсангүй. Хуудсаа дахин ачаалж үзнэ үү.';
  }
  galleryLoaded = true;
  for (const [type, section] of Object.entries(galleries)) {
    const status = section.querySelector('[role=status]');
    status.dataset.error = message;
    status.textContent = message;
    renderGallery(type);
  }
  if (!publishedFreePhotos.length) renderFreePhotos();
}

async function loadFreePhotos() {
  try {
    publishedFreePhotos = await api('/api/free-photos');
    if (publishedFreePhotos.length) renderFreePhotos();
  } catch {}
}

function wireForm(form, submit) {
  const status = form.querySelector('[role=status]');
  const button = form.querySelector('button[type=submit]');
  form.onsubmit = async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = 'Түр хүлээнэ үү…';
    try {
      await submit(new FormData(form));
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  };
}

function videoContent(video, title) {
  if (!video) return [];
  if (video.type === 'youtube') return [
    mediaNode({youtubeId:video.id,title}, false),
    externalLink(video.url, 'YouTube дээр үзэх'),
  ];
  if (video.type === 'file') return [mediaNode({type:'video',src:video.url}, false)];
  return [externalLink(video.url, 'Видеоны холбоос нээх')];
}

function articleContent({title,summary,body,source,imageSrc,video,audioSrc}, expandable = false) {
  const content = element('div', 'advice-detail');
  if (imageSrc) content.append(mediaNode({type:'image',src:imageSrc,title}, false));
  if (expandable && summary && summary.trim() !== body?.trim()) {
    content.append(element('p', 'preserve-lines', summary));
  }
  if (!expandable && body) content.append(element('p', 'preserve-lines', body));
  content.append(...videoContent(video, title), ...audioContent(audioSrc));
  if (expandable && body) {
    const details = element('details', 'news-read-more');
    const toggle = element('summary', '', 'Дэлгэрэнгүй унших');
    const text = element('p', 'preserve-lines', body);
    text.lang = 'mn';
    details.append(toggle, text);
    content.append(details);
  }
  if (source) content.append(externalLink(source, expandable ? 'Эх нийтлэл (англиар)' : 'Эх сурвалж'));
  return content;
}

async function showAdvice(item) {
  const content = element('div', 'advice-detail', 'Уншиж байна…');
  show(item.title, content);
  try {
    content.replaceWith(articleContent({...await api('/api/advice/' + item.id),title:item.title}));
  } catch {
    content.textContent = 'Зөвлөгөөг ачаалж чадсангүй.';
  }
}

async function loadAdvice() {
  const list = byId('articles');
  try {
    const items = await api('/api/advice');
    for (const item of items) {
      const card = element('article', 'card');
      const button = element('button', 'outline', 'Дэлгэрэнгүй');
      button.type = 'button';
      button.onclick = () => showAdvice(item);
      card.append(element('h3', '', item.title), element('p', '', item.summary), button);
      list.append(card);
    }
  } catch {
    list.append(element('p', 'muted', 'Зөвлөгөөг ачаалж чадсангүй.'));
  }
}

function problemSlide(item) {
  const content = element('div', 'advice-detail');
  if (item.level) content.append(element('span', 'problem-level', item.level));
  if (item.imageSrc) content.append(mediaNode({type:'image', src:item.imageSrc, title:item.title}, false));
  content.append(element('p', 'preserve-lines', item.statement));
  const hasSolution = item.answer || item.explanation || item.video || item.audioSrc;
  if (hasSolution) {
    const details = element('details', 'news-read-more problem-solution');
    details.append(element('summary', '', 'Тайлбар ба хариу үзэх'));
    const solution = element('div');
    if (item.answer) {
      const answerBox = element('p', 'problem-answer');
      answerBox.append(element('strong', '', 'Хариу: '), document.createTextNode(item.answer));
      solution.append(answerBox);
    }
    if (item.explanation) solution.append(element('p', 'preserve-lines', item.explanation));
    solution.append(...videoContent(item.video, item.title + ' · Тайлбар'), ...audioContent(item.audioSrc));
    details.append(solution);
    content.append(details);
  }
  return [content];
}

async function loadProblems() {
  const list = byId('problems-list');
  const status = byId('problems-status');
  const pagesBox = byId('problems-pages');
  try {
    const items = await api('/api/problems');
    if (!items.length) {
      status.textContent = 'Одоогоор бодлого оруулаагүй байна.';
      pagesBox.replaceChildren();
      return;
    }
    status.textContent = '';
    const pageSize = 6;
    const pages = pager(Math.ceil(items.length / pageSize), (page) => {
      const start = page * pageSize;
      list.replaceChildren(...items.slice(start, start + pageSize).map((item, index) => {
        const card = element('article', 'card problem-card');
        if (item.imageSrc) {
          const thumb = element('img', 'cover');
          thumb.src = item.imageSrc;
          thumb.alt = item.title;
          thumb.loading = 'lazy';
          card.append(thumb);
        }
        const body = element('div', 'card-body');
        if (item.level) body.append(element('span', 'problem-level', item.level));
        const button = element('button', 'outline', item.explanation || item.answer || item.video || item.audioSrc ? 'Бодох · Тайлбар үзэх' : 'Бодлого үзэх');
        button.type = 'button';
        button.onclick = () => openSlides(items, start + index, problemSlide, 'Бодлого гүйлгэх');
        body.append(element('h3', '', item.title), element('p', 'problem-excerpt', item.statement), button);
        card.append(body);
        return card;
      }));
    }, 'Бодлогын хуудас');
    pagesBox.replaceChildren(pages.controls);
    pages.go(0);
  } catch {
    status.textContent = 'Бодлогуудыг ачаалж чадсангүй.';
  }
}

const newsDateFormat = new Intl.DateTimeFormat('en', {
  year:'numeric', month:'2-digit', day:'2-digit', timeZone:'Asia/Ulaanbaatar',
});
let newsRequest = 0;

function setupNewsDates() {
  const select = byId('news-date');
  const previous = byId('news-day-prev');
  const next = byId('news-day-next');
  const parts = newsDateFormat.formatToParts(new Date());
  const today = ['year', 'month', 'day'].map(type => parts.find(part => part.type === type).value).join('-');
  const anchor = Date.parse(today + 'T00:00:00Z');
  const choices = Array.from({length:11}, (_, daysAgo) => {
    const day = new Date(anchor - daysAgo * 86400000).toISOString().slice(0, 10);
    const label = (daysAgo === 0 ? 'Өнөөдөр · ' : daysAgo === 1 ? 'Өчигдөр · ' : '') + day.replaceAll('-', '.');
    const option = element('option', '', label);
    option.value = day;
    return option;
  });
  select.replaceChildren(...choices);
  function syncStepButtons() {
    if (previous) previous.disabled = select.selectedIndex >= select.options.length - 1;
    if (next) next.disabled = select.selectedIndex <= 0;
  }
  function selectByOffset(delta) {
    const target = select.selectedIndex + delta;
    if (target < 0 || target >= select.options.length) return;
    select.selectedIndex = target;
    syncStepButtons();
    loadNews(select.value);
  }
  select.addEventListener('change', () => {
    syncStepButtons();
    loadNews(select.value);
  });
  if (previous) previous.onclick = () => selectByOffset(1);
  if (next) next.onclick = () => selectByOffset(-1);
  syncStepButtons();
  loadNews(select.value);
}

async function loadNews(day) {
  const request = ++newsRequest;
  const list = byId('news-list');
  const status = byId('news-status');
  list.replaceChildren();
  byId('news-pages').replaceChildren();
  status.textContent = 'Мэдээг уншиж байна…';
  try {
    const items = await api('/api/news?date=' + encodeURIComponent(day));
    if (request !== newsRequest) return;
    if (!items.length) {
      status.textContent = 'Энэ өдөр нийтэлсэн мэдээ алга.';
      return;
    }
    status.textContent = '';
    const rows = items.map((item, index) => {
      const row = element('li', 'news-row');
      const parts = newsDateFormat.formatToParts(new Date(item.created));
      const dateText = ['year', 'month', 'day'].map((type) => parts.find((part) => part.type === type).value).join('.');
      const date = element('time', 'muted', dateText);
      date.dateTime = item.created;
      const button = element('button', 'news-link', item.title);
      button.type = 'button';
      button.onclick = () => openSlides(items, index, (article) => [articleContent(article, true)], 'Мэдээ гүйлгэх');
      const title = element('h3');
      title.append(button);
      const photo = element('img', 'news-thumbnail');
      photo.src = item.imageSrc || '';
      photo.alt = '';
      photo.loading = 'lazy';
      if (item.imageSrc) row.append(photo);
      else if (item.video) row.append(element('span', 'muted', 'Видео мэдээ'));
      row.append(date, title, element('p', 'muted news-summary', item.summary));
      return row;
    });
    const pageSize = 5;
    const pages = pager(Math.ceil(rows.length / pageSize), (page) => {
      list.replaceChildren(...rows.slice(page * pageSize, (page + 1) * pageSize));
    }, 'Мэдээний хуудас');
    byId('news-pages').replaceChildren(pages.controls);
    pages.go(0);
  } catch {
    if (request === newsRequest) status.textContent = 'Мэдээг ачаалж чадсангүй.';
  }
}

let youtubeAdApi;

function startYouTubeAd(frame) {
  const connect = () => {
    if (!frame.isConnected) return;
    new window.YT.Player(frame, {events:{onReady:({target}) => {
      if (target.getPlayerState() === 1) return;
      target.mute();
      target.playVideo();
    }}});
  };
  if (window.YT?.Player) {
    connect();
  } else {
    youtubeAdApi ??= new Promise((resolve) => {
      window.onYouTubeIframeAPIReady = resolve;
      const script = element('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      document.head.append(script);
    });
    youtubeAdApi.then(connect);
  }
}

async function loadAd(path, banner) {
  try {
    const ad = await api(path);
    if (!ad) return;
    banner.hidden = false;
    byId('ad-slot').hidden = false;
    if (ad.video) {
      const player = mediaNode({
        type:'video', src:ad.video.url, youtubeId:ad.video.id, title:ad.title
      }, false, true);
      player.setAttribute('aria-label', ad.title);
      banner.classList.add('ad-banner-video');
      banner.replaceChildren(player);
      if (ad.video.id) startYouTubeAd(player);
      else player.play().catch(() => {});
    } else if (ad.imageSrc) {
      const image = element('img');
      image.src = ad.imageSrc;
      image.alt = ad.title;
      image.width = 1200;
      image.height = 300;
      if (ad.link) {
        const link = externalLink(ad.link, '');
        link.className = '';
        link.append(image);
        banner.replaceChildren(link);
      } else banner.replaceChildren(image);
    } else {
      const title = element('strong', 'ad-banner-title', ad.title);
      if (ad.link) {
        const link = externalLink(ad.link, '');
        link.className = '';
        link.append(title);
        banner.replaceChildren(link);
      } else banner.replaceChildren(title);
    }
  } catch {}
}

function orderForm(item) {
  const unitPrice = item.price;
  const form = element('form');
  form.innerHTML = `
    <a class="outline order-contact" href="tel:+97691019601">
      <span>Админтай холбогдож захиалах</span>
      <strong>91019601</strong>
    </a>
    <p class="muted">Захиалгын хүсэлт бүртгэнэ. Төлбөр авахгүй.</p>
    <label>Тоо ширхэг<input name="quantity" type="number" min="1" max="10" step="1" value="1" required></label>
    <label>Нэр<input name="name" autocomplete="name" maxlength="80" required></label>
    <label>Утас<input name="phone" type="tel" autocomplete="tel" maxlength="24" required></label>
    <button type="submit" class="button primary">Захиалга бүртгэх</button>
    <p role="status"></p>
  `;
  const quantity = form.elements.quantity;
  const total = element('p', 'total');
  quantity.addEventListener('input', () => {
    total.textContent = quantity.validity.valid ? 'Нийт ' + money(unitPrice * quantity.valueAsNumber) : '';
  });
  total.textContent = 'Нийт ' + money(unitPrice);
  form.querySelector('button').before(total);
  wireForm(form, async (data) => {
    const qty = Number(data.get('quantity'));
    const result = await api('/api/orders', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({
        name:data.get('name'), phone:data.get('phone'),
        items:{[item.id]:qty}, quotedTotal:unitPrice * qty,
      }),
    });
    show('Хүсэлтийг бүртгэлээ', element('p', '', 'Захиалгын дугаар ' + result.id));
  });
  return form;
}

function productVideo(item) {
  const section = element('details', 'product-info product-video');
  const toggle = element('summary', '', 'Дурангийн бичлэг үзэх');
  const content = element('div');
  section.append(toggle, content);
  section.addEventListener('toggle', () => {
    if (section.open && !content.children.length) {
      content.append(mediaNode({youtubeId:item.youtubeId, title:item.name + ' · YouTube'}, false),
        externalLink('https://www.youtube.com/watch?v=' + item.youtubeId, 'YouTube дээр үзэх'));
    } else if (!section.open) {
      content.replaceChildren();
    }
  });
  return section;
}

function commentSection(comments, endpoint) {
  const section = element('section', 'comments-section');
  const list = element('ul', 'comment-list');
  const empty = element('p', 'muted', 'Одоогоор сэтгэгдэл алга.');
  const dateFormat = new Intl.DateTimeFormat('mn-MN', {dateStyle:'medium', timeZone:'Asia/Ulaanbaatar'});
  function renderComment(comment) {
    const row = element('li', 'comment-entry');
    const byline = element('div', 'comment-byline');
    const time = element('time', 'muted', dateFormat.format(new Date(comment.created)));
    time.dateTime = comment.created;
    byline.append(element('strong', '', comment.author), time);
    row.append(byline, element('p', 'preserve-lines', comment.body));
    return row;
  }
  empty.hidden = comments.length > 0;
  list.append(...comments.map(renderComment));
  const form = element('form');
  form.innerHTML = `
    <label>Харагдах нэр<input name="author" required maxlength="60"></label>
    <label>Сэтгэгдэл<textarea name="body" rows="3" required maxlength="1500"></textarea></label>
    <button type="submit" class="button primary">Сэтгэгдэл нийтлэх</button>
    <p role="status"></p>
  `;
  wireForm(form, async (data) => {
    const comment = await api(endpoint, {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(Object.fromEntries(data)),
    });
    list.prepend(renderComment(comment));
    empty.hidden = true;
    form.reset();
    form.querySelector('[role=status]').textContent = 'Сэтгэгдлийг нийтэллээ.';
  });
  section.append(element('h3', '', 'Сэтгэгдэл'), empty, list, form);
  return section;
}

async function showProduct(item) {
  const content = element('div', 'product-details');
  content.append(element('p', 'muted', 'Уншиж байна…'));
  show(item.name, content);
  try {
    const detail = await api('/api/products/' + item.id);
    const photos = element('ul', 'product-photo-list');
    const activePhoto = element('img', 'product-active-photo');
    const photoButtons = [];
    const photoSlides = pager(detail.images.length, (index) => {
      activePhoto.src = detail.images[index].src;
      activePhoto.alt = detail.name + ' · Зураг ' + (index + 1);
      photoButtons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
    }, 'Дурангийн зураг гүйлгэх');
    for (const [index, photo] of detail.images.entries()) {
      const row = element('li');
      const button = element('button', 'outline');
      button.type = 'button';
      button.setAttribute('aria-label', 'Зураг ' + (index + 1) + ' үзэх');
      button.onclick = () => photoSlides.go(index);
      const image = element('img', 'product-thumb');
      image.src = photo.src;
      image.alt = '';
      image.loading = 'lazy';
      button.append(image);
      row.append(button);
      photos.append(row);
      photoButtons.push(button);
    }

    const info = element('section', 'product-info');
    info.append(element('h3', '', 'Дурангийн мэдээлэл'),
      element('p', 'preserve-lines', detail.description),
      element('strong', 'product-price', money(detail.price)));
    const checkout = element('section', 'product-info');
    checkout.append(element('h3', '', 'Захиалах'), orderForm(detail));
    content.replaceChildren();
    if (photos.children.length) {
      content.append(activePhoto, photoSlides.controls);
      if (photos.children.length > 1) content.append(photos);
      photoSlides.go(0);
    }
    content.append(info);
    if (detail.youtubeId) content.append(productVideo(detail));
    content.append(checkout, commentSection(detail.comments, '/api/products/' + detail.id + '/comments'));
  } catch {
    content.textContent = 'Дурангийн мэдээллийг ачаалж чадсангүй.';
  }
}

function setupShopTrack(track) {
  const controls = byId('shop-controls');
  const previous = byId('shop-previous');
  const next = byId('shop-next');
  function updateControls() {
    const maxScroll = track.scrollWidth - track.clientWidth;
    controls.hidden = maxScroll <= 1;
    previous.disabled = track.scrollLeft <= 1;
    next.disabled = track.scrollLeft >= maxScroll - 1;
  }
  function move(direction) {
    const [first, second] = track.children;
    if (!second) return;
    const cardStep = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    const current = Math.round(track.scrollLeft / cardStep);
    track.scrollTo({
      left:(current + direction) * cardStep,
    });
  }
  previous.onclick = () => move(-1);
  next.onclick = () => move(1);
  track.addEventListener('scroll', updateControls, {passive:true});
  if (typeof ResizeObserver === 'function') new ResizeObserver(updateControls).observe(track);
  else window.addEventListener('resize', updateControls);
  updateControls();
}

const telescopeMark = '<svg class="product-placeholder" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M10 30 44 16l4 10-34 14z"/><path d="M48 26l6-2-4-10-6 2"/><path d="M30 34l-8 20M30 34l8 20M30 34v20"/></svg>';

async function loadShop() {
  const track = byId('products');
  const status = byId('shop-status');
  try {
    const products = await api('/catalog.json');
    for (const item of products) {
      const card = element('article', 'card');
      const heading = element('button', 'product-open');
      const cover = element('div', 'product-cover');
      heading.type = 'button';
      heading.onclick = () => showProduct(item);
      if (item.image) {
        const image = element('img');
        image.src = item.image;
        image.alt = '';
        image.loading = 'lazy';
        cover.append(image);
      } else {
        cover.insertAdjacentHTML('beforeend', telescopeMark);
      }
      const label = element('div', 'product-label');
      label.append(element('strong', '', item.name), element('span', 'product-card-price', money(item.price)));
      heading.append(cover, label);
      card.append(heading);
      track.append(card);
    }
    if (!products.length) status.textContent = 'Каталогт дуран алга байна.';
    setupShopTrack(track);
  } catch {
    status.textContent = 'Дэлгүүрийг ачаалж чадсангүй.';
  }
}

for (const type of Object.keys(galleries)) renderGallery(type);
refreshGallery();
loadFreePhotos();
openVideoLink();
loadShop();
setupNewsDates();
loadAd('/api/ad', byId('ad-banner'));
loadAd('/api/ad/2', byId('ad-banner-2'));
loadAdvice();
loadProblems();

const livePanel = byId('live-stream-panel');
if (livePanel) {
  const liveFrame = byId('iss-live-frame');
  const liveStatus = byId('live-stream-status');
  const liveToggle = byId('iss-live-expand');
  const liveLink = byId('live-stream-link');
  const liveSchedule = byId('live-stream-schedule');
  const liveAlternate = byId('iss-live-alternate');
  const liveDescription = byId('live-stream-description');
  const choices = {
    iss: {
      label:'ОУСС',
      description:'Олон улсын сансрын станцын гаднах камераар Дэлхийг ажиглана. Станц сүүдэрт орох, эсвэл холбоо шилжих үед дүрс түр тасарч болно.',
      watch:'https://www.youtube.com/watch?v=zY-ep8L9KGQ',
      schedule:'https://www.nasa.gov/live/',
      scheduleLabel:'NASA-ийн албан ёсны хуудас',
    },
    nasa: {
      label:'NASA',
      description:'NASA-ийн сансрын нислэг, судалгааны арга хэмжээ болон хөөргөлтийн албан ёсны дамжуулалт. Цаг, сэдвийг NASA-ийн хөтөлбөрөөс шалгана уу.',
      watch:'https://plus.nasa.gov/',
      schedule:'https://www.nasa.gov/live/',
      scheduleLabel:'NASA-ийн шууд хөтөлбөр',
    },
    spacex: {
      label:'SpaceX',
      description:'SpaceX-ийн хөөргөлт болон нислэгийн албан ёсны дамжуулалт. Тус компани YouTube-д зэрэг дамжуулахгүй үед хөөргөлтийн хуудас эсвэл X сувгаар нь үзэж болно.',
      watch:'https://www.spacex.com/launches',
      schedule:'https://x.com/SpaceX',
      scheduleLabel:'SpaceX-ийн албан ёсны X',
    },
  };
  let selected = 'iss';
  let alternate = false;
  let streams;
  let loading = true;

  function renderLive() {
    const choice = choices[selected];
    const stream = selected === 'iss' && alternate ? streams?.alternate : streams?.[selected];
    const id = stream?.id || (selected === 'iss' && !streams ? 'zY-ep8L9KGQ' : '');
    const playable = /^[\w-]{11}$/.test(id);
    const url = playable ? 'https://www.youtube-nocookie.com/embed/' + id + '?cc_load_policy=1&cc_lang_pref=mn&playsinline=1' : '';
    liveFrame.hidden = !playable;
    if (url && liveFrame.getAttribute('src') !== url) liveFrame.src = url;
    if (!url && liveFrame.hasAttribute('src')) liveFrame.removeAttribute('src');
    liveFrame.title = choice.label + ' шууд дамжуулалт';
    liveStatus.textContent = stream ? 'Одоо шууд' : loading ? 'Шууд төлөв шалгаж байна…' : 'Идэвхтэй YouTube дамжуулалт олдсонгүй';
    liveStatus.classList.toggle('is-live', Boolean(stream));
    liveDescription.textContent = choice.description;
    liveToggle.hidden = !playable;
    liveLink.href = playable ? 'https://www.youtube.com/watch?v=' + id : choice.watch;
    liveLink.textContent = playable || selected === 'iss' ? 'YouTube дээр үзэх' : selected === 'nasa' ? 'NASA+ дээр үзэх' : 'SpaceX хөөргөлт үзэх';
    liveSchedule.href = choice.schedule;
    liveSchedule.textContent = choice.scheduleLabel;
    liveAlternate.hidden = selected !== 'iss' || !streams?.alternate;
    liveAlternate.textContent = alternate ? 'Үндсэн камер' : 'Өөр камераар үзэх';
    for (const button of livePanel.querySelectorAll('[data-live-channel]')) {
      button.setAttribute('aria-pressed', String(button.dataset.liveChannel === selected));
    }
  }

  livePanel.addEventListener('click', event => {
    const button = event.target.closest('[data-live-channel]');
    if (!button) return;
    selected = button.dataset.liveChannel;
    alternate = false;
    renderLive();
  });
  liveAlternate.onclick = () => {
    alternate = !alternate;
    renderLive();
  };
  liveToggle.onclick = () => {
    const player = element('iframe', 'youtube-player');
    player.src = liveFrame.src;
    player.title = liveFrame.title;
    player.allow = liveFrame.allow;
    player.referrerPolicy = liveFrame.referrerPolicy;
    player.allowFullscreen = true;
    show(player.title, player, element('p', 'muted', choices[selected].description),
      externalLink(liveLink.href, liveLink.textContent));
  };

  async function refreshLive() {
    try { streams = await api('/api/live-streams'); }
    catch {}
    loading = false;
    if (alternate && !streams?.alternate) alternate = false;
    renderLive();
  }
  renderLive();
  refreshLive();
  setInterval(() => { if (!document.hidden) refreshLive(); }, 90_000);
}


// ---- Tonight's sky readout (hero) -------------------------------------------------------
// Moon phase from the mean synodic month counted from the new moon of 2000-01-06 18:14 UTC.
// Accurate to within about a day: enough to plan a dark-sky night, so values are labelled "≈".
const synodicMonth = 29.530588853;
const referenceNewMoon = Date.UTC(2000, 0, 6, 18, 14);
const ubClock = new Intl.DateTimeFormat('mn-MN', {hour:'2-digit', minute:'2-digit', hour12:false, timeZone:'Asia/Ulaanbaatar'});

function moonNow(date = new Date()) {
  const age = (((date - referenceNewMoon) / 86400000) % synodicMonth + synodicMonth) % synodicMonth;
  const lit = Math.round((1 - Math.cos(2 * Math.PI * age / synodicMonth)) / 2 * 100);
  const waxing = age < synodicMonth / 2;
  let name;
  if (age < 1.85 || age >= 27.68) name = 'Шинэ сар';
  else if (age < 7.38) name = 'Өсөж буй хавирган сар';
  else if (age < 9.23) name = 'Тал сар';
  else if (age < 14.77) name = 'Өсөж буй сар';
  else if (age < 16.61) name = 'Тэргэл сар';
  else if (age < 22.15) name = 'Буурч буй сар';
  else if (age < 23.99) name = 'Тал сар';
  else name = 'Буурч буй хавирган сар';
  return {age, lit, waxing, name, toNew:synodicMonth - age};
}

function renderSky() {
  const time = byId('sky-time');
  if (!time) return;
  time.textContent = ubClock.format(new Date());
  const moon = moonNow();
  byId('sky-moon').textContent = '≈' + moon.lit + '% · ' + moon.name;
  const dark = moon.age < 3 || moon.toNew < 3;
  byId('sky-dark').textContent = dark
    ? 'Одоо · сар бага, зураг авахад тохиромжтой'
    : 'Шинэ сар ≈' + Math.ceil(moon.toNew) + ' хоногийн дараа';
}
renderSky();
setInterval(() => { if (!document.hidden) renderSky(); }, 30_000);

// ---- Background sky ----------------------------------------------------------------------
// Sparse stars behind the page that twinkle softly and turn slowly around an off-screen
// celestial pole (one turn per 90 minutes), like the real sky. Still with "reduce motion";
// paused while the tab is hidden; about 30 frames per second.
(() => {
  const canvas = byId('sky');
  if (!canvas?.getContext) return;
  const context = canvas.getContext('2d');
  const turnPerMs = 2 * Math.PI / (90 * 60 * 1000);
  let stars = [], width, height, pole, arcStart, arcSpan, frame, lastDraw = 0;

  function build() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    pole = {x:-0.25 * width, y:-0.7 * height};
    const corners = [[0, 0], [width, 0], [0, height], [width, height]]
      .map(([x, y]) => ({r:Math.hypot(x - pole.x, y - pole.y), a:Math.atan2(y - pole.y, x - pole.x)}));
    const rMin = Math.min(...corners.map((c) => c.r)), rMax = Math.max(...corners.map((c) => c.r));
    arcStart = Math.min(...corners.map((c) => c.a)) - 0.05;
    arcSpan = Math.max(...corners.map((c) => c.a)) + 0.05 - arcStart;
    const count = Math.min(240, Math.round(width * height / 6500));
    stars = Array.from({length:count}, () => ({
      r:Math.sqrt(Math.random() * (rMax * rMax - rMin * rMin) + rMin * rMin),
      a:arcStart + Math.random() * arcSpan,
      size:Math.random() < 0.07 ? 1.6 : 0.6 + Math.random() * 0.7,
      base:0.16 + Math.random() * 0.42,
      speed:0.3 + Math.random() * 0.9,
      phase:Math.random() * Math.PI * 2,
      warm:Math.random() < 0.14,
    }));
  }

  function draw(time) {
    context.clearRect(0, 0, width, height);
    for (const star of stars) {
      const angle = arcStart + (((star.a - arcStart + time * turnPerMs) % arcSpan) + arcSpan) % arcSpan;
      const x = pole.x + star.r * Math.cos(angle);
      const y = pole.y + star.r * Math.sin(angle);
      if (x < -2 || y < -2 || x > width + 2 || y > height + 2) continue;
      const alpha = star.base * (0.7 + 0.3 * Math.sin(time / 1000 * star.speed + star.phase));
      context.fillStyle = (star.warm ? 'rgba(255,214,160,' : 'rgba(214,226,255,') + alpha.toFixed(3) + ')';
      if (star.size > 1.2) {
        context.beginPath();
        context.arc(x, y, star.size / 2, 0, Math.PI * 2);
        context.fill();
      } else context.fillRect(x, y, star.size, star.size);
    }
  }

  function loop(time) {
    frame = requestAnimationFrame(loop);
    if (time - lastDraw >= 33) { lastDraw = time; draw(time); }
  }

  function start() {
    cancelAnimationFrame(frame);
    if (reducedMotion.matches) draw(0);
    else if (!document.hidden) frame = requestAnimationFrame(loop);
  }

  build();
  start();
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { build(); start(); }, 150);
  });
  document.addEventListener('visibilitychange', start);
  reducedMotion.addEventListener('change', start);
})();

// ---- New Year season (15 Dec – 10 Jan) -----------------------------------------------------
// The logo bear wears a Santa hat. Snowflakes drift down over the page and settle on top of the footer, where the snow slowly
// builds up and slides off steep spots. The footer starts with a thin layer so the effect shows
// even before any flake lands. With "reduce motion" no snow falls; the layer is still drawn.
// Force it on or off with ?season=newyear or ?season=off.
(() => {
  const footer = document.querySelector('.site-footer');
  const today = new Date();
  const inSeason = (today.getMonth() === 11 && today.getDate() >= 15) || (today.getMonth() === 0 && today.getDate() <= 10);
  const forced = new URLSearchParams(location.search).get('season');
  if (!footer || forced === 'off' || (!inSeason && forced !== 'newyear')) return;
  document.documentElement.classList.add('season-newyear');
  for (const bear of document.querySelectorAll('.logo-bear')) {
    bear.height = 710; // the hat version is taller (extra room above the head)
    bear.src = '/assets/logo-bear-hat.svg';
    bear.classList.add('has-hat');
  }

  const pileHeight = 40, step = 4;
  const pile = document.createElement('canvas');
  pile.className = 'snow-pile';
  pile.setAttribute('aria-hidden', 'true');
  footer.prepend(pile);
  const pileContext = pile.getContext('2d');
  let depth = [], pileWidth = 0, maxDepth = 30, dirty = true;

  function sizePile() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    pileWidth = footer.clientWidth;
    pile.width = Math.round(pileWidth * ratio);
    pile.height = Math.round(pileHeight * ratio);
    pileContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    maxDepth = pileWidth < 700 ? 22 : 30;
    const columns = Math.ceil(pileWidth / step) + 1;
    const old = depth;
    depth = Array.from({length:columns}, (_, i) => old.length
      ? old[Math.min(old.length - 1, Math.round(i * (old.length - 1) / Math.max(1, columns - 1)))]
      : 7 + 2.5 * Math.sin(i * 0.09) + 2.5 * Math.sin(i * 0.031 + 1));
    dirty = true;
  }

  function settle(i) {
    // Let snow slide sideways off spots steeper than about 1px per column.
    for (let pass = 0; pass < 4; pass++) {
      for (let j = Math.max(1, i - 10); j < Math.min(depth.length - 1, i + 11); j++) {
        for (const k of [j - 1, j + 1]) {
          const drop = depth[j] - depth[k];
          if (drop > 1.2) { depth[j] -= (drop - 1.2) / 3; depth[k] += (drop - 1.2) / 3; }
        }
      }
    }
  }

  function deposit(x, size) {
    const i = Math.round(x / step);
    for (let d = -3; d <= 3; d++) {
      const j = i + d;
      if (j >= 0 && j < depth.length) depth[j] = Math.min(maxDepth, depth[j] + size * 0.4 * (1 - Math.abs(d) / 4));
    }
    settle(i);
    dirty = true;
  }

  function drawPile() {
    if (!dirty) return;
    dirty = false;
    pileContext.clearRect(0, 0, pileWidth, pileHeight);
    pileContext.beginPath();
    pileContext.moveTo(0, pileHeight);
    pileContext.lineTo(0, pileHeight - depth[0]);
    for (let i = 1; i < depth.length; i++) {
      const x0 = (i - 1) * step, y0 = pileHeight - depth[i - 1];
      const x1 = i * step, y1 = pileHeight - depth[i];
      pileContext.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
    }
    pileContext.lineTo(pileWidth, pileHeight - depth[depth.length - 1]);
    pileContext.lineTo(pileWidth, pileHeight);
    pileContext.closePath();
    const shade = pileContext.createLinearGradient(0, pileHeight - maxDepth, 0, pileHeight);
    shade.addColorStop(0, '#f5f7fc');
    shade.addColorStop(1, '#c9d3e8');
    pileContext.fillStyle = shade;
    pileContext.fill();
  }

  const canvas = document.createElement('canvas');
  canvas.className = 'snow-fall';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const context = canvas.getContext('2d');
  let flakes = [], width, height, frame, last = 0;

  function spawn(flake, anywhere) {
    flake.x = Math.random() * width;
    flake.y = anywhere ? Math.random() * height : -4 - Math.random() * 40;
    flake.size = 0.8 + Math.random() ** 2 * 2.2;
    flake.fall = 14 + flake.size * 11 + Math.random() * 8;
    flake.sway = 6 + Math.random() * 14;
    flake.rate = 0.4 + Math.random() * 0.8;
    flake.phase = Math.random() * Math.PI * 2;
    flake.alpha = 0.35 + Math.random() * 0.45;
    return flake;
  }

  function build() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.fillStyle = '#ffffff'; // resizing the canvas resets its drawing state
    const count = Math.min(90, Math.round(width * height / 15000));
    flakes = Array.from({length:count}, () => spawn({}, true));
  }

  function loop(time) {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (time - (last || time)) / 1000);
    last = time;
    const box = footer.getBoundingClientRect();
    const footerShown = box.top < height;
    context.clearRect(0, 0, width, height);
    for (const flake of flakes) {
      flake.y += flake.fall * dt;
      flake.x += Math.sin(time / 1000 * flake.rate + flake.phase) * flake.sway * dt;
      if (footerShown) {
        const column = Math.round((flake.x - box.left) / step);
        if (column >= 0 && column < depth.length && flake.y >= box.top - depth[column]) {
          deposit(flake.x - box.left, flake.size);
          spawn(flake);
          continue;
        }
      }
      if (flake.y > height + 4) { spawn(flake); continue; }
      context.globalAlpha = flake.alpha;
      context.beginPath();
      context.arc(flake.x, flake.y, flake.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    drawPile();
  }

  function start() {
    cancelAnimationFrame(frame);
    last = 0;
    context.clearRect(0, 0, width, height);
    drawPile();
    if (!reducedMotion.matches && !document.hidden) frame = requestAnimationFrame(loop);
  }

  build();
  sizePile();
  start();
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { build(); sizePile(); start(); }, 150);
  });
  document.addEventListener('visibilitychange', start);
  reducedMotion.addEventListener('change', start);
})();
