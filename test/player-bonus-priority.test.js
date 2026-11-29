import test from 'node:test';
import assert from 'node:assert/strict';
import {assessArticle,playerBonusPriority} from '../src/editorial.js';
import {rankNews} from '../src/news.js';
import {photoCandidates} from '../src/photo-selection.js';
import {publishPost,sendPublisherPhoto} from '../src/telegram.js';
import {coverPngBytes} from '../src/cover.js';
import {previewStatus,refreshPreviewImage,createAiPreview} from '../src/preview.js';
const now=Date.parse('2026-11-29T12:00:00Z');
const story=(title,description='',age=0,source='Gematsu')=>({title,description,publishedAt:now-age*3600000,source,url:'https://www.gematsu.com/'+encodeURIComponent(title)});
const trial=story('Tinkerlands launches free test of Seas of Fortune update','Open testing over the weekend. Players can play the full content for free before release.',48);
const ordinary=story('New game trailer revealed','Gameplay trailer.',0,'Steam');
ordinary.image='https://steamstatic.com/image.jpg';
const giveaway=story('Doom free to keep on Steam','Claim the paid game for free.',60);
const cases=[
 ['free test',trial,1],
 ['free weekend',story('Doom free weekend','Play for free this weekend.'),1],
 ['full giveaway',giveaway,1],
 ['open beta',story('New open beta announced','Join the open beta.'),1],
 ['free demo',story('New free demo available'),1],
 ['temporary access',story('Doom free access until Monday'),1],
 ['free play days',story('Xbox Free Play Days begin','Play for free this weekend.'),1],
 ['free DLC',story('Doom DLC free for a limited time'),1],
 ['permanent F2P',story('New free game Nova now available','New free-to-play game.'),0],
 ['paid subscription',story('Doom free game with Game Pass','Subscription required.'),0],
 ['closed beta',story('New closed beta announced','Invite-only access.'),0],
 ['rumor',story('Doom reportedly free to keep soon','Unconfirmed giveaway.'),0],
 ['expired trial',story('Doom free weekend','Free weekend has ended.'),0],
 ['expired giveaway',story('Doom free to keep','Giveaway has ended.'),0],
 ['gadget',story('Gaming headset free giveaway','Free weekend.'),0],
 ['ordinary',ordinary,0]
];
for(const [name,item,expected] of cases)test('player bonus: '+name,()=>assert.equal(playerBonusPriority(item),expected));
test('expired trial is rejected before publication',()=>assert.equal(assessArticle(cases[12][1]).eligible,false));
test('confirmed player benefits outrank fresher news, source priority and pictures',()=>{
 assert.deepEqual(rankNews([ordinary,trial],()=>50).map(a=>a.title),[trial.title,ordinary.title]);
});
test('bonus cover wins over ordinary article with photo despite recent repeated category',async()=>{
 const seen=[];const list=[];
 for await(const item of photoCandidates([ordinary,trial],{recentCategories:[assessArticle(trial).category,assessArticle(trial).category],findImage:async a=>{seen.push(a.title);return a===ordinary?{url:ordinary.image}:null;}}))list.push(item);
 assert.equal(list[0].article,trial);assert.equal(list[0].image,null);assert.equal(list[1].article,ordinary);
 assert.deepEqual(seen,[ordinary.title]);
});
test('all player bonuses use the same cover regardless of available original images',async()=>{
 const seen=[],list=[];for await(const item of photoCandidates([trial,giveaway,ordinary],{findImage:async a=>{seen.push(a.title);return {url:'https://www.gematsu.com/pic.png'};}}))list.push(item);
 assert.deepEqual(list.slice(0,2).map(x=>x.article),rankNews([trial,giveaway]));
 assert.ok(list.slice(0,2).every(x=>x.image===null&&!x.check&&!x.findAlternative));
 assert.equal(list[2].article,ordinary);assert.deepEqual(seen,[ordinary.title]);
});
test('already published bonus does not block ordinary news',async()=>{
 const list=[];for await(const item of photoCandidates([trial,ordinary],{wasAttempted:async url=>url===trial.url,useImages:false}))list.push(item);
 assert.equal(list.length,1);assert.equal(list[0].article,ordinary);
});
test('ordinary news remains available when bonus candidate is rejected or absent',async()=>{
 const list=[];for await(const item of photoCandidates([cases[12][1],ordinary],{useImages:false}))list.push(item);
 assert.equal(list.length,1);assert.equal(list[0].article,ordinary);
});

const draft={headline:'Бесплатный тест игры',body:'Игроки могут бесплатно попробовать обновление.'};
const env={USE_SOURCE_IMAGES:'true',TELEGRAM_BOT_TOKEN:'fake',TELEGRAM_CHAT_ID:'@fake'};
const img={bytes:new Uint8Array([1,2,3]),mime:'image/png',url:'https://www.gematsu.com/pic.png'};
for(const item of [trial,giveaway])test('Telegram always sends unchanged branded cover: '+item.title,async()=>{
 const calls=[];
 const network=async(url,options)=>{
  calls.push(url);assert.match(url,/api.telegram.org/);
  const file=options.body.get('photo');assert.equal(file.name,'game-scanner.png');
  assert.deepEqual(new Uint8Array(await file.arrayBuffer()),coverPngBytes());
  return Response.json({ok:true,result:{message_id:123}});
 };
 assert.equal(await publishPost(draft,item,env,network),123);
 assert.equal(await publishPost(draft,item,env,network,{image:img,findAlternative:async()=>assert.fail('must not search')}),123);
 assert.equal(calls.length,2);
 await assert.rejects(sendPublisherPhoto(draft,item,img,env,network),/requires Game Scanner cover/);
 assert.equal(calls.length,2);
});
test('priority cover is independent of image setting and photo budget',async()=>{
 const list=[];
 for await(const x of photoCandidates([trial],{useImages:true,maxRequests:0,maxStories:0,findImage:async()=>assert.fail('must not search')}))list.push(x);
 assert.equal(list.length,1);assert.equal(list[0].image,null);
});
test('saved bonus preview cannot restore a publisher photo',async()=>{
 let saved={brandCover:true,source:trial.source,url:trial.url,originalTitle:trial.title,body:draft.body,imageUrl:img.url,imageCandidates:[img.url],imageMode:'publisher'};
 const db={prepare(){return {bind(...args){return {first:async()=>({status:'ready_to_review',result_json:JSON.stringify(saved)}),run:async()=>{saved=JSON.parse(args[0]);return {};}};}};}};
 const e={...env,DB:db};
 const status=await previewStatus(e);assert.equal(status.preview.imageUrl,null);
 const result=await refreshPreviewImage(e,{fetchFn:async()=>assert.fail('must not search')});
 const json=await result.json();assert.equal(json.preview.imageMode,'game-scanner-cover');assert.equal(saved.imageUrl,null);assert.deepEqual(saved.imageCandidates,[]);
});
test('new bonus preview skips original image lookup',async()=>{
 let saved;
 const db={prepare(sql){return {run:async()=>({}),bind(...args){return {run:async()=>{if(sql.includes('UPDATE'))saved=JSON.parse(args[0]);return {meta:{changes:1}};}};}};}};
 const r=await createAiPreview({...env,DB:db,AI:{}},{fetchNews:async()=>({articles:[trial]}),writePost:async()=>draft,fetchFn:async()=>assert.fail('must not search')});
 assert.equal(r.status,200);assert.equal(saved.brandCover,true);assert.equal(saved.imageMode,'game-scanner-cover');
});
