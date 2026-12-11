const CREATE="CREATE TABLE IF NOT EXISTS channel_membership_events (update_id INTEGER NOT NULL, event_at INTEGER NOT NULL, display_name TEXT NOT NULL, action TEXT NOT NULL CHECK(action IN ('joined','left','removed')), PRIMARY KEY(update_id,event_at))";
const INDEX="CREATE INDEX IF NOT EXISTS idx_channel_membership_time ON channel_membership_events(event_at DESC,update_id DESC)";
export async function initMembershipJournal(db){await db.prepare(CREATE).run();await db.prepare(INDEX).run();}
// Only the first name-like token, never a surname field, handle, URL or arbitrary text.
export function shortDisplayName(value){
 if(typeof value!=='string')return null;
 const name=value.normalize('NFC').trim().split(/\s+/u)[0];
 return name&&name.length<=32&&/^\p{L}[\p{L}\p{M}]*(?:[-’'][\p{L}\p{M}]+)*$/u.test(name)?name:null;
}
function memberState(member){
 if(['creator','administrator','member'].includes(member?.status))return true;
 if(member?.status==='restricted'&&typeof member.is_member==='boolean')return member.is_member;
 if(['left','kicked'].includes(member?.status))return false;
 return null;
}
export function membershipEvent(update,configured){
 const e=update?.chat_member,chat=e?.chat,old=e?.old_chat_member,next=e?.new_chat_member;
 if(!configured||chat?.type!=='channel')return null;
 const target=String(configured);
 if(target.startsWith('@')?('@'+String(chat.username||'')).toLowerCase()!==target.toLowerCase():String(chat.id)!==target)return null;
 if(!Number.isSafeInteger(update.update_id)||update.update_id<0||!Number.isSafeInteger(e.date)||e.date<=0||e.date>Math.floor(Date.now()/1000)+300)return null;
 const before=memberState(old),after=memberState(next),u=next?.user;
 if(before===null||after===null||before===after||!u||u.is_bot!==false||!Number.isSafeInteger(u.id)||u.id!==old?.user?.id)return null;
 const name=shortDisplayName(u.first_name);
 if(!name)return null;
 const action=after?'joined':next.status==='kicked'||(Number.isSafeInteger(e.from?.id)&&e.from.id!==u.id)?'removed':'left';
 return {update_id:update.update_id,event_at:e.date,display_name:name,action};
}
export async function recordMembershipEvent(update,env){
 if(!env.ADMIN_KEY||!env.DB)return;
 const e=membershipEvent(update,env.TELEGRAM_CHAT_ID);if(!e)return;
 await initMembershipJournal(env.DB);
 const result=await env.DB.prepare("INSERT OR IGNORE INTO channel_membership_events(update_id,event_at,display_name,action) VALUES (?,?,?,?)").bind(e.update_id,e.event_at,e.display_name,e.action).run();
 return Number(result?.meta?.changes||0)===1;
}
export async function membershipReport(env,fetchFn=fetch){
 if(!env.ADMIN_KEY||!env.DB)throw Error('Unavailable');
 await initMembershipJournal(env.DB);
 const result=await env.DB.prepare("SELECT display_name,action,event_at FROM channel_membership_events ORDER BY event_at DESC,update_id DESC LIMIT 201").all();
 const rows=result.results||[];
 let count=null;try{
  // Count is an integer, not a Telegram message; leave the delivery validator unchanged.
  if(env.TELEGRAM_BOT_TOKEN&&env.TELEGRAM_CHAT_ID){
   const response=await fetchFn('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/getChatMemberCount',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:env.TELEGRAM_CHAT_ID}),signal:AbortSignal.timeout(12000)});
   const payload=await response.json();
   if(response.ok&&payload?.ok===true&&Number.isSafeInteger(payload.result)&&payload.result>=0)count=payload.result;
  }
 }catch{}
 return {subscriber_count:count,events:rows.slice(0,200).map(e=>({name:e.display_name,event:e.action,time:new Date(e.event_at*1000).toISOString()})),more:rows.length>200,note:'Только полученные события после подключения. Это не полный список подписчиков. Одинаковые имена не позволяют однозначно различить людей.'};
}
export const membershipPage='<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Game Scanner — журнал подписчиков</title><style>body{font:17px system-ui;max-width:620px;margin:40px auto;padding:16px}input,button{font:inherit;padding:9px;max-width:100%;box-sizing:border-box}label{display:block;margin:12px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>Журнал подписчиков</h1><p>Только для администратора. Записываются отображаемые имена и события после подключения. Полный список прежних подписчиков недоступен.</p><p><a href="/telegram-setup">Подключить или обновить Telegram</a></p><form id="f" method="post"><label>Ключ администратора <input name="admin_key" type="password" required autocomplete="off"></label><button>Показать изменения</button></form><pre id="result" aria-live="polite"></pre><script>document.getElementById("f").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,out=document.getElementById("result"),body=new URLSearchParams(new FormData(f));f.elements.admin_key.value="";out.textContent="Запрос…";try{const r=await fetch("/membership-journal",{method:"POST",body,cache:"no-store"});if(!r.ok){out.textContent="Нет доступа или журнал временно недоступен.";return;}const d=await r.json();const labels={joined:"Вступил(а)",left:"Вышел(а)",removed:"Удалён(а)"};out.textContent="Подписчиков сейчас: "+(d.subscriber_count??"нет данных")+"\\n\\n"+(d.events.length?d.events.map(x=>new Intl.DateTimeFormat("ru-RU",{dateStyle:"short",timeStyle:"short",timeZone:"Asia/Almaty"}).format(new Date(x.time))+" — "+(labels[x.event]||"Изменение")+" — "+x.name).join("\\n"):"Событий пока нет.")+"\\n\\n"+d.note+(d.more?"\\nПоказаны последние 200 событий.":"");}catch{out.textContent="Не удалось получить журнал.";}})</script></html>';
