import test from 'node:test';
import assert from 'node:assert/strict';
import {TOPICS,localizationNews,localizationAllowed,localizationEligible,newsTag,reliability,digestCaption,preferenceBonus} from '../src/channel-features.js';
import {applyChoice,menu,positiveReactions,receiveWebhook,webhookSecret,setupWebhook,MAX_PRIVATE_BATCH,sameChannel,sendPrivateBatch,audienceWeights,processUpdate} from '../src/audience.js';
import {minimumRequirements,requirementsFooter} from '../src/game-details.js';
import {composePost} from '../src/telegram.js';
const a={title:'Doom release date announced',description:'The developer confirmed the date.',source:'Gematsu',url:'https://www.gematsu.com/story'};
test('navigation and status are last, no source links',()=>{
 const text=composePost({headline:'Новая игра Doom',body:'Объявлена дата выхода игры.'},a);
 assert.match(text,/#Релизы$/u);assert.doesNotMatch(text,/Официально подтверждено|Пока не подтверждено|Информация опровергнута/);assert.ok(!text.includes(a.url));
 assert.equal(reliability({...a,title:'Doom reportedly delayed'}),'⚠️ Пока не подтверждено');
 assert.equal(reliability({...a,title:'Doom rumor debunked'}),'❌ Информация опровергнута');
 assert.equal(reliability({...a,description:'A news report.'}),'⚠️ Пока не подтверждено');
});
test('minimum system requirements are four separate fields, incomplete values omitted',()=>{
 const r=minimumRequirements('<strong>Minimum:</strong><ul><li><strong>Processor:</strong> Intel Core i5-8400</li><li><strong>Graphics:</strong> GTX 1060</li><li><strong>Memory:</strong> 16 GB RAM</li><li><strong>Storage:</strong> 80 GB available space</li></ul>');
 assert.deepEqual(r,{cpu:'Intel Core i5-8400',gpu:'GTX 1060',ram:'16 ГБ',disk:'80 ГБ свободного места'});
 assert.match(requirementsFooter(r),/Процессор: Intel Core i5-8400\nВидеокарта: GTX 1060\nОперативная память: 16 ГБ\nМесто на диске: 80 ГБ/);
 assert.equal(minimumRequirements('Memory: 16 GB'),null);
});
test('localization cap and distinction from incidental language support',()=>{
 assert.equal(localizationNews({...a,title:'Doom adds Russian voice acting'}),true);
 assert.equal(localizationNews({...a,title:'Doom Russian voice acting fan-made mod released'}),false);
 assert.equal(localizationNews({...a,title:'Doom launches on PC',description:'Russian language support.'}),false);
 assert.equal(localizationAllowed([]),false);
 assert.equal(localizationAllowed(Array.from({length:19},()=>({localization:0}))),true);
 assert.equal(localizationAllowed([{localization:1},...Array.from({length:18},()=>({localization:0}))]),false);
});
test('audience never dominates and no votes means no bonus',()=>{
 assert.equal(preferenceBonus({},[]).free,0);
 const stats={free:{votes:50,totalVotes:100,posts:10,average:3,baseline:1}};
 assert.equal(preferenceBonus(stats,[]).free,2);
 assert.equal(preferenceBonus(stats,['free','free']).free,0);
 assert.equal(preferenceBonus({free:{votes:2,totalVotes:2}},[]).free,0);
});
test('private menu supports multiple choices, idempotent changes and opt-out',()=>{
 let mask=applyChoice(0,'⬜ '+TOPICS[0].label);
 mask=applyChoice(mask,'⬜ '+TOPICS[3].label);
 assert.equal(mask,9);assert.equal(applyChoice(mask,'⬜ '+TOPICS[3].label),9);
 assert.equal(menu(mask).keyboard[0][0].text,'✅ '+TOPICS[0].label);
 assert.equal(applyChoice(mask,'✅ '+TOPICS[0].label),8);
 assert.equal(applyChoice(mask,'/stop'),0);assert.equal(MAX_PRIVATE_BATCH,8);
});
test('reaction snapshots count only positive aggregate emoji; channel identity is checked',()=>{
 assert.equal(positiveReactions([{type:{type:'emoji',emoji:'👍'},total_count:3},{type:{type:'emoji',emoji:'👎'},total_count:9},{type:{type:'paid'},total_count:999}]),3);
 assert.equal(sameChannel({username:'Games'},'@games'),true);assert.equal(sameChannel({id:-100123},'-100123'),true);assert.equal(sameChannel({username:'other'},'@games'),false);
});
test('webhook rejects forged events and setup never exposes bot secret',async()=>{
 const env={TELEGRAM_BOT_TOKEN:'fake-token',DB:{}};
 const r=await receiveWebhook(new Request('https://worker.test/telegram-webhook',{method:'POST',body:'{}'}),env,async()=>assert.fail('unauthorized'));
 assert.equal(r.status,403);
 assert.equal(await setupWebhook(env,'https://worker.test',async(url,o)=>{const p=JSON.parse(o.body);assert.equal(p.url,'https://worker.test/telegram-webhook');assert.equal(p.secret_token,await webhookSecret('fake-token'));assert.ok(p.allowed_updates.includes('message_reaction_count'));return Response.json({ok:true,result:true});}),true);
});
test('daily recap uses at most five unique published headlines, never makes up news',()=>{
 const rows=Array.from({length:8},(_,i)=>({headline:'Новость '+i,priority:i,created_at:'2026-11-30T10:00:00Z'}));
 const text=digestCaption(rows);assert.equal(text.match(/•/g).length,5);assert.match(text,/Новость 7/);assert.match(text,/#ИтогиДня$/);assert.equal(digestCaption(rows.slice(0,2)),'');
});

test('denied confirmation is not marked official and a non-denial is not a refutation',()=>{
 assert.equal(reliability({...a,title:'Doom rumor not debunked'}),'⚠️ Пока не подтверждено');
 assert.equal(reliability({...a,title:'Doom launch not officially confirmed',source:'PlayStation Blog'}),'⚠️ Пока не подтверждено');
});
test('long minimum requirements never remove rating or navigation',()=>{
 const req={cpu:'Intel '.repeat(17).trim(),gpu:'NVIDIA '.repeat(15).trim(),ram:'16 ГБ '+ 'RAM '.repeat(24).trim(),disk:'80 ГБ '+ 'SSD '.repeat(24).trim()};
 const text=composePost({headline:'Новая игра Doom',body:'Разработчики представили игру. '.repeat(14),gameFacts:{hit:true,releaseDate:'2026-12-15',rating:90,total:1000,russian:'есть, включая озвучку',requirements:req}},a);
 assert.ok(text.length<=1024);assert.match(text,/Рейтинг Steam: 90%/);assert.match(text,/#Релизы$/);
});
test('idle subscription rows rotate and opted-out or duplicate deliveries are skipped',async()=>{
 const queries=[],sent=[],stamp=Date.parse('2026-11-30T10:12:00Z');
 const db={prepare(sql){queries.push(sql);return {run:async()=>({meta:{changes:1}}),bind(...args){return {all:async()=>({results:[{chat_id:'1',message_id:null},{chat_id:'2',message_id:10},{chat_id:'3',message_id:11},{chat_id:'4',message_id:12}]}),first:async()=>args[1]==='3'?null:{mask:1},run:async()=>({meta:{changes:sql.startsWith('INSERT OR IGNORE INTO audience_deliveries')&&args[0]==='4'?0:1}})};}};}};
 const count=await sendPrivateBatch({DB:db,PUBLISH_ENABLED:'true',TELEGRAM_BOT_TOKEN:'fake',TELEGRAM_CHAT_ID:'@test'},stamp,async(url,opt)=>{sent.push(JSON.parse(opt.body));return Response.json({ok:true,result:{message_id:90}});});
 assert.equal(count,1);assert.equal(sent[0].chat_id,2);assert.ok(queries.some(x=>x.includes('chat_id IN (')));
});

test('unofficial localization cannot sneak past the five percent dedicated news limit',()=>{
 const history=Array.from({length:19},()=>({localization:0}));
 const official={...a,title:'Doom update brings Russian language support'};
 assert.equal(localizationEligible(official,history),true);
 assert.equal(localizationEligible(official,history.slice(1)),false);
 assert.equal(localizationEligible({...a,title:'Doom Russian voice acting fan-made mod released'},history),false);
 assert.equal(localizationEligible({...a,title:'В Doom добавили русскую озвучку'},history),true);
 assert.equal(localizationEligible({...a,title:'Doom will add Russian voice acting'},history),false);
});
test('audience balances mature polls and ignores missing reaction data',async()=>{
 const db={prepare(sql){return {run:async()=>({}),bind(){return {all:async()=>({results:sql.includes('audience_polls')?[{votes_json:'[1,0,0,0,0]'},{votes_json:'[15,5,0,0,0]'}]:[{topic:'sale',posts:20,observed:1,average:100},{topic:'free',posts:6,observed:6,average:2}]})};}};}};
 const weights=await audienceWeights(db,[],Date.parse('2026-11-30T10:00:00Z'));
 assert.equal(weights.free,1);assert.equal(weights.sale,0);
 assert.equal((await audienceWeights(db,[{topic:'free'},{topic:'free'}],Date.parse('2026-11-30T10:00:00Z'))).free,0);
});
test('reaction and poll updates are restricted to existing channel records and newer snapshots',async()=>{
 const writes=[];const db={prepare(sql){return {run:async()=>({}),bind(...args){return {run:async()=>{writes.push({sql,args});return {};}};}};}};
 const env={DB:db,TELEGRAM_CHAT_ID:'@games'};
 await processUpdate({update_id:4,message_reaction_count:{chat:{username:'other'},message_id:7,date:8,reactions:[]}},env);assert.equal(writes.length,0);
 await processUpdate({update_id:5,message_reaction_count:{chat:{username:'games'},message_id:7,date:8,reactions:[{type:{type:'emoji',emoji:'👍'},total_count:3}]}},env);
 assert.match(writes[0].sql,/WHERE message_id=\? AND/);assert.deepEqual(writes[0].args,[3,8,5,7,8,8,5]);
 await processUpdate({update_id:6,poll:{id:'p1',question:'Какие новости вам интереснее всего?',options:TOPICS.map((x,i)=>({text:x.label,voter_count:i}))}},env);
 assert.match(writes[1].sql,/WHERE poll_id=\? AND update_id<\?/);
});

test('public captions omit all trust labels, including rumor and refutation cases',()=>{
 for(const title of ['Doom release date announced','Doom reportedly delayed','Doom rumor debunked']){
  const text=composePost({headline:'Новость Doom',body:'Появились новые сведения об игре.'},{...a,title});
  assert.doesNotMatch(text,/Официально подтверждено|Пока не подтверждено|Информация опровергнута/);
  assert.match(text,/#[\p{L}]+$/u);
 }
});
