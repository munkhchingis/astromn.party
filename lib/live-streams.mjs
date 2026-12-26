const host = 'https://www.youtube.com';
const NASA = host + '/@NASA/live';
const SPACEX = host + '/@SpaceX/live';
const ISS_IDS = ['zY-ep8L9KGQ', '1NnJYU17ulc'];
const videoId = /^[\w-]{11}$/;
const ttl = 90_000;
let current;
let refreshed = 0;
let inFlight;
// YouTube has no stable public "is live" signal without an API key, so this reads the watch
// pages. If YouTube changes its markup every check comes back empty; warn once a day so
// someone notices instead of the panel silently showing only fallback links.
let lastSeenLive = Date.now();
let lastWarning = 0;

function decode(value) {
  return value.replace(/&(?:amp|quot|#39|lt|gt);/g, match => ({
    '&amp;':'&', '&quot;':'"', '&#39;':"'", '&lt;':'<', '&gt;':'>',
  })[match]);
}

async function youtubeLive(url) {
  try {
    const response = await fetch(url, {signal:AbortSignal.timeout(9000)});
    if (!response.ok || new URL(response.url).origin !== host) return null;
    const text = await response.text();
    const canonical = /<link\b[^>]*rel="canonical"[^>]*href="([^"]+)"/i.exec(text)?.[1];
    const id = canonical && new URL(decode(canonical)).searchParams.get('v');
    if (!id || !videoId.test(id) || !/"isLiveNow":true/.test(text)) return null;
    const title = /<meta\b[^>]*property="og:title"[^>]*content="([^"]+)"/i.exec(text)?.[1] || '';
    return {id, title:decode(title)};
  } catch { return null; }
}

const isStation = stream => stream && (ISS_IDS.includes(stream.id) ||
  /(?:international space station|\biss\b).*(?:live|views?)|(?:live|views?).*(?:international space station|\biss\b)/i.test(stream.title));

async function refresh() {
  const [nasa, spacex, primary, alternate] = await Promise.all([
    youtubeLive(NASA), youtubeLive(SPACEX), ...ISS_IDS.map(id => youtubeLive(host + '/watch?v=' + id)),
  ]);
  const station = isStation(nasa) ? nasa : primary || alternate;
  return {
    iss: station || null,
    alternate: alternate && alternate.id !== station?.id ? alternate : primary && primary.id !== station?.id ? primary : null,
    nasa: nasa && !isStation(nasa) ? nasa : null,
    spacex,
  };
}

export function getLiveStreams() {
  if (current && Date.now() - refreshed < ttl) return Promise.resolve(current);
  inFlight ??= refresh().then(result => {
    current = result;
    refreshed = Date.now();
    if (Object.values(result).some(Boolean)) lastSeenLive = refreshed;
    else if (refreshed - lastSeenLive > 86_400_000 && refreshed - lastWarning > 86_400_000) {
      lastWarning = refreshed;
      console.warn('AstroMN: 24 цагийн турш нэг ч шууд дамжуулалт олдсонгүй. YouTube хуудасны бүтэц өөрчлөгдсөн байж магадгүй (live-streams.mjs).');
    }
    return result;
  }).finally(() => { inFlight = undefined; });
  return inFlight;
}

