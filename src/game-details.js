// No API keys, extra AI calls, or guessed game identity.
const STEAM='https://store.steampowered.com';
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const cleanName=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const safeName=s=>typeof s==='string'&&s.length>0&&s.length<=100&&!/[\r\n<>{}]|https?:|www\.|источник\s*:/i.test(s);
export function steamIds(text){
 const ids=new Set();
 for(const m of String(text||'').matchAll(/https:\/\/(?:store\.steampowered\.com\/(?:app|news\/app)\/|steamcommunity\.com\/(?:app|games)\/)(\d{1,10})(?=[/?#"' <]|$)/gi)){if(Number(m[1])>0&&Number(m[1])<=4294967295)ids.add(m[1]);if(ids.size>=5)break;}
 return [...ids];
}
export function exactDate(value){
 const s=String(value||'').trim(),m=s.match(/^([A-Za-z]{3,9}) (\d{1,2}),? (\d{4})$/)||s.match(/^(\d{1,2}) ([A-Za-z]{3,9}),? (\d{4})$/);
 if(!m)return null;
 const token=(/^\d/.test(m[1])?m[2]:m[1]).toLowerCase();
 const month=MONTHS.findIndex(x=>x.toLowerCase()===token||x.slice(0,3).toLowerCase()===token),day=Number(/^\d/.test(m[1])?m[1]:m[2]),year=Number(m[3]);
 if(month<0||year<2000||year>2100)return null;
 const d=new Date(Date.UTC(year,month,day));return d.getUTCDate()===day&&d.getUTCMonth()===month?d.toISOString().slice(0,10):null;
}
async function jsonSmall(url,fetchFn){
 const r=await fetchFn(url,{redirect:'error',signal:AbortSignal.timeout(4000),headers:{Accept:'application/json'}});
 if(!r.ok||!/application\/json/i.test(r.headers.get('content-type')||'')){await r.body?.cancel().catch(()=>{});return null;}
 const reader=r.body?.getReader();if(!reader)return null;
 const decoder=new TextDecoder();let text='',size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>250000)return null;text+=decoder.decode(value,{stream:true});}return JSON.parse(text+decoder.decode());}
 finally{await reader.cancel().catch(()=>{});}
}
export function russianSupport(value){
 if(typeof value!=='string'||!value.trim())return null;
 const list=value.split(/<br\s*\/?>/i)[0].split(',');
 const entries=list.map(x=>({name:x.replace(/<[^>]*>/g,' ').replace(/\*/g,'').replace(/\s+/g,' ').trim(),audio:/\*/.test(x)}));
 // A missing/malformed language list is not proof that Russian is absent.
 if(!entries.some(x=>/^(?:English|French|German|Spanish(?: - .+)?|Italian|Japanese|Korean|Polish|Portuguese(?: - .+)?|Simplified Chinese|Traditional Chinese|Russian)$/i.test(x.name)))return null;
 const ru=entries.find(x=>/^Russian$/i.test(x.name));
 return ru?(ru.audio&&/full audio support/i.test(value)?'есть, включая озвучку':'есть, озвучка не подтверждена'):'не указан в Steam';
}
export function minimumRequirements(value){
 if(typeof value!=='string'||value.length>12000)return null;
 const text=value.replace(/<\/(?:li|p|div)>|<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"');
 const fields={};const labels={processor:'cpu',graphics:'gpu',memory:'ram',storage:'disk'};
 for(const line of text.split('\n')){
  const m=line.match(/(?:^|\s)(Processor|Graphics|Memory|Storage)\s*:\s*(.+)/i);if(!m)continue;
  let s=m[2].replace(/\s+/g,' ').trim().replace(/\bGB\b/gi,'ГБ').replace(/\bTB\b/gi,'ТБ').replace(/\bavailable space\b/gi,'свободного места').replace(/\bRAM\b/gi,'').replace(/\s+/g,' ').trim();
  if(!s||s.length>110||/https?:|www\.|<|>|#|источник\s*:/i.test(s))continue;
  const key=labels[m[1].toLowerCase()];
  // Exclude accidentally concatenated labels and placeholders; no guessed hardware.
  if(/\b(?:Processor|Graphics|Memory|Storage|Recommended|Minimum)\s*:/i.test(s)||/^(?:n\/?a|tbd|unknown|to be announced|coming soon|none)$/i.test(s))continue;
  if(!fields[key])fields[key]=s;
 }
 return ['cpu','gpu','ram','disk'].every(k=>fields[k])?fields:null;
}
export function requirementsFooter(req){
 if(!req||!['cpu','gpu','ram','disk'].every(k=>typeof req[k]==='string'&&req[k].length<=110&&!/[\r\n<>{}]|https?:|www\.|#/i.test(req[k])))return '';
 return '\n\nМинимальные системные требования (ПК):\nПроцессор: '+req.cpu+'\nВидеокарта: '+req.gpu+'\nОперативная память: '+req.ram+'\nМесто на диске: '+req.disk;
}
export async function steamDetails(id,fetchFn=fetch){
 if(!/^\d{1,10}$/.test(String(id))||Number(id)<1||Number(id)>4294967295)return null;
 const payload=await jsonSmall(STEAM+'/api/appdetails?appids='+id+'&cc=kz&l=english',fetchFn);
 const app=payload?.[id];const d=app?.data;
 if(!app?.success||d?.type!=='game'||String(d.steam_appid)!==String(id)||!safeName(d.name))return null;
 const russian=russianSupport(d.supported_languages);
 return {id:String(id),name:d.name,releaseDate:exactDate(d.release_date?.date),upcoming:d.release_date?.coming_soon===true,russian,requirements:minimumRequirements(d.pc_requirements?.minimum)};
}
const HIT=/\b(?:AAA|major release|blockbuster|highly anticipated|best[- ]selling|award[- ]winning|grand theft auto|GTA|doom|resident evil|elden ring|witcher|cyberpunk|assassin.s creed|final fantasy|monster hunter|call of duty|battlefield|forza|god of war|civilization|half[- ]life|hollow knight|baldur.s gate|mass effect|metal gear|silent hill|death stranding|borderlands|fable)\b/i;
export function hitSignal(article){return HIT.test(String(article?.title||'')+' '+String(article?.description||''));}
export async function gameFacts(article,extraIds=[],fetchFn=fetch){
 const title=' '+cleanName(article?.title)+' ';
 const ids=[...new Set([...steamIds(article?.url),...(article?.steamIds||[]),...extraIds].map(String))].filter(x=>/^\d{1,10}$/.test(x)&&Number(x)>0&&Number(x)<=4294967295);
 // Never attach metadata from one of several possibly unrelated games.
 if(ids.length!==1)return null;
 try{
  const d=await steamDetails(ids[0],fetchFn);if(!d)return null;
  const name=cleanName(d.name);
  if(name.length<3||!title.includes(' '+name+' '))return null;
  // A base game's score must not be attached to its DLC, remake, or sequel.
  const suffix=title.split(' '+name+' ')[1]||'';
  if(/^(?:\d+|ii|iii|iv|vi|vii|viii|ix|x|remake|remaster(?:ed)?|dlc|expansion)\b/i.test(suffix))return null;
  let rating=null,total=null;
  if(!d.upcoming){
   try{const r=await jsonSmall(STEAM+'/appreviews/'+d.id+'?json=1&language=all&purchase_type=steam&review_type=all&filter=all&num_per_page=1',fetchFn);
    const q=r?.query_summary;if(r?.success===1&&Number.isSafeInteger(q?.total_reviews)&&q.total_reviews>0&&Number.isSafeInteger(q.total_positive)&&q.total_positive>=0&&q.total_positive<=q.total_reviews){rating=Math.floor(100*q.total_positive/q.total_reviews);total=q.total_reviews;}
   }catch{/* An unavailable score never blocks news. */}
  }
  const hit=hitSignal(article)||(total>=1000&&rating>=80);
  const relevant=/\b(?:system requirements|pc requirements|minimum specs|pc specs|release date|launch date|launches|released|now available)\b/i.test(article.title||'');
  return {...d,rating,total,hit,requirements:hit&&relevant?d.requirements:null};
 }catch{return null;}
}
// Harvest upcoming hit releases from already fetched feeds, even if not selected for publication.
// One optional store request; no new RSS, search API or AI call.
export async function discoverRelease(articles,db,now,fetchFn=fetch,excludedIds=[]){
 const exclude=new Set(excludedIds.map(String));
 for(const article of articles){
  if(!hitSignal(article)||!/\b(?:release date|launch date|launches on|coming to|coming soon|releases on|delayed|postponed)\b/i.test(String(article.title||'')+' '+String(article.description||'')))continue;
  const ids=[...new Set([...steamIds(article.url),...(article.steamIds||[])])];
  if(ids.length!==1||exclude.has(ids[0]))continue;
  const id=ids[0];
  // Repeated news feeds must not recheck the same stored upcoming release every hour.
  if(await recentlyCheckedRelease(db,id,now))continue;
  try{
   const f=await steamDetails(id,fetchFn);
   if(!f)return null;
   const name=cleanName(f.name),title=' '+cleanName(article.title)+' ';
   if(name.length<3||!title.includes(' '+name+' '))return null;
   const suffix=title.split(' '+name+' ')[1]||'';
   if(/^(?:\d+|ii|iii|iv|vi|vii|viii|ix|x|remake|remaster(?:ed)?|dlc|expansion)\b/i.test(suffix))return null;
   await rememberRelease(db,{...f,hit:true},now);return f;
  }catch{return null;}
 }
 return null;
}
export function formatGameDate(date){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(String(date)))return null;
 const d=new Date(date+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==date)return null;
 const months=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
 return d.getUTCDate()+' '+months[d.getUTCMonth()]+' '+d.getUTCFullYear();
}
export function gameFooter(f){
 if(!f)return '';
 const lines=[],date=formatGameDate(f.releaseDate);
 if(f.hit&&date)lines.push('📅 Дата выхода (Steam): '+date);
 if(Number.isInteger(f.rating)&&f.rating>=0&&f.rating<=100&&Number.isSafeInteger(f.total)&&f.total>0)lines.push('⭐ Рейтинг Steam: '+f.rating+'% ('+f.total+' отзывов)');
 if(['есть, включая озвучку','есть, озвучка не подтверждена','не указан в Steam'].includes(f.russian))lines.push('🇷🇺 Русский язык: '+f.russian);
 return requirementsFooter(f.requirements)+(lines.length?'\n\n'+lines.join('\n'):'');
}
const CREATE="CREATE TABLE IF NOT EXISTS game_release_calendar (app_id TEXT PRIMARY KEY, name TEXT NOT NULL, release_date TEXT NOT NULL, checked_at TEXT NOT NULL)";
async function recentlyCheckedRelease(db,id,now){
 if(!db)return false;
 try{
  await db.prepare(CREATE).run();
  const row=await db.prepare('SELECT checked_at FROM game_release_calendar WHERE app_id=?').bind(id).first();
  const checked=Date.parse(row?.checked_at||'');
  return Number.isFinite(checked)&&checked<=now&&now-checked<24*3600000;
 }catch{return false;}
}
export async function rememberRelease(db,f,now){
 if(!db||!f?.hit||!/^\d{1,10}$/.test(f.id))return;
 try{await db.prepare(CREATE).run();if(!f.upcoming||!formatGameDate(f.releaseDate)||!safeName(f.name)){await db.prepare('DELETE FROM game_release_calendar WHERE app_id=?').bind(f.id).run();return;}await db.prepare("INSERT INTO game_release_calendar(app_id,name,release_date,checked_at) VALUES (?,?,?,?) ON CONFLICT(app_id) DO UPDATE SET name=excluded.name,release_date=excluded.release_date,checked_at=excluded.checked_at").bind(f.id,f.name,f.releaseDate,new Date(now).toISOString()).run();}catch{/* Calendar storage is optional. */}
}
export async function calendarEntries(db,now,fetchFn=fetch){
 const start=new Date(now+5*3600000).toISOString().slice(0,10),end=new Date(now+5*3600000+7*86400000).toISOString().slice(0,10);
 try{
  await db.prepare(CREATE).run();
  // Revalidate each listed title and save a postponement or remove an invalid date.
  const rows=await db.prepare("SELECT app_id FROM game_release_calendar WHERE release_date>=? AND release_date<? ORDER BY release_date LIMIT 5").bind(start,end).all();
  const result=[];
  for(const row of rows.results||[]){
   try{const f=await steamDetails(row.app_id,fetchFn);if(!f)continue;await rememberRelease(db,{...f,hit:true},now);if(f.upcoming&&f.releaseDate>=start&&f.releaseDate<end)result.push(f);}catch{}
  }
  return result.sort((a,b)=>a.releaseDate.localeCompare(b.releaseDate));
 }catch{return [];}
}
export function calendarCaption(entries){
 const lines=entries.slice(0,5).filter(x=>safeName(x.name)&&formatGameDate(x.releaseDate)).map(x=>'🎮 '+x.name+' — '+formatGameDate(x.releaseDate));
 return lines.length?'📅 Game Scanner: релизы ближайших 7 дней\n\n'+lines.join('\n')+'\n\nПодтверждённые даты Steam. Список не полный, даты могут измениться.':'';
}
