import {membershipReport} from './membership.js';

// Fixed destination: never accept a repository URL from a Telegram event or a request.
export const JOURNAL_REPO='BauRP/game-scanner-private';
const API='https://api.github.com/repos/'+JOURNAL_REPO;
const FILE=API+'/contents/membership-journal.json';
const HEARTBEAT_MS=60*60*1000;
const timeout=()=>AbortSignal.timeout(7000);
function b64(s){const bytes=new TextEncoder().encode(s);let out='';for(let p=0;p<bytes.length;p+=8192)out+=String.fromCharCode(...bytes.subarray(p,p+8192));return btoa(out);}
function decode(s){return new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));}
async function api(url,token,fetchFn,options={}){
 return fetchFn(url,{...options,redirect:'error',signal:timeout(),headers:{'Authorization':'Bearer '+token,'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'Game-Scanner-Membership-Sync','Content-Type':'application/json'}});
}
async function webhookState(env,fetchFn){
 try{
  const response=await fetchFn('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/getWebhookInfo',{method:'POST',redirect:'error',signal:timeout(),headers:{'Content-Type':'application/json'},body:'{}'});
  const p=await response.json();if(!response.ok||p?.ok!==true)return null;
  const info=p.result;return typeof info?.url==='string'&&info.url.endsWith('/telegram-webhook')&&Array.isArray(info.allowed_updates)&&info.allowed_updates.includes('chat_member');
 }catch{return null;}
}
export async function syncMembershipJournal(env,fetchFn=fetch,now=Date.now()){
 // Explicit opt-in with a separate, narrowly scoped GitHub credential. Never use ADMIN_KEY as a GitHub token.
 const token=env.MEMBERSHIP_GITHUB_TOKEN;
 if(typeof token!=='string'||!token||!env.ADMIN_KEY||!env.DB||!env.TELEGRAM_BOT_TOKEN||!env.TELEGRAM_CHAT_ID)return {status:'not_configured'};
 try{
  const response=await api(API,token,fetchFn);
  if(!response.ok)return {status:'repository_unavailable'};
  const repo=await response.json();
  // Fail closed, including if the repository was renamed, transferred or made public.
  if(repo?.private!==true||repo.visibility!=='private'||String(repo.full_name).toLowerCase()!==JOURNAL_REPO.toLowerCase()||repo.archived||repo.fork||repo.default_branch!=='main')return {status:'unsafe_destination'};
  const existing=await api(FILE+'?ref=main',token,fetchFn);
  let sha,previous;
  if(existing.ok){
   const file=await existing.json();
   if(file.type!=='file'||typeof file.sha!=='string'||!/^[a-f0-9]{40,64}$/i.test(file.sha)||file.encoding!=='base64'||typeof file.content!=='string'||file.content.length>600000)return {status:'invalid_destination'};
   sha=file.sha;
   try{previous=JSON.parse(decode(file.content));}catch{return {status:'invalid_destination'};}
   if(previous?.schema!==1||previous.channel!=='Game Scanner')return {status:'invalid_destination'};
  }else if(existing.status!==404)return {status:'repository_unavailable'};
  const report=await membershipReport(env,fetchFn);
  const enabled=await webhookState(env,fetchFn);
  // Do not replace a confirmed count with an unconfirmed older count. Null explicitly means unavailable.
  const snapshot={schema:1,channel:'Game Scanner',as_of:new Date(now).toISOString(),membership_events_enabled:enabled,subscriber_count:report.subscriber_count,events:report.events,more:report.more,note:report.note};
  const same=previous&&['membership_events_enabled','subscriber_count','events','more'].every(k=>JSON.stringify(previous[k])===JSON.stringify(snapshot[k]));
  const prevTime=Date.parse(previous?.as_of||'');
  if(Number.isFinite(prevTime)&&prevTime>now)return {status:'newer_snapshot'};
  if(same&&Number.isFinite(prevTime)&&now-prevTime<HEARTBEAT_MS)return {status:'unchanged'};
  // Re-check privacy immediately before writing; a publicly readable destination is never intentional.
  const check=await api(API,token,fetchFn);
  if(!check.ok)return {status:'repository_unavailable'};
  const target=await check.json();
  if(target.private!==true||target.visibility!=='private'||target.id!==repo.id||String(target.full_name).toLowerCase()!==JOURNAL_REPO.toLowerCase()||target.archived||target.fork||target.default_branch!=='main')return {status:'unsafe_destination'};
  const body={message:'Refresh private membership journal',content:b64(JSON.stringify(snapshot,null,2)+'\n'),branch:'main',...(sha?{sha}:{})};
  const write=await api(FILE,token,fetchFn,{method:'PUT',body:JSON.stringify(body)});
  // Compare-and-set via SHA; a competing update cannot overwrite newer data.
  return {status:write.ok?'synced':write.status===409||write.status===422?'retry_later':'write_failed'};
 }catch{return {status:'sync_unavailable'};}
}
