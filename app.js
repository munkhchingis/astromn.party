const byId = (id) => document.getElementById(id);
const modal = byId('modal');
const modalBody = byId('modal-body');
const video = byId('hero-video');
const play = byId('play');
const galleries = {image:byId('photos'), video:byId('videos')};
const currency = new Intl.NumberFormat('mn-MN');
const money = (price) => currency.format(price) + ' ₮';
const samples = [
  {id:'sample-moon', title:'Сарны гадарга', author:'AstroMN · Дүрслэл', type:'image', src:'/media/sample-moon'},
  {title:'Шөнийн тэнгэр', author:'AstroMN · Видео', type:'video', src:'video.mp4'},
  {id:'sample-nebula', title:'Мананцар', author:'AstroMN · Дүрслэл', type:'image', src:'/media/sample-nebula'},
];
let media = samples;
try { localStorage.removeItem('astromn-cart'); } catch {}

function element(tag, className, content) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (content !== undefined) item.textContent = content;
  return item;
}

function show(title, ...children) {
  modalBody.replaceChildren(element('h2', '', title), ...children);
  if (!modal.open) modal.showModal();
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

function syncPlay() {
  if (video.paused) video.classList.remove('is-playing');
  play.textContent = video.paused ? '▶' : 'Ⅱ';
  play.setAttribute('aria-label', video.paused ? 'Арын видеог тоглуулах' : 'Арын видеог түр зогсоох');
}
video.addEventListener('play', syncPlay);
video.addEventListener('pause', syncPlay);
video.addEventListener('playing', () => video.classList.add('is-playing'));
video.addEventListener('error', () => {
  video.classList.remove('is-playing');
  syncPlay();
});
play.onclick = () => video.paused ? video.play().catch(syncPlay) : video.pause();
syncPlay();
if (!video.paused && video.readyState >= 3) video.classList.add('is-playing');
api('/api/hero-videos').then((clips) => {
  if (clips.length < 2) return;
  let current = 0;
  video.loop = false;
  video.addEventListener('ended', () => {
    current = (current + 1) % clips.length;
    video.src = clips[current].src;
    video.play().catch(syncPlay);
  });
}).catch(() => {});

modal.querySelector('.close').onclick = () => modal.close();
modal.addEventListener('close', () => {
  modalBody.querySelectorAll('audio, video').forEach((player) => player.pause());
  modalBody.replaceChildren();
});
modal.addEventListener('click', (event) => {
  if (event.target !== modal) return;
  const box = modal.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) modal.close();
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
  if (item.type === 'video') content.push(videoShareControls(item.id || 'sample', 'gallery-video', item.title));
  if (item.id) loadMediaDetails(item, details);
  return [...content, details];
}

async function loadMediaDetails(item, details) {
  try {
    const endpoint = '/api/media/' + item.id;
    const {description, bank, holder, account, comments, primary, imageSrc, video, audioSrc} = await api(endpoint);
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
    const item = gallery === 'sample'
      ? samples.find((sample) => sample.type === 'video')
      : await api('/api/media/' + encodeURIComponent(gallery)).then(({primary,video}) => {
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
  const pageSize = 6;
  const pages = pager(Math.ceil(visible.length / pageSize), (page) => {
    const start = page * pageSize;
    gallery.replaceChildren(...visible.slice(start, start + pageSize).map((item, index) => {
      const card = element('article', 'card');
      const thumbnail = element('button', 'media');
      thumbnail.setAttribute('aria-label', item.title + ' үзэх');
      const label = item.youtubeId ? '▶ YouTube' : item.type === 'video' ? '▶ Видео' : 'Зураг';
      thumbnail.append(mediaNode(item, true), element('span', '', label));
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
      card.append(thumbnail, body);
      return card;
    }));
  }, 'Галерейн хуудас');
  gallery.replaceChildren();
  section.querySelector('.gallery-pages').replaceChildren(pages.controls);
  pages.go(0);
}

async function refreshGallery() {
  let message = '';
  try {
    media = [...await api('/api/media'), ...samples];
  } catch {
    message = 'Нийтлэлүүдийг ачаалж чадсангүй. Жишээ бүтээлүүдийг үзүүлж байна.';
  }
  for (const [type, section] of Object.entries(galleries)) {
    section.querySelector('[role=status]').textContent = message;
    renderGallery(type);
  }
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

function articleContent({title,body,source,imageSrc,video,audioSrc}) {
  const content = element('div', 'advice-detail');
  if (imageSrc) content.append(mediaNode({type:'image',src:imageSrc,title}, false));
  if (body) content.append(element('p', 'preserve-lines', body));
  content.append(...videoContent(video, title), ...audioContent(audioSrc));
  if (source) content.append(externalLink(source, 'Эх сурвалж'));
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

async function loadNews() {
  const list = byId('news-list');
  const status = byId('news-status');
  try {
    const items = await api('/api/news');
    if (!items.length) {
      status.textContent = 'Одоогоор шинэ мэдээ алга.';
      return;
    }
    const dateFormat = new Intl.DateTimeFormat('en', {
      year:'numeric', month:'2-digit', day:'2-digit', timeZone:'Asia/Ulaanbaatar',
    });
    const rows = items.map((item, index) => {
      const row = element('li', 'news-row');
      const parts = dateFormat.formatToParts(new Date(item.created));
      const dateText = ['year', 'month', 'day'].map((type) => parts.find((part) => part.type === type).value).join('.');
      const date = element('time', 'muted', dateText);
      date.dateTime = item.created;
      const button = element('button', 'news-link', item.title);
      button.type = 'button';
      button.onclick = () => openSlides(items, index, (article) => [articleContent(article)], 'Мэдээ гүйлгэх');
      const title = element('h3');
      title.append(button);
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
    status.textContent = 'Мэдээг ачаалж чадсангүй.';
  }
}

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
    window.onYouTubeIframeAPIReady = connect;
    const script = element('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    document.head.append(script);
  }
}

async function loadAd() {
  try {
    const ad = await api('/api/ad');
    if (!ad) return;
    const banner = byId('ad-banner');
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
      banner.replaceChildren(element('strong', 'ad-banner-title', ad.title));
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
  new ResizeObserver(updateControls).observe(track);
  updateControls();
}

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
        cover.append(element('span', 'muted', 'Зураг оруулаагүй'));
      }
      const label = element('div', 'product-label');
      label.append(element('strong', '', item.name), element('span', 'muted', 'Дэлгэрэнгүй үзэх'));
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
openVideoLink();
loadShop();
loadNews();
loadAd();
loadAdvice();


