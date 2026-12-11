// Read-only minimal summary for ChatGPT. No Telegram messages or GitHub writes.
import {initMembershipJournal,shortDisplayName} from './membership.js';
export const MEMBERSHIP_ORIGIN='https://game-scanner.bikobaur.workers.dev';
export async function membershipWebhookInfo(env,fetchFn=fetch){
 if(!env.TELEGRAM_BOT_TOKEN)return null;
 try{
  const response=await fetchFn('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/getWebhookInfo',{method:'POST',redirect:'error',signal:AbortSignal.timeout(7000),headers:{'Content-Type':'application/json'},body:'{}'});
  const p=await response.json();
  return response.ok&&p?.ok===true&&typeof p.result?.url==='string'?p.result:null;
 }catch{return null;}
}
export async function departureSummary(env,fetchFn=fetch,now=Date.now()){
 const summary={service:'game-scanner',as_of:new Date(now).toISOString(),tracking:'unknown',last_departure:null,departure_day:null,subscriber_count:null};
 if(!env.ADMIN_KEY||!env.DB||!env.TELEGRAM_BOT_TOKEN||!env.TELEGRAM_CHAT_ID)return {...summary,tracking:'not_configured'};
 const info=await membershipWebhookInfo(env,fetchFn);
 if(info)summary.tracking=info.url===MEMBERSHIP_ORIGIN+'/telegram-webhook'&&Array.isArray(info.allowed_updates)&&info.allowed_updates.includes('chat_member')?'enabled':'not_enabled';
 try{
  await initMembershipJournal(env.DB);
  const row=await env.DB.prepare("SELECT display_name,event_at FROM channel_membership_events WHERE action='left' ORDER BY event_at DESC,update_id DESC LIMIT 1").first();
  if(row){
   const name=shortDisplayName(row.display_name);
   if(name&&Number.isSafeInteger(row.event_at)&&row.event_at>0&&row.event_at<=Math.floor(now/1000)+300){
    summary.last_departure=name;
    summary.departure_day=new Date(row.event_at*1000+5*3600000).toISOString().slice(0,10);
   }
  }
 }catch{return {...summary,tracking:'storage_unavailable'};}
 try{
  const response=await fetchFn('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/getChatMemberCount',{method:'POST',redirect:'error',signal:AbortSignal.timeout(7000),headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:env.TELEGRAM_CHAT_ID})});
  const p=await response.json();if(response.ok&&p?.ok===true&&Number.isSafeInteger(p.result)&&p.result>=0)summary.subscriber_count=p.result;
 }catch{}
 return summary;
}
