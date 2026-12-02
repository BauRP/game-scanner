import test from 'node:test';
import assert from 'node:assert/strict';
import {assessArticle,gameUpdateKind,isLimitedGameUpdate,updateAllowance,newsPriority,newGameNews} from '../src/editorial.js';
import {gameUpdateBudget,recordGameUpdateAttempt} from '../src/storage.js';
import {rankNews} from '../src/news.js';
import {photoCandidates} from '../src/photo-selection.js';
const now=Date.parse('2026-12-02T12:00:00Z');
const a=(title,description='',age=0)=>({title,description,source:'PC Gamer',url:'https://www.pcgamer.com/'+encodeURIComponent(title),publishedAt:now-age*3600000});
const limited=[
 ['Cyberpunk 2077 major update released','New content and features.','major'],
 ['Doom patch notes revealed','Minor fixes.','routine'],
 ['Fortnite season 12 launches today','New skins.','routine'],
 ['New DLC for Elden Ring announced','The expansion adds items.','routine'],
 ['Game Nova version 1.2.3 released','Small changes.','routine'],
 ['Starfield gets a new map','New content.','routine'],
 ['Вышло обновление игры Doom','Исправлены ошибки.','routine'],
 ['Игра получила крупное сюжетное дополнение','Новая кампания.','major'],
 ['New adventure launches update 2.0','Content update.','routine'],
 ['A big change arrives today','The game gets a new update.','routine']
];
for(const [title,desc,kind] of limited)test('limited update: '+title,()=>{assert.equal(gameUpdateKind(a(title,desc)),kind);assert.equal(isLimitedGameUpdate(a(title,desc)),true);});
const ordinary=[
 ['New horror game announced','The game is coming to Steam.'],
 ['Doom sequel release date revealed','Includes improvements over the previous game.'],
 ['New RPG launches on Steam','The developer also updated another game.'],
 ['New game release date update','The launch is delayed.'],
 ['New game & expansion unveiled','A detailed reveal.'],
 ['New game trailer revealed','Gameplay trailer.'],
 ['NVIDIA GeForce Game Ready driver update released','Official graphics driver.'],
 ['PS5 major system update released','System software update.'],
 ['Minecraft movie based on the Minecraft video game announced','Film adaptation.'],
 ['Doom free weekend with a major update','Play for free this weekend.']
];
for(const [title,desc] of ordinary)test('not limited: '+title,()=>assert.equal(isLimitedGameUpdate(a(title,desc)),false));
test('confirmed critical fixes and outages are not routine updates',()=>{
 for(const title of ['Doom emergency patch fixes save file loss','Critical security patch released for Doom','Doom major outage reported']){const item=a(title);assert.equal(gameUpdateKind(item),'urgent');assert.equal(newsPriority(item),2);}
});
test('minor updates cannot outrank new games on age, popularity or image availability',async()=>{
 const update=a('Cyberpunk 2077 patch 2.1 released','Small changes.',0);update.image='https://example.com/p.png';
 const major=a('Cyberpunk 2077 major update released','New content.');
 const game=a('New horror game announced','New game coming to Steam.',60);
 const bonus=a('Doom free to keep on Steam','Claim the paid game for free.',70);
 assert.equal(newGameNews(game),true);
 assert.deepEqual(rankNews([update,major,game,bonus]),[bonus,game,major,update]);
 const seen=[];for await(const choice of photoCandidates([update,major,game,bonus],{useImages:false}))seen.push(choice.article);
 assert.deepEqual(seen,[bonus,game,major,update]);
});
test('rolling 25 percent quota and no consecutive limited updates',()=>{
 const ordinary=()=>({update:false}),update=()=>({update:true});
 assert.equal(updateAllowance(null),false);
 assert.equal(updateAllowance([ordinary(),ordinary()]),false);
 assert.equal(updateAllowance([ordinary(),ordinary(),ordinary()]),true);
 assert.equal(updateAllowance([update(),...Array.from({length:18},ordinary)]),false);
 const filled=Array.from({length:19},ordinary);for(const j of [2,5,8,11,14])filled[j]=update();
 assert.equal(updateAllowance(filled),false);
 const stream=[];for(let j=0;j<200;j++){stream.push({update:updateAllowance(stream.slice(-19).reverse())});assert.ok(stream.slice(-20).filter(x=>x.update).length<=Math.floor(Math.min(20,stream.length)/4));if(j)assert.ok(!stream[j].update||!stream[j-1].update);}
});
test('quota reads actual posts, counts historical updates and ambiguous attempts, fails closed',async()=>{
 let rows=Array.from({length:19},(_,j)=>({title:j===0?'Doom patch notes revealed':'New game trailer revealed',url:'https://news.invalid/'+j,marked:0})),writes=0;
 const db={prepare(sql){if(sql.startsWith('SELECT'))assert.match(sql,/p\.status='sent' OR u\.url IS NOT NULL/);return {run:async()=>({}),all:async()=>({results:rows}),bind(){return {run:async()=>({meta:{changes:++writes===1?1:0}})};}};}};
 assert.equal(await gameUpdateBudget(db),false);
 rows[0].title='New game trailer revealed';assert.equal(await gameUpdateBudget(db),true);
 rows[0].marked=1;assert.equal(await gameUpdateBudget(db),false);
 assert.equal(await recordGameUpdateAttempt(db,a('Doom patch notes revealed'),now),true);
 assert.equal(await recordGameUpdateAttempt(db,a('Doom patch notes revealed'),now),false);
 assert.equal(await gameUpdateBudget({prepare(){throw Error('offline');}}),false);
});
