const articleHosts = new Set(['www.nasa.gov', 'science.nasa.gov']);
const sourceHosts = new Set([...articleHosts, 'www.space.com', 'space.com', 'spacenews.com', 'www.spacenews.com', 'spaceflightnow.com', 'www.spaceflightnow.com']);
const mediaHosts = new Set([...articleHosts, 'images-assets.nasa.gov', 'svs.gsfc.nasa.gov', 'assets.science.nasa.gov', 'images.nasa.gov']);
const youtubeEmbedHosts = new Set(['www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com', 'youtube-nocookie.com']);
const spaceflightHosts = new Set(['spaceflightnow.com', 'www.spaceflightnow.com']);
const publisherImages = {
  'space.com': new Set(['space.com', 'www.space.com', 'cdn.mos.cms.futurecdn.net']),
  'spacenews.com': new Set(['spacenews.com', 'www.spacenews.com']),
  'spaceflightnow.com': spaceflightHosts,
};

function urlOnHosts(value, base, hosts) {
  if (!value) return;
  try {
    const url = new URL(value, base);
    if (url.protocol === 'https:' && !url.port && !url.username && !url.password && hosts.has(url.hostname)) return url;
  } catch {}
}

export function nasaArticleUrl(value) {
  return urlOnHosts(value, undefined, articleHosts);
}

async function readBounded(url, hosts, limit) {
  if (!url || !hosts.has(url.hostname)) return;
  let current = url;
  for (let count = 0; count < 4; count++) {
    const response = await fetch(current, {redirect:'manual', signal:AbortSignal.timeout(15000)});
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      await response.body?.cancel();
      current = urlOnHosts(response.headers.get('location'), current, hosts);
      if (!current) return;
      continue;
    }
    if (!response.ok || !response.body || Number(response.headers.get('content-length')) > limit) {
      await response.body?.cancel();
      return;
    }
    const chunks = [];
    let length = 0;
    const reader = response.body.getReader();
    try {
      while (true) {
        const {value,done} = await reader.read();
        if (done) return Buffer.concat(chunks, length);
        length += value.length;
        if (length > limit) { await reader.cancel(); return; }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
  }
}

function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)]
    .map(([, key, double, single]) => [key.toLowerCase(), (double ?? single).replace(/&amp;/g, '&')]));
}

function findMetadata(html, key) {
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attr = attributes(match[0]);
    if ((attr.property || attr.name) === key) return attr.content;
  }
}

function plainText(value) {
  return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function allowedCredit(credit) {
  return /^NASA(?:$|\s|\/|:)/i.test(credit) &&
    !/copyright|permission|all rights reserved|©|ESA|SpaceX|Getty|AP Photo|Reuters/i.test(credit);
}

async function tryRead(url, hosts, limit) {
  try { return await readBounded(url, hosts, limit); }
  catch { return undefined; }
}

export async function sourceNewsMedia(source, detectMime) {
  const article = urlOnHosts(source, undefined, sourceHosts);
  const fromNASA = article && articleHosts.has(article.hostname);
  const page = await tryRead(article, sourceHosts, 8 * 1024 * 1024);
  const html = page?.toString('utf8') || '';
  const publisher = article?.hostname.replace(/^www\./, '');
  let body = /<(?:main|article)\b[^>]*>([\s\S]*)<\/(?:main|article)>/i.exec(html)?.[1] || '';
  let featured = findMetadata(html, 'og:image');
  if (publisher === 'spaceflightnow.com' && !featured) {
    const rss = await tryRead(new URL('https://spaceflightnow.com/feed/'), spaceflightHosts, 4 * 1024 * 1024);
    const exact = [...(rss?.toString('utf8') || '').matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].find(([, item]) => {
      const link = /<link>([^<]+)<\/link>/i.exec(item)?.[1];
      const url = urlOnHosts(link, article, spaceflightHosts);
      return url?.pathname.replace(/\/$/, '') === article.pathname.replace(/\/$/, '');
    });
    if (exact) {
      body = /<content:encoded>\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*<\/content:encoded>/i.exec(exact[1])?.[1] || body;
      featured = [...body.matchAll(/<img\b[^>]*>/gi)].map(([tag]) => attributes(tag).src)
        .find(src => /\/wp-content\/uploads\//i.test(src || ''));
    }
  }
  const embeds = [...body.matchAll(/<iframe\b[^>]*>/gi)].map(([tag]) => attributes(tag));
  const videoId = embeds.map(attr => urlOnHosts(attr['data-src'] || attr.src, article, youtubeEmbedHosts))
    .map(url => /^\/embed\/([\w-]{11})\/?$/.exec(url?.pathname || '')?.[1]).find(Boolean);
  const imageHostSet = fromNASA ? mediaHosts : publisherImages[publisher];
  const candidate = imageHostSet && urlOnHosts(featured, article, imageHostSet);
  const imageUrl = candidate && !/(?:logo|favicon|placeholder|site-icon|default-social|default-og|generic-social|site-default)/i.test(candidate.pathname) ? candidate : undefined;
  const imageFile = imageUrl?.pathname.split('/').pop()?.replace(/\.[^.]+$/, '');
  const figures = [...html.matchAll(/<figure\b[^>]*>[\s\S]*?<\/figure>(?:\s*<figcaption\b[^>]*>[\s\S]*?<\/figcaption>)?/gi)].map(match => match[0]);
  const figure = imageFile && figures.find(value => value.includes('/' + imageFile + '.') || value.includes('/' + imageFile + '-'));
  const creditMarkup = figure && /<[^>]+class=["'][^"']*\bhds-credits\b[^"']*["'][^>]*>([\s\S]*?)<\//i.exec(figure)?.[1];
  const imageCredit = plainText(creditMarkup || '');
  const videoTags = [...html.matchAll(/<video\b[^>]*>[\s\S]*?<\/video>/gi)];
  const videos = videoTags.flatMap(([tag]) => [...tag.matchAll(/<(?:video|source)\b[^>]*>/gi)].map(([src]) => attributes(src).src));
  const videoUrls = [findMetadata(html, 'og:video:secure_url'), findMetadata(html, 'og:video'), ...videos];
  const videoUrl = videoUrls.map(value => urlOnHosts(value, article, mediaHosts))
    .find(url => url && /\.(mp4|webm)$/i.test(url.pathname));
  const restrictedVideo = videoTags.some(([tag]) => /copyright|permission|all rights reserved|©/i.test(tag));
  const [imageBytes, videoBytes] = await Promise.all([
    imageUrl ? tryRead(imageUrl, imageHostSet, 15 * 1024 * 1024) : undefined,
    fromNASA && !restrictedVideo ? tryRead(videoUrl, mediaHosts, 50 * 1024 * 1024) : undefined,
  ]);
  const imageType = imageBytes && detectMime(imageBytes);
  const videoType = videoBytes && detectMime(videoBytes);
  const originalImage = imageType?.startsWith('image/');
  return {
    image: originalImage ? fromNASA && allowedCredit(imageCredit) ? {bytes:imageBytes, mime:imageType} : {url:imageUrl.href} : null,
    video: videoType?.startsWith('video/') ? {bytes:videoBytes, mime:videoType} : videoId ? {url:'https://www.youtube.com/watch?v=' + videoId} : null,
    credits: [
      originalImage ? 'Зураг: ' + (imageCredit || article.hostname) + '.' : '',
      videoType?.startsWith('video/') ? 'Видео: NASA.' : videoId ? 'Видео: эх нийтлэлд суулгасан YouTube бичлэг.' : '',
    ].filter(Boolean),
  };
}

