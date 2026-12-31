// Public diagrams are built only from observations. The page renderer never
// receives the answer, the explanation, or any external source text.
const ice = '#a9e5ff', amber = '#ffd077', mint = '#71f6dc', dim = '#7997c5';
const dot = (x,y,r,c='white',a=1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${a}"/>`;
const line = (x,y,u,v,c=dim,w=1) => `<path d="M${x} ${y}L${u} ${v}" stroke="${c}" stroke-width="${w}" fill="none"/>`;
const label = (x,y,t,c=ice,size=14,anchor='middle') => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${c}" font-size="${size}">${t}</text>`;
const many = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
const star = (x,y) => dot(x,y,11,ice,.09)+dot(x,y,6,mint,.23)+dot(x,y,3.4,'#f7fcff');
const small = n => n.toLocaleString('en-US').replaceAll(',',' ');
const view = (title,art,caption) => ({title,art,caption});
function render(task,caption,frames){
  const sky=many(82,j=>dot((j*113+23)%420,(j*j*41+j*3+9)%216,j%7===0?1.35:.8,ice,.42));
  return `<!doctype html><html lang="mn"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box}body{margin:0;background:#081325;color:#f2f6ff;font:14px/1.4 system-ui,sans-serif}
main{max-width:670px;margin:auto;padding:12px}header,nav{display:flex;justify-content:space-between;align-items:center;gap:7px}
header,footer{font-size:12px;color:#9fb9d9}header b{color:#80ebd5;letter-spacing:.09em}
p{margin:7px 0;min-height:22px}svg{width:100%;height:auto;max-height:244px;display:block;background:radial-gradient(ellipse at 80% 118%,#294269 0,#112041 54%,#08162b);border-radius:14px;border:1px solid #324968}
button{min-height:40px;cursor:pointer;border:1px solid #436188;color:#e2f2ff;background:#16355a;border-radius:11px;font:inherit;padding:7px 10px}
button:focus-visible{outline:3px solid #ffcd73;outline-offset:2px}
nav button{flex:1;font-weight:600}nav button[aria-pressed=true]{background:#8cf3db;color:#0a2334;border-color:transparent}
output{display:block;color:#ffda90;font-weight:600;margin:7px 0}footer{margin-top:8px}input{width:100%;accent-color:#77e5cf;min-height:28px;margin:3px 0}g[hidden]{display:none}
@media(max-width:360px){main{padding:8px}button{padding:6px 7px;font-size:13px}}
</style><main><header><b>АСТРО МӨРДӨГЧ</b><span>Загварчилсан өгөгдөл</span></header><p>${task}</p>
<svg viewBox="0 0 420 216" role="img" aria-label="${task}">
<defs>
<linearGradient id="moon" x2="1" y2=".45"><stop stop-color="#efeee6"/><stop offset=".6" stop-color="#a6b6ce"/><stop offset="1" stop-color="#4a607f"/></linearGradient>
<radialGradient id="sun" cx=".36" cy=".32" r=".69"><stop stop-color="#fff7cf"/><stop offset=".6" stop-color="#ffc065"/><stop offset="1" stop-color="#e97656"/></radialGradient>
<radialGradient id="ocean" cx=".68" cy=".32" r=".7"><stop stop-color="#8cfcf1"/><stop offset=".58" stop-color="#3690d2"/><stop offset="1" stop-color="#213763"/></radialGradient>
</defs>${sky}
${frames.map((f,i)=>`<g class="shot"${i?' hidden=""':''}>${f.art}</g>`).join('')}
</svg><output aria-live="polite"></output>
${frames.length>3 ? `<input type="range" min="0" max="${frames.length-1}" value="0" step="1" aria-label="Ажиглалт сонгох">`:
 `<nav>${frames.map(f=>`<button type="button">${f.title}</button>`).join('')}</nav>`}
<footer>${caption}</footer></main>
<script>
(()=>{
 const all=s=>Array.from(document.querySelectorAll(s)),frames=all('.shot'),buttons=all('button');
 const captions=${JSON.stringify(frames.map(f=>f.caption))};
 const show=n=>{
   frames.forEach((g,i)=>g.toggleAttribute('hidden',i!==n));
   buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
   document.querySelector('output').textContent=captions[n]
 };
 buttons.forEach((b,i)=>b.onclick=()=>show(i));
 const rail=document.querySelector('input');if(rail)rail.oninput=()=>show(+rail.value);
 show(0)
})();
</script></html>`;
}
function problem(title,level,statement,answer,explanation,task,caption,frames){
 return {title,level,statement,answer,explanation,embed:render(task,caption,frames)};
}
function uranus(k){
 const step=3+k%4, scale=2+Math.floor(k/4)%3;
 const fixed=[[59,64],[98,144],[173,52],[217,154],[282,69],[352,136],[371,44]];
 const offset=114+(k%3)*24;
 const grid=many(15,j=>line(42+j*24,32,42+j*24,175,'#29415d'))+
  many(6,j=>line(42,36+j*24,378,36+j*24,'#29415d'))+
  label(12,21,'← Зүүн',ice,14,'start')+label(407,21,'Баруун →',ice,14,'end')+
  label(210,21,'Хойд ↑')+line(42,192,66,192,amber,2)+line(42,186,42,198,amber,2)+line(66,186,66,198,amber,2)+
  label(80,197,'1 нүд = '+scale+' өнцгийн минут',amber,14,'start');
 const frames=[0,1].map(i=>view((i+1)+'-р шөнө',grid+
  [...fixed,[offset+i*step*24,108]].sort((a,b)=>a[0]-b[0]).map(([x,y])=>star(x,y)).join(''),
  i?'Хоёр дахь ажиглалт':'Эхний ажиглалт'));
 return problem('Оддын дунд нуугдсан Тэнгэрийн ван','Анхан',
 'Ижил чиглэл, ижил масштабаар авсан хоёр зурагт нэг гэрэлт цэг байрлалаа өөрчилжээ. Энэ нь Тэнгэрийн ван гэж үзье. Гараг аль зүгт, нийт хэдэн өнцгийн минут шилжсэн бэ?',
 'Баруун тийш '+step*scale+' өнцгийн минут.',
 'Хоёр зургийг ээлжлүүлэхэд нэг цэг “Баруун” гэсэн сумны зүг '+step+' нүд шилжсэн байна. Нэг нүд '+scale+' өнцгийн минут тул '+step+' × '+scale+' = '+step*scale+' өнцгийн минут. Энэ нь харагдах байрлалын өөрчлөлт. Сургалтын зураг бодит солбицлыг харуулахгүй.\nСэдвийн эх сурвалж — Astronomical League, Observing Challenge №18. https://www.astroleague.org/al-observing-program-division-observing-challenge-18/',
 'Хоёр товчийг ээлжлэн дарж хөдөлсөн цэгийг олоорой.',
 'Дэвтрээ нүдэлж, цэгийн хоёр байрлалыг тус тус тэмдэглэж болно.',frames);
}
function transit(k){
 const gap=4+k%5,start=1+Math.floor(k/5)%3;
 const last=start+gap*2+1;
 const series=Array.from({length:last},(_,j)=>j+1);
 const low=day=>day===start||day===start+gap||day===start+2*gap;
 const x=t=>Math.round(52+(t-1)*340/(last-1));
 const frames=series.map(day=>{
  const art=label(16,21,'Одны харьцангуй гэрэл (%)',ice,14,'start')+
   line(52,61,395,61)+line(52,142,395,142)+label(29,66,'100')+label(29,147,'99')+
   line(x(day),38,x(day),169,mint,1.6)+
   '<polyline points="'+series.map(d=>x(d)+','+(low(d)?142:61)).join(' ')+'" fill="none" stroke="#5ab8f4" stroke-width="2"/>'+
   series.map(d=>dot(x(d),low(d)?142:61,d===day?6:3.4,d===day?amber:ice)+
       ((d===day||d%2===1&&Math.abs(day-d)>1)?label(x(d),184,d,d===day?amber:ice,14):'')).join('')+label(220,206,'Ажигласан өдөр',dim);
  return view('',art,day+' дэх өдөр  ·  Гэрэл '+(low(day)?99:100)+'%');
 });
 return problem('Одны гэрэлд үлдсэн мөр','Анхан',
 'Нэг гараг одны урдуур тойрог бүрдээ нэг удаа өнгөрдөг. Тэр үед одны гэрэл бага зэрэг бүдгэрнэ. Хэмжилтээс нэг тойрох хугацааг олоод, дараагийн удаа хэд дэх өдөр бүдгэрэхийг таамаглаарай.',
 gap+' хоног тутам. Дараагийнх нь '+(start+3*gap)+' дэх өдөр.',
 'Гэрэл '+start+', '+(start+gap)+', '+(start+gap*2)+' дахь өдрүүдэд буурчээ. Зэрэгцээ хоёр бууралтын хооронд '+gap+' хоног байна. Дараагийн өдөр нь '+(start+gap*2)+' + '+gap+' = '+(start+gap*3)+'.',
 'Гулсуурыг хөдөлгөж, одны гэрэл багассан өдрүүдийг тэмдэглэ.',
 'Нэг цэг нь нэг өдрийн хэмжилт. Зурагт зөвхөн ажигласан өдрүүдийг үзүүлэв.',frames);
}

function crater(k){
 const n=4+k%4,km=3+Math.floor(k/4)%6,r=n*10;
 const moon=dot(210,108,97,'url(#moon)')+many(16,j=>{
  const x=210+Math.cos(j*2.1)*76,y=108+Math.sin(j*2.1)*76;
  return dot(x,y,4+j%6,'#455574',.43)+dot(x-1,y+2,2+j%5,'#c0cee1',.45)
 })+dot(210,108,r+5,'#8798b4')+dot(210,108,r,'#354663')+dot(210-1,111,r-4,'#7486a1')+dot(204,103,7,'#a8bad0');
 const ruler=line(210-r,108,210-r+8*20,108,amber,2)+many(9,j=>line(210-r+j*20,99,210-r+j*20,117,amber,2));
 return problem('Сарны тогоог хэмжээрэй','Анхан',
 'Сарны загвар зураг дээрх төвийн том тогооны бараан дугуй хэсгийг хэмжээрэй. Шугамын хоёр зураасны хооронд '+km+' км байвал бараан хэсгийн голч хэдэн км вэ?',
 n*km+' км.',
 'Төвийг дайруулж шугам тавихад бараан тойргийн хоёр захын хооронд '+n+' завсар багтана. Зураасны тоог биш, завсрыг тоолно. '+n+' × '+km+' = '+n*km+' км.',
 'Зураг дээр шугам тавиад том тойргийн хоёр захыг харьцуул.',
 'Голч гэдэг нь тойргийн төвөөр дайрч хоёр захыг холбосон хэрчмийн урт.',
 [view('Сарны зураг',moon,'Дээрээс харсан дүрслэл'),view('Шугам тавих',moon+ruler,'1 завсар = '+km+' км')]);
}
function signal(k){
 const delay=2*(1+k%8),start=10+Math.floor(k/8)%20;
 const pic=dot(65,108,46,'url(#ocean)')+dot(360,108,23,'url(#moon)')+label(66,185,'Дэлхий')+label(355,185,'Бага гараг');
 const frames=[0,1].map(t=>view(t?'Хүлээн авах':'Илгээх',pic+
  line(120,109,331,109,amber,3)+`<path fill="#ffdb79" d="${t?'M120 109l17 -10v20Z':'M331 109l-17 -10v20Z'}"/>`+
  label(210,62,'08 : 00 : '+(start+t*delay),mint,23),t?'Цуурай Дэлхийд буцаж ирэв':'Радио дохио Дэлхийгээс гарлаа'));
 return problem('Сансрын цуурай','Дунд',
 'Дэлхийгээс бага гараг руу радио дохио илгээжээ. Дохио гадаргаас нь шууд ойж буцав. Дохионы хурдыг секундэд 300 000 км гэж үзвэл станцаас ойсон цэг хүртэлх нэг талын зай хэд вэ?',
 small(150000*delay)+' км.',
 'Дохио очоод буцахад '+(start+delay)+' − '+start+' = '+delay+' секунд зарцуулсан. Хоёр биетийн хөдөлгөөнийг үл тооцвол очих хугацаа '+delay/2+' секунд. Зай нь '+delay/2+' × 300 000 = '+small(150000*delay)+' км.',
 'Хоёр товчийг дарж цагийн бүртгэлийг уншаарай.',
 'Цаг, минут, секундыг дарааллаар харуулав. Биетүүдийн хэмжээ, зайг масштабаар зураагүй.',frames);
}
function meteor(k){
 const a=3+k%4,b=a*2+((k%3)===1?1:-1);
 const frames=[a,b].map((n,j)=>view(j?'Хоёр дахь баг':'Эхний баг',
  many(n,i=>{
   const x=23+((i*87+11*j)%290),y=22+i*43%135;
   return line(x,y,x+47,y+19,'#ffa448',2)+line(x+24,y+10,x+47,y+19,'#ffe692',3)+dot(x+47,y+19,3.6,'#fffde4');
  })+'<path fill="#283455" d="M0 195L51 172L98 191L159 169L215 196L280 180L340 190L395 172L420 178V216H0Z"/>',
  j?'Хоёр дахь баг · 30 минут':'Эхний баг · 15 минут'));
 return problem('Солирын борооны эрч','Дунд',
 'Хоёр баг тэнгэрийн ижил талбайг өөр өөр шөнө ажиглажээ. Нэг шар мөрийг нэг солир гэж тоол. Энэ эрч хэвээр үргэлжилбэл баг бүр нэг цагт хэдэн солир харах вэ? Аль багийн нэг цагийн үзүүлэлт өндөр вэ?',
 'Эхний баг '+4*a+', хоёр дахь баг '+2*b+'. '+(4*a>2*b?'Эхний':'Хоёр дахь')+' багийн үзүүлэлт өндөр.',
 'Эхний баг 15 минутад '+a+' мөр, хоёр дахь нь 30 минутад '+b+' мөр тэмдэглэжээ. Ижил хугацаанд харьцуулбал эхнийх '+a+' × 4 = '+4*a+', хоёр дахь нь '+b+' × 2 = '+2*b+' солир/цаг. Энэ бол түүврээс гаргасан үнэлгээ.',
 'Баг тус бүрийн зурган дээрх шар мөрийг тоолоорой.',
 'Жижиг цагаан цэгүүд нь алсын одод. Нэг цагт 60 минут бий.',frames);
}
function orbit(k){
 const count=[2,3,4][k%3],hours=2+Math.floor(k/3)%7;
 const point=j=>[210+84*Math.cos(j*Math.PI/6-Math.PI/2),108+84*Math.sin(j*Math.PI/6-Math.PI/2)];
 const base=dot(210,108,44,'url(#ocean)')+'<circle cx="210" cy="108" r="84" stroke="#59749a" fill="none" stroke-dasharray="4 4"/>'+
  many(12,i=>dot(...point(i),3.6,ice));
 return problem('Хиймэл дагуулын бүтэн тойрог','Дунд',
 'Хиймэл дагуул тойрог замаар цагийн зүүний дагуу жигд явна. Хоёр зураг авах хооронд хагас тойргоос бага зам туулжээ. Нэг бүтэн тойроход хэдэн цаг хэрэгтэй вэ?',
 12/count*hours+' цаг.',
 'Тойрог дээр 12 тэнцүү завсар байна. Дагуул '+hours+' цагийн дотор '+count+' завсар шилжсэн. Бүтэн тойрогт ийм '+12/count+' хэсэг багтах тул хугацаа '+12/count+' × '+hours+' = '+12/count*hours+' цаг.',
 'Ажиглалтыг сольж, дагуул хэдэн завсар шилжсэнийг тоолоорой.',
 'Цайвар цэгүүд тойрог замыг ижил урттай хэсгүүдэд хуваана.',
 [0,1].map(j=>view(j?'Дараа':'Эхэнд',base+dot(...point(count*j),14,amber,.34)+dot(...point(count*j),8,amber),j?hours+' цагийн дараа':'Эхний зураг')));
}
function telescope(k){
 const f=[600,800,1000,1200][k%4],g=[10,20,25];
 g.push(...g.splice(0,k%3));
 const names=['А','Б','В'];
 const art='<g transform="rotate(-17 198 100)"><rect x="83" y="68" width="215" height="64" fill="#9fbee6" rx="9"/><ellipse cx="83" cy="100" rx="16" ry="32" fill="url(#ocean)" stroke="#476ca0" stroke-width="6"/><rect x="298" y="81" width="30" height="38" fill="#7194c6"/><rect x="328" y="75" width="17" height="50" fill="#ffb552"/></g>'+label(135,36,'Үндсэн линз',mint)+line(135,45,86,88,mint)+label(327,138,'Нүдэвч',amber)+line(327,119,331,92,amber);
 return problem('Дурангийн нүдэвч сонгоё','Дунд',
 'Нэг дуранд гурван өөр нүдэвчийг ээлжлэн суулгажээ. Үндсэн линзийн фокусын зайг нүдэвчийн фокусын зайд хуваахад өсгөлт гарна. Аль нүдэвч хамгийн их өсгөх вэ? Тэр үед хэд дахин өсгөх вэ?',
 names[g.indexOf(10)]+' нүдэвч, '+f/10+' дахин.',
 'Үндсэн линзийн фокусын зай '+f+' мм. Нүдэвч тус бүрээр бодвол '+g.map(n=>f+' ÷ '+n+' = '+f/n).join(', ')+'. Фокусын зай хамгийн богино нүдэвч хамгийн их өсгөнө. Том өсгөлт бүр хамгийн тод зураг өгөх албагүй.',
 'Нүдэвчээ сольж, линз бүрийн фокусын зайг тэмдэглээрэй.',
 'Дурангийн загварыг хялбаршуулж харуулав.',
 [0,1,2].map(i=>view(names[i]+' нүдэвч',art+label(210,193,'Үндсэн линз  '+f+' мм',ice,17),'Нүдэвчийн фокусын зай '+g[i]+' мм')));
}
function light(k){
 const dist=7+k%16,year=2020+Math.floor(k/16)%7;
 const art=dot(61,109,45,amber,.1)+dot(61,109,28,'url(#sun)')+dot(358,109,33,'url(#ocean)')+
  line(97,109,319,109,amber,2)+label(61,175,'Од')+label(359,175,'Дэлхий');
 return problem('Өнгөрсөн цагийн гэрэл','Анхан',
 'Одон орончид алсын одны гэнэтийн гялбааг шинэ жилийн эхний мөчид харжээ. Зайг нарийн бүхэл гэрлийн жилээр өгсөн гэж үзвэл гялбаа хэдэн оны эхэнд одноос гарсан бэ?',
 (year-dist)+' оны эхэнд.',
 'Гэрлийн жил бол гэрлийн нэг жилд туулах зай. Энэ одны гэрэл бидэнд хүрэх замдаа '+dist+' жил аялжээ. Хүлээн авсан оноос аялсан жилийг хасвал '+year+' − '+dist+' = '+(year-dist)+'.',
 'Од хүртэлх зай болон гэрлийг хүлээн авсан оныг тус тус ол.',
 'Гэрлийн жил гэдэг нь гэрэл нэг жилд туулах зай.',
 [view('Од',art+dot(99,109,6,mint),dist+' гэрлийн жилийн зайтай'),view('Дэлхий',art+dot(317,109,6,mint),year+' оны эхэнд дохио бүртгэв')]);
}

export const topics=Object.freeze(['uranus','planet','moon','radio','meteor','satellite','telescope','star']);
const scenes=[uranus,transit,crater,signal,meteor,orbit,telescope,light];
export function buildProblem(index,topic){
 if(!Number.isSafeInteger(index)||index<0)throw new RangeError('Invalid problem number');
 const cycle=Math.floor(index/scenes.length);
 const result=scenes[index%scenes.length](cycle);
 if(cycle)result.title+=' · Цуврал '+(cycle+1);
 return result;
}

