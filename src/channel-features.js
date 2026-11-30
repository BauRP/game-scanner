import {CATEGORIES,assessArticle,playerBonusPriority,newsPriority,consoleTopic} from './editorial.js';
export const TOPICS=Object.freeze([
 {key:'free',label:'🎁 Бесплатные игры',tag:'#БесплатныеИгры',bit:1},
 {key:'release',label:'🎮 Новые игры и релизы',tag:'#Релизы',bit:2},
 {key:'trailer',label:'🎬 Трейлеры и игровой процесс',tag:'#Трейлеры',bit:4},
 {key:'sale',label:'💰 Большие скидки',tag:'#Скидки',bit:8},
 {key:'gpu',label:'🖥️ Видеокарты',tag:'#Видеокарты',bit:16}
]);
export function topicFor(article,e=assessArticle(article)){
 if(playerBonusPriority(article,e)>0)return TOPICS[0];
 const c=CATEGORIES.indexOf(e.category);
 return c===0||c===12?TOPICS[0]:c===2?TOPICS[1]:c===3?TOPICS[2]:c===5?TOPICS[3]:c===6?TOPICS[4]:null;
}
export function localizationCandidate(article){
 const t=String(article?.title||''),d=String(article?.description||'');
 const lang=/\bRussian (?:language|locali[sz]ation|voice(?: acting|[- ]?over| dubbing)?|audio|dubbing|subtitles|translation|text|support)\b|русск[\p{L}]*\s+(?:озвучк|язык|локализац|перевод|субтитр)/iu;
 const change=/\b(?:adds?|added|adding|gets?|received?|receives|now supports?|now available|has been added|introduces?|arrives?|released?|launches?|rolls out|update brings|patch brings|is now supported)\b|добав|появил|получил/iu;
 return lang.test(t)&&change.test(t+' '+d);
}
export function localizationNews(article){
 const text=String(article?.title||'')+' '+String(article?.description||'');
 const unofficial=/\b(?:fan[- ]made|unofficial|modders?|rumou?r|reportedly|might|could|leak(?:ed)?|not added|not available|will add|plans? to add)\b|неофициальн|фанатск|слух|не добав/iu;
 return localizationCandidate(article)&&!unofficial.test(text);
}
export function localizationEligible(article,history){
 if(!localizationCandidate(article))return true;
 return localizationNews(article)&&localizationAllowed(history);
}
export function localizationAllowed(history){
 // At most one dedicated localization news in any 20 tracked news posts.
 return Array.isArray(history)&&history.length>=19&&!history.slice(0,19).some(x=>Number(x.localization)===1);
}
export function newsTag(article,e=assessArticle(article)){
 if(localizationNews(article))return '#РусскийЯзык';
 const console=consoleTopic(article);if(console.kind==='console')return console.platform==='both'?'#PlayStation #Xbox':console.platform==='playstation'?'#PlayStation':'#Xbox';
 const topic=topicFor(article,e);if(topic)return topic.tag;
 const tags={4:'#Обновления',7:'#Рекорды',8:'#ИгровыеСерии',9:'#ИИВИграх',10:'#Экранизации',11:'#Киберспорт',13:'#Исправления',14:'#Слухи',15:'#Индустрия'};
 return tags[CATEGORIES.indexOf(e.category)]||'#ИгровыеНовости';
}
export function reliability(article,e=assessArticle(article)){
 const text=String(article?.title||'')+' '+String(article?.description||'')+' '+String(article?.feedContext||'');
 const title=String(article?.title||'');
 if(!/\b(?:not|never)\s+(?:yet\s+)?(?:debunked|refuted|denied|false)\b/i.test(title)&&(/\b(?:rumou?r|leak|report|claim)\b.{0,50}\b(?:debunked|refuted|denied|false)\b|\b(?:debunked|refuted|denied)\b.{0,50}\b(?:rumou?r|leak|report|claim)\b/i.test(title)))return '❌ Информация опровергнута';
 if(e.rumor||/\b(?:rumou?r|reportedly|allegedly|unconfirmed|unverified|might|could|speculation|leak(?:ed)?|not confirmed|not officially confirmed|no official confirmation)\b/i.test(title))return '⚠️ Пока не подтверждено';
 // First-party platform news or explicit attribution to a developer/publisher, not merely "confirmed" in a headline.
 if(['PlayStation Blog','Xbox Wire'].includes(article?.source)&&!/\b(?:rumou?r|reportedly|allegedly|unconfirmed|not confirmed|not officially confirmed|no official confirmation)\b/i.test(text))return '✅ Официально подтверждено';
 if(/\b(?:developer|publisher|developers|publishers|studio|official (?:website|account|statement))\b.{0,65}\b(?:confirmed|confirms|announced|announces|revealed|reveals|published|states|stated)\b|\b(?:officially confirmed|official announcement|official press release)\b/i.test(text)&&!/\b(?:not|never)\s+(?:officially\s+)?(?:confirmed|announced|revealed)|\bno official confirmation\b/i.test(text))return '✅ Официально подтверждено';
 return '⚠️ Пока не подтверждено';
}
export function digestCaption(rows){
 const seen=new Set(),lines=[];
 for(const r of [...rows].sort((a,b)=>b.priority-a.priority||b.created_at.localeCompare(a.created_at))){
  const title=String(r.headline||'').replace(/[\r\n]/g,' ').trim();
  if(!title||title.length>85||/https?:|www\.|источник\s*:/i.test(title)||seen.has(title))continue;
  seen.add(title);lines.push('• '+title);if(lines.length===5)break;
 }
 return lines.length>=3?'🎮 Главные игровые новости за день\n\n'+lines.join('\n')+'\n\n#ИтогиДня':'';
}
export function preferenceBonus(stats,recent=[]){
 // Tiny tie-breaker (max 2 score points), never changes existing priority tiers.
 const counts=new Map();for(const key of recent)counts.set(key,(counts.get(key)||0)+1);
 return Object.fromEntries(TOPICS.map((t,i)=>{
  const s=stats?.[t.key]||{};
  const votes=Number(s.votes||0),total=Number(s.totalVotes||0),posts=Number(s.posts||0),average=Number(s.average||0),baseline=Number(s.baseline||0);
  let bonus=0;
  if(Number.isFinite(total)&&Number.isFinite(votes)&&total>=10&&votes<=total&&votes/total>=0.35)bonus+=1;
  if(posts>=5&&Number.isFinite(average)&&Number.isFinite(baseline)&&baseline>0&&average>=baseline*1.25&&Number(s.observed??posts)>=5)bonus+=1;
  if((counts.get(t.key)||0)>=2)bonus=0;
  return [t.key,bonus];
 }));
}
export function audienceRecord(article,e,draft,messageId,now){
 const topic=topicFor(article,e);
 return {messageId,topic:topic?.key||'',mask:topic?.bit||0,headline:String(draft.headline||'').slice(0,85),priority:newsPriority(article,e),localization:Number(localizationNews(article)),created_at:new Date(now).toISOString()};
}
