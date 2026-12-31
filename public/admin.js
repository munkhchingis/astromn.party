const login = document.querySelector('#login');
const dashboard = document.querySelector('#dashboard');
const logout = document.querySelector('#logout');
const passwordField = document.querySelector('#password');
const notice = document.querySelector('#admin-status');
const visitCounter = document.querySelector('#daily-visitors');
const visitCount = document.querySelector('#visit-count');
const storageSize = document.querySelector('#storage-size');
const ordersList = document.querySelector('#orders');
const postsList = document.querySelector('#posts');
const productsList = document.querySelector('#admin-products');
const publishForm = document.querySelector('#publish-media');
const freePhotoForm = document.querySelector('#publish-free-photo');
const freePhotoList = document.querySelector('#admin-free-photos');
let freePhotoItems = [];
const newsForm = document.querySelector('#news-editor');
const newsList = document.querySelector('#admin-news');
const newsEditorTitle = document.querySelector('#news-editor-title');
const cancelNewsEdit = document.querySelector('#cancel-news-edit');
const problemForm = document.querySelector('#problem-editor');
const problemList = document.querySelector('#admin-problems');
const problemEditorTitle = document.querySelector('#problem-editor-title');
const cancelProblemEdit = document.querySelector('#cancel-problem-edit');
const adForm = document.querySelector('#ad-editor');
const heroForm = document.querySelector('#hero-editor');
const heroPreview = document.querySelector('#hero-preview');
const heroClips = document.querySelector('#hero-clips');
const heroSetActive = document.querySelector('#hero-set-active');
const adviceForm = document.querySelector('#advice-editor');
const advicePreview = document.querySelector('#advice-preview');
const adviceRemove = document.querySelector('#advice-remove');
const adviceVideoRemove = document.querySelector('#advice-video-remove');
const adToggle = document.querySelector('#ad-toggle');
const adDelete = document.querySelector('#ad-delete');
const adState = document.querySelector('#ad-state');
const menu = [...document.querySelectorAll('[data-panel]')];
const astroMetaFields = document.querySelector('#astro-meta-fields');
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
let adminSignedIn = false;
let visitTimer;
let editingProduct = null;
let productItems = [];
let newsItems = [];
let editingNews = null;
let problemItems = [];
let editingProblem = null;
let currentAd = null;
let ads = {};
const adsSwitch = document.querySelector('#ads-switch');
const adsState = document.querySelector('#ads-state');
let sectionEnabled;
function showAdsSwitch(enabled) {
  sectionEnabled = enabled;
  adsSwitch.disabled = false;
  adsSwitch.textContent = enabled ? 'Рекламын хэсгийг нуух' : 'Рекламын хэсгийг идэвхжүүлэх';
  adsState.textContent = enabled ? 'Идэвхтэй · Нийтэлсэн реклам харагдана.' : 'Идэвхгүй · Хэрэглэгчдэд харагдахгүй.';
}
adsSwitch.onclick = async () => {
  adsSwitch.disabled = true;
  try {
    const result = await request('ad-visibility', {enabled:!sectionEnabled});
    showAdsSwitch(result.enabled);
  } catch (error) {
    adsState.textContent = error.message;
    adsSwitch.disabled = false;
  }
};
let adviceItems = [];
let editingProductHidden = false;
let storedPhotos = [];
let photoPreviews = [];
let editRequest = 0;

document.querySelector('#publish-astro-meta').append(astroMetaFields.content.cloneNode(true));
document.querySelector('#publish-donation').append(donationFields.content.cloneNode(true));
mountAudioRecorder(publishForm, document.querySelector('#publish-audio'));
mountAudioRecorder(newsForm, document.querySelector('#news-audio'));
mountAudioRecorder(problemForm, document.querySelector('#problem-audio'));
publishForm.elements.video.onchange = () => {
  if (publishForm.elements.video.files.length) publishForm.elements.youtube.value = '';
};
publishForm.elements.youtube.oninput = () => {
  if (publishForm.elements.youtube.value) publishForm.elements.video.value = '';
};

async function loadHeroClips(preferred) {
  const response = await fetch('/api/hero-videos');
  if (!response.ok) throw new Error('Нүүр видеоны жагсаалтыг ачаалж чадсангүй.');
  renderHeroClips(await response.json(), preferred);
}

function renderHeroClips(clips, preferred) {
  heroClips.replaceChildren(...clips.map(({src, name}, index) => {
    const option = element('option', index === 0 ? name + ' (нүүрэнд эхэлнэ)' : name);
    option.value = src;
    return option;
  }));
  if (clips.some(({src}) => src === preferred)) heroClips.value = preferred;
  heroClips.onchange();
}

heroClips.onchange = () => {
  heroPreview.src = heroClips.value;
  heroSetActive.disabled = !heroClips.value || heroClips.selectedIndex === 0;
};
heroSetActive.onclick = async () => {
  heroSetActive.disabled = heroClips.disabled = true;
  try {
    renderHeroClips(await request('hero-video', {src:heroClips.value}, 'PATCH'));
    notice.textContent = 'Сонгосон видео нүүр хуудсанд эхэлж тоглоно.';
  } catch (error) {
    notice.textContent = error.message;
  } finally {
    heroClips.disabled = false;
    heroSetActive.disabled = !heroClips.value || heroClips.selectedIndex === 0;
  }
};

const dash = id => document.getElementById(id);
login.elements.account.onchange = () => {
  const custom = login.elements.account.value === 'other';
  dash('custom-login').hidden = !custom;
  login.elements.username.disabled = !custom;
  login.elements.username.required = custom;
};
login.elements.account.onchange();

async function loadUsers() {
  const token = sessionToken;
  const list = dash('user-list');
  try {
    const users = await request('users');
    if (sessionToken !== token) return;
    list.replaceChildren();
    for (const {account} of users) {
      const row = document.createElement('li');
      row.textContent = account;
      list.append(row);
    }
    if (!users.length) list.textContent = 'Шинэ хэрэглэгч бүртгээгүй байна.';
  } catch (error) {
    if (sessionToken === token) list.textContent = error.message;
  }
}
dash('create-user').onsubmit = async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const status = dash('user-status');
  const token = sessionToken;
  const password = dash('new-pass').value;
  if (password !== dash('repeat-pass').value) {
    status.textContent = 'Нууц үг таарахгүй байна.';
    return;
  }
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    const account = dash('new-account').value.trim().toLowerCase();
    await request('users', {account,password}, 'POST');
    if (token !== sessionToken) return;
    form.reset();
    status.textContent = account + ' бүртгэгдлээ. Нэвтрэхдээ «Өөр хэрэглэгч» сонгоно уу.';
    await loadUsers();
  } catch (error) {
    if (token === sessionToken) status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
};

function showPanel(panel) {
  if (panel.dataset.panel === 'problem-panel' && adminSignedIn) loadProblemQueue();
  if (panel.dataset.panel === 'users-panel' && adminSignedIn) loadUsers();
  if (panel.dataset.panel === 'comments-panel' && adminSignedIn) loadFeedback();
  if (panel.dataset.panel === 'overview-panel' && adminSignedIn) renderOverview();
  if (panel.dataset.panel === 'order-panel' && adminSignedIn) renderOrders();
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

function setSignedIn(signedIn, canCreateUsers = false) {
  adminSignedIn = signedIn;
  dash('create-user').hidden = !signedIn || !canCreateUsers;
  clearProblemQueue(signedIn && canCreateUsers);
  setProblemReview();
  document.body.classList.toggle('is-admin', signedIn);
  document.querySelector('.admin-page > .section-head').hidden = signedIn;
  menuSearch.hidden = !signedIn;
  menuSearch.value = '';
  dash('menu-empty').hidden = true;
  dash('admin-identity').hidden = !signedIn;
  dash('admin-identity').textContent = signedIn ? (login.elements.account.value === 'other' ? login.elements.username.value : login.elements.account.selectedOptions[0].textContent) : '';
  login.hidden = signedIn;
  dashboard.hidden = !signedIn;
  logout.hidden = !signedIn;
  visitCounter.hidden = !signedIn;
  for (const button of menu) button.hidden = false;
  menu[0].closest('nav').hidden = false;
  document.querySelector('#post-management').hidden = !signedIn;
  clearInterval(visitTimer);
  if (signedIn) visitTimer = setInterval(refreshVisits, 30000);
  if (!signedIn) {
    dash('create-user').reset();
    dash('user-list').replaceChildren();
    dash('user-status').textContent = '';
    sessionToken = '';
    passwordField.value = '';
    visitCount.textContent = '0';
    ordersList.replaceChildren();
    orderItems = [];
    feedbackItems = [];
    feedbackSources = [];
    dash('feedback-list').replaceChildren();
    dash('feedback-search').value = dash('feedback-type').value = '';
    dash('feedback-count').hidden = true;
    dash('feedback-count').textContent = dash('feedback-status').textContent = '';
    dash('feedback-refresh').disabled = false;
    orderSearch.value = orderFilter.value = '';
    for (const box of document.querySelectorAll('#overview-panel [id^="dash-"]')) box.replaceChildren();
    postsList.querySelectorAll('form').forEach((form) => audioRecorders.get(form)?.clear());
    postsList.replaceChildren();
    productsList.replaceChildren();

    newsList.replaceChildren();
    problemList.replaceChildren();
    freePhotoItems = [];
    freePhotoList.replaceChildren();
    freePhotoForm.reset();
    freePhotoForm.querySelector('[role=status]').textContent = '';
    productItems = [];
    newsItems = [];
    problemItems = [];
    publishForm.reset();
    publishForm.querySelector('[role=status]').textContent = '';
    resetNewsEditor();
    resetProblemEditor();
    ads = {};
    adForm.reset();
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
  if (!response.ok) throw Object.assign(new Error(result.error || 'Үйлдэл амжилтгүй боллоо.'), {status:response.status});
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
    order.status = result.status;
    if (adminSignedIn) renderOrders();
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
  const astroSummary = element('p', '', 'muted');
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
    const astroBits = [post.telescope, post.camera, post.location, post.bortle ? 'Bortle ' + post.bortle : ''].filter(Boolean);
    astroSummary.textContent = astroBits.join(' · ');
    astroSummary.hidden = !astroBits.length;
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
  form.append(astroMetaFields.content.cloneNode(true));
  form.append(donationFields.content.cloneNode(true));
  form.elements.description.value = post.description || '';
  for (const key of ['telescope','camera','mount','filters','exposure','location','capturedDate','bortle','bank','holder','account']) {
    form.elements[key].value = post[key] || '';
  }
  const save = element('button', 'Хадгалах', 'outline');
  save.type = 'submit';
  const feedback = element('p');
  feedback.setAttribute('role','status');
  form.append(save,feedback);
  handleForm(form, async (data) => {
    if (data.get('video')?.size || data.has('removeAttachment')) data.delete('youtube');
    Object.assign(post, await request('media/' + post.id, data));
    fillAttachment();
    refresh();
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
  card.append(title, byline, astroSummary, status, audioStatus, editor, actions, removeStatus);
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
  productForm.elements.stock.value = item.stock ?? '';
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
      element('p', currency.format(item.price) + ' ₮'), element('p', item.stock == null ? 'Нөөц лавлах' : item.stock === 0 ? 'Зарагдаж дууссан' : 'Бэлэн ' + item.stock + ' ш'), publicationStatus(item), actions);
    return card;
  }));
  if (!productItems.length) productsList.append(element('p', 'Каталогт дуран алга байна.'));
}

function publicationStatus(item) {
  return element('p', item.hidden ? 'Буулгасан' : 'Нийтлэгдсэн', 'publication-state');
}

function itemActions(item, name, path, onVisibility, onDelete) {
  const actions = element('div', undefined, 'admin-actions');
  if (!adminSignedIn) return actions;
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
    const warning = path.startsWith('problems/') ? 'Архивт үлдээвэл сурагчид дахин үзэж чадна. Устгавал бодлого, сэтгэгдэл, хариу бүгд арилна. Үргэлжлүүлэх үү?' : '«' + name + '» бүрмөсөн устгах уу?';
    if (!window.confirm(warning)) return;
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

function renderFreePhotoList() {
  freePhotoList.replaceChildren(...freePhotoItems.map((item) => {
    const card = element('article', undefined, 'card admin-item');
    if (!item.hidden) {
      const preview = element('img', undefined, 'product-thumb');
      preview.src = item.src;
      preview.alt = item.title;
      preview.loading = 'lazy';
      card.append(preview);
    }
    const actions = itemActions(item, item.title, 'media/' + item.id, ({hidden}) => {
      item.hidden = hidden;
      renderFreePhotoList();
    }, () => {
      freePhotoItems = freePhotoItems.filter((photo) => photo.id !== item.id);
      renderFreePhotoList();
    });
    card.append(element('h3', item.title), element('p', item.author),
      element('p', item.hidden ? 'Буулгасан' : 'Нийтлэгдсэн'));
    if (actions.children.length) card.append(actions);
    return card;
  }));
  if (!freePhotoItems.length) freePhotoList.append(element('p', 'Чөлөөт зураг оруулаагүй байна.'));
}

handleForm(freePhotoForm, async (data) => {
  const photo = await request('free-photos', data, 'POST');
  freePhotoItems.unshift(photo);
  renderFreePhotoList();
  freePhotoForm.reset();
  return 'Зургийг нүүр хуудсанд нийтэллээ.';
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
    const published = element('time', dateFormat.format(new Date(item.created)), 'muted');
    published.dateTime = item.created;
    published.title = 'Нийтэлсэн цаг · Улаанбаатар';
    card.append(element('h3', item.title), published, element('p', item.summary), publicationStatus(item), actions);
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

// Only main admins receive the unfiltered queue. Keep answers separate from general comments.
const queueBox = dash('problem-queue');
const topicFilter = dash('problem-topic');
const kindFilter = dash('problem-kind');
const statusFilter = dash('problem-status');
const moderationNotice = dash('moderation-notice');
const fetchQueue = dash('queue-refresh');
let discussionItems = [], queueVersion = 0;
let isModerator = false;

function clearProblemQueue(canModerate) {
  isModerator = canModerate;
  queueVersion++;
  discussionItems = [];
  queueBox.hidden = !canModerate;
  dash('open-problem-queue').hidden = !canModerate;
  dash('queue-count').textContent = moderationNotice.textContent = '';
  dash('queue-items').replaceChildren();
  fetchQueue.disabled = false;
  topicFilter.replaceChildren(new Option('Бүх бодлого',''));
  kindFilter.value = '';
  statusFilter.value = 'pending';
}

function effectiveVisibility(row) {
  const problem = problemItems.find(p => p.id === row.problemId);
  if (row.status === 'pending') return 'Шалгаагүй';
  if (row.status !== 'approved') return 'Нуусан';
  if (row.parentId && discussionItems.find(r=>r.id===row.parentId)?.status !== 'approved') return 'Зөвшөөрсөн · Эх сэтгэгдэл хаалттай';
  if (problem?.hidden ?? row.problemHidden) return 'Зөвшөөрсөн · Бодлогыг буулгасан';
  if (row.kind === 'answer' && !(problem?.answerVisible ?? row.answerVisible)) {
    return 'Зөвшөөрсөн · Бодлогын хариуг нээхэд харагдана';
  }
  return 'Нийтэд харагдаж байна';
}

function renderProblemQueue() {
  if (!isModerator) return;
  const selected = topicFilter.value;
  const topics = new Map(problemItems.map(p=>[p.id,p.title]));
  for (const row of discussionItems) if (!topics.has(row.problemId)) topics.set(row.problemId,row.title);
  topicFilter.replaceChildren(new Option('Бүх бодлого',''),...[...topics].map(([id,title])=>new Option(title,id)));
  if (topics.has(selected)) topicFilter.value = selected;
  const pending = discussionItems.filter(row=>row.status === 'pending').length;
  dash('queue-count').textContent = 'Шалгаагүй ' + pending + ' · Нийт ' + discussionItems.length;
  const rows = discussionItems.filter(row =>
    (!topicFilter.value || topicFilter.value === row.problemId) &&
    (!kindFilter.value || row.kind === kindFilter.value) &&
    (!statusFilter.value || row.status === statusFilter.value));
  const list = dash('queue-items');
  list.replaceChildren();
  if (!rows.length) {
    list.append(element('p', discussionItems.length ? 'Сонгосон шүүлтүүрт тохирох бичвэр алга.' : 'Одоогоор сэтгэгдэл, хариу ирээгүй байна.', 'muted'));
  }
  for (const row of rows) {
    const article = element('article', undefined, 'card admin-item');
    const heading = element('div', undefined, 'dash-heading');
    const type = row.parentId ? 'Сэтгэгдлийн хариу' : row.kind === 'answer' ? 'Бодлогын хариу' : 'Сэтгэгдэл';
    const when = element('time', dateFormat.format(new Date(row.created)), 'muted');
    when.dateTime = row.created;
    heading.append(element('strong', type+' · '+row.author), when);
    const problem = problemItems.find(p => p.id === row.problemId);
    const status = effectiveVisibility(row);
    const controls = element('div', undefined, 'admin-actions');
    const act = (title,decision) => {
      const btn = element('button',title,decision === 'delete' ? 'outline delete-button' : 'outline');
      btn.type = 'button';
      btn.onclick = async () => {
        if (!isModerator) return;
        const threaded = row.kind === 'comment' && !row.parentId;
        if (decision === 'delete' && !window.confirm(threaded ? 'Энэ сэтгэгдэл болон түүнд ирсэн бүх хариуг бүрмөсөн устгах уу?' : 'Энэ бичвэрийг бүрмөсөн устгах уу?')) return;
        if (decision === 'hidden' && threaded && !window.confirm('Сэтгэгдлийг нуухад түүнд ирсэн хариунууд мөн харагдахгүй болно. Үргэлжлүүлэх үү?')) return;
        const token = sessionToken;
        queueVersion++;
        fetchQueue.disabled = false;
        controls.querySelectorAll('button').forEach(b=>b.disabled = true);
        moderationNotice.textContent = 'Хадгалж байна…';
        try {
          const path = 'problem-discussion/' + encodeURIComponent(row.id);
          const result = decision === 'delete' ? await request(path,null,'DELETE') : await request(path,{status:decision});
          if (token !== sessionToken || !isModerator) return;
          queueVersion++;
          fetchQueue.disabled = false;
          if (decision === 'delete') {
            discussionItems = discussionItems.filter(r=>r.id !== row.id && r.parentId !== row.id);
            moderationNotice.textContent = 'Бичвэрийг устгалаа.';
          } else {
            discussionItems = discussionItems.map(r=>r.id === row.id ? result : r);
            moderationNotice.textContent = type + ' · ' + effectiveVisibility(result);
          }
          renderProblemQueue();
        } catch (error) {
          if (token === sessionToken) moderationNotice.textContent = error.message;
          controls.querySelectorAll('button').forEach(b=>b.disabled = false);
        }
      };
      controls.append(btn);
    };
    if (row.status !== 'approved') act('Зөвшөөрөх','approved');
    if (row.status !== 'hidden') act('Нуух','hidden');
    act('Устгах','delete');
    article.append(heading,element('h4',problem?.title || row.title),element('p',row.body,'preserve-lines'),
      element('span',status,'solution-tag '+(status === 'Нийтэд харагдаж байна' ? 'solution-approved':'solution-held')),controls);
    if (row.parentId) article.insertBefore(element('blockquote',(row.parentAuthor || 'Эх сэтгэгдэл')+' · '+(row.parentBody || '—'),'muted'),article.querySelector('.preserve-lines'));
    list.append(article);
  }
}

async function loadProblemQueue() {
  if (!isModerator || fetchQueue.disabled) return;
  const version = ++queueVersion;
  fetchQueue.disabled = true;
  moderationNotice.textContent = 'Шинэчилж байна…';
  try {
    const rows = await request('problem-discussion');
    if (version !== queueVersion || !isModerator) return;
    discussionItems = rows;
    moderationNotice.textContent = '';
    renderProblemQueue();
  } catch (error) {
    if (version === queueVersion) moderationNotice.textContent = error.message;
  } finally {
    if (version === queueVersion) fetchQueue.disabled = false;
  }
}

function focusProblemQueue(id = '') {
  if (!isModerator) return;
  topicFilter.value = id;
  statusFilter.value = id ? '' : 'pending';
  kindFilter.value = '';
  renderProblemQueue();
  queueBox.scrollIntoView({block:'start'});
  topicFilter.focus({preventScroll:true});
}
for (const filter of [statusFilter,topicFilter,kindFilter]) filter.onchange = renderProblemQueue;
fetchQueue.onclick = loadProblemQueue;
dash('open-problem-queue').onclick = () => { openAdminPanel('problem-panel');focusProblemQueue(); };


function showAnswerEffect() {
  const explained = Boolean(problemForm.elements.explanation.value.trim());
  const approved = problemForm.elements.answerApproved.checked;
  const proposed = !document.querySelector('#suggested-solution').hidden;
  const effect = document.querySelector('#solution-effect');
  if (problemForm.elements.answerApproved.disabled) {
    effect.className = 'solution-held';
    effect.textContent = 'Зөвхөн үндсэн админ тайлбар оруулж, хариуг нээх боломжтой.';
    return;
  }
  effect.className = explained || approved ? 'solution-approved' : 'solution-held';
  effect.textContent = explained
    ? 'Хадгалахад хариу болон таны тайлбар нээгдэнэ.'
    : approved
      ? proposed ? 'Хадгалахад хариу болон санал болгосон бодолт нээгдэнэ.' : 'Хадгалахад хариу нээгдэнэ.'
      : 'Хадгалахад хариу болон бодолт нууц хэвээр байна.';
}
function setProblemReview(item = {}) {
  const canApprove = !dash('create-user').hidden;
  problemForm.elements.guideText.disabled = !canApprove;
  dash('public-guide-label').hidden = !canApprove;
  problemForm.elements.guideText.value = canApprove ? item.guideText || '' : '';
  problemForm.elements.answerApproved.disabled = !canApprove;
  problemForm.elements.explanation.disabled = !canApprove;
  problemForm.elements.answerApproved.checked = canApprove && item.answerApproved === true;
  const proposal = [...new Set([item.proposedExplanation,item.detailedSolution].filter(Boolean))].join('\n\n');
  document.querySelector('#solution-text').textContent = canApprove ? proposal : '';
  document.querySelector('#suggested-solution').hidden = !canApprove || !proposal;
  problemForm.elements.embed.readOnly = Boolean(item.automated);
  document.querySelector('#diagram-label').textContent = item.automated
    ? 'Ажиглах дүрслэл · Бодлоготой хамт харагдана. Зөвхөн унших.'
    : 'HTML дүрслэл · Хариутай хамт харагдана';
  showAnswerEffect();
}
problemForm.elements.explanation.addEventListener('input', showAnswerEffect);
problemForm.elements.answerApproved.addEventListener('change', showAnswerEffect);
setProblemReview();
function resetProblemEditor() {
  editingProblem = null;
  problemForm.reset();
  setProblemReview();
  problemForm.elements.removeImage.closest('label').hidden = true;
  problemForm.elements.removeVideo.closest('label').hidden = true;
  problemForm.elements.removeAudio.closest('label').hidden = true;
  problemEditorTitle.textContent = 'Бодлого нэмэх';
  problemForm.querySelector('[type=submit]').textContent = 'Бодлого нийтлэх';
  problemForm.querySelector('[role=status]').textContent = '';
  cancelProblemEdit.hidden = true;
}
cancelProblemEdit.onclick = resetProblemEditor;

function renderProblems() {
  renderProblemQueue();
  problemList.replaceChildren(...problemItems.map((item) => {
    const card = element('article', undefined, 'card admin-item');
    const canApprove = !dash('create-user').hidden;
    const edit = element('button', canApprove ? 'Засах / Хариу шалгах' : 'Засах', 'outline');
    if (!canApprove && (item.automated || item.answerVisible)) {
      edit.disabled = true;
      edit.textContent = 'Зөвхөн үндсэн админ засна';
    }
    edit.type = 'button';
    edit.onclick = () => {
      if (problemForm.querySelector('[type=submit]').disabled) return;
      resetProblemEditor();
      editingProblem = item.id;
      for (const field of ['title','level','statement','answer','explanation','embed','videoUrl']) {
        problemForm.elements[field].value = item[field] || '';
      }
      setProblemReview(item);
      problemForm.elements.removeImage.closest('label').hidden = !item.imageSrc;
      problemForm.elements.removeVideo.closest('label').hidden = !item.video;
      problemForm.elements.removeAudio.closest('label').hidden = !item.audioSrc;
      problemEditorTitle.textContent = 'Бодлого засах · тайлбарлах';
      problemForm.querySelector('[type=submit]').textContent = 'Өөрчлөлт хадгалах';
      cancelProblemEdit.hidden = false;
      problemForm.elements.title.focus();
    };
    const actions = itemActions(item, item.title, 'problems/' + item.id, (result) => {
      problemItems = problemItems.map((entry) => entry.id === result.id ? result : entry);
      renderProblems();
    }, () => {
      discussionItems = discussionItems.filter(row=>row.problemId !== item.id);
      if (editingProblem === item.id) resetProblemEditor();
      problemItems = problemItems.filter((entry) => entry.id !== item.id);
      renderProblems();
    });
    actions.prepend(edit);
    const remove = actions.querySelector('.delete-button');
    if (remove && (!canApprove || !item.archived)) remove.remove();
    if (canApprove) {
      const archive = element('button',item.archived ? 'Архиваас сэргээх' : 'Архивлах','outline');
      archive.type = 'button';
      archive.onclick = async () => {
        const token = sessionToken;
        const disabled = [...actions.querySelectorAll('button:not(:disabled)')];
        disabled.forEach(b=>b.disabled=true);
        const release = ()=>disabled.forEach(b=>b.disabled=false);
        try {
          const changed = await request('problems/'+item.id,{archived:!item.archived});
          if (token !== sessionToken) return;
          problemItems = problemItems.map(p=>p.id===changed.id ? changed : p);
          renderProblems();
          notice.textContent = changed.archived ? 'Бодлогыг архивт шилжүүллээ.' : 'Бодлогыг сэргээв.';
        } catch (error) {
          if (token === sessionToken) notice.textContent = error.message;
        } finally { release(); }
      };
      const review = element('button','Сэтгэгдэл, хариу үзэх','outline');
      review.type = 'button';
      review.onclick = ()=>focusProblemQueue(item.id);
      actions.insertBefore(archive,actions.children[1]);
      actions.insertBefore(review,archive);
    }
    const meta = [
      item.archived ? 'Архив' : 'Идэвхтэй',
      item.created ? dateFormat.format(new Date(item.created)) : '', 
      item.level ? 'Түвшин: ' + item.level : '',
      item.automated ? 'Автомат бодлого' : 'Гараар оруулсан',
      item.explanation ? 'Админы тайлбартай' : item.answerApproved ? 'Зөвшөөрсөн' : '',
    ].filter(Boolean).join(' · ');
    card.append(
      element('h3', item.title),
      element('p', item.statement),
      element('p', meta, 'muted'),
      element('span', item.answerVisible ? 'Хариу нээлттэй' : 'Хариу хүлээгдэж байна',
        'solution-tag ' + (item.answerVisible ? 'solution-approved' : 'solution-held')),
      publicationStatus(item),
      actions,
    );
    return card;
  }));
  if (!problemItems.length) problemList.append(element('p', 'Бодлого оруулаагүй байна.'));
}

handleForm(problemForm, async (data) => {
  const id = editingProblem;
  data.set('answerApproved', data.get('answerApproved') === '1' ? '1' : '0');
  if (data.has('removeVideo')) data.delete('videoUrl');
  const item = await request(id ? 'problems/' + id : 'problems', data, id ? 'PATCH' : 'POST');
  problemItems = id ? problemItems.map((entry) => entry.id === id ? item : entry) : [item, ...problemItems.map(p=>p.hidden ? p : {...p,archived:true})];
  renderProblems();
  resetProblemEditor();
  return id ? 'Бодлогыг шинэчиллээ.' : 'Бодлогыг нийтэллээ.';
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

adForm.elements.slot.onchange = () => {
  fillAd(ads[adForm.elements.slot.value]);
  adForm.querySelector('[role=status]').textContent = '';
};

function selectedAdPath() {
  return 'ad/' + adForm.elements.slot.value;
}

function saveAdState(ad) {
  ads[adForm.elements.slot.value] = ad;
  fillAd(ad);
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
  saveAdState(await request(selectedAdPath(), {hidden:!currentAd.hidden}));
}, currentAd.hidden ? 'Рекламыг дахин нийтэллээ.' : 'Рекламыг буулгалаа.');
adDelete.onclick = () => {
  if (!window.confirm('Рекламыг бүрмөсөн устгах уу?')) return;
  manageAd(async () => {
    await request(selectedAdPath(), null, 'DELETE');
    saveAdState(null);
  }, 'Рекламыг устгалаа.');
};

handleForm(adForm, async (data) => {
  const ad = await request(selectedAdPath(), data);
  saveAdState(ad);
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
  let message = uploaded ? `${uploaded} видео нэмлээ. Нүүрэнд эхэлж тоглуулах бол «Нүүрэнд тавих» товчийг дарна уу.` : '';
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
wireVideoChoice(problemForm, 'videoUrl', 'removeVideo');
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
      account:login.elements.account.value === 'other' ? login.elements.username.value.trim().toLowerCase() : login.elements.account.value,
      password:passwordField.value
    }, 'POST');
    sessionToken = token;
    passwordField.value = '';
    const {orders = [], media = [], freePhotos = [], products = [], news = [], problems = [], problemDiscussion = [], ad, secondAd, adsEnabled, advice = [], visits, comments = [], storageBytes = 0} = await request('dashboard');
    setSignedIn(true, account === 'admin');
    freePhotoItems = freePhotos;
    renderFreePhotoList();
    newsItems = news;
    problemItems = problems;
    discussionItems = isModerator ? problemDiscussion : [];
    renderNews();
    renderProblems();
    adviceItems = advice;
    adviceForm.elements.tip.replaceChildren(...advice.map(({id, title}) => {
      const option = element('option', title);
      option.value = id;
      return option;
    }));
    if (advice.some(({id}) => id === 'meteor-showers')) adviceForm.elements.tip.value = 'meteor-showers';
    fillAdvice();
    orderItems = orders;
    feedbackSources = [
      ...[...media, ...freePhotos].filter(row => !row.hidden && (row.type === 'image' || row.imageSrc)),
      ...products.filter(row => !row.hidden).map(row => ({id:row.id, title:row.name, product:true}))
    ];
    loadFeedback();
    postsList.replaceChildren(...(media.length ? media.map(renderPost) : [element('p', 'Галерейд нийтлэл алга байна.')]));
    productItems = products;
    renderProducts();
    showAdsSwitch(adsEnabled);
    ads = {1:ad, 2:secondAd};
    fillAd(ads[adForm.elements.slot.value]);
    visitCount.textContent = currency.format(visits.count);
    storageSize.textContent = 'Мэдээллийн сан: ' + (storageBytes >= 1024 ** 3
      ? (storageBytes / 1024 ** 3).toFixed(2) + ' ГБ' : (storageBytes / 1024 ** 2).toFixed(1) + ' МБ');
    const firstPanel = menu.find(button => !button.hidden);
    showPanel(firstPanel);
    firstPanel.focus();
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

// ---- File pickers in Mongolian ---------------------------------------------------------------
// The browser's own file box says "Choose File / No file chosen" in the computer's language.
// Each one gets a Mongolian button and file name next to it; the real input stays for keyboard,
// validation and uploads. Admin code also clears inputs directly, so names are re-read regularly.
const filePickLabel = (input) => {
  const files = [...(input.files || [])];
  if (!files.length) return input.multiple ? 'Файл сонгоогүй (хэд хэдийг сонгож болно)' : 'Файл сонгоогүй';
  return files.length === 1 ? files[0].name : files.length + ' файл сонгосон';
};

function refreshFilePicks() {
  for (const input of document.querySelectorAll('input[type="file"][data-pick]')) {
    const name = input.nextElementSibling?.querySelector('.file-pick-name');
    const text = filePickLabel(input);
    if (name && name.textContent !== text) name.textContent = text;
  }
}

function enhanceFilePicks(root = document) {
  for (const input of root.querySelectorAll('input[type="file"]:not([data-pick])')) {
    input.dataset.pick = '';
    input.classList.add('file-pick-input');
    const pick = document.createElement('span');
    pick.className = 'file-pick';
    pick.setAttribute('aria-hidden', 'true');
    pick.innerHTML = '<span class="file-pick-button">Файл сонгох</span><span class="file-pick-name"></span>';
    if (!input.closest('label')) pick.addEventListener('click', () => input.click());
    input.after(pick);
  }
  refreshFilePicks();
}

enhanceFilePicks();
document.addEventListener('change', (event) => { if (event.target.matches?.('input[type="file"]')) refreshFilePicks(); });
document.addEventListener('reset', () => setTimeout(refreshFilePicks));
new MutationObserver(() => enhanceFilePicks()).observe(document.body, {childList:true, subtree:true});
setInterval(() => { if (!document.hidden) refreshFilePicks(); }, 700);
const menuSearch = dash('menu-search');
const orderSearch = dash('order-search');
const orderFilter = dash('order-filter');
let orderItems = [];
let boardView = true;
function filterMenu() {
  const search = menuSearch.value.trim().toLowerCase();
  for (const button of menu) {
    button.hidden = !adminSignedIn ||
      !button.textContent.toLowerCase().includes(search);
  }
  dash('menu-empty').hidden = menu.some(button => !button.hidden);
}
menuSearch.oninput = filterMenu;
function openAdminPanel(id) {
  if (!adminSignedIn) return;
  menuSearch.value = '';
  filterMenu();
  showPanel(menu.find(button => button.dataset.panel === id));
  window.scrollTo(0, 0);
}
menuSearch.onkeydown = event => {
  const match = menu.find(button => !button.hidden);
  if (event.key === 'Enter' && match) openAdminPanel(match.dataset.panel);
};
for (const button of document.querySelectorAll('[data-open]')) {
  button.onclick = () => openAdminPanel(button.dataset.open);
}

const paths = [
  'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M16 8h1',
  'M4 6h4l2-3h4l2 3h5v14H3V6zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  'M5 4h16v16H5zM2 7v12M9 9h8M9 13h8M9 17h4',
  'M3 9h5l12-5v16L8 15H3zM7 15l2 6h3l-2-5',
  'M3 5h18v14H3zM10 9l5 3-5 3z',
  'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  'M9 8a3 3 0 1 1 5 2.5Q12 12 12 14M12 17v.5M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  'M3 11l16-8 3 7-17 5zM12 14l-5 7M12 14l5 7M14 6l3 6',
  'M4 6h16l1 15H3zM9 9V5a3 3 0 0 1 6 0v4',
  'M3 4h18v13H9l-6 4zM7 9h10M7 13h6',
  'M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M3 21v-2a7 6 0 0 1 14 0v2M17 8h6M20 5v6'
];
menu.forEach((button, index) => {
  const icon = document.createElementNS('http://www.w3.org/2000/svg','svg');
  icon.setAttribute('viewBox','0 0 24 24');
  icon.setAttribute('aria-hidden','true');
  const path = document.createElementNS(icon.namespaceURI,'path');
  path.setAttribute('d', paths[index]);
  icon.append(path);
  button.prepend(icon);
});

for (const [value, label] of Object.entries(labels)) orderFilter.add(new Option(label, value));
orderSearch.oninput = orderFilter.onchange = renderOrders;
dash('order-view').onclick = () => {
  boardView = !boardView;
  dash('order-view').textContent = boardView ? 'Жагсаалтаар харах' : 'Самбараар харах';
  renderOrders();
};
function renderOrders() {
  if (!adminSignedIn) return;
  const query = orderSearch.value.trim().toLowerCase();
  const rows = orderItems.filter(order => (!orderFilter.value || order.status === orderFilter.value) &&
    [order.name, order.phone, order.id, ...order.items.map(item => item.name)]
      .some(value => String(value).toLowerCase().includes(query)));
  ordersList.className = boardView ? 'order-board' : 'order-rows';
  ordersList.replaceChildren();
  if (!boardView) {
    ordersList.append(...rows.map(renderOrder));
    if (!rows.length) ordersList.append(element('p','Захиалга олдсонгүй.'));
    return;
  }
  for (const [key,label] of Object.entries(labels)) {
    if (orderFilter.value && key !== orderFilter.value) continue;
    const group = rows.filter(order => order.status === key);
    const column = element('div', undefined, 'order-column');
    column.dataset.state = key;
    const title = element('h3',label);
    title.append(element('span',group.length));
    column.append(title,...group.map(renderOrder));
    if (!group.length) column.append(element('p','Захиалга алга','muted'));
    ordersList.append(column);
  }
}

const localDate = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ulaanbaatar'});
function renderOverview() {
  const news = newsItems.filter(item => !item.hidden);
  const products = productItems.filter(item => !item.hidden);
  const pending = orderItems.filter(item => item.status === 'new');
  const today = localDate.format(new Date());
  const dayOf = item => localDate.format(new Date(item.created));
  dash('dash-date').textContent = today.replaceAll('-','.') + ' · Улаанбаатар';
  dash('dash-orders').textContent = pending.length;
  dash('dash-total').textContent = 'Нийт ' + orderItems.length + ' захиалга';
  dash('dash-stock').textContent = products.some(p => p.stock != null)
    ? currency.format(products.reduce((sum,p) => sum + (p.stock ?? 0),0)) + ' ш' : '—';
  const unknown = products.filter(p => p.stock == null).length;
  dash('dash-models').textContent = products.length + ' загвар' + (unknown ? ' · ' + unknown + ' нь нөөц тодорхойгүй' : '');
  dash('dash-news').textContent = news.length;
  dash('dash-today').textContent = 'Өнөөдөр ' + news.filter(item => dayOf(item) === today).length + ' мэдээ';
  const days = Array.from({length:7},(_,index) => {
    const date = localDate.format(new Date(Date.now() - (6-index)*86400000));
    return {date, counts:[news,orderItems].map(rows => rows.filter(row => dayOf(row) === date).length)};
  });
  const max = Math.max(1,...days.flatMap(day => day.counts));
  dash('dash-days').replaceChildren(...days.map(({date,counts}) => {
    const group = element('div');
    group.setAttribute('aria-label', date + ' · Мэдээ ' + counts[0] + ', захиалга ' + counts[1]);
    const bars = element('div', undefined, 'dash-bars');
    for (const count of counts) {
      const bar = element('span');
      bar.style.height = Math.max(2, count/max*100) + '%';
      if (count) bar.append(element('small',count));
      bars.append(bar);
    }
    group.append(bars,element('small',date.slice(5).replace('-','.')));
    return group;
  }));
  dash('dash-progress').replaceChildren(...Object.entries(labels).map(([key,label]) => {
    const value = orderItems.filter(order => order.status === key).length;
    const row = element('div',label,'dash-meter');
    row.dataset.state = key;
    const meter = element('progress');
    meter.max = orderItems.length || 1;
    meter.value = value;
    meter.setAttribute('aria-label',label);
    row.append(element('span',value),meter);
    return row;
  }));
  function list(id, rows, describe, panel, empty) {
    const target = dash(id);
    target.replaceChildren(...rows.slice(0,5).map(row => {
      const [name, value] = describe(row);
      const button = element('button',undefined,'dash-row');
      button.append(element('span',name),element('small',value));
      button.onclick = () => {
        if (panel === 'order-panel') {
          orderFilter.value = 'new';
          orderSearch.value = row.id;
        }
        openAdminPanel(panel);
      };
      return button;
    }));
    if (!rows.length) target.append(element('p',empty,'muted'));
  }
  list('dash-inventory', products.sort((a,b) => (a.stock ?? Infinity)-(b.stock ?? Infinity)),
    p => [p.name,p.stock == null ? 'Лавлах' : p.stock ? p.stock + ' ш' : 'Дууссан'],'product-panel','Дуран алга.');
  list('dash-headlines',news,n => [n.title,dayOf(n).slice(5).replace('-','.')],'news-panel','Мэдээ алга.');
  list('dash-pending',pending,o => [o.name,currency.format(o.total)+' ₮'],'order-panel','Шинэ захиалга байхгүй.');
}

let feedbackItems = [];
let feedbackSources = [];
let feedbackPartial = false;
function renderFeedback() {
  if (!adminSignedIn) return;
  const search = dash('feedback-search').value.trim().toLowerCase();
  const kind = dash('feedback-type').value;
  const rows = feedbackItems.filter(row => (!kind || kind === row.kind) &&
    [row.author,row.title,row.body].some(value => value.toLowerCase().includes(search)));
  const badge = dash('feedback-count');
  badge.hidden = false;
  badge.textContent = feedbackItems.length;
  const message = rows.length ? 'Нийт ' + rows.length + ' сэтгэгдэл · Шинэ нь эхэнд' :
    (search || kind ? 'Тохирох сэтгэгдэл олдсонгүй.' : 'Одоогоор сэтгэгдэл алга.');
  dash('feedback-status').textContent = feedbackPartial ? 'Зарим сэтгэгдлийг ачаалж чадсангүй. Дахин шинэчилнэ үү.' : message;
  dash('feedback-list').replaceChildren(...rows.map(row => {
    const card = element('article',undefined,'card admin-item');
    const header = element('div',undefined,'dash-heading');
    const time = element('time',dateFormat.format(new Date(row.created)),'muted');
    time.dateTime = row.created;
    header.append(element('strong',row.author),time);
    const type = row.kind === 'product' ? 'Дуран' : 'Зураг';
    card.append(header,element('h3',type + ' · ' + row.title + (row.hidden ? ' (буулгасан)' : '')),
      element('p',row.body,'preserve-lines'));
    const remove = element('button','Устгах','outline delete-button');
    remove.type = 'button';
    remove.onclick = async () => {
      if (!window.confirm(row.author + '-ийн сэтгэгдлийг бүрмөсөн устгах уу?')) return;
      remove.disabled = true;
      try {
        await request('comments/' + (row.kind === 'product' ? 'product' : 'gallery') + '/' + row.id, null, 'DELETE');
        feedbackItems = feedbackItems.filter(item => item.id !== row.id);
        renderFeedback();
      } catch (error) { notice.textContent = error.message; remove.disabled = false; }
    };
    card.append(remove);
    return card;
  }));
}

async function loadFeedback() {
  const refresh = dash('feedback-refresh');
  if (!adminSignedIn || refresh.disabled) return;
  const token = sessionToken;
  refresh.disabled = true;
  dash('feedback-status').textContent = 'Сэтгэгдлийг ачаалж байна…';
  try {
    let rows, partial = false;
    try {
      rows = await request('comments');
    } catch (error) {
      // Existing servers can still supply public comments until restarted.
      if (error.status !== 404) throw error;
      rows = [];
      const sources = feedbackSources.slice();
      while (sources.length && token === sessionToken) {
        await Promise.all(sources.splice(0,4).map(async source => {
          try {
            const response = await fetch('/api/' + (source.product ? 'products/' : 'media/') + source.id);
            if (!response.ok) throw new Error();
            const detail = await response.json();
            for (const comment of detail.comments || []) {
              rows.push({...comment,title:source.title,kind:source.product ? 'product' : 'photo'});
            }
          } catch { partial = true; }
        }));
      }
      rows.sort((a,b) => b.created.localeCompare(a.created));
    }
    if (token !== sessionToken || !adminSignedIn) return;
    feedbackPartial = partial;
    feedbackItems = rows;
    renderFeedback();
  } catch (error) {
    if (token === sessionToken) dash('feedback-status').textContent = error.message;
  } finally {
    if (token === sessionToken) refresh.disabled = false;
  }
}
dash('feedback-search').oninput = dash('feedback-type').onchange = renderFeedback;
dash('feedback-refresh').onclick = loadFeedback;

function astroDiagram(code) {
 const frame=document.createElement('iframe');
 frame.title='Бодлогын дүрслэл';
 frame.setAttribute('sandbox','allow-scripts');
 frame.referrerPolicy='no-referrer';
 frame.style.cssText='display:block;width:100%;height:min(60vh,480px);border:0;border-radius:14px;background:white';
 frame.srcdoc=`<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: https:; frame-src https:; base-uri 'none'; form-action 'none'"><style>body{font:16px system-ui}iframe,img,svg{max-width:100%}</style>`+code;
 return frame;
}

const diagramPreview=document.querySelector('#diagramPreview');
document.querySelector('#tryDiagram').onclick=()=>{
 const code=problemForm.elements.embed.value.trim();
 diagramPreview.replaceChildren(code?astroDiagram(code):'Эхлээд код оруулна уу.');
};
problemForm.elements.embed.addEventListener('input',()=>diagramPreview.replaceChildren());
for(const name of ['reset','submit'])problemForm.addEventListener(name,()=>diagramPreview.replaceChildren());
