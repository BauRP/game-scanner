import test from 'node:test';
import assert from 'node:assert/strict';
import {assessArticle,excludedContent,isGtaSix,gtaAllowance} from '../src/editorial.js';
import {verifyDraft,writePost,EditorialSkip} from '../src/ai.js';
import {composePost,publishPost,sendPublisherPhoto} from '../src/telegram.js';
import {photoCandidates} from '../src/photo-selection.js';
const story=(title,description='',slug='news')=>({title,description,url:'https://www.pcgamer.com/'+slug,source:'PC Gamer',publishedAt:Date.now()});
const bad=[
 ['Best video game soundtracks for cosy winter evenings','Our favorite scores','music_content'],
 ['Лучшие игровые саундтреки для уютных зимних вечеров','','music_content'],
 ['Doom OST now available on Steam','','music_content'],
 ['The Witcher soundtrack released on vinyl','','music_content'],
 ['New album released by a musician','','music_content'],
 ['A winter selection','Listen to the best video game music this winter.','music_content'],
 ['Новая музыкальная подборка','Лучшие композиции для вечера.','music_content'],
 ['How to complete Gloss Surveillance in GTA 6','','gameplay_guide'],
 ['Как пройти Gloss Surveillance в GTA 6','','gameplay_guide'],
 ['Как выполнить задание в GTA VI','','gameplay_guide'],
 ['Doom mission walkthrough','','gameplay_guide'],
 ['Elden Ring boss guide: Malenia','','gameplay_guide'],
 ['How to solve the puzzle in Resident Evil','','gameplay_guide'],
 ['Where is the key?','Here is how to find the key and complete the mission.','gameplay_guide'],
 ['Гайд по прохождению квеста в Ведьмаке','','gameplay_guide'],
 ['Fortnite: all collectible locations','','gameplay_guide']
];
for(const [title,description,reason] of bad)test('reject '+title,()=>assert.equal(assessArticle(story(title,description)).reason,reason));
const good=[
 ['GTA VI release date announced','The game features new missions and an original soundtrack.'],
 ['Doom gameplay trailer revealed','The soundtrack is mentioned in the article.'],
 ['GTA 6 adds new missions','Rockstar announces missions in a new update.'],
 ['Новая игра выходит на ПК','В игре есть музыкальное сопровождение и задания.'],
 ['Doom free to keep on Steam','Claim the paid game for free.'],
 ['NVIDIA launches GeForce RTX 5090','New graphics card.'],
 ['New RPG launches on Steam','A new game with quests.'],
 ['Doom major update released','New quests added.']
];
for(const [title,description] of good)test('allow '+title,()=>assert.equal(assessArticle(story(title,description)).eligible,true));
test('instructional URL cannot bypass headline check',()=>assert.equal(excludedContent('Gloss Surveillance in GTA 6','','https://example.com/guides/how-to-complete-gloss-surveillance'),'gameplay_guide'));
test('blocked stories are excluded before photo search',async()=>{
 const seen=[],ok=story('New game trailer revealed','','ok');
 const items=[story(bad[0][0],'','music'),story(bad[7][0],'','guide'),ok];
 for await(const x of photoCandidates(items,{findImage:async item=>{seen.push(item.title);return null;}}))assert.equal(x.article,ok);
 assert.deepEqual(seen,[ok.title]);
});
test('both models and Telegram reject music and guides in source and draft',async()=>{
 const ok=story('Doom gameplay trailer revealed'),safe={headline:'Новый трейлер Doom',body:'Разработчики показали игровой процесс.'};
 for(const [title,description,reason] of [bad[0],bad[7]]){
  const item=story(title,description);
  assert.throws(()=>verifyDraft(safe,item),new RegExp(reason));
  let calls=0;const network=async()=>{calls++;throw Error('must not send');};
  await assert.rejects(publishPost(safe,item,{},network),new RegExp(reason));
  await assert.rejects(sendPublisherPhoto(safe,item,{bytes:new Uint8Array([1]),mime:'image/png'},{},network),new RegExp(reason));
  assert.equal(calls,0);
 }
 for(const [headline,reason] of [['Лучшие игровые саундтреки','music_content'],['Как пройти миссию в Doom','gameplay_guide']]){
  const draft={headline,body:'Подробности представлены в статье.'};
  assert.throws(()=>verifyDraft(draft,ok),new RegExp(reason));
  assert.throws(()=>composePost(draft,ok),new RegExp(reason));
 }
 let calls=0;
 await assert.rejects(writePost(story(bad[0][0]),{AI:{run:async(_model,options)=>{calls++;assert.match(options.messages[0].content,/Запрещены новости о музыке, саундтреках/);return {publish:true,...safe};}}}),EditorialSkip);
 assert.equal(calls,2);
});

test('story choices, endings and character relationships are excluded in every game',()=>{
 for(const title of ['Will Jason and Lucia stay together in GTA 6?','GTA VI: Jason and Lucia relationship explained','GTA 6 relationship between Jason and Lucia','Останутся ли Джейсон и Люсия вместе в GTA 6','Отношения Джейсона и Люсии считаются исключительным элементом сюжета','Elden Ring ending explained','Разбор сюжета Ведьмака','Лучшая концовка игры Doom','Что будет если предать персонажа в игре'])assert.equal(assessArticle(story(title)).reason,'story_analysis',title);
 assert.equal(assessArticle(story('GTA 6 details','The relationship between Jason and Lucia is an exclusive element of the plot.')).reason,'story_analysis');
 const ok=story('New game trailer revealed'),bad={headline:'Останутся ли Джейсон и Люсия вместе',body:'Разбор отношений персонажей.'};
 assert.throws(()=>verifyDraft(bad,ok),/story_analysis/);
 assert.throws(()=>composePost(bad,ok),/story_analysis/);
});
test('GTA VI meaningful events remain eligible; minor details and repetitive coverage do not',()=>{
 for(const title of ['GTA VI release date announced','Grand Theft Auto 6 delayed','GTA 6 new trailer revealed','GTA VI PC version confirmed'])assert.equal(assessArticle(story(title)).eligible,true,title);
 assert.equal(assessArticle(story('GTA 6 fans notice tiny detail')).reason,'minor_gta_news');
 assert.equal(isGtaSix(story('Grand Theft Auto VI release date announced')),true);
 assert.equal(isGtaSix(story('New GTA 5 update')),false);
 const rows=[];for(let j=0;j<200;j++){rows.push({gta:gtaAllowance(rows.slice(-19).reverse())});assert.ok(rows.slice(-20).filter(x=>x.gta).length<=Math.floor(Math.min(20,rows.length)/10));}
 assert.equal(gtaAllowance(null),false);
 assert.equal(gtaAllowance([{gta:true},...Array.from({length:18},()=>({gta:false}))]),false);
});
test('GTA cap reads ledger and fails closed; attempts are recorded before publication',async()=>{
 const {gtaBudget,recordGtaAttempt}=await import('../src/storage.js');
 const rows=Array.from({length:19},(_,j)=>({title:j===0?'GTA VI release date announced':'New game trailer',url:'https://news.invalid/'+j,marked:0}));let writes=0;
 const db={prepare(sql){return {run:async()=>({}),all:async()=>({results:rows}),bind(){return {run:async()=>({meta:{changes:++writes===1?1:0}})};}};}};
 assert.equal(await gtaBudget(db),false);rows[0].title='New game trailer';assert.equal(await gtaBudget(db),true);
 rows[3].marked=1;rows[7].marked=1;assert.equal(await gtaBudget(db),false);
 assert.equal(await recordGtaAttempt(db,story('GTA VI release date announced'),Date.now()),true);
 assert.equal(await recordGtaAttempt(db,story('GTA VI release date announced'),Date.now()),false);
 assert.equal(await gtaBudget({prepare(){throw Error('offline');}}),false);
});

test('personal creator footage and small modding experiments are not news',()=>{
 const cases=[
 ['Modder accesses GTA 6 minigame and explores Freedom City in detail','The modder managed to load the Street Trash 3 map and published two videos.'],
 ['Моддер проник в мини-игру GTA 6 и исследует Фридом-Сити в деталях','Моддер загрузил карту Street Trash 3 и опубликовал два видео.'],
 ['GTA 6 map exploration','A modder managed to load the map from Street Trash 3 and posted two videos.'],
 ['YouTuber uploads new Elden Ring gameplay clip','A personal video of their playthrough.'],
 ['Блогер показал, как прошёл игру','Опубликовал два ролика.'],
 ['Streamer explores hidden area in Doom','Personal gameplay footage.'],
 ['Fan discovers secret room in Resident Evil','A personal discovery.'],
 ['Watch a player explore the GTA VI map','New video.'],
 ['Doom let’s play','Personal gameplay video.']
 ];
 for(const [title,desc] of cases)assert.equal(assessArticle(story(title,desc)).reason,'creator_anecdote',title);
 const good=[
 ['New RPG gameplay trailer revealed','The developer published the official trailer.'],
 ['New standalone indie game announced','A solo developer created a new adventure.'],
 ['Doom free weekend','Players can complete missions for free this weekend.'],
 ['GTA VI official trailer revealed','Rockstar published the official trailer.'],
 ['Doom major update released','Players discover new locations in the expansion.']
 ];
 for(const [title,desc] of good)assert.equal(assessArticle(story(title,desc)).eligible,true,title);
});
test('creator stories cannot be transformed into ordinary news by the models or final sender',async()=>{
 const item=story('Modder explores GTA 6 minigame','The modder posted two videos.'),ok=story('New game trailer revealed');
 const safe={headline:'Новый трейлер игры',body:'Разработчики представили игровой процесс.'};
 const bad={headline:'Моддер исследует скрытую карту',body:'Опубликовал два видео.'};
 assert.throws(()=>verifyDraft(safe,item),/creator_anecdote/);
 assert.throws(()=>verifyDraft(bad,ok),/creator_anecdote/);
 assert.throws(()=>composePost(bad,ok),/creator_anecdote/);
 let calls=0;
 await assert.rejects(publishPost(safe,item,{},async()=>{calls++;throw Error('must not send');}),/creator_anecdote/);
 assert.equal(calls,0);
});
