import {requireRussianDraft} from './translator.js';
import {findArticleImage} from './images.js';
import {coverPngBytes} from './cover.js';
import {sourceByName} from './sources.js';
import {excludedContent,offTopicProduct,offTopicScreen,offTopicTechnology,consoleTopic,playerBonusPriority} from './editorial.js';
import {gameFooter} from './game-details.js';
import {verifiedVideoUrl} from './video.js';
import {newsTag} from './channel-features.js';
export function composePost(draft,article){
  const headline=String(draft.headline||'').replace(/[\r\n]/g,' ').trim().slice(0,85);
  const body=String(draft.body||'').replace(/[\r\n]/g,' ').trim().slice(0,420);
  const excluded=excludedContent(article?.title,article?.description,article?.url)||excludedContent(headline,body);
  if(excluded)throw new Error('Editorial policy: '+excluded);
  if(offTopicProduct(article?.title,article?.description)||offTopicProduct(headline,body))throw new Error('Editorial policy: non_gpu_product');
  if(offTopicScreen(article?.title,article?.description)||offTopicScreen(headline,body))throw new Error('Editorial policy: non_game_screen_content');
  if(offTopicTechnology(article?.title,article?.description,article?.source)||offTopicTechnology(headline,body))throw new Error('Editorial policy: non_game_technology');
  if(consoleTopic(article).kind==='blocked'||consoleTopic({title:headline,description:body}).kind==='blocked')throw new Error('Editorial policy: minor_or_unverified_console_news');
  // Validate the original publisher and URL internally; never expose attribution in the caption.
  const publisher=sourceByName(article?.source);
  let url;
  try{url=new URL(article?.url);}catch{throw new Error('Telegram caption lacks verifiable source');}
  if(!headline||!body||!publisher||url.protocol!=='https:'||url.username||url.password||url.port||!publisher.hosts.includes(url.hostname))throw new Error('Telegram caption lacks verifiable source');
  if(/https?:\/\/|www\.|(?:^|\s)источник\s*:/i.test(headline+' '+body))throw new Error('Unexpected public source footer');
  const footer=gameFooter(draft.gameFacts),tail='\n\n'+newsTag(article);
  const main='🎮 '+headline+'\n\n'+body;
  // Never truncate the news or navigation tag if optional metadata is too long.
  const withoutRequirements=gameFooter(draft.gameFacts?{...draft.gameFacts,requirements:null}:null);
  const safeFooter=main.length+footer.length+tail.length<=1024?footer:main.length+withoutRequirements.length+tail.length<=1024?withoutRequirements:'';
  return main+safeFooter+tail;
}
export class TelegramApiError extends Error{
  constructor(method,status,description){
    super('Telegram '+method+' HTTP '+status+': '+String(description||'Unknown error').slice(0,160));
    this.name='TelegramApiError';this.status=status;this.description=String(description||'');
  }
}
async function callApi(token,method,options,fetchFn){
  const r=await fetchFn('https://api.telegram.org/bot'+token+'/'+method,{
    method:'POST',...options,signal:AbortSignal.timeout(12000)
  });
  const payload=await r.json().catch(()=>({}));
  if(!r.ok||!payload.ok)throw new TelegramApiError(method,r.status,payload.description);
  if(!payload.result?.message_id)throw new Error('Telegram did not return message_id; delivery is uncertain');
  return payload.result;
}
export async function telegramCall(token,method,data,fetchFn=fetch){
  return callApi(token,method,{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)},fetchFn);
}
export async function sendCoverPhoto(caption,env,fetchFn=fetch){
  const data=new FormData();
  data.append('chat_id',env.TELEGRAM_CHAT_ID);
  data.append('caption',caption);
  data.append('photo',new Blob([coverPngBytes()],{type:'image/png'}),'game-scanner.png');
  const r=await callApi(env.TELEGRAM_BOT_TOKEN,'sendPhoto',{body:data},fetchFn);
  return r.message_id;
}
export async function sendPublisherPhoto(draft,article,image,env,fetchFn=fetch){
  requireRussianDraft(draft);
  if(playerBonusPriority(article)>0)throw new Error('Player bonus requires Game Scanner cover');
  if(!image?.bytes?.length||!['image/png','image/jpeg','image/webp'].includes(image.mime))throw new Error('Validated original image required');
  const data=new FormData();
  data.append('chat_id',env.TELEGRAM_CHAT_ID);
  data.append('caption',composePost(draft,article));
  data.append('photo',new Blob([image.bytes],{type:image.mime}),image.mime==='image/png'?'news.png':image.mime==='image/webp'?'news.webp':'news.jpg');
  const sent=await callApi(env.TELEGRAM_BOT_TOKEN,'sendPhoto',{body:data},fetchFn);
  return sent.message_id;
}
export async function publishPost(draft,article,env,fetchFn=fetch,selection=undefined){
  requireRussianDraft(draft);
  const caption=composePost(draft,article);
  // Enforce branding even if a caller supplies an original image or no selection.
  if(playerBonusPriority(article)>0)return sendCoverPhoto(caption,env,fetchFn);
  // Only verified, explicitly approved direct MP4 URLs; Telegram fetches the bytes.
  const video=verifiedVideoUrl(selection?.videoProof,env,article);
  if(video){
    try{const r=await telegramCall(env.TELEGRAM_BOT_TOKEN,'sendVideo',{chat_id:env.TELEGRAM_CHAT_ID,video,caption,supports_streaming:true},fetchFn);selection.videoAccepted=true;return r.message_id;}
    catch(e){if(!(e instanceof TelegramApiError&&e.status===400&&/video|file|media|url|wrong type|failed to get http/i.test(e.description||'')))throw e;}
  }
  // Publisher photos may be copyrighted: permission must be considered by channel owner.
  if(env.USE_SOURCE_IMAGES==='true'){
    const image=selection===undefined?await findArticleImage(article,fetchFn):selection.image;
    if(image){
      try{
        const id=await sendPublisherPhoto(draft,article,image,env,fetchFn);
        if(selection?.check)selection.check.accepted=true;
        return id;
      }catch(e){
        // HTTP 400 proves the image was rejected and not published.
        // Unknown network/5xx failures are NEVER retried to avoid duplicate posts.
        if(!(e instanceof TelegramApiError&&e.status===400&&/photo|image|file|media/i.test(e.description||'')))throw e;
        if(selection?.check)selection.check.accepted=false;
        // One additional original image may be tried only after a definitive rejection.
        const alternative=await selection?.findAlternative?.();
        if(alternative&&alternative.url!==image.url){
          try{
            const id=await sendPublisherPhoto(draft,article,alternative,env,fetchFn);
            if(selection?.check)selection.check.accepted=true;
            return id;
          }catch(second){
            if(!(second instanceof TelegramApiError&&second.status===400&&/photo|image|file|media/i.test(second.description||'')))throw second;
          }
        }
        console.warn('Source image rejected; using original Game Scanner cover');
      }
    }
  }
  return sendCoverPhoto(caption,env,fetchFn);
}