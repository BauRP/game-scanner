import {membershipWebhookInfo,MEMBERSHIP_ORIGIN} from './membership-sync.js';
import {recordMembershipEvent} from './membership.js';
import {TOPICS,preferenceBonus,digestCaption} from './channel-features.js';
import {telegramCall} from './telegram.js';
const POSTS="CREATE TABLE IF NOT EXISTS audience_posts (message_id INTEGER PRIMARY KEY, topic TEXT NOT NULL, mask INTEGER NOT NULL, headline TEXT NOT NULL, priority INTEGER NOT NULL, localization INTEGER NOT NULL, created_at TEXT NOT NULL, reactions INTEGER NOT NULL DEFAULT 0, reaction_date INTEGER NOT NULL DEFAULT 0, reaction_update INTEGER NOT NULL DEFAULT -1)";
const POLLS="CREATE TABLE IF NOT EXISTS audience_polls (poll_id TEXT PRIMARY KEY, created_at TEXT NOT NULL, votes_json TEXT NOT NULL DEFAULT '[]', update_id INTEGER NOT NULL DEFAULT -1)";
const SUBS="CREATE TABLE IF NOT EXISTS audience_subscriptions (chat_id TEXT PRIMARY KEY, mask INTEGER NOT NULL DEFAULT 0, changed_at TEXT NOT NULL, update_id INTEGER NOT NULL, last_attempt TEXT NOT NULL DEFAULT '')";
const DELIVERIES="CREATE TABLE IF NOT EXISTS audience_deliveries (chat_id TEXT NOT NULL, message_id INTEGER NOT NULL, attempted_at TEXT NOT NULL, PRIMARY KEY(chat_id,message_id))";
export const MAX_PRIVATE_BATCH=8;
export async function initAudience(db){
 await db.prepare(POSTS).run();await db.prepare(POLLS).run();await db.prepare('CREATE INDEX IF NOT EXISTS idx_audience_posts_date ON audience_posts(created_at)').run();
}
async function initSubscriptions(db){await db.prepare(SUBS).run();await db.prepare(DELIVERIES).run();await db.prepare('CREATE INDEX IF NOT EXISTS idx_audience_subscriptions_attempt ON audience_subscriptions(last_attempt,chat_id) WHERE mask>0').run();}
export async function saveAudiencePost(db,record){
 try{await initAudience(db);await db.prepare("INSERT OR IGNORE INTO audience_posts(message_id,topic,mask,headline,priority,localization,created_at) VALUES (?,?,?,?,?,?,?)").bind(record.messageId,record.topic,record.mask,record.headline,record.priority,record.localization,record.created_at).run();}catch{console.warn('Audience post metadata unavailable');}
}
export async function audienceHistory(db){
 try{await initAudience(db);const r=await db.prepare("SELECT topic,localization FROM audience_posts ORDER BY message_id DESC LIMIT 19").all();return r.results||[];}catch{return [];}
}
export async function audienceWeights(db,history,now){
 try{
  await initAudience(db);const start=new Date(now-30*86400000).toISOString();
  const r=await db.prepare("SELECT topic,COUNT(*) AS posts,COUNT(CASE WHEN reaction_date>0 THEN 1 END) AS observed,AVG(CASE WHEN reaction_date>0 THEN reactions END) AS average FROM audience_posts WHERE created_at>=? AND created_at<? AND topic!='' GROUP BY topic").bind(start,new Date(now-86400000).toISOString()).all();
  const p=await db.prepare("SELECT votes_json FROM audience_polls WHERE created_at>=? AND update_id>=0 ORDER BY created_at DESC LIMIT 5") .bind(start).all();
  const validVotes=(p.results||[]).map(x=>{try{return JSON.parse(x.votes_json);}catch{return [];}}).filter(x=>Array.isArray(x)&&x.length===TOPICS.length&&x.every(n=>Number.isSafeInteger(n)&&n>=0));
  const votes=validVotes.find(x=>x.reduce((n,v)=>n+v,0)>=10)||[];const totalVotes=votes.reduce((n,x)=>n+x,0);
  const rows=r.results||[];const count=rows.reduce((n,x)=>n+Number(x.observed||0),0);
  const baseline=count?rows.reduce((n,x)=>n+Number(x.observed||0)*Number(x.average||0),0)/count:0;
  const stats={};TOPICS.forEach((t,i)=>{const row=rows.find(x=>x.topic===t.key)||{};stats[t.key]={...row,baseline,votes:votes[i]||0,totalVotes};});
  return preferenceBonus(stats,history.slice(0,6).map(x=>x.topic));
 }catch{return {};}
}
export async function savePoll(db,id,now){
 if(typeof id!=='string'||!id||id.length>128)return;
 try{await initAudience(db);await db.prepare("INSERT OR IGNORE INTO audience_polls(poll_id,created_at) VALUES (?,?)").bind(id,new Date(now).toISOString()).run();}catch{}
}
export async function dailyDigest(db,now){
 try{
  await initAudience(db);
  const day=new Date(now+5*3600000).toISOString().slice(0,10);
  const start=new Date(Date.parse(day+'T00:00:00Z')-5*3600000).toISOString();
  const rows=await db.prepare("SELECT headline,priority,created_at FROM audience_posts WHERE created_at>=? AND created_at<? ORDER BY priority DESC,created_at DESC LIMIT 12").bind(start,new Date(now).toISOString()).all();
  return digestCaption(rows.results||[]);
 }catch{return '';}
}
export async function webhookSecret(token){
 const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('game-scanner-webhook-v1:'+token));
 return Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('');
}
export function sameChannel(chat,configured){
 const s=String(configured||'');
 return s.startsWith('@')?('@'+String(chat?.username||'')).toLowerCase()===s.toLowerCase():String(chat?.id)===s;
}
const POSITIVE=new Set(['👍','❤️','❤','🔥','👏','😍','🤩','🎉','💯','🏆','❤‍🔥','💖','🥰','😁']);
export function positiveReactions(values){
 return (Array.isArray(values)?values:[]).reduce((sum,x)=>sum+(x?.type?.type==='emoji'&&POSITIVE.has(x.type.emoji)&&Number.isSafeInteger(x.total_count)&&x.total_count>=0?Math.min(1000000,x.total_count):0),0);
}
export function menu(mask){
 return {keyboard:[...TOPICS.map(t=>[{text:(mask&t.bit?'✅ ':'⬜ ')+t.label}]),[{text:'Отключить все уведомления'}]],resize_keyboard:true,is_persistent:true};
}
export function applyChoice(mask,text){
 if(text==='/stop'||text==='Отключить все уведомления')return 0;
 const t=TOPICS.find(x=>text==='✅ '+x.label||text==='⬜ '+x.label);
 if(!t)return mask;
 // Explicit state, not toggle: redelivery of the same button is idempotent.
 return text.startsWith('✅')?mask&~t.bit:mask|t.bit;
}
async function privateUpdate(update,env,fetchFn){
 const m=update.message;
 if(m?.chat?.type!=='private'||m.from?.is_bot||!Number.isSafeInteger(m.chat.id)||m.chat.id<=0||typeof m.text!=='string')return;
 const text=m.text.trim();
 if(!/^\/(?:start|settings|stop)(?:\s.*)?$/.test(text)&&text!=='Отключить все уведомления'&&!TOPICS.some(t=>text==='✅ '+t.label||text==='⬜ '+t.label))return;
 const db=env.DB;await initSubscriptions(db);
 const id=String(m.chat.id),row=await db.prepare("SELECT mask,update_id FROM audience_subscriptions WHERE chat_id=?").bind(id).first();
 if(row&&Number(row.update_id)>=update.update_id)return;
 const previous=Number(row?.mask||0);
 const next=applyChoice(previous,text.split(/\s/)[0]==='/stop'?'/stop':text);
 const now=new Date().toISOString();
 const result=await db.prepare("INSERT INTO audience_subscriptions(chat_id,mask,changed_at,update_id) VALUES (?,?,?,?) ON CONFLICT(chat_id) DO UPDATE SET mask=excluded.mask,changed_at=CASE WHEN mask!=excluded.mask THEN excluded.changed_at ELSE changed_at END,update_id=excluded.update_id WHERE excluded.update_id>update_id").bind(id,next,now,update.update_id).run();
 if(Number(result?.meta?.changes||0)!==1)return;
 const labels=TOPICS.filter(x=>next&x.bit).map(x=>x.label).join('\n');
 await telegramCall(env.TELEGRAM_BOT_TOKEN,'sendMessage',{chat_id:m.chat.id,text:labels?'Выбраны уведомления:\n'+labels+'\n\nМожно выбрать несколько рубрик. Нажми ещё раз, чтобы отключить.':'Личные уведомления выключены. Выбери одну или несколько рубрик ниже, если хочешь их получать.',reply_markup:menu(next)},fetchFn);
}
export async function processUpdate(update,env,fetchFn=fetch){
 if(!Number.isSafeInteger(update?.update_id)||!env.DB)return;
 if(update.chat_member)return recordMembershipEvent(update,env);
 if(update.message){await privateUpdate(update,env,fetchFn);return;}
 if(update.message_reaction_count){
  const r=update.message_reaction_count;
  if(!sameChannel(r.chat,env.TELEGRAM_CHAT_ID)||!Number.isSafeInteger(r.message_id)||!Number.isSafeInteger(r.date))return;
  await initAudience(env.DB);
  await env.DB.prepare("UPDATE audience_posts SET reactions=?,reaction_date=?,reaction_update=? WHERE message_id=? AND (reaction_date<? OR (reaction_date=? AND reaction_update<?))").bind(positiveReactions(r.reactions),r.date,update.update_id,r.message_id,r.date,r.date,update.update_id).run();
  return;
 }
 if(update.poll){
  const p=update.poll;
  if(typeof p.id!=='string'||p.question!=='Какие новости вам интереснее всего?'||!Array.isArray(p.options)||p.options.length!==TOPICS.length||p.options.some((x,i)=>x.text!==TOPICS[i].label||!Number.isSafeInteger(x.voter_count)||x.voter_count<0))return;
  await initAudience(env.DB);
  await env.DB.prepare("UPDATE audience_polls SET votes_json=?,update_id=? WHERE poll_id=? AND update_id<?").bind(JSON.stringify(p.options.map(x=>x.voter_count)),update.update_id,p.id,update.update_id).run();
 }
}
export async function receiveWebhook(request,env,fetchFn=fetch){
 if(!env.TELEGRAM_BOT_TOKEN||!env.DB)return new Response('Unavailable',{status:503});
 if(request.headers.get('X-Telegram-Bot-Api-Secret-Token')!==await webhookSecret(env.TELEGRAM_BOT_TOKEN))return new Response('Forbidden',{status:403});
 try{
  const reader=request.body?.getReader();if(!reader)return new Response('Bad request',{status:400});
  let body='',size=0;const decoder=new TextDecoder();
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536)return new Response('Too large',{status:413});body+=decoder.decode(value,{stream:true});}body+=decoder.decode();}finally{await reader.cancel().catch(()=>{});}
  let update;try{update=JSON.parse(body);}catch{return new Response('Bad request',{status:400});}
  await processUpdate(update,env,fetchFn);return new Response('OK');
 }catch{return new Response('Retry',{status:503});}
}
export async function setupWebhook(env,origin,fetchFn=fetch,existingUpdates=[]){
 if(!env.TELEGRAM_BOT_TOKEN||!env.DB||!/^https:\/\/[a-z0-9.-]+$/i.test(origin))return false;
 const r=await fetchFn('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/setWebhook',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:origin+'/telegram-webhook',secret_token:await webhookSecret(env.TELEGRAM_BOT_TOKEN),allowed_updates:[...new Set(['message','message_reaction_count','poll',...(env.ADMIN_KEY?['chat_member']:[]),...existingUpdates.filter(x=>typeof x==='string'&&/^[a-z_]{1,48}$/.test(x))])],max_connections:1,drop_pending_updates:false}),signal:AbortSignal.timeout(12000)});
 const data=await r.json().catch(()=>null);return r.ok&&data?.ok===true&&data.result===true;
}
// Existing authorized bot: subscribe to membership events without replacing another webhook.
export async function ensureMembershipTracking(env,fetchFn=fetch){
 if(!env.ADMIN_KEY||!env.DB||!env.TELEGRAM_CHAT_ID||!env.TELEGRAM_BOT_TOKEN)return 'not_configured';
 const info=await membershipWebhookInfo(env,fetchFn);
 if(!info)return 'unavailable';
 const target=MEMBERSHIP_ORIGIN+'/telegram-webhook';
 if(info.url&&info.url!==target)return 'other_webhook';
 if(info.url===target&&Array.isArray(info.allowed_updates)&&info.allowed_updates.includes('chat_member'))return 'enabled';
 try{
  return await setupWebhook(env,MEMBERSHIP_ORIGIN,fetchFn,Array.isArray(info.allowed_updates)?info.allowed_updates:[])?'enabled':'setup_failed';
 }catch{return 'setup_failed';}
}
export async function sendPrivateBatch(env,now,fetchFn=fetch){
 if(env.PUBLISH_ENABLED!=='true'||!env.DB||!env.TELEGRAM_BOT_TOKEN||!env.TELEGRAM_CHAT_ID)return 0;
 const db=env.DB;let sent=0;
 try{
  await initAudience(db);await initSubscriptions(db);
  const cutoff=new Date(now-24*3600000).toISOString(),stamp=new Date(now).toISOString();
  // One recent matching publication per recipient per batch, oldest served first.
  // The claim persists before delivery; uncertain outcomes are never replayed.
  const rows=await db.prepare("SELECT s.chat_id,(SELECT p.message_id FROM audience_posts p WHERE p.created_at>=? AND p.created_at>=s.changed_at AND (p.mask&s.mask)!=0 AND NOT EXISTS(SELECT 1 FROM audience_deliveries d WHERE d.chat_id=s.chat_id AND d.message_id=p.message_id) ORDER BY p.priority DESC,p.message_id DESC LIMIT 1) AS message_id FROM audience_subscriptions s WHERE s.mask>0 AND s.last_attempt<? ORDER BY s.last_attempt,s.chat_id LIMIT 32").bind(cutoff,new Date(now-55*60000).toISOString()).all();
  const candidates=rows.results||[];
  // Rotate past users who have nothing matching, so they cannot starve later users.
  // One SQL statement (max 32 binds) rather than 32 individual writes.
  const idle=candidates.filter(x=>!Number.isSafeInteger(x.message_id)||x.message_id<=0).map(x=>String(x.chat_id));
  if(idle.length)await db.prepare('UPDATE audience_subscriptions SET last_attempt=? WHERE chat_id IN ('+idle.map(()=>'?').join(',')+') AND last_attempt<?').bind(stamp,...idle,new Date(now-55*60000).toISOString()).run();
  for(const row of candidates.filter(x=>Number.isSafeInteger(x.message_id)&&x.message_id>0).slice(0,MAX_PRIVATE_BATCH)){
   const active=await db.prepare("SELECT s.mask FROM audience_subscriptions s JOIN audience_posts p ON p.message_id=? WHERE s.chat_id=? AND s.mask>0 AND (s.mask&p.mask)!=0 AND p.created_at>=s.changed_at").bind(row.message_id,row.chat_id).first();
   if(!active)continue;
   const claim=await db.prepare("INSERT OR IGNORE INTO audience_deliveries(chat_id,message_id,attempted_at) VALUES (?,?,?)").bind(row.chat_id,row.message_id,stamp).run();
   if(Number(claim?.meta?.changes||0)!==1)continue;
   await db.prepare("UPDATE audience_subscriptions SET last_attempt=? WHERE chat_id=?").bind(stamp,row.chat_id).run();
   try{await telegramCall(env.TELEGRAM_BOT_TOKEN,'copyMessage',{chat_id:Number(row.chat_id),from_chat_id:env.TELEGRAM_CHAT_ID,message_id:row.message_id},fetchFn);sent++;}
   catch(e){if(e?.status===403)await db.prepare("UPDATE audience_subscriptions SET mask=0 WHERE chat_id=? AND changed_at<=?").bind(row.chat_id,stamp).run();if(e?.status===429)break;}
  }
  // Remove old delivery claims only after the matching news can no longer be eligible.
  await db.prepare("DELETE FROM audience_deliveries WHERE attempted_at<?").bind(new Date(now-3*86400000).toISOString()).run();
  await db.prepare("DELETE FROM audience_posts WHERE created_at<?").bind(new Date(now-35*86400000).toISOString()).run();
  await db.prepare("DELETE FROM audience_polls WHERE created_at<?").bind(new Date(now-35*86400000).toISOString()).run();
 }catch{console.warn('Private notifications unavailable');}
 return sent;
}
