// n8n Code node “Validate draft” (Run Once for Each Item)
const text = $json.candidates?.[0]?.content?.parts?.filter(part => !part.thought).map(part => part.text || '').join('');
if (!text) throw new Error('Gemini did not return article text.');
const article = JSON.parse(text);
const input = $('Prepare detailed Mongolian article').item.json;
const source = input.sourceText.normalize('NFC').replace(/\s+/g, ' ');

function originalName(_, value) {
  const name = value.trim().normalize('NFC').replace(/\s+/g, ' ');
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = `(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`;
  if (name && new RegExp(pattern, 'u').test(source)) return name;
  const original = name && source.match(new RegExp(pattern, 'iu'))?.[0];
  if (!original) throw new Error('Оноосон нэрийг эхээс олсонгүй: ' + name.slice(0, 100));
  return original;
}

function render(field, limit = Infinity) {
  const value = article[field];
  if (typeof value !== 'string' || !value.trim()) throw new Error('Missing article field: ' + field);
  // Keep each marked name and any attached suffix together at the headline limit.
  const words = value.trim().match(/(?:\[\[[^\[\]]+\]\]|[^\s\[])+|\s+|\[/gu);
  let result = '';
  for (const word of words) {
    const part = word.replace(/\[\[([^\[\]]+)\]\]/gu, originalName);
    if (result.length + part.length > limit) break;
    result += part;
  }
  if (!result.trim() || /\[\[|\]\]/.test(result)) throw new Error('Invalid article field: ' + field);
  return result.trimEnd();
}

return {json:{
  title: render('title', 120),
  summary: render('summary'),
  body: render('body'),
  source: input.source,
  publish: input.publish,
}};
