import {consoleTopic,consoleAllowance,isLimitedGameUpdate,updateAllowance,isGtaSix,gtaAllowance} from './editorial.js';
export async function initialize(db) {
  await db.prepare("CREATE TABLE IF NOT EXISTS posts (url TEXT PRIMARY KEY, day_key TEXT NOT NULL, status TEXT NOT NULL, title TEXT NOT NULL, created_at TEXT NOT NULL, telegram_message_id INTEGER)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_posts_day_status ON posts(day_key,status)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_posts_created_status ON posts(created_at,status)").run();
}
export function dayKey(now,offsetHours=5){return new Date(now+offsetHours*3600000).toISOString().slice(0,10);}
export async function publishedCount(db,day){
  const start=day+'T00:00:00.000Z';
  const end=new Date(Date.parse(start)+86400000).toISOString();
  // Read actual timestamps so legacy Kazakhstan day keys cannot bypass the UTC limit.
  const row=await db.prepare("SELECT COUNT(*) AS count FROM posts WHERE created_at >= ? AND created_at < ? AND status = 'sent'").bind(start,end).first();
  return Number(row?.count||0);
}
export async function alreadyAttempted(db,url){
  return Boolean(await db.prepare("SELECT url FROM posts WHERE url = ? LIMIT 1").bind(url).first());
}
export async function claim(db,item,day,now){
  const r=await db.prepare("INSERT OR IGNORE INTO posts (url,day_key,status,title,created_at) VALUES (?,?,'processing',?,?)")
    .bind(item.url,day,item.title,new Date(now).toISOString()).run();
  return Number(r?.meta?.changes||0)===1;
}
export async function markSent(db,url,messageId){
  await db.prepare("UPDATE posts SET status = 'sent',telegram_message_id = ? WHERE url = ? AND status = 'processing'").bind(messageId||null,url).run();
}
export async function releaseClaim(db,url){
  // Only release BEFORE Telegram delivery is attempted.
  await db.prepare("DELETE FROM posts WHERE url = ? AND status = 'processing'").bind(url).run();
}
export async function markFailed(db,url){
  // Keep failed claim: retries after an ambiguous Telegram delivery can duplicate posts.
  await db.prepare("UPDATE posts SET status = 'failed' WHERE url = ? AND status = 'processing'").bind(url).run();
}

export const hourKey=now=>new Date(now).toISOString().slice(0,13);
export async function reserveHour(db,now){
  await db.prepare("CREATE TABLE IF NOT EXISTS publication_hours (hour_key TEXT PRIMARY KEY, created_at TEXT NOT NULL)").run();
  const key=hourKey(now);
  // A single immutable reservation prevents duplicate cron/manual delivery, including ambiguous failures.
  const result=await db.prepare("INSERT OR IGNORE INTO publication_hours(hour_key,created_at) VALUES (?,?)").bind(key,new Date(now).toISOString()).run();
  return Number(result?.meta?.changes||0)===1;
}
export function titleKey(title){
  const value=String(title||'').normalize('NFKC').toLowerCase().replace(/(?<=\d)[.,](?=\d)/g,'.').replace(/[^\p{L}\p{N}.]+/gu,' ').replace(/(?<!\d)\.|\.(?!\d)/g,' ').replace(/\s+/g,' ').trim();
  return value.length>=12&&value.split(' ').length>=3?value:'';
}
export async function recentTitleKeys(db,now){
  const result=await db.prepare("SELECT title FROM posts WHERE created_at >= ? AND status IN ('sent','processing','failed') ORDER BY created_at DESC LIMIT 180").bind(new Date(now-72*3600000).toISOString()).all();
  return new Set((result.results||[]).map(r=>titleKey(r.title)).filter(Boolean));
}

const CREATE_HISTORY="CREATE TABLE IF NOT EXISTS cycle_history (hour_key TEXT PRIMARY KEY, recorded_at TEXT NOT NULL, result_json TEXT NOT NULL)";
export async function recordCycle(db,now,result){
 if(!db)return;
 try{
 await db.prepare(CREATE_HISTORY).run();
 const data={status:String(result.status||'unknown'),...(result.source?{source:result.source}:{}),...(result.category?{category:result.category}:{}),...(result.imageMode?{imageMode:result.imageMode}:{}),...(result.engine?{engine:result.engine}:{}),...(Number.isInteger(result.messageId)?{messageId:result.messageId}:{}),...(Number.isInteger(result.failedFeeds)?{failedFeeds:result.failedFeeds}:{}),...(Number.isInteger(result.rejected)?{rejected:result.rejected}:{}),...(Number.isInteger(result.externalRequests)?{externalRequests:result.externalRequests}:{})};
 await db.prepare("INSERT INTO cycle_history(hour_key,recorded_at,result_json) VALUES (?,?,?) ON CONFLICT(hour_key) DO UPDATE SET recorded_at=excluded.recorded_at,result_json=excluded.result_json WHERE json_extract(cycle_history.result_json,'$.status')!='sent' AND json_extract(excluded.result_json,'$.status')!='hour_already_reserved'").bind(hourKey(now),new Date().toISOString(),JSON.stringify(data)).run();
 }catch{console.warn('Cycle history unavailable');}
}
export async function cycleHistory(db){
 if(!db)return {available:false};
 let lastCycle=null,lastPublication=null,historyAvailable=false,publicationAvailable=false;
 try{
 await db.prepare(CREATE_HISTORY).run();
 const row=await db.prepare("SELECT hour_key,recorded_at,result_json FROM cycle_history ORDER BY hour_key DESC LIMIT 1").first();
 lastCycle=row?{hourKey:row.hour_key,recordedAt:row.recorded_at,...JSON.parse(row.result_json)}:null;
 historyAvailable=true;
 }catch{console.warn('Cycle history read unavailable');}
 try{
 const sent=await db.prepare("SELECT created_at,telegram_message_id FROM posts WHERE status='sent' ORDER BY created_at DESC LIMIT 1").first();
 lastPublication=sent?{createdAt:sent.created_at,messageId:sent.telegram_message_id}:null;
 publicationAvailable=true;
 }catch{console.warn('Publication history read unavailable');}
 return {available:historyAvailable,publicationAvailable,lastCycle,lastPublication};
}

export async function releaseHour(db,now){
 // Only called on an explicit pre-Telegram failure. Never release an ambiguous delivery.
 await db.prepare("DELETE FROM publication_hours WHERE hour_key=?").bind(hourKey(now)).run();
}
const EVENT_WORDS=/\b(?:cancel(?:led|ed|s)?|delay(?:ed|s)?|postpon(?:ed|es)|den(?:ied|ies)|refut(?:ed|es)|debunk(?:ed|s)?|refund(?:ed|s)?|shutdown|closed|reopen(?:ed|s)?|restor(?:ed|es))\b/g;
const eventGroup=w=>/^cancel/.test(w)?'cancel':/^(delay|postpon)/.test(w)?'delay':/^(den|refut|debunk)/.test(w)?'denial':/^(reopen|restor)/.test(w)?'recovery':/^refund/.test(w)?'refund':w;
const eventKey=s=>[...new Set((s.match(EVENT_WORDS)||[]).map(eventGroup))].sort().join(',')+(/\b(?:not|no longer|never|won t|will not|isn t|doesn t)\b/.test(s)?':negative':'');
const STOP=new Set(['the','and','for','with','from','this','that','its','new','game','games','on','in','of','to','a','an','is','at','by']);
export function prepareTitleIndex(previous){
 const words=x=>new Set(x.split(' ').filter(w=>w.length>2&&!STOP.has(w)));
 const numbers=x=>(x.match(/\d+(?:[.,]\d+)?/g)||[]).join(',');
 const index=new Map();
 for(const key of previous){const w=words(key);if(w.size<4)continue;const n=numbers(key);if(!index.has(n))index.set(n,[]);index.get(n).push({words:w,event:eventKey(key)});}
 return index;
}
export function isSimilarTitle(title,previous){
 const key=titleKey(title);if(!key)return false;
 const words=x=>new Set(x.split(' ').filter(w=>w.length>2&&!STOP.has(w)));
 const a=words(key);if(a.size<4)return false;
 const numbers=x=>(x.match(/\d+(?:[.,]\d+)?/g)||[]).join(',');
 const index=previous instanceof Map?previous:prepareTitleIndex(previous);
 const num=numbers(key),event=eventKey(key);
 for(const entry of index.get(num)||[]){
   if(entry.event!==event)continue;
   const b=entry.words;
   if(Math.min(a.size,b.size)/Math.max(a.size,b.size)<0.84)continue;
   let shared=0;for(const x of a)if(b.has(x))shared++;
   if(shared>=4&&shared/(a.size+b.size-shared)>=0.84)return true;
 }
 return false;
}
export async function recentCategories(db,now){
 try{
 const r=await db.prepare("SELECT result_json FROM cycle_history WHERE hour_key>=? ORDER BY hour_key DESC LIMIT 6").bind(hourKey(now-6*3600000)).all();
 return (r.results||[]).map(x=>JSON.parse(x.result_json)).filter(x=>x.status==='sent'&&x.category).map(x=>x.category);
 }catch{return [];}
}

// Ledger-based quota is independent of optional audience statistics.
// Record before Telegram delivery: an ambiguous send cannot bypass the limit.
const CONSOLE_TABLE="CREATE TABLE IF NOT EXISTS console_news_attempts (url TEXT PRIMARY KEY, created_at TEXT NOT NULL)";
export async function consoleBudget(db){
 try{
  await db.prepare(CONSOLE_TABLE).run();
  const rows=await db.prepare("SELECT p.title,CASE WHEN c.url IS NULL THEN 0 ELSE 1 END AS marked FROM posts p LEFT JOIN console_news_attempts c ON c.url=p.url WHERE (p.status='sent' OR c.url IS NOT NULL) AND p.url NOT LIKE 'game-scanner:%' ORDER BY p.created_at DESC,p.url DESC LIMIT 19").all();
  if(!Array.isArray(rows?.results))return consoleAllowance(null);
  return consoleAllowance(rows.results.map(x=>({console:Number(x.marked)===1||consoleTopic({title:x.title}).kind==='console'})));
 }catch{return consoleAllowance(null);}
}
export async function recordConsoleAttempt(db,item,now){
 try{
  await db.prepare(CONSOLE_TABLE).run();
  const r=await db.prepare("INSERT OR IGNORE INTO console_news_attempts(url,created_at) VALUES (?,?)").bind(item.url,new Date(now).toISOString()).run();
  return Number(r?.meta?.changes||0)===1;
 }catch{return false;}
}

// Use the publication ledger rather than RSS counts or best-effort audience statistics.
// Attempts are counted conservatively because Telegram can deliver before a network timeout.
const UPDATE_TABLE="CREATE TABLE IF NOT EXISTS game_update_attempts (url TEXT PRIMARY KEY, created_at TEXT NOT NULL)";
export async function gameUpdateBudget(db){
 try{
  await db.prepare(UPDATE_TABLE).run();
  const rows=await db.prepare("SELECT p.url,p.title,CASE WHEN u.url IS NULL THEN 0 ELSE 1 END AS marked FROM posts p LEFT JOIN game_update_attempts u ON u.url=p.url WHERE (p.status='sent' OR u.url IS NOT NULL) AND p.url NOT LIKE 'game-scanner:%' ORDER BY p.created_at DESC,p.url DESC LIMIT 19").all();
  if(!Array.isArray(rows?.results))return false;
  return updateAllowance(rows.results.map(x=>({update:Number(x.marked)===1||isLimitedGameUpdate({title:x.title,url:x.url||'https://legacy.invalid/news',source:'legacy'})})));
 }catch{return false;}
}
export async function recordGameUpdateAttempt(db,item,now){
 try{
  await db.prepare(UPDATE_TABLE).run();
  const r=await db.prepare("INSERT OR IGNORE INTO game_update_attempts(url,created_at) VALUES (?,?)").bind(item.url,new Date(now).toISOString()).run();
  return Number(r?.meta?.changes||0)===1;
 }catch{return false;}
}

const GTA_TABLE="CREATE TABLE IF NOT EXISTS gta_six_attempts (url TEXT PRIMARY KEY, created_at TEXT NOT NULL)";
export async function gtaBudget(db){
 try{
  await db.prepare(GTA_TABLE).run();
  const rows=await db.prepare("SELECT p.url,p.title,CASE WHEN g.url IS NULL THEN 0 ELSE 1 END AS marked FROM posts p LEFT JOIN gta_six_attempts g ON g.url=p.url WHERE (p.status='sent' OR g.url IS NOT NULL) AND p.url NOT LIKE 'game-scanner:%' ORDER BY p.created_at DESC,p.url DESC LIMIT 19").all();
  if(!Array.isArray(rows?.results))return false;
  return gtaAllowance(rows.results.map(x=>({gta:Number(x.marked)===1||isGtaSix(x)})));
 }catch{return false;}
}
export async function recordGtaAttempt(db,item,now){
 try{
  await db.prepare(GTA_TABLE).run();
  const r=await db.prepare("INSERT OR IGNORE INTO gta_six_attempts(url,created_at) VALUES (?,?)").bind(item.url,new Date(now).toISOString()).run();
  return Number(r?.meta?.changes||0)===1;
 }catch{return false;}
}
