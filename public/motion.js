// Motion experiment (branch 27.01.02-motion). Loads after app.js and uses its helpers (byId, element,
// api, reducedMotion, moonNow, moonPath, showProduct…). Each effect is its own block, so any one of
// them can be deleted alone. ?motion=off shows the page without them; ?intro replays the preloader.
if (document.documentElement.classList.contains('motion')) (() => {
  const root = document.documentElement;
  const header = document.querySelector('.top');
  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
  const moonSvg = () => {
    const moon = moonNow();
    return '<svg viewBox="-1.1 -1.1 2.2 2.2" aria-hidden="true"><circle class="moon-dark" r="1"/><path class="moon-lit" d="' +
      moonPath(moon.age) + '"' + (moon.waxing ? '' : ' transform="scale(-1 1)"') + '/><circle class="moon-rim" r="1"/></svg>';
  };

  // One shared scroll reader, at most once per frame.
  const readers = [];
  let queued = false;
  const read = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; readers.forEach((reader) => reader()); });
  };
  window.addEventListener('scroll', read, {passive:true});
  window.addEventListener('resize', read);
  new ResizeObserver(read).observe(document.body);
  new MutationObserver(read).observe(root, {attributes:true, attributeFilter:['data-tab']});

  // ---- 1. Progress bar
  const bar = element('div', 'scroll-progress');
  bar.setAttribute('aria-hidden', 'true');
  header.append(bar);
  readers.push(() => {
    const room = root.scrollHeight - window.innerHeight;
    bar.style.setProperty('--read', room > 40 ? clamp(window.scrollY / room).toFixed(4) : 0);
  });

  // ---- 2. Morphing notch: names the section on screen; opens into tonight's sky and the
  // sections of this tab. Out of the way at the top of Галерей, where the hero shows the same sky.
  (() => {
    const notch = element('div', 'notch is-away');
    const tab = element('button', 'notch-tab');
    const panel = element('div', 'notch-panel');
    tab.type = 'button';
    tab.setAttribute('aria-expanded', 'false');
    tab.setAttribute('aria-controls', panel.id = 'notch-panel');
    panel.inert = true;
    tab.innerHTML = moonSvg();
    const label = element('span');
    tab.append(label);
    notch.append(tab, panel);
    header.append(notch);
    let open = false;

    const sections = () => [...document.querySelectorAll('main [data-view]:not(.view-hidden):not(.side-panel):not(.hero-track)')]
      .filter((part) => part.offsetParent && part.querySelector('h2'));
    function fit() {
      const face = open ? panel : tab;
      notch.style.setProperty('--notch-w', face.offsetWidth + 2 + 'px');
      notch.style.setProperty('--notch-h', face.offsetHeight + 1 + 'px');
    }
    function fill() {
      const moon = moonNow();
      const sky = element('div', 'notch-sky');
      sky.innerHTML = moonSvg();
      sky.append(element('strong', '', moon.name + ' ≈' + moon.lit + '%'), element('time', '', ubClock.format(new Date())),
        element('span', '', byId('sky-dark').textContent));
      const links = element('div', 'notch-links');
      const parts = sections();
      const jump = (name, go) => {
        const button = element('button', 'outline', name);
        button.type = 'button';
        button.onclick = () => { toggle(false); tab.focus({preventScroll:true}); go(reducedMotion.matches ? 'auto' : 'smooth'); };
        links.append(button);
      };
      if (parts.length > 1) for (const part of parts) jump(part.querySelector('h2').textContent, (behavior) => part.scrollIntoView({behavior}));
      jump('Дээш буцах', (behavior) => window.scrollTo({top:0, behavior}));
      panel.replaceChildren(sky, links);
    }
    function toggle(next) {
      if (next === open) return;
      open = next;
      if (open) fill();
      notch.classList.toggle('is-open', open);
      tab.setAttribute('aria-expanded', String(open));
      panel.inert = !open;
      tab.tabIndex = open ? -1 : 0;
      fit();
      if (open) panel.querySelector('button').focus({preventScroll:true});
    }
    tab.onclick = () => toggle(true);
    document.addEventListener('pointerdown', (event) => { if (open && !notch.contains(event.target)) toggle(false); });
    notch.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && open) { toggle(false); tab.focus({preventScroll:true}); }
    });
    document.fonts?.ready.then(fit);
    let shownTab;
    readers.push(() => {
      if (shownTab !== root.dataset.tab) { toggle(false); shownTab = root.dataset.tab; }
      const line = window.innerHeight * .4;
      const parts = sections();
      const here = parts.filter((part) => part.getBoundingClientRect().top < line).at(-1) || parts[0];
      const name = here?.querySelector('h2').textContent || document.querySelector('.bar nav [aria-current]')?.textContent || '';
      if (label.textContent !== name) { label.textContent = name; if (!open) fit(); }
      const away = root.dataset.tab === 'gallery' && byId('photos').getBoundingClientRect().top > line;
      if (away) toggle(false);
      notch.classList.toggle('is-away', away);
    });
  })();

  // ---- 4. Scale-up video: on desktop the hero is pinned while its film grows to the full width
  const track = document.querySelector('.hero-track');
  const hero = track.querySelector('.hero');
  readers.push(() => {
    if (!track.offsetParent) return;
    const pinned = track.offsetHeight - hero.offsetHeight;
    track.style.setProperty('--grow', reducedMotion.matches ? 1 : clamp(window.scrollY / (pinned > 50 ? pinned * .85 : 240)).toFixed(4));
  });

  // ---- 6. Headline preloader: the line fills as the fonts, gallery data and hero film really
  // arrive (2.2 s at most), then the headline travels into the hero. Any input skips it.
  (() => {
    if (!root.classList.contains('preloading')) return;
    const cover = byId('intro');
    const line = cover.querySelector('.intro-line');
    const title = byId('hero-title');
    const load = cover.querySelector('.intro-load');
    try { sessionStorage.setItem('astromn-intro', '1'); } catch {}
    line.style.width = title.offsetWidth + 'px'; // same width, so the same line breaks as the hero
    let ready = 0, leaving = false;
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const steps = [document.fonts?.ready, mediaRequest.catch(() => {}),
      new Promise((resolve) => video.addEventListener('playing', resolve, {once:true}))];
    for (const step of steps) Promise.resolve(step).then(() => { load.style.transform = 'scaleX(' + ++ready / steps.length + ')'; });
    const inputs = ['pointerdown', 'keydown', 'wheel', 'touchmove'];
    const end = () => {
      root.classList.remove('preloading');
      cover.remove();
      inputs.forEach((name) => window.removeEventListener(name, end));
    };
    inputs.forEach((name) => window.addEventListener(name, end, {passive:true}));
    Promise.all([Promise.race([Promise.all(steps), wait(2200)]), wait(1250)]).then(() => {
      if (leaving || !cover.isConnected) return;
      leaving = true;
      if (root.dataset.tab !== 'gallery') return end();
      const from = line.getBoundingClientRect(), to = title.getBoundingClientRect();
      const scale = from.width / line.offsetWidth;
      const x = to.left + to.width / 2 - (from.left + from.width / 2);
      const y = to.top + to.height / 2 - (from.top + from.height / 2);
      const timing = {duration:750, easing:'cubic-bezier(.6, 0, .2, 1)', fill:'forwards'};
      cover.animate([{backgroundColor:'#060a17'}, {backgroundColor:'#060a1700'}], timing);
      load.animate([{opacity:1}, {opacity:0}], {duration:200, fill:'forwards'});
      line.animate([{transform:'scale(' + scale + ')'}, {transform:'translate(' + x + 'px,' + y + 'px) scale(1)'}], timing).onfinish = end;
    });
  })();

  // ---- 3. Orbiting images: real shop photos around tonight's Moon; a click opens the telescope.
  // Hidden from screen readers and the keyboard: the same telescopes are listed right below.
  api('/catalog.json').then((products) => {
    const scopes = products.filter((item) => item.image);
    if (scopes.length < 3) return;
    const stage = element('div', 'scope-orbit');
    stage.setAttribute('aria-hidden', 'true');
    stage.innerHTML = '<svg class="orbit-path"><ellipse cx="50%" cy="50%"/></svg>' + moonSvg().replace('<svg', '<svg class="orbit-moon"');
    const path = stage.querySelector('ellipse');
    const nodes = scopes.map((item) => {
      const button = element('button', 'orbit-scope');
      button.type = 'button';
      button.tabIndex = -1;
      button.title = productName(item.name).name;
      const image = element('img');
      image.alt = '';
      loadPhoto(image, item.image);
      button.append(image);
      button.onclick = () => showProduct(item);
      stage.append(button);
      return button;
    });
    byId('products').before(stage);
    let angle = .6, speed = 1, last = 0, frame = 0, rx = 0, ry = 0, shown = false;
    function place() {
      nodes.forEach((node, index) => {
        const at = angle + index / nodes.length * Math.PI * 2;
        const near = (Math.sin(at) + 1) / 2; // 0 behind the Moon, 1 in front of it
        node.style.transform = 'translate(' + (Math.cos(at) * rx).toFixed(1) + 'px,' + (Math.sin(at) * ry).toFixed(1) + 'px) scale(' + (.58 + near * .42).toFixed(3) + ')';
        node.style.zIndex = Math.round(near * 100);
        node.style.filter = 'brightness(' + (.5 + near * .5).toFixed(2) + ')';
      });
    }
    function loop(time) {
      frame = requestAnimationFrame(loop);
      const step = Math.min(50, time - (last || time));
      last = time;
      speed += ((stage.matches(':hover') || modal.hasAttribute('open') ? 0 : 1) - speed) * .08; // eases to a stop under the pointer
      angle += step * speed * Math.PI * 2 / 36000; // one turn in 36 seconds
      place();
    }
    function run() {
      cancelAnimationFrame(frame);
      last = 0;
      if (shown && !document.hidden && !reducedMotion.matches) frame = requestAnimationFrame(loop);
    }
    new ResizeObserver(() => {
      const size = nodes[0].offsetWidth;
      rx = Math.max(0, Math.min(430, stage.clientWidth / 2 - size / 2 - 4));
      ry = Math.max(0, stage.clientHeight / 2 - size / 2 - 4);
      path.setAttribute('rx', rx);
      path.setAttribute('ry', ry);
      place();
    }).observe(stage);
    new IntersectionObserver(([entry]) => { shown = entry.isIntersecting; run(); }).observe(stage);
    document.addEventListener('visibilitychange', run);
    reducedMotion.addEventListener('change', run);
  }).catch(() => {});

  // ---- 5. Travelling deck: the problem cards start as one pile and travel to their places, the
  // first time Бодлого opens and on every page change. Searching and filtering stay instant.
  (() => {
    const list = byId('problems-list');
    let dealt = false;
    function deal() {
      if (reducedMotion.matches || !list.offsetParent || list.children.length < 2) return;
      dealt = true;
      const box = list.getBoundingClientRect();
      const cards = [...list.children];
      const spots = cards.map((card) => card.getBoundingClientRect());
      cards.forEach((card, index) => {
        const spot = spots[index];
        const x = box.left + box.width / 2 - (spot.left + spot.width / 2);
        const y = spots[0].top - spot.top + 24;
        const pile = 'translate(' + x + 'px,' + y + 'px) rotate(' + (index - (cards.length - 1) / 2) * 3 + 'deg) scale(.86)';
        card.animate([
          {transform:pile, zIndex:20 - index, easing:'cubic-bezier(.3, .9, .3, 1)'},
          {transform:'none', zIndex:20 - index},
        ], {duration:720, delay:260 + index * 90, fill:'backwards'});
      });
    }
    new MutationObserver(() => {
      if (!byId('problems-filters').contains(document.activeElement)) deal();
    }).observe(list, {childList:true});
    new MutationObserver(() => {
      if (!dealt && root.dataset.tab === 'study') deal();
    }).observe(root, {attributes:true, attributeFilter:['data-tab']});
  })();

  // ---- 7. Paint reveal: both layers draw the same invented sky. The upper one has Ulaanbaatar-style
  // light pollution and only its brightest stars; the brush takes that layer away.
  (() => {
    const section = byId('dark-sky');
    const box = section.querySelector('.paint-sky');
    const [dark, city] = box.querySelectorAll('canvas');
    const button = byId('paint-all');
    const status = byId('paint-status');
    section.hidden = false;
    let width = 0, height = 0, brush, last = null, cells = new Set(), hinted = false;
    const columns = 24, rows = 10;
    const radius = () => clamp(width * .05, 26, 48);

    function random(seed) { // small seeded generator: the same stars on both layers and every visit
      return () => {
        seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
    }
    function prepare(canvas) {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      const context = canvas.getContext('2d');
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      return context;
    }
    function glow(context, x, y, size, color) {
      const light = context.createRadialGradient(x, y, 0, x, y, size);
      light.addColorStop(0, color);
      light.addColorStop(1, 'transparent');
      context.fillStyle = light;
      context.fillRect(x - size, y - size, size * 2, size * 2);
    }
    // Hills and, in the city layer, lit windows along the lower edge
    function ground(context, lit) {
      const next = random(7);
      context.fillStyle = '#03060e';
      context.beginPath();
      context.moveTo(0, height);
      for (let x = 0; x <= width + 8; x += 8) {
        context.lineTo(x, height * (.86 - .05 * Math.sin(x / width * 5 + .6) - .025 * Math.sin(x / width * 13)));
      }
      context.lineTo(width, height);
      context.fill();
      for (let x = width * .03; x < width * .97;) {
        const wide = 14 + next() * 26, tall = height * (.06 + next() * .13);
        context.fillStyle = '#03060e';
        context.fillRect(x, height - tall - height * .05, wide, tall + height * .05);
        for (let wx = x + 4; wx < x + wide - 4; wx += 6) for (let wy = height - tall - height * .05 + 5; wy < height - 6; wy += 8) {
          const on = next() < .42;
          if (on && lit) { context.fillStyle = '#ffd58a'; context.fillRect(wx, wy, 2.4, 3); }
        }
        x += wide + 3 + next() * 34;
      }
    }
    function draw() {
      const below = prepare(dark), above = prepare(city);
      const next = random(42);
      const bell = () => (next() + next() + next() + next() - 2) / 2;
      // The Milky Way crosses from the lower left to the upper right
      const band = (along, across) => [width * (along * 1.2 - .1) + across * height * .3, height * (1.02 - along * 1.05) + across * height * .5];
      below.fillStyle = '#04070f';
      below.fillRect(0, 0, width, height);
      below.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 34; i++) {
        const [x, y] = band(next(), bell() * .35);
        glow(below, x, y, height * (.12 + next() * .22), i % 4 ? '#5f7fb02e' : '#d9b48a28');
      }
      below.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 34; i++) { // the dark dust lane along its middle
        const [x, y] = band(.15 + next() * .8, bell() * .1);
        glow(below, x, y, height * (.05 + next() * .09), '#04070f66');
      }
      const haze = above.createLinearGradient(0, 0, 0, height);
      haze.addColorStop(0, '#2a3147');
      haze.addColorStop(.55, '#57504f');
      haze.addColorStop(1, '#b9854f');
      above.fillStyle = haze;
      above.fillRect(0, 0, width, height);
      const count = Math.round(width * height / 190);
      for (let i = 0; i < count; i++) {
        const [x, y] = i % 2 ? [next() * width, next() * height] : band(next(), bell() * .6);
        const light = next() ** 7, size = .5 + light * 1.7;
        const color = next() < .2 ? '255,222,184' : '222,232,255';
        below.fillStyle = 'rgba(' + color + ',' + (.25 + light * .75).toFixed(2) + ')';
        below.beginPath(); below.arc(x, y, size / 1.4, 0, 7); below.fill();
        if (light > .9) {
          above.fillStyle = 'rgba(' + color + ',.75)';
          above.beginPath(); above.arc(x, y, size / 1.7, 0, 7); above.fill();
        }
      }
      ground(below, false);
      ground(above, true);
      above.globalCompositeOperation = 'destination-out';

      // Dry brush: a soft core with loose bristles around it
      const r = radius();
      brush = document.createElement('canvas');
      brush.width = brush.height = r * 2;
      const ink = brush.getContext('2d');
      glow(ink, r, r, r * .85, '#00000048');
      for (let i = 0; i < 46; i++) {
        const a = next() * 7, d = Math.sqrt(next()) * r * .92;
        ink.fillStyle = 'rgba(0,0,0,' + (.06 + next() * .2) + ')';
        ink.beginPath(); ink.arc(r + Math.cos(a) * d, r + Math.sin(a) * d, 1 + next() * 2.6, 0, 7); ink.fill();
      }
      cells = new Set();
      last = null;
      mark(false);
    }
    function mark(clear) {
      box.classList.toggle('is-clear', clear);
      button.textContent = clear ? 'Дахин будах' : 'Бүгдийг нээх';
      status.textContent = clear ? bortleLabels[2] + ': тэнгэрийн заадас нүдэнд харагдана.' : '';
    }
    function stroke(x, y) {
      if (!brush || box.classList.contains('is-clear')) return;
      const context = city.getContext('2d'), r = radius();
      const from = last || [x, y];
      const steps = Math.max(1, Math.ceil(Math.hypot(x - from[0], y - from[1]) / (r * .07)));
      for (let i = 1; i <= steps; i++) {
        const px = from[0] + (x - from[0]) * i / steps, py = from[1] + (y - from[1]) * i / steps;
        context.drawImage(brush, px - r, py - r, r * 2, r * 2);
        cells.add(Math.floor(px / width * columns) + ':' + Math.floor(py / height * rows));
      }
      last = [x, y];
      if (cells.size > columns * rows * .5) mark(true); // half is enough: the rest clears by itself
    }
    city.addEventListener('pointermove', (event) => {
      const spot = city.getBoundingClientRect();
      const points = event.getCoalescedEvents?.() || [];
      for (const point of points.length ? points : [event]) stroke(point.clientX - spot.left, point.clientY - spot.top);
    });
    for (const name of ['pointerleave', 'pointercancel', 'pointerup']) city.addEventListener(name, () => { last = null; });
    button.onclick = () => box.classList.contains('is-clear') ? draw() : mark(true);
    new ResizeObserver(() => {
      if (!box.clientWidth || (box.clientWidth === width && box.clientHeight === height)) return;
      width = box.clientWidth;
      height = box.clientHeight;
      draw();
    }).observe(box);
    // One stroke paints itself when the picture first comes into view, to show what to do
    new IntersectionObserver(([entry], watcher) => {
      if (!entry.isIntersecting || hinted) return;
      hinted = true;
      watcher.disconnect();
      if (reducedMotion.matches) return;
      let start;
      const paint = (time) => {
        start ??= time;
        const t = clamp((time - start) / 1100);
        if (cells.size && !last) return; // the visitor has taken over
        stroke(width * (.2 + t * .42), height * (.42 - .14 * Math.sin(t * 6)));
        if (t < 1) requestAnimationFrame(paint); else last = null;
      };
      setTimeout(() => requestAnimationFrame(paint), 350);
    }, {threshold:.6}).observe(box);
  })();

  read();
})();
