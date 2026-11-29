import test from 'node:test';
import assert from 'node:assert/strict';
import {steamIds,exactDate,gameFacts,gameFooter,calendarCaption,calendarEntries,discoverRelease,russianSupport} from '../src/game-details.js';
import {approvedVideo,videoUrls,verifiedVideoUrl} from '../src/video.js';
import {weeklySlot,publishWeekly,POLL_OPTIONS} from '../src/weekly.js';
import {rareProject,newsPriority} from '../src/editorial.js';
import {rankNews,parseFeed} from '../src/news.js';
import {photoCandidates} from '../src/photo-selection.js';
import {composePost,publishPost} from '../src/telegram.js';
const now=Date.parse('2026-11-29T15:00:00Z');
const article={source:'Gematsu',url:'https://www.gematsu.com/story',title:'Doom release date announced',description:'New Doom game.',publishedAt:now,steamIds:['123']};
const draft={headline:'Объявлена дата выхода Doom',body:'Разработчики рассказали о новой игре.'};
const details={123:{success:true,data:{type:'game',steam_appid:123,name:'Doom',supported_languages:'English<strong>*</strong>, Russian<br><strong>*</strong>languages with full audio support',release_date:{coming_soon:false,date:'Nov 29, 2026'}}}};
const env={TELEGRAM_BOT_TOKEN:'fake',TELEGRAM_CHAT_ID:'@fake',USE_SOURCE_IMAGES:'false'};
const video='https://www.gematsu.com/approved.mp4';
const response=(status=200,len='20000000')=>new Response(null,{status,headers:{'content-type':'video/mp4','content-length':len}});
test('strict Steam identifiers and release dates',()=>{
 assert.deepEqual(steamIds('https://store.steampowered.com/app/123/Doom/ https://evil.test/app/456 https://store.steampowered.com.evil.test/app/789'),['123']);
 assert.equal(exactDate('Nov 29, 2026'),'2026-11-29');assert.equal(exactDate('November 29, 2026'),'2026-11-29');assert.equal(exactDate('Novxxx 29, 2026'),null);assert.equal(exactDate('29 Nov, 2026'),'2026-11-29');assert.equal(exactDate('Q4 2026'),null);assert.equal(exactDate('Feb 30, 2026'),null);
});
test('verified facts show date, score and Russian in order below description',async()=>{
 let calls=0;const f=await gameFacts(article,[],async url=>{calls++;return Response.json(url.includes('appdetails')?details:{success:1,query_summary:{total_reviews:100,total_positive:94}});});
 assert.equal(calls,2);assert.equal(f.rating,94);assert.equal(f.russian,'есть, озвучка не подтверждена');
 const caption=composePost({...draft,gameFacts:f},article);assert.match(caption,/Разработчики рассказали.*\n\n📅.*29 ноября 2026\n⭐ Рейтинг Steam: 94%.*\n🇷🇺 Русский язык:/s);
});
test('unrelated or ambiguous game IDs do not attach facts',async()=>{
 assert.equal(await gameFacts({...article,title:'Other title announced'},[],async()=>Response.json(details)),null);
 assert.equal(await gameFacts({...article,steamIds:['123','456']},[],async()=>assert.fail('ambiguous')),null);
 assert.equal(await gameFacts(article,[],async()=>{throw Error('offline');}),null);
});
test('invalid review totals or unknown dates omitted, no invented values',()=>{
 assert.equal(gameFooter({hit:true,releaseDate:'2026-02-30',rating:101,total:50,russian:'unknown'}),'');
 assert.equal(calendarCaption([]),'');
});
test('video HEAD only, no unknown size, large, or unapproved files',async()=>{
 let calls=0;const f=async(url,o)=>{calls++;assert.equal(o.method,'HEAD');assert.equal(o.redirect,'error');return response();};
 const a={...article,videoCandidates:[video]};assert.equal(await approvedVideo(a,{},f),null);assert.equal(calls,0);
 const proof=await approvedVideo(a,{APPROVED_VIDEO_URLS:video},f);assert.equal(verifiedVideoUrl(proof,{APPROVED_VIDEO_URLS:video}),video);assert.equal(verifiedVideoUrl({url:video},{APPROVED_VIDEO_URLS:video}),null);
 assert.equal(await approvedVideo(a,{APPROVED_VIDEO_URLS:video},async()=>response(200,'20000001')),null);
 assert.equal(await approvedVideo(a,{APPROVED_VIDEO_URLS:video},async()=>response(200,'')),null);
 assert.deepEqual(videoUrls('<enclosure type="video/mp4" url="'+video+'"/>'),[video]);
});
test('video delivered by URL, explicit rejection falls back, ambiguity never retries',async()=>{
 let methods=[];const e={...env,APPROVED_VIDEO_URLS:video};
 const proof=await approvedVideo({...article,videoCandidates:[video]},e,async()=>response());
 const f=async(url,o)=>{methods.push(url.split('/').pop());if(url.endsWith('sendVideo')){assert.equal(JSON.parse(o.body).video,video);return Response.json({ok:false,description:'wrong video file'}, {status:400});}return Response.json({ok:true,result:{message_id:1}});};
 assert.equal(await publishPost(draft,article,e,f,{videoProof:proof,image:null}),1);assert.deepEqual(methods,['sendVideo','sendPhoto']);
 methods=[];await assert.rejects(publishPost(draft,article,e,async(url)=>{methods.push(url);throw Error('timeout');},{videoProof:proof}),/timeout/);assert.equal(methods.length,1);
});
test('free bonuses bypass video even when approved',async()=>{
 const a={...article,title:'Doom free weekend',description:'Play for free this weekend.'};
 await publishPost(draft,a,{...env,APPROVED_VIDEO_URLS:video},async(url,o)=>{assert.match(url,/sendPhoto$/);assert.equal(o.body.get('photo').name,'game-scanner.png');return Response.json({ok:true,result:{message_id:1}});},{videoUrl:video});
});
test('weekly schedule matches Kazakhstan time',()=>{
 assert.equal(weeklySlot(now),'poll');assert.equal(weeklySlot(Date.parse('2026-11-30T05:00:00Z')),'calendar');assert.equal(weeklySlot(now+3600000),'digest');assert.equal(weeklySlot(now+7200000),null);
});
test('anonymous poll occupies a ledger entry, duplicate cannot send',async()=>{
 const posts=new Map();const db={prepare(sql){return {bind(...a){return {run:async()=>{if(sql.startsWith('INSERT')){if(posts.has(a[0]))return {meta:{changes:0}};posts.set(a[0],'processing');return {meta:{changes:1}};}posts.set(a.at(-1),'sent');return {meta:{changes:1}};}};}};}};
 let calls=0;const deps={telegramCall:async(_token,method,data)=>{calls++;assert.equal(method,'sendPoll');assert.equal(data.is_anonymous,true);assert.deepEqual(data.options.map(x=>x.text),POLL_OPTIONS);return {message_id:7};}};
 assert.equal((await publishWeekly({...env,DB:db},now,fetch,deps)).status,'sent');assert.equal((await publishWeekly({...env,DB:db},now,fetch,deps)).status,'weekly_already_attempted');assert.equal(calls,1);
});
test('bonus beats confirmed important news and rare project; ordinary still eligible',()=>{
 const bonus={...article,title:'Doom free weekend',description:'Play for free this weekend.'},major={...article,title:'GTA VI release date announced'},rare={...article,title:'Indie experimental game gameplay trailer'},normal={...article,title:'New game trailer revealed',publishedAt:now+3600000};
 const order=rankNews([normal,major,rare,bonus]);assert.equal(order[0],bonus);assert.equal(order.at(-1),normal);
});
test('important event roundup precedes routine photo story',async()=>{
 const event={...article,title:'Nintendo Direct: everything announced',url:article.url+'-event'},normal={...article,title:'New game trailer revealed',url:article.url+'-normal'};
 const result=[];for await(const item of photoCandidates([normal,event],{findImage:async a=>a===normal?{url:'photo'}:null}))result.push(item.article);
 assert.equal(result[0],event);assert.equal(result[1],normal);
});

test('sequel and remaster do not receive the base game rating',async()=>{
 for(const title of ['Doom II announced','Doom 2 announced','Doom remastered announced']){
  assert.equal(await gameFacts({...article,title},[],async()=>Response.json(details)),null);
 }
});
test('calendar persists a postponed release and removes an already released game',async()=>{
 const stored=new Map([['123','2026-11-30']]);const deletes=[];
 const db={prepare(sql){return {run:async()=>({}),bind(...args){return {all:async()=>({results:[...stored.keys()].map(app_id=>({app_id}))}),run:async()=>{if(sql.startsWith('DELETE')){deletes.push(args[0]);stored.delete(args[0]);}if(sql.startsWith('INSERT'))stored.set(args[0],args[2]);return {};}};}};}};
 const current=Date.parse('2026-11-30T05:00:00Z');
 const shifted=structuredClone(details);shifted[123].data.release_date={coming_soon:true,date:'Dec 15, 2026'};
 assert.deepEqual(await calendarEntries(db,current,async()=>Response.json(shifted)),[]);assert.equal(stored.get('123'),'2026-12-15');
 assert.deepEqual(await calendarEntries(db,current,async()=>Response.json(details)),[]);assert.deepEqual(deletes,['123']);
});
test('unverified video cannot bypass size check even if URL approved',async()=>{
 const methods=[];await publishPost(draft,article,{...env,APPROVED_VIDEO_URLS:video},async(url)=>{methods.push(url.split('/').pop());return Response.json({ok:true,result:{message_id:1}});},{videoProof:{url:video,bytes:1},videoUrl:video,image:null});
 assert.deepEqual(methods,['sendPhoto']);
});
test('weekly slot never sends after the reserved hour expires',async()=>{
 const r=await publishWeekly(env,now,fetch,{clock:()=>now+3600000,telegramCall:async()=>assert.fail('late delivery')});assert.equal(r.status,'hour_expired');
});

test('rare projects can be found from their description without promoting generic lists',()=>{
 const rare={...article,title:'New platformer reveals gameplay trailer',description:'A solo developer created an unusual adventure.'};
 const list={...rare,title:'Top 10 indie games to buy'};
 assert.equal(rareProject(rare),true);assert.equal(newsPriority(rare),1);assert.equal(rareProject(list),false);
 assert.ok(newsPriority({...article,title:'GTA VI release date announced'})>newsPriority(rare));
 assert.ok(newsPriority({...article,title:'Doom free weekend',description:'Play for free this weekend.'})>newsPriority({...article,title:'GTA VI release date announced'}));
});
test('calendar discovers an unselected upcoming hit with at most one store request',async()=>{
 const upcoming=structuredClone(details);upcoming[123].data.release_date={coming_soon:true,date:'Dec 15, 2026'};
 const saved=[];let calls=0;
 const db={prepare(sql){return {run:async()=>({}),bind(...args){return {run:async()=>{if(sql.startsWith('INSERT'))saved.push(args);return {};}};}};}};
 const f=await discoverRelease([article],db,now,async()=>{calls++;return Response.json(upcoming);});
 assert.equal(f.releaseDate,'2026-12-15');assert.equal(calls,1);assert.equal(saved[0][2],'2026-12-15');
 assert.equal(await discoverRelease([article],db,now,async()=>assert.fail('excluded ID'),['123']),null);
});

test('Russian language markers require actual Steam language data and an audio legend',()=>{
 assert.equal(russianSupport('English, Russian<strong>*</strong><br><strong>*</strong>languages with full audio support'),'есть, включая озвучку');
 assert.equal(russianSupport('English, Russian*'),'есть, озвучка не подтверждена');
 assert.equal(russianSupport('English, French'),'не указан в Steam');
 assert.equal(russianSupport('Unknown language data'),null);
 assert.equal(russianSupport(''),null);
});
test('recently checked calendar entry is not requested again',async()=>{
 const upcoming=structuredClone(details);upcoming[123].data.release_date={coming_soon:true,date:'Dec 15, 2026'};
 const db={prepare(){return {run:async()=>({}),bind(){return {first:async()=>({checked_at:new Date(now-3600000).toISOString()})};}};}};
 assert.equal(await discoverRelease([article],db,now,async()=>assert.fail('recent release'),[]),null);
});
test('verified video cannot be transferred to a different story',async()=>{
 const e={...env,APPROVED_VIDEO_URLS:video};
 const proof=await approvedVideo({...article,videoCandidates:[video]},e,async()=>response());
 const methods=[];await publishPost(draft,{...article,url:article.url+'-different'},e,async(url)=>{methods.push(url.split('/').pop());return Response.json({ok:true,result:{message_id:1}});},{videoProof:proof,image:null});
 assert.deepEqual(methods,['sendPhoto']);
});
test('free bonus bypasses a real verified video and still uses the original cover',async()=>{
 const a={...article,title:'Doom free weekend',description:'Play for free this weekend.',videoCandidates:[video]},e={...env,APPROVED_VIDEO_URLS:video};
 const proof=await approvedVideo(a,e,async()=>response());
 await publishPost(draft,a,e,async(url,o)=>{assert.match(url,/sendPhoto$/);assert.equal(o.body.get('photo').name,'game-scanner.png');return Response.json({ok:true,result:{message_id:1}});},{videoProof:proof});
});
test('encoded RSS video tags can be discovered without fetching a file',()=>{
 const xml='<rss><channel><item><title>Doom gameplay trailer released</title><link>https://www.gematsu.com/story</link><pubDate>Sun, 29 Nov 2026 15:00:00 GMT</pubDate><description>&lt;video src=&quot;'+video+'&quot;&gt;&lt;/video&gt;</description></item></channel></rss>';
 assert.deepEqual(parseFeed(xml,{name:'Gematsu',hosts:['www.gematsu.com']})[0].videoCandidates,[video]);
});
test('game identity rejects invalid IDs and handles equivalent numeric IDs once',async()=>{
 let calls=0;
 const f=await gameFacts({...article,steamIds:[123,'123']},[],async url=>{calls++;return Response.json(url.includes('appdetails')?details:{success:1,query_summary:{total_reviews:10,total_positive:9}});});
 assert.equal(f.rating,90);assert.equal(calls,2);
 assert.equal(await gameFacts({...article,steamIds:['0']},[],async()=>assert.fail('invalid ID')),null);
});
