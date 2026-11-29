import test from 'node:test';
import assert from 'node:assert/strict';
import {assessArticle,playerBonusPriority} from '../src/editorial.js';
import {rankNews} from '../src/news.js';
import {photoCandidates} from '../src/photo-selection.js';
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
 assert.deepEqual(seen,[trial.title,ordinary.title]);
});
test('bonus with original image is preferred over another bonus with cover',async()=>{
 const list=[];for await(const item of photoCandidates([trial,giveaway,ordinary],{findImage:async a=>a===giveaway?{url:'https://www.gematsu.com/pic.png'}:null}))list.push(item);
 assert.equal(list[0].article,giveaway);assert.equal(list[1].article,trial);assert.equal(list[2].article,ordinary);
});
test('already published bonus does not block ordinary news',async()=>{
 const list=[];for await(const item of photoCandidates([trial,ordinary],{wasAttempted:async url=>url===trial.url,useImages:false}))list.push(item);
 assert.equal(list.length,1);assert.equal(list[0].article,ordinary);
});
test('ordinary news remains available when bonus candidate is rejected or absent',async()=>{
 const list=[];for await(const item of photoCandidates([cases[12][1],ordinary],{useImages:false}))list.push(item);
 assert.equal(list.length,1);assert.equal(list[0].article,ordinary);
});
