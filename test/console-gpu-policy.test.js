import test from 'node:test';
import assert from 'node:assert/strict';
import {assessArticle,consoleTopic,consoleAllowance,gpuTopic,CATEGORIES} from '../src/editorial.js';
import {consoleBudget,recordConsoleAttempt} from '../src/storage.js';
import {verifyDraft,EditorialSkip} from '../src/ai.js';
import {composePost,publishPost} from '../src/telegram.js';
import {photoCandidates} from '../src/photo-selection.js';
import {newsTag} from '../src/channel-features.js';
const a=(title,description='',source='PC Gamer',n=1)=>({title,description,source,url:'https://www.pcgamer.com/story-'+n,publishedAt:Date.now()});
const blocked=[
 ['ZenSMU is a new GUI application for AMD Ryzen overclocking on Linux','The tool controls Curve Optimizer, PBO and iGPU.'],
 ['ZenSMU brings a new graphical interface to Linux','A utility for AMD Ryzen processors.'],
 ['New AMD utility released','A tool for CPU tuning and overclocking.'],
 ['NVIDIA unveils new GPU overclocking utility','The application tunes graphics cards.'],
 ['AMD Ryzen Master gets a new version','CPU tuning software.'],
 ['ZenSMU – новое графическое приложение для разгона AMD Ryzen на Linux','Утилита для разгона процессоров.'],
 ['Вышла новая программа для разгона видеокарт','Утилита для настройки GPU.'],
 ['A player reports their PS5 broke','A single console owner reports a problem.'],
 ['My Xbox Series X broke after two years','How to repair it.'],
 ['PS5 repair guide published','How to fix a console.'],
 ['PlayStation 5 headset announced','Gaming headset.'],
 ['Sony announces new camera','A camera for creators.'],
 ['Microsoft announces new Office software','Office features.'],
 ['Xbox reportedly announces next-gen console','Unconfirmed rumor.'],
 ['Disney Hexed movie earns millions at box office','Original Disney film.']
];
for(const [title,description] of blocked)test('reject: '+title,()=>assert.equal(assessArticle(a(title,description)).eligible,false));
const accepted=[
 ['Sony reveals new PlayStation 5 Pro console','Official new hardware.','playstation'],
 ['Xbox announces next-generation console','Official announcement.','xbox'],
 ['PlayStation 4 game launches today','A new game available on PS4.','playstation'],
 ['Xbox Series X exclusive game releases today','New exclusive game.','xbox'],
 ['PS5 major system update released','System software update.','playstation'],
 ['Xbox announces major layoffs at game studios','Microsoft Gaming changes.','xbox'],
 ['Sony Interactive Entertainment appoints new CEO','Gaming division announcement.','playstation'],
 ['PS5 and Xbox Series X new game announced','The console release is official.','both']
];
for(const [title,description,platform] of accepted)test('allow console: '+title,()=>{const item=a(title,description);assert.equal(assessArticle(item).eligible,true);assert.equal(consoleTopic(item).kind,'console');assert.equal(consoleTopic(item).platform,platform);});
test('PC multiplatform and PC Game Pass news are not charged to console quota',()=>{
 for(const item of [a('Doom launches on PS5 and Xbox','Also available on Steam.'),a('Xbox Game Pass adds new games','PC Game Pass includes the game.'),a('Doom launches on Steam','The game is also coming to PS5.')])assert.equal(consoleTopic(item).kind,'none');
});
test('actual GPU releases, important manufacturers and game drivers stay eligible',()=>{
 for(const title of ['AMD launches Radeon RX 9070 graphics card','NVIDIA announces GeForce RTX 5090','NVIDIA appoints new CEO','GeForce Game Ready driver released']){assert.equal(assessArticle(a(title)).eligible,true);assert.equal(gpuTopic(title),true);}
 assert.equal(gpuTopic('New game trailer released','AMD sponsors this game.'),false);
 assert.notEqual(assessArticle(a('New game trailer released','AMD sponsors this game.')).category,CATEGORIES[6]);
});
test('quota 10% target, 15% cap and spacing, with no forced quota',()=>{
 const pc=()=>({console:false}),co=()=>({console:true});
 assert.equal(consoleAllowance(Array.from({length:5},pc)).allowed,false);
 assert.equal(consoleAllowance(Array.from({length:6},pc)).allowed,true);
 assert.equal(consoleAllowance([co(),...Array.from({length:18},pc)]).allowed,false);
 const history=Array.from({length:19},pc);history[5]=co();history[10]=co();
 assert.deepEqual(consoleAllowance(history),{allowed:true,preferred:false});
 history[15]=co();assert.equal(consoleAllowance(history).allowed,false);
 assert.equal(consoleAllowance(null).allowed,false);
 // A long stream cannot exceed three console entries in any 20 news.
 const stream=[];
 for(let j=0;j<200;j++){stream.push({console:consoleAllowance(stream.slice(-19).reverse()).allowed});assert.ok(stream.slice(-20).filter(x=>x.console).length<=Math.floor(Math.min(stream.length,20)*0.15));}
});
test('quota uses durable source ledger, rejects failures, reserves once before delivery',async()=>{
 let writes=0;const db={prepare(sql){return {run:async()=>({}),all:async()=>({results:Array.from({length:19},(_,j)=>({title:'New game trailer',marked:[5,10,15].includes(j)?1:0}))}),bind(){return {run:async()=>({meta:{changes:++writes===1?1:0}})};}};}};
 assert.equal((await consoleBudget(db)).allowed,false);
 assert.equal(await recordConsoleAttempt(db,a('PS5 system update released'),Date.now()),true);
 assert.equal(await recordConsoleAttempt(db,a('PS5 system update released'),Date.now()),false);
 assert.equal((await consoleBudget({prepare(){throw Error('database down');}})).allowed,false);
});
test('technology and personal console stories rejected before photo lookup',async()=>{
 const bad=a(...blocked[0]),other=a('PS5 repair guide published','', 'PC Gamer',2),good=a('Doom gameplay trailer revealed','','PC Gamer',3),seen=[];
 for await(const x of photoCandidates([bad,other,good],{findImage:async item=>{seen.push(item.title);return null;}}))assert.equal(x.article.title,good.title);
 assert.deepEqual(seen,[good.title]);
});
test('AI and Telegram reject screenshot regression and generated utility independently',async()=>{
 const bad=a(...blocked[0]),good=a('Doom gameplay trailer revealed');
 const draft={headline:'ZenSMU — новое приложение для разгона AMD Ryzen',body:'Утилита для настройки процессоров AMD.'};
 const safe={headline:'Новый трейлер Doom',body:'Представлен игровой процесс.'};
 assert.throws(()=>verifyDraft(safe,bad),/non_game_technology/);
 assert.throws(()=>verifyDraft(draft,good),/non_game_technology|non_gpu_product/);
 let calls=0;await assert.rejects(publishPost(draft,bad,{},async()=>{calls++;throw Error('no send');}),/non_game_technology|non_gpu_product/);assert.equal(calls,0);
});
test('console navigation keeps public status labels removed',()=>{
 const article=a('PS5 major system update released','System software update.');
 assert.equal(newsTag(article),'#PlayStation');
 const text=composePost({headline:'Вышло крупное обновление PS5',body:'Обновление системы доступно игрокам.'},article);
 assert.match(text,/#PlayStation$/);assert.doesNotMatch(text,/Официально подтверждено|Пока не подтверждено|Информация опровергнута/);
});

test('Xbox Free Play Days retains bonus priority and counts towards console quota',async()=>{
 const item=a('Xbox Free Play Days begin','Play for free this weekend.');
 const {playerBonusPriority}=await import('../src/editorial.js');
 assert.equal(assessArticle(item).eligible,true);
 assert.equal(consoleTopic(item).kind,'console');
 assert.equal(playerBonusPriority(item),1);
 const choices=[];
 for await(const x of photoCandidates([a('Doom gameplay trailer revealed','','PC Gamer',2),item],{useImages:false}))choices.push(x);
 assert.equal(choices[0].article,item);assert.equal(choices[0].image,null);
 const text=composePost({headline:'Бесплатные выходные Xbox',body:'Игроки могут бесплатно поиграть в эти выходные.'},item);
 assert.match(text,/#Xbox$/);
});
test('important gaming divisions qualify even without a console name in headline',()=>{
 const item=a('Sony announces acquisition of a game studio','The deal expands its gaming division.');
 assert.equal(consoleTopic(item).kind,'console');assert.equal(consoleTopic(item).platform,'playstation');
 const other=a('Microsoft acquires a game developer','The gaming division expands.');
 assert.equal(consoleTopic(other).kind,'console');assert.equal(consoleTopic(other).platform,'xbox');
});
test('minor consumer console deals and anecdotes do not qualify as news',()=>{
 for(const title of ['Best PS5 deals announced for Black Friday','Xbox fan discovers new trick','PS5 buying guide released'])assert.equal(assessArticle(a(title)).eligible,false,title);
});
