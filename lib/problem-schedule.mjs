// Keep the ledger even when an admin hides or deletes a published exercise.
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone:'Asia/Ulaanbaatar', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', hourCycle:'h23'
});
export function windowAt(date) {
  const p=Object.fromEntries(clock.formatToParts(date).map(({type,value})=>[type,Number(value)]));
  const day=new Date(Date.UTC(p.year,p.month-1,p.day));
  const weekday=(day.getUTCDay()+6)%7;
  day.setUTCDate(day.getUTCDate()-weekday);
  const hours=weekday*24+p.hour;
  return {week:day.toISOString().slice(0,10),due:hours<3?0:hours<75?1:2};
}
export function plan(db,now,sources,topics){
  const {week,due}=windowAt(now);
  const existing=db.prepare('SELECT slot,created FROM problem_publications WHERE week=?').all(week);
  const used=new Set(existing.map(r=>r.slot));
  // A catch-up already published during this window counts even after a schedule change.
  const taken=existing.some(row=>windowAt(new Date(row.created)).due===due);
  const slot=due && !taken && !used.has(due) ? due : 0;
  if(!slot)return {week,due,posted:used.size};
  const {n}=db.prepare('SELECT count(*) AS n FROM problem_publications').get();
  const first=n-n%topics.length;
  const done=new Set(db.prepare('SELECT exercise FROM problem_publications WHERE exercise>=?').all(first).map(r=>r.exercise));
  const available=topics.map((topic,i)=>({topic,index:first+i})).filter(r=>!done.has(r.index));
  // A new matching headline can bring a vetted template forward within the rotation.
  let chosen=available[0], source='';
  for(const item of sources.slice(0,8)){
    if(!['uranus','planet'].includes(item?.topic)||typeof item.url!=='string'||
       !/^https:\/\/(?:www\.)?astroleague\.org\/[a-z0-9/_-]{1,300}$/i.test(item.url))continue;
    const match=available.find(t=>t.topic===item.topic);
    if(!match||db.prepare('SELECT 1 FROM problem_publications WHERE source=?').get(item.url))continue;
    chosen=match;source=item.url;break;
  }
  return {week,slot,...chosen,source};
}

