import test from 'node:test';
import assert from 'node:assert/strict';
import {assessArticle} from '../src/editorial.js';
import {verifyDraft,EditorialSkip,writePost} from '../src/ai.js';
import {photoCandidates} from '../src/photo-selection.js';
import {publishPost,sendPublisherPhoto} from '../src/telegram.js';
const a=(title,description='')=>({title,description,source:'PC Gamer',url:'https://www.pcgamer.com/story',publishedAt:Date.now()});
const rejected=[
 ['40% off Shokz OpenRun Pro 2 Sport Headphones Gift Edition','Amazon deal'],
 ['This memory foam seat cushion is the best gaming upgrade','Only $15'],
 ['Hisense UR8 RGB Mini-LED TV for $899.99 this Black Friday','Best Buy deal'],
 ['Black Friday deal: SteelSeries Arctis Nova Pro PS5 headset','A gaming headset'],
 ['Razer gaming mouse now available','New gaming accessory'],
 ['New mechanical keyboard announced by NVIDIA','GeForce compatible'],
 ['AMD unveils new desktop CPU','Gaming performance'],
 ['New gaming monitor with NVIDIA G-Sync','RTX support'],
 ['Best gaming chairs on sale','Cyber Monday'],
 ['New SSD for gaming PCs','New storage'],
 ['The best Black Friday bargain','These headphones are on sale.'],
 ['Скидка на спортивные наушники Shokz','Цена снижена'],
 ['Подушка для игрового кресла','Удобство во время игры'],
 ['Скидка на монитор Hisense','Распродажа'],
 ['Гарнитура SteelSeries для PS5','Наушники для игр']
];
for(const [title,description] of rejected)test('reject: '+title,()=>assert.equal(assessArticle(a(title,description)).reason,'non_gpu_product'));
const allowed=[
 ['Doom gameplay trailer revealed',''],
 ['Doom is 75% off on Steam','A paid game on sale'],
 ['Doom free to keep on Steam','Claim the paid game for free.'],
 ['NVIDIA unveils GeForce RTX 5090 graphics card','New GPU'],
 ['AMD cuts Radeon RX 9070 price','Graphics card deal'],
 ['NVIDIA appoints new CEO','Company announcement'],
 ['Doom adds keyboard and mouse support','New controls'],
 ['New game trailer released','The studio mentions headphones in an aside.'],
 ['Вышел трейлер новой игры',''],
 ['Скидка на видеокарту GeForce RTX 5090','Цена снижена']
];
for(const [title,description] of allowed)test('allow: '+title,()=>assert.equal(assessArticle(a(title,description)).eligible,true));
test('gadgets are skipped before image lookup',async()=>{
 const game=a('Doom gameplay trailer revealed');const gadget={...a(rejected[0][0]),url:game.url+'-gadget'};
 const seen=[];for await(const x of photoCandidates([gadget,game],{findImage:async item=>{seen.push(item.title);return null;}}))assert.equal(x.article.title,game.title);
 assert.deepEqual(seen,[game.title]);
});
const gadget=a('SteelSeries gaming headset sale','Headphones for gamers.');
const badDraft={headline:'Скидка на гарнитуру SteelSeries',body:'Игровые наушники доступны по сниженной цене.'};
test('AI validation rejects off-topic source or generated text',()=>{
 const good={headline:'Новый игровой трейлер',body:'Представлен игровой процесс.'};
 assert.throws(()=>verifyDraft(good,gadget),EditorialSkip);
 assert.throws(()=>verifyDraft(badDraft,a('Doom gameplay trailer')),EditorialSkip);
});
test('both models receive the topic policy and cannot approve gadget drafts',async()=>{
 let calls=0;
 await assert.rejects(writePost(gadget,{AI:{run:async(_model,options)=>{calls++;assert.match(options.messages[0].content,/Из техники разрешены только видеокарты/);return {publish:true,...badDraft};}}}),EditorialSkip);
 assert.equal(calls,2);
});
test('final Telegram gate prevents original and fallback image publication',async()=>{
 let calls=0;const network=async()=>{calls++;throw Error('must not send');};
 await assert.rejects(publishPost(badDraft,gadget,{},network),/non_gpu_product/);
 await assert.rejects(sendPublisherPhoto(badDraft,gadget,{bytes:new Uint8Array([1]),mime:'image/png'},{},network),/non_gpu_product/);
 assert.equal(calls,0);
});
