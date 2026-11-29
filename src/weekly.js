import {claim,markSent,markFailed,dayKey} from './storage.js';
import {telegramCall,sendCoverPhoto} from './telegram.js';
import {calendarEntries,calendarCaption} from './game-details.js';
import {dailyDigest,savePoll} from './audience.js';
export const POLL_QUESTION='Какие новости вам интереснее всего?';
export const POLL_OPTIONS=Object.freeze(['🎁 Бесплатные игры','🎮 Новые игры и релизы','🎬 Трейлеры и игровой процесс','💰 Большие скидки','🖥️ Видеокарты']);
export function weeklySlot(now){
 const local=new Date(now+5*3600000);
 if(local.getUTCDay()===0&&local.getUTCHours()===20)return 'poll';
 if(local.getUTCDay()===1&&local.getUTCHours()===10)return 'calendar';
 if(local.getUTCHours()===21)return 'digest';
 return null;
}
// Uses the same posts ledger and hourly reservation as news. No retry after uncertain delivery.
export async function publishWeekly(env,now,fetchFn=fetch,deps={}){
 const kind=weeklySlot(now);if(!kind)return null;
 const localDay=dayKey(now,5),day=dayKey(now,0);
 let caption='';
 if(kind==='calendar'){caption=calendarCaption(await (deps.calendarEntries||calendarEntries)(env.DB,now,fetchFn));if(!caption)return null;caption+='\n\n#КалендарьРелизов';}
 if(kind==='digest'){caption=await (deps.dailyDigest||dailyDigest)(env.DB,now);if(!caption)return null;}
 if(deps.clock&&Math.floor(deps.clock()/3600000)!==Math.floor(now/3600000))return {status:'hour_expired',day};
 const item={url:'game-scanner:weekly:'+kind+':'+localDay,title:kind==='poll'?POLL_QUESTION:kind==='digest'?'Главные игровые новости '+localDay:'Календарь игровых релизов '+localDay};
 if(!await claim(env.DB,item,day,now))return {status:'weekly_already_attempted',day};
 try{
  let id;
  if(deps.clock&&Math.floor(deps.clock()/3600000)!==Math.floor(now/3600000)){await markFailed(env.DB,item.url);return {status:'hour_expired',day};}
  if(kind==='poll'){const result=await (deps.telegramCall||telegramCall)(env.TELEGRAM_BOT_TOKEN,'sendPoll',{chat_id:env.TELEGRAM_CHAT_ID,question:POLL_QUESTION,options:POLL_OPTIONS.map(text=>({text})),is_anonymous:true,allows_multiple_answers:false},fetchFn);id=result.message_id;if(result.poll?.id)await savePoll(env.DB,result.poll.id,now);}
  else id=await (deps.sendCoverPhoto||sendCoverPhoto)(caption,env,fetchFn);
  if(!Number.isInteger(id)||id<=0)throw Error('Missing Telegram message ID');
  await markSent(env.DB,item.url,id);
  return {status:'sent',category:kind==='poll'?'Опрос':kind==='digest'?'Итоги дня':'Календарь релизов',messageId:id,day};
 }catch{await markFailed(env.DB,item.url);return {status:'post_failed',day};}
}
