const login = document.querySelector('#login');
const dashboard = document.querySelector('#dashboard');
const logout = document.querySelector('#logout');
const passwordField = document.querySelector('#password');
const notice = document.querySelector('#admin-status');
const visitCounter = document.querySelector('#daily-visitors');
const visitCount = document.querySelector('#visit-count');
const ordersList = document.querySelector('#orders');
const postsList = document.querySelector('#posts');
const productsList = document.querySelector('#admin-products');
const publishForm = document.querySelector('#publish-media');
const newsForm = document.querySelector('#news-editor');
const newsList = document.querySelector('#admin-news');
const newsEditorTitle = document.querySelector('#news-editor-title');
const cancelNewsEdit = document.querySelector('#cancel-news-edit');
const adForm = document.querySelector('#ad-editor');
const heroForm = document.querySelector('#hero-editor');
const heroPreview = document.querySelector('#hero-preview');
const heroClips = document.querySelector('#hero-clips');
const adviceForm = document.querySelector('#advice-editor');
const advicePreview = document.querySelector('#advice-preview');
const adviceRemove = document.querySelector('#advice-remove');
const adviceVideoRemove = document.querySelector('#advice-video-remove');
const adToggle = document.querySelector('#ad-toggle');
const adDelete = document.querySelector('#ad-delete');
const adState = document.querySelector('#ad-state');
const menu = [...document.querySelectorAll('[data-panel]')];
const donationFields = document.querySelector('#donation-fields');
const galleryAudioField = document.querySelector('#gallery-audio-field');
const audioRecorders = new WeakMap();
const productForm = document.querySelector('#product-editor');
const productTitle = document.querySelector('#product-editor-title');
const imageHelp = document.querySelector('#product-image-help');
const productCover = document.querySelector('#product-cover');
const coverOptions = document.querySelector('#cover-options');
const cancelEdit = document.querySelector('#cancel-product-edit');
const dateFormat = new Intl.DateTimeFormat('mn-MN', {dateStyle:'medium', timeStyle:'short', timeZone:'Asia/Ulaanbaatar'});
const currency = new Intl.NumberFormat('mn-MN');
const labels = {new:'Шинэ', confirmed:'Баталгаажсан', completed:'Дууссан', cancelled:'Цуцалсан'};
let sessionToken = '';
let visitTimer;
let editingProduct = null;
let productItems = [];
let newsItems = [];
let editingNews = null;
let currentAd = null;
let adviceItems = [];
let editingProductHidden = false;
let storedPhotos = [];
let photoPreviews = [];
let editRequest = 0;

document.querySelector('#publish-donation').append(donationFields.content.cloneNode(true));
mountAudioRecorder(publishForm, document.querySelector('#publish-audio'));
mountAudioRecorder(newsForm, document.querySelector('#news-audio'));
publishForm.elements.video.onchange = () => {
  if (publishForm.elements.video.files.length) publishForm.elements.youtube.value = '';
};
publishForm.elements.youtube.oninput = () => {
  if (publishForm.elements.youtube.value) publishForm.elements.video.value = '';
};

async function loadHeroClips(preferred = heroClips.value) {
  const response = await fetch('/api/hero-videos');
  if (!response.ok) throw new Error('Нүүр видеоны дарааллыг ачаалж чадсангүй.');
  const clips = await response.json();
  heroClips.replaceChildren(...clips.map(({src, name}, index) => {
    const option = element('option', (index + 1) + '. ' + name);
    option.value = src;
    return option;
  }));
  if (clips.some(({src}) => src === preferred)) heroClips.value = preferred;
  heroPreview.src = heroClips.value;
}
heroClips.onchange = () => { heroPreview.src = heroClips.value; };

function showPanel(panel) {
  for (const button of menu) {
    const active = button === panel;
    button.setAttribute('aria-pressed', active);
    document.getElementById(button.dataset.panel).hidden = !active;
  }
  notice.textContent = '';
  if (panel.dataset.panel === 'hero-panel') {
    loadHeroClips().catch((error) => { notice.textContent = error.message; });
  }
  else heroPreview.pause();
}
for (const button of menu) button.onclick = () => showPanel(button);

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function setSignedIn(signedIn, canManage = false) {
  login.hidden = signedIn;
  dashboard.hidden = !signedIn;
  logout.hidden = !signedIn;
  visitCounter.hidden = !canManage;
  menu[0].closest('nav').hidden = !canManage;
  document.querySelector('#post-management').hidden = !canManage;
  clearInterval(visitTimer);
  if (canManage) visitTimer = setInterval(refreshVisits, 30000);
  if (!signedIn) {
    sessionToken = '';
    passwordField.value = '';
    visitCount.textContent = '0';
    ordersList.replaceChildren();
    postsList.querySelectorAll('form').forEach((form) => audioRecorders.get(form)?.clear());
    postsList.replaceChildren();
    productsList.replaceChildren();
    newsList.replaceChildren();
    productItems = [];
    newsItems = [];
    publishForm.reset();
    publishForm.querySelector('[role=status]').textContent = '';
    resetNewsEditor();
    fillAd(null);
    adForm.querySelector('[role=status]').textContent = '';
    heroForm.reset();
    heroForm.querySelector('[role=status]').textContent = '';
    adviceItems = [];
    adviceForm.elements.tip.replaceChildren();
    fillAdvice();
    adviceForm.querySelector('[role=status]').textContent = '';
    resetProductEditor();
    showPanel(menu[0]);
    passwordField.focus();
  }
}

async function refreshVisits() {
  if (document.hidden || !sessionToken || visitCounter.hidden) return;
  const token = sessionToken;
  try {
    const {count} = await request('visits');
    if (sessionToken === token) visitCount.textContent = currency.format(count);
  } catch {}
}

async function request(path, body, method = body ? 'PATCH' : 'GET') {
  const usedToken = sessionToken;
  const headers = usedToken ? {Authorization:'Bearer ' + usedToken} : {};
  const options = {method, headers, cache:'no-store'};
  if (body) {
    if (body instanceof FormData) {
      options.body = body;
    } else {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
  }
  const response = await fetch('/api/admin/' + path, options);
  const result = await response.json();
  if (response.status === 401 && sessionToken === usedToken) setSignedIn(false);
  if (!response.ok) throw new Error(result.error || 'Үйлдэл амжилтгүй боллоо.');
  return result;
}

async function update(button, path, body, apply) {
  button.disabled = true;
  try {
    const result = await request(path, body);
    apply(result);
    notice.textContent = 'Өөрчлөлтийг хадгаллаа.';
  } catch (error) {
    notice.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

function renderOrder(order) {
  const card = element('article', undefined, 'card admin-item');
  const contact = element('a', order.phone);
  contact.href = 'tel:' + order.phone.replace(/[^\d+]/g, '');
  const reference = element('p', dateFormat.format(new Date(order.created)) + ' · ' + order.id);
  const items = element('ul');
  for (const item of order.items) items.append(element('li', item.name + ' × ' + item.qty));

  const select = element('select');
  for (const [value, label] of Object.entries(labels)) {
    const option = element('option', label);
    option.value = value;
    select.append(option);
  }
  select.value = order.status;
  const statusLabel = element('label', 'Төлөв');
  statusLabel.append(select);
  const save = element('button', 'Хадгалах', 'outline');
  save.type = 'button';
  save.onclick = () => update(save, 'orders/' + order.id, {status:select.value}, (result) => {
    select.value = result.status;
  });
  const actions = element('div', undefined, 'admin-actions');
  actions.append(statusLabel, save);

  card.append(element('h3', order.name), contact, reference, items,
    element('p', 'Нийт ' + currency.format(order.total) + ' ₮'), actions);
  return card;
}

function renderPost(post) {
  const card = element('article', undefined, 'card admin-item');
  const type = post.type === 'video' ? 'Видео' : 'Зураг';
  const title = element('h3', post.title);
  const byline = element('p', type + ' · ' + post.author);
  const status = element('p');
  const audioStatus = element('p', 'Аудио тайлбартай');
  const button = element('button', undefined, 'outline');
  button.type = 'button';
  const preview = post.type === 'image' && post.src ? element('img', undefined, 'product-thumb') : null;
  if (preview) {
    preview.alt = post.title;
    preview.loading = 'lazy';
    card.append(preview);
  }
  function refresh() {
    status.textContent = post.hidden ? 'Буулгасан' : 'Нийтлэгдсэн';
    audioStatus.hidden = !post.audioSrc;
    button.textContent = post.hidden ? 'Дахин нийтлэх' : 'Буулгах';
    if (preview) {
      preview.hidden = Boolean(post.hidden);
      if (post.hidden) preview.removeAttribute('src');
      else preview.src = post.src;
    }
  }
  button.onclick = () => update(button, 'media/' + post.id, {hidden:!post.hidden}, (result) => {
    post.hidden = result.hidden;
    refresh();
  });
  refresh();
  const editor = element('details', undefined, 'admin-post-details');
  editor.append(element('summary', 'Засах'));
  const form = element('form', undefined, 'admin-post-form');
  form.innerHTML = `
    <label>Бүтээлийн нэр <input name="title" maxlength="80" required></label>
    <label>Зохиогч <input name="author" maxlength="60" required></label>
    <label>Бичгэн тайлбар <textarea name="description" rows="3"></textarea></label>
  `;
  form.elements.title.value = post.title;
  form.elements.author.value = post.author;
  const attachment = element('div', undefined, 'admin-post-form');
  attachment.innerHTML = post.type === 'image'
    ? `<label>Хавсаргах видео <input name="video" type="file" accept="video/mp4,video/webm"></label>
       <label>Эсвэл YouTube холбоос <input name="youtube" type="url" maxlength="500"></label>`
    : '<label>Хавсаргах зураг <input name="image" type="file" accept="image/jpeg,image/png,image/webp"></label>';
  const removeAttachment = element('label', undefined, 'advice-clear');
  removeAttachment.innerHTML = '<input name="removeAttachment" type="checkbox"> Хавсаргасан ' +
    (post.type === 'image' ? 'видеог' : 'зургийг') + ' хасах';
  attachment.append(removeAttachment);
  form.append(attachment);
  if (post.type === 'image') wireVideoChoice(form, 'youtube', 'removeAttachment');
  else {
    form.elements.image.onchange = () => {
      if (form.elements.image.files.length) form.elements.removeAttachment.checked = false;
    };
    form.elements.removeAttachment.onchange = () => {
      if (form.elements.removeAttachment.checked) form.elements.image.value = '';
    };
  }
  const removeAudio = element('label', undefined, 'advice-clear');
  removeAudio.innerHTML = '<input name="removeAudio" type="checkbox"> Хадгалсан аудио тайлбарыг хасах';
  editor.append(form);
  mountAudioRecorder(form);
  form.append(removeAudio);
  function fillAttachment() {
    removeAttachment.hidden = !(post.imageSrc || post.video);
    form.elements.removeAttachment.checked = false;
    if (form.elements.youtube) form.elements.youtube.value = post.videoUrl || '';
    (form.elements.image || form.elements.video).value = '';
    removeAudio.hidden = !post.audioSrc;
    form.elements.removeAudio.checked = false;
    audioRecorders.get(form).clear();
  }
  fillAttachment();
  form.append(donationFields.content.cloneNode(true));
  form.elements.description.value = post.description || '';
  for (const key of ['bank','holder','account']) form.elements[key].value = post[key] || '';
  const save = element('button', 'Хадгалах', 'outline');
  save.type = 'submit';
  const feedback = element('p');
  feedback.setAttribute('role','status');
  form.append(save,feedback);
  handleForm(form, async (data) => {
    if (data.get('video')?.size || data.has('removeAttachment')) data.delete('youtube');
    Object.assign(post, await request('media/' + post.id, data));
    fillAttachment();
    audioStatus.hidden = !post.audioSrc;
    title.textContent = post.title;
    byline.textContent = type + ' · ' + post.author;
    remove.setAttribute('aria-label', post.title + ' устгах');
    if (preview) preview.alt = post.title;
    return 'Нийтлэлийн өөрчлөлтийг хадгаллаа.';
  });
  const remove = element('button', 'Устгах', 'outline delete-button');
  const removeStatus = element('p');
  removeStatus.setAttribute('role', 'status');
  remove.type = 'button';
  remove.setAttribute('aria-label', post.title + ' устгах');
  remove.onclick = async () => {
    if (!window.confirm('«' + post.title + '» нийтлэлийг бүрмөсөн устгах уу?')) return;
    remove.disabled = true;
    removeStatus.textContent = 'Устгаж байна…';
    try {
      await request('media/' + post.id, null, 'DELETE');
      const next = card.nextElementSibling || card.previousElementSibling;
      audioRecorders.get(form).clear();
      card.remove();
      if (!postsList.children.length) postsList.append(element('p', 'Галерейд нийтлэл алга байна.'));
      (next?.querySelector('button') || publishForm.elements.title).focus();
      notice.textContent = 'Нийтлэлийг устгалаа.';
    } catch (error) {
      removeStatus.textContent = error.message;
    } finally {
      remove.disabled = false;
    }
  };
  const actions = element('div', undefined, 'admin-actions');
  actions.append(button, remove);
  card.append(title, byline, status, audioStatus, editor, actions, removeStatus);
  return card;
}

function resetProductEditor() {
  editRequest++;
  editingProduct = null;
  editingProductHidden = false;
  storedPhotos = [];
  productForm.reset();
  productForm.elements.images.required = true;
  productForm.querySelector('[type=submit]').textContent = 'Каталогт нэмэх';
  productForm.querySelector('[role=status]').textContent = '';
  productTitle.textContent = 'Дуран нэмэх';
  imageHelp.textContent = 'Нэг удаад 8 хүртэл зураг · зураг тус бүр 50 МБ хүртэл.';
  cancelEdit.hidden = true;
  renderCoverOptions();
}

function renderCoverOptions(selection) {
  for (const url of photoPreviews) URL.revokeObjectURL(url);
  photoPreviews = [];
  const photos = [...storedPhotos];
  for (const [index, file] of [...productForm.elements.images.files].entries()) {
    const src = URL.createObjectURL(file);
    photoPreviews.push(src);
    photos.push({id:'new:' + index, src, name:file.name});
  }
  const selected = photos.some((photo) => photo.id === selection) ? selection : photos[0]?.id;
  productCover.hidden = !photos.length;
  coverOptions.replaceChildren(...photos.map((photo, index) => {
    const tile = element('div', undefined, 'cover-tile');
    const label = element('label', undefined, 'cover-option');
    const radio = element('input');
    radio.type = 'radio';
    radio.name = 'cover';
    radio.value = photo.id;
    radio.checked = photo.id === selected;
    const image = element('img', undefined, 'product-thumb');
    if (editingProductHidden && !photo.id.startsWith('new:')) {
      previewHiddenPhoto(image, editingProduct, photo.id, label);
    } else image.src = photo.src;
    image.alt = '';
    const name = photo.name || 'Зураг ' + (index + 1);
    label.append(radio, image, element('span', name));
    tile.append(label);
    if (!photo.id.startsWith('new:')) {
      const remove = element('button', 'Устгах', 'outline delete-button');
      remove.type = 'button';
      remove.setAttribute('aria-label', name + ' устгах');
      remove.onclick = () => removeProductPhoto(photo.id, name);
      tile.append(remove);
    }
    return tile;
  }));
}

async function previewHiddenPhoto(image, productId, photoId, label) {
  try {
    const path = '/api/admin/products/' + productId + '/photos/' + photoId;
    const response = await fetch(path, {headers:{Authorization:'Bearer ' + sessionToken}});
    if (!response.ok) return;
    const file = await response.blob();
    if (!label.isConnected) return;
    const url = URL.createObjectURL(file);
    photoPreviews.push(url);
    image.src = url;
  } catch {}
}

async function removeProductPhoto(photoId, name) {
  const productId = editingProduct;
  if (!productId || !window.confirm('«' + name + '» зургийг бүрмөсөн устгах уу?')) return;
  const editorVersion = editRequest;
  const selection = coverOptions.querySelector(':checked')?.value;
  const feedback = productForm.querySelector('[role=status]');
  const unlock = lockControls(productForm);
  let focusTarget;
  feedback.textContent = 'Зургийг устгаж байна…';
  try {
    const item = await request('products/' + productId + '/photos/' + photoId, null, 'DELETE');
    if (editorVersion !== editRequest) return;
    storedPhotos = item.images;
    storeProduct(item);
    renderCoverOptions(selection === photoId ? item.coverId : selection);
    focusTarget = coverOptions.querySelector(':checked') || productForm.elements.images;
    feedback.textContent = 'Зургийг устгалаа.';
  } catch (error) {
    if (editorVersion === editRequest) feedback.textContent = error.message;
  } finally {
    unlock();
    focusTarget?.focus();
  }
}

productForm.elements.images.addEventListener('change', () => {
  const selection = coverOptions.querySelector(':checked')?.value;
  renderCoverOptions(selection?.startsWith('new:') ? undefined : selection);
});

async function editProduct(item) {
  if (productForm.querySelector('[type=submit]').disabled) return;
  const requestId = ++editRequest;
  try {
    item = await request('products/' + item.id);
  } catch (error) {
    if (requestId === editRequest) notice.textContent = error.message;
    return;
  }
  if (requestId !== editRequest || productForm.querySelector('[type=submit]').disabled) return;
  resetProductEditor();
  editingProduct = item.id;
  editingProductHidden = item.hidden;
  storedPhotos = item.images;
  productForm.elements.name.value = item.name;
  productForm.elements.description.value = item.description;
  productForm.elements.price.value = item.price;
  productForm.elements.youtube.value = item.youtubeId ? 'https://www.youtube.com/watch?v=' + item.youtubeId : '';
  productForm.elements.images.required = false;
  productForm.querySelector('[type=submit]').textContent = 'Өөрчлөлт хадгалах';
  productTitle.textContent = 'Дурангийн мэдээлэл засах';
  imageHelp.textContent = 'Одоо байгаа зургууд дээр нэмж болно. Нэг удаад 8 хүртэл, тус бүр 50 МБ хүртэл.';
  cancelEdit.hidden = false;
  renderCoverOptions(item.coverId);
  productForm.elements.name.focus();
}

function renderProducts() {
  productsList.replaceChildren(...productItems.map((item) => {
    const card = element('article', undefined, 'card admin-item');
    if (item.image && !item.hidden) {
      const image = element('img', undefined, 'product-thumb');
      image.src = item.image;
      image.alt = item.name;
      image.loading = 'lazy';
      card.append(image);
    }
    const edit = element('button', 'Засах', 'outline');
    edit.type = 'button';
    edit.setAttribute('aria-label', item.name + ' засах');
    edit.onclick = () => editProduct(item);
    const actions = itemActions(item, item.name, 'products/' + item.id, (result) => {
      if (editingProduct === item.id) {
        editingProductHidden = result.hidden;
        renderCoverOptions(coverOptions.querySelector(':checked')?.value || result.coverId);
      }
      storeProduct(result);
    }, () => {
      if (editingProduct === item.id) resetProductEditor();
      productItems = productItems.filter((product) => product.id !== item.id);
      renderProducts();
    });
    actions.prepend(edit);
    card.append(element('h3', item.name), element('p', item.description),
      element('p', currency.format(item.price) + ' ₮'), publicationStatus(item), actions);
    return card;
  }));
  if (!productItems.length) productsList.append(element('p', 'Каталогт дуран алга байна.'));
}

function publicationStatus(item) {
  return element('p', item.hidden ? 'Буулгасан' : 'Нийтлэгдсэн', 'publication-state');
}

function itemActions(item, name, path, onVisibility, onDelete) {
  const actions = element('div', undefined, 'admin-actions');
  const toggle = element('button', item.hidden ? 'Дахин нийтлэх' : 'Буулгах', 'outline');
  const remove = element('button', 'Устгах', 'outline delete-button');
  toggle.type = remove.type = 'button';
  remove.setAttribute('aria-label', name + ' устгах');
  async function change(task, message) {
    toggle.disabled = remove.disabled = true;
    try {
      await task();
      notice.textContent = message;
    } catch (error) {
      notice.textContent = error.message;
    } finally {
      toggle.disabled = remove.disabled = false;
    }
  }
  toggle.onclick = () => change(async () => {
    onVisibility(await request(path, {hidden:!item.hidden}));
  }, item.hidden ? 'Дахин нийтэллээ.' : 'Нийтлэлийг буулгалаа.');
  remove.onclick = () => {
    if (!window.confirm('«' + name + '» бүрмөсөн устгах уу?')) return;
    change(async () => {
      await request(path, null, 'DELETE');
      onDelete();
    }, 'Устгалаа.');
  };
  actions.append(toggle, remove);
  return actions;
}

function storeProduct(item) {
  if (item.image) item.image += '?v=' + encodeURIComponent(item.coverId);
  productItems = productItems.some(({id}) => id === item.id) ?
    productItems.map((product) => product.id === item.id ? item : product) : [...productItems, item];
  renderProducts();
}

function lockControls(form) {
  const inputs = [...form.elements].filter((input) => !input.disabled && input.tagName !== 'FIELDSET');
  inputs.forEach((input) => { input.disabled = true; });
  return () => inputs.forEach((input) => { input.disabled = false; });
}

function mountAudioRecorder(form, container = form) {
  container.append(galleryAudioField.content.cloneNode(true));
  const field = container.querySelector('.audio-recorder');
  const input = field.querySelector('input');
  const record = field.querySelector('[data-record]');
  const discard = field.querySelector('[data-clear-audio]');
  const preview = field.querySelector('audio');
  const status = field.querySelector('[aria-live]');
  const maximum = 20 * 1024 * 1024;
  let recording = null;
  let pending = false;
  let generation = 0;
  let file = null;
  let previewUrl = '';

  function clearPreview() {
    file = null;
    preview.pause();
    preview.removeAttribute('src');
    preview.hidden = discard.hidden = true;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = '';
  }

  function clear(keepInput = false) {
    generation++;
    pending = false;
    if (recording?.state === 'recording') recording.stop();
    recording?.stream.getTracks().forEach((track) => track.stop());
    recording = null;
    record.disabled = false;
    record.textContent = 'Микрофоноор бичих';
    if (!keepInput) input.value = '';
    status.textContent = '';
    clearPreview();
  }

  audioRecorders.set(form, {clear, get busy() { return pending || Boolean(recording); },
    append(data) { if (file) data.set('audio', file); }});
  form.addEventListener('reset', () => clear());
  const panel = form.closest('details');
  panel?.addEventListener('toggle', () => { if (!panel.open && (pending || recording)) clear(); });
  input.onchange = () => {
    if (!input.files.length) return;
    clear(true);
    if (form.elements.removeAudio) form.elements.removeAudio.checked = false;
  };
  form.addEventListener('change', ({target}) => {
    if (target.name === 'removeAudio' && target.checked) clear();
  });
  discard.onclick = () => clear();

  record.onclick = async () => {
    if (recording?.state === 'recording') {
      record.disabled = true;
      recording.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      status.textContent = 'Микрофоноор бичихэд HTTPS эсвэл localhost хэрэгтэй. MP3, WAV файл хавсаргаж болно.';
      return;
    }
    const type = ['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus']
      .find((format) => MediaRecorder.isTypeSupported(format));
    if (!type) {
      status.textContent = 'Энэ хөтөч дуу бичих боломжгүй байна. MP3 эсвэл WAV файл хавсаргана уу.';
      return;
    }
    const attempt = ++generation;
    pending = record.disabled = true;
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({audio:true});
      if (attempt !== generation || !form.isConnected) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const recorder = new MediaRecorder(stream, {mimeType:type, audioBitsPerSecond:64000});
      const chunks = [];
      let size = 0;
      let failed = false;
      recorder.ondataavailable = ({data}) => {
        size += data.size;
        if (size <= maximum) chunks.push(data);
        else if (recorder.state === 'recording') recorder.stop();
      };
      recorder.onerror = () => { failed = true; };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        if (attempt !== generation) return;
        recording = null;
        record.disabled = false;
        record.textContent = 'Микрофоноор бичих';
        if (failed || !size || size > maximum) {
          status.textContent = size > maximum ? 'Бичлэг 20 МБ-аас хэтэрсэн байна.' : 'Дууг бичиж чадсангүй.';
          return;
        }
        clearPreview();
        input.value = '';
        if (form.elements.removeAudio) form.elements.removeAudio.checked = false;
        const mime = (recorder.mimeType || type).split(';')[0];
        file = new File(chunks, 'recording.' + mime.split('/')[1], {type:mime});
        previewUrl = URL.createObjectURL(file);
        preview.src = previewUrl;
        preview.hidden = discard.hidden = false;
        status.textContent = 'Дууг бичлээ. Нийтлэхээс өмнө сонсож болно.';
      };
      recorder.start(1000);
      recording = recorder;
      record.textContent = 'Бичлэг зогсоох';
      status.textContent = 'Дуу бичиж байна…';
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      if (attempt === generation) status.textContent = 'Микрофонд хандаж чадсангүй. Хөтчийн зөвшөөрлийг шалгана уу.';
    } finally {
      if (attempt === generation) pending = record.disabled = false;
    }
  };
}

function handleForm(form, submit) {
  form.onsubmit = async (event) => {
    event.preventDefault();
    const formStatus = form.querySelector('[role=status]');
    const recorder = audioRecorders.get(form);
    if (recorder?.busy) {
      formStatus.textContent = 'Эхлээд дуу бичихээ зогсооно уу.';
      return;
    }
    const data = new FormData(form);
    recorder?.append(data);
    const unlock = lockControls(form);
    formStatus.textContent = 'Хадгалж байна…';
    try {
      formStatus.textContent = await submit(data);
    } catch (error) {
      formStatus.textContent = error.message;
    } finally {
      unlock();
    }
  };
}

handleForm(publishForm, async (data) => {
  const post = await request('media', data, 'POST');
  if (!postsList.parentElement.hidden) {
    postsList.querySelector(':scope > p')?.remove();
    postsList.prepend(renderPost(post));
  }
  publishForm.reset();
  return 'Бүтээлийг галерейд нийтэллээ.';
});

function resetNewsEditor() {
  editingNews = null;
  newsForm.reset();
  newsForm.elements.removeImage.closest('label').hidden = true;
  newsForm.elements.removeVideo.closest('label').hidden = true;
  newsForm.elements.removeAudio.closest('label').hidden = true;
  newsEditorTitle.textContent = 'Мэдээ нэмэх';
  newsForm.querySelector('[type=submit]').textContent = 'Мэдээ нийтлэх';
  newsForm.querySelector('[role=status]').textContent = '';
  cancelNewsEdit.hidden = true;
}
cancelNewsEdit.onclick = resetNewsEditor;

function renderNews() {
  newsList.replaceChildren(...newsItems.map((item) => {
    const card = element('article', undefined, 'card admin-item');
    const edit = element('button', 'Засах', 'outline');
    edit.type = 'button';
    edit.onclick = () => {
      if (newsForm.querySelector('[type=submit]').disabled) return;
      resetNewsEditor();
      editingNews = item.id;
      for (const field of ['title','summary','body','source','videoUrl']) newsForm.elements[field].value = item[field] || '';
      newsForm.elements.removeImage.closest('label').hidden = !item.imageSrc;
      newsForm.elements.removeVideo.closest('label').hidden = !item.video;
      newsForm.elements.removeAudio.closest('label').hidden = !item.audioSrc;
      newsEditorTitle.textContent = 'Мэдээ засах';
      newsForm.querySelector('[type=submit]').textContent = 'Өөрчлөлт хадгалах';
      cancelNewsEdit.hidden = false;
      newsForm.elements.title.focus();
    };
    const actions = itemActions(item, item.title, 'news/' + item.id, (result) => {
      newsItems = newsItems.map((entry) => entry.id === result.id ? result : entry);
      renderNews();
    }, () => {
      if (editingNews === item.id) resetNewsEditor();
      newsItems = newsItems.filter((entry) => entry.id !== item.id);
      renderNews();
    });
    actions.prepend(edit);
    card.append(element('h3', item.title), element('p', item.summary), publicationStatus(item), actions);
    return card;
  }));
  if (!newsItems.length) newsList.append(element('p', 'Мэдээ алга байна.'));
}

handleForm(newsForm, async (data) => {
  const id = editingNews;
  if (data.has('removeVideo')) data.delete('videoUrl');
  const item = await request(id ? 'news/' + id : 'news', data, id ? 'PATCH' : 'POST');
  newsItems = id ? newsItems.map((entry) => entry.id === id ? item : entry) : [item, ...newsItems];
  renderNews();
  resetNewsEditor();
  return id ? 'Мэдээг шинэчиллээ.' : 'Мэдээг нийтэллээ.';
});

function fillAd(ad) {
  currentAd = ad;
  for (const key of ['title','body','link']) adForm.elements[key].value = ad?.[key] || '';
  adForm.elements.image.value = '';
  adForm.elements.removeImage.checked = false;
  adForm.elements.removeImage.closest('label').hidden = !ad?.imageSrc;
  adForm.elements.videoUrl.value = ad?.videoUrl || '';
  adForm.elements.video.value = '';
  adForm.elements.removeVideo.checked = false;
  adForm.elements.removeVideo.closest('label').hidden = !ad?.video || (!ad.videoUrl && ad.video.url === ad.link);
  showAdState();
}

function showAdState() {
  adState.textContent = currentAd ? currentAd.hidden ? 'Буулгасан' : 'Нийтлэгдсэн' : 'Реклам оруулаагүй байна.';
  adToggle.hidden = adDelete.hidden = !currentAd;
  adToggle.textContent = currentAd?.hidden ? 'Дахин нийтлэх' : 'Буулгах';
}

async function manageAd(task, message) {
  const unlock = lockControls(adForm);
  const feedback = adForm.querySelector('[role=status]');
  try {
    await task();
    feedback.textContent = message;
  } catch (error) {
    feedback.textContent = error.message;
  } finally {
    unlock();
  }
}
adToggle.onclick = () => manageAd(async () => {
  currentAd = await request('ad', {hidden:!currentAd.hidden});
  showAdState();
}, currentAd.hidden ? 'Рекламыг дахин нийтэллээ.' : 'Рекламыг буулгалаа.');
adDelete.onclick = () => {
  if (!window.confirm('Рекламыг бүрмөсөн устгах уу?')) return;
  manageAd(async () => {
    await request('ad', null, 'DELETE');
    fillAd(null);
  }, 'Рекламыг устгалаа.');
};

handleForm(adForm, async (data) => {
  const ad = await request('ad', data);
  fillAd(ad);
  return ad ? 'Рекламыг хадгаллаа.' : 'Рекламны зайг суллалаа.';
});

handleForm(heroForm, async (data) => {
  const files = data.getAll('file');
  const oversized = files.find((file) => file.size > 50 * 1024 * 1024);
  if (oversized) throw new Error(oversized.name + ' — 50 МБ-аас хэтэрсэн байна.');
  const token = sessionToken;
  let lastSrc;
  let uploaded = 0;
  let failure = '';
  for (const file of files) {
    heroForm.querySelector('[role=status]').textContent = `Байршуулж байна… ${uploaded + 1} / ${files.length}`;
    const body = new FormData();
    body.set('file', file);
    try {
      const {src} = await request('hero-video', body, 'POST');
      lastSrc = src;
      uploaded++;
    } catch (error) {
      failure = file.name + ' — ' + error.message;
      break;
    }
    if (sessionToken !== token) return '';
  }
  if (sessionToken !== token) return '';
  const remaining = new DataTransfer();
  for (const file of files.slice(uploaded)) remaining.items.add(file);
  heroForm.elements.file.files = remaining.files;
  let message = uploaded ? `${uploaded} видеог дараалалд нэмлээ.` : '';
  if (failure) message = [message, failure].filter(Boolean).join(' ');
  if (lastSrc) {
    try { await loadHeroClips(lastSrc); }
    catch (error) { message += ' ' + error.message; }
  }
  return message;
});

function fillAdvice(refreshImage = false) {
  const fields = adviceForm.elements;
  const item = adviceItems.find((tip) => tip.id === fields.tip.value);
  fields.image.value = '';
  fields.imageUrl.value = item?.imageUrl || '';
  fields.videoUrl.value = item?.videoUrl || '';
  fields.video.value = '';
  fields.removeVideo.checked = false;
  adviceVideoRemove.hidden = !(item?.videoFile || item?.videoUrl);
  fields.removeImage.checked = false;
  adviceRemove.hidden = !item?.imageSrc;
  advicePreview.hidden = !item?.imageSrc;
  if (item?.imageSrc) {
    advicePreview.src = refreshImage && item.imageSrc.startsWith('/')
      ? item.imageSrc + '?v=' + Date.now() : item.imageSrc;
  } else advicePreview.removeAttribute('src');
}

adviceForm.elements.tip.onchange = () => {
  fillAdvice();
  adviceForm.querySelector('[role=status]').textContent = '';
};
adviceForm.elements.image.onchange = ({target}) => {
  if (!target.files.length) return;
  adviceForm.elements.imageUrl.value = '';
  adviceForm.elements.removeImage.checked = false;
};
adviceForm.elements.imageUrl.oninput = ({target}) => {
  if (!target.value) return;
  adviceForm.elements.image.value = '';
  adviceForm.elements.removeImage.checked = false;
};
adviceForm.elements.removeImage.onchange = ({target}) => {
  if (!target.checked) return;
  adviceForm.elements.image.value = '';
  adviceForm.elements.imageUrl.value = '';
};

handleForm(adviceForm, async (data) => {
  if (data.get('image').size > 50 * 1024 * 1024) throw new Error('Зураг 50 МБ-аас хэтэрсэн байна.');
  const item = await request('advice/' + data.get('tip'), data, 'PATCH');
  adviceItems = adviceItems.map((tip) => tip.id === item.id ? item : tip);
  fillAdvice(true);
  return 'Зөвлөгөөний зураг, видеог хадгаллаа.';
});

function wireVideoChoice(form, urlName, removeName) {
  const {video} = form.elements;
  const url = form.elements[urlName];
  const remove = form.elements[removeName];
  video.onchange = () => {
    if (!video.files.length) return;
    url.value = '';
    remove.checked = false;
  };
  url.oninput = () => {
    if (!url.value) return;
    video.value = '';
    remove.checked = false;
  };
  remove.onchange = () => {
    if (!remove.checked) return;
    url.value = '';
    video.value = '';
  };
}
wireVideoChoice(adviceForm, 'videoUrl', 'removeVideo');
wireVideoChoice(newsForm, 'videoUrl', 'removeVideo');
wireVideoChoice(adForm, 'videoUrl', 'removeVideo');

handleForm(productForm, async (data) => {
  const photos = data.getAll('images');
  if (photos.length > 8) throw new Error('Нэг удаад 8 хүртэл зураг оруулна уу.');
  if (photos.some((photo) => photo.size > 50 * 1024 * 1024)) throw new Error('Дурангийн зураг 50 МБ-аас хэтэрсэн байна.');
  const id = editingProduct;
  const path = id ? 'products/' + id : 'products';
  const item = await request(path, data, id ? 'PATCH' : 'POST');
  storeProduct(item);
  resetProductEditor();
  return id ? 'Дурангийн мэдээллийг шинэчиллээ.' : 'Дуранг каталогт нэмлээ.';
});

cancelEdit.onclick = resetProductEditor;

login.onsubmit = async (event) => {
  event.preventDefault();
  const submit = login.querySelector('button');
  submit.disabled = true;
  notice.textContent = '';
  try {
    const {token, account} = await request('login', {
      account:login.elements.account.value,
      password:passwordField.value
    }, 'POST');
    sessionToken = token;
    passwordField.value = '';
    if (account !== 'admin') {
      showPanel(menu[0]);
      setSignedIn(true);
      logout.focus();
      return;
    }
    const {orders, media, products, news, ad, advice, visits} = await request('dashboard');
    ordersList.replaceChildren(...(orders.length ? orders.map(renderOrder) : [element('p', 'Захиалга алга байна.')]));
    postsList.replaceChildren(...(media.length ? media.map(renderPost) : [element('p', 'Галерейд нийтлэл алга байна.')]));
    productItems = products;
    newsItems = news;
    renderProducts();
    renderNews();
    fillAd(ad);
    adviceItems = advice;
    adviceForm.elements.tip.replaceChildren(...advice.map(({id, title}) => {
      const option = element('option', title);
      option.value = id;
      return option;
    }));
    adviceForm.elements.tip.value = 'meteor-showers';
    fillAdvice();
    visitCount.textContent = currency.format(visits.count);
    setSignedIn(true, true);
    logout.focus();
  } catch (error) {
    sessionToken = '';
    notice.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
};

logout.onclick = () => {
  request('logout', null, 'POST').catch(() => {});
  setSignedIn(false);
  notice.textContent = '';
};
