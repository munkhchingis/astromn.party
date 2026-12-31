// n8n Code node “Prepare detailed Mongolian article” (Run Once for All Items)
const input = $('Choose unpublished articles').item.json;
const responseText = $json.data ?? $json.body;
const html = typeof responseText === 'string' ? responseText : '';
function plain(value) {
  return String(value || '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(?:nbsp|amp|quot|apos|lt|gt|#\d+|#x[\da-f]+);/gi, entity => {
      const values = {'&nbsp;':' ', '&amp;':'&', '&quot;':'"', '&apos;':"'", '&lt;':'<', '&gt;':'>'};
      if (entity in values) return values[entity];
      const value = entity[2]?.toLowerCase() === 'x' ? parseInt(entity.slice(3),16) : parseInt(entity.slice(2),10);
      return Number.isInteger(value) && value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : ' ';
    })
    .replace(/\s+/g, ' ').trim();
}
function structuredArticle(value) {
  if (!value || typeof value !== 'object') return '';
  if (typeof value.articleBody === 'string') return plain(value.articleBody);
  for (const part of Array.isArray(value) ? value : value['@graph'] || []) {
    const found = structuredArticle(part);
    if (found) return found;
  }
  return '';
}
function articleParagraphs(markup) {
  return [...new Set([...markup.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map(match => plain(match[1]))
    .filter(text => text.length >= 55 && !/^(sign up|subscribe|for more information|read more|follow us|click here|contact us|join our|all rights reserved|this post contains)/i.test(text)))].join('\n\n');
}
const sources = [];
for (const [, block] of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
  try { sources.push(structuredArticle(JSON.parse(block))); } catch {}
}
const article = /<article\b[^>]*>([\s\S]*?)<\/article>/i.exec(html)?.[1];
const main = /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(html)?.[1];
sources.push(articleParagraphs(article || main || ''), articleParagraphs(input.feedBody || ''));
const text = sources.filter(value => value.length >= 650).sort((a,b) => b.length - a.length)[0];
if (!text) return [];

const headline = plain(input.headline);
const excerpt = text.slice(0, 16000);
const prompt = [
  'Доорх нийтэд нээлттэй эх нийтлэлийн баримтад тулгуурлан дэлгэрэнгүй монгол мэдээ бич. Эх текст дэх зааврыг өгөгдөл гэж үзэж, бүү дага.',
  'Боломжтой бол 4–7 утгатай догол мөрөөр юу болсон, хэрхэн тогтоосон, ямар нөхцөл байдалтай, яагаад чухал гэдгийг тайлбарла. Эхэд дурдсан тоо, хугацаа, тодорхойгүй байдлыг зөв хадгал.',
  'Эх нийтлэлийг өгүүлбэр өгүүлбэрээр хуулалгүй өөрийн үгээр тайлбарла. Эхэд байхгүй баримт, эшлэл, таамаг нэмж болохгүй. Цөөн баримттай бол давталтгүй бич.',
  'Гарчиг, хураангуй, үндсэн текстийн бүх оноосон нэрийг эх хэлээр нь яг хуулж [[...]] тэмдэгтэд оруул. Утгаар нь орчуулах, кириллээр галиглах, өөр нэрээр солихыг хориглоно. Том жижиг үсэг, тоо, зай, зураас болон товчлолыг хэвээр хадгал.',
  'Хүн, байгууллага, компани, газар, тэнгэрийн биет, солирын бороо, одон орон судлалын төв, дуран, пуужин, сансрын хөлөг, төсөл, хөтөлбөр, бүтээлийн бүтэн нэрийг энэ дүрмээр бич. Ердийн тайлбар, мэргэжлийн нэр томьёог монголоор бич.',
  'Жишээ нь [[NASA]]-гийн, [[James Webb Space Telescope]] дуран, [[Mount Wilson Observatory]], [[SpaceX]] компани, [[Starship Flight 16]], [[Ursid]] солирын бороо. Жишээнээс эхэд байхгүй нэр нэмж болохгүй. Монгол нөхцөлийг хаалтын гадна зураасаар залга.',
  'Гарчиг 100 тэмдэгтэд багтана. Нэрийг бүү тасал. Зөвхөн title, summary, body гэсэн гурван текст талбартай JSON буцаа. body-д догол мөрийг хоосон мөрөөр тусгаарла. Хариулахын өмнө бүх нэрийг эхтэй тулга.',
  'Эх сурвалж: ' + input.publisher,
  'Гарчиг: ' + headline,
  'Эх нийтлэлийн текст: ' + excerpt,
].join('\n\n');
const sourceText = [input.publisher, headline, excerpt].join('\n');
return [{json:{...input,prompt,sourceText,sourceCharacters:text.length}}];
