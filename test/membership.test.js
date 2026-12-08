import test from 'node:test';
import assert from 'node:assert/strict';
import {membershipEvent,recordMembershipEvent,membershipReport} from '../src/membership.js';
import {processUpdate,receiveWebhook,webhookSecret,setupWebhook} from '../src/audience.js';
import worker from '../src/index.js';
const user={id:123,is_bot:false,first_name:'Test',last_name:'Member',username:'secret_name'};
const event=(from='member',to='left',actor=user)=>({update_id:42,chat_member:{chat:{type:'channel',username:'gamescannews',id:-100123},date:Math.floor(Date.now()/1000),from:actor,old_chat_member:{status:from,user},new_chat_member:{status:to,user}}});
test('membership records subject display name only, not actor or profile',()=>{
 const u=event();assert.deepEqual(membershipEvent(u,'@gamescannews'),{update_id:42,event_at:u.chat_member.date,display_name:'Test Member',action:'left'});
 assert.equal(membershipEvent(event('left','member'),'@gamescannews').action,'joined');
 assert.equal(membershipEvent(event('member','kicked',{id:999}),'@gamescannews').action,'removed');
 assert.equal(membershipEvent(event('member','left',{id:999}),'@gamescannews').action,'removed');
 assert.equal(membershipEvent(event('member','administrator'),'@gamescannews'),null);
 assert.equal(membershipEvent(u,'@other'),null);
 assert.equal(membershipEvent({...u,chat_member:{...u.chat_member,chat:{type:'group',id:-100123}}},'-100123'),null);
 const bot=event();bot.chat_member.new_chat_member={status:'left',user:{...user,is_bot:true}};assert.equal(membershipEvent(bot,'@gamescannews'),null);
});
test('signed webhook stores only one event and never exposes names publicly',async()=>{
 const writes=new Map();const db={prepare(sql){return {run:async()=>({}),bind(...v){return {run:async()=>{assert.match(sql,/INSERT OR IGNORE/);writes.set(v[0]+':'+v[1],v);return {};}};}};}};
 const env={DB:db,ADMIN_KEY:'test-key',TELEGRAM_BOT_TOKEN:'test-token',TELEGRAM_CHAT_ID:'@gamescannews'};
 const u=event(),secret=await webhookSecret(env.TELEGRAM_BOT_TOKEN);
 const req=()=>new Request('https://worker.test/telegram-webhook',{method:'POST',headers:{'X-Telegram-Bot-Api-Secret-Token':secret},body:JSON.stringify(u)});
 await receiveWebhook(req(),env);await receiveWebhook(req(),env);assert.equal(writes.size,1);
 assert.deepEqual([...writes.values()][0],[42,u.chat_member.date,'Test Member','left']);
 await processUpdate(event(),{...env,ADMIN_KEY:''});assert.equal(writes.size,1);
 const forbidden=await worker.fetch(new Request('https://worker.test/membership-journal',{method:'POST'}),env);assert.equal(forbidden.status,401);
 const page=await worker.fetch(new Request('https://worker.test/membership-journal'),env);assert.equal(page.status,200);assert.doesNotMatch(await page.text(),/Test Member|test-key|secret_name/);
});
test('membership report returns live count and bounded names only',async()=>{
 const db={prepare(){return {run:async()=>({}),all:async()=>({results:[{display_name:'Test Member',action:'left',event_at:1700000000}]})};}};
 const env={DB:db,ADMIN_KEY:'test-key',TELEGRAM_BOT_TOKEN:'test-token',TELEGRAM_CHAT_ID:'@gamescannews'};
 const data=await membershipReport(env,async(url,options)=>{assert.match(url,/getChatMemberCount$/);assert.equal(JSON.parse(options.body).chat_id,'@gamescannews');return Response.json({ok:true,result:17});});
 assert.equal(data.subscriber_count,17);assert.deepEqual(data.events,[{name:'Test Member',event:'left',time:'2023-11-14T22:13:20.000Z'}]);
 assert.equal((await membershipReport(env,async()=>{throw Error('offline');})).subscriber_count,null);
});
test('webhook setup preserves all previous events and enables membership only with admin key',async()=>{
 const env={DB:{},ADMIN_KEY:'test-key',TELEGRAM_BOT_TOKEN:'test-token'};
 for(const key of ['test-key',''])assert.equal(await setupWebhook({...env,ADMIN_KEY:key},'https://worker.test',async(url,options)=>{const p=JSON.parse(options.body);assert.deepEqual(p.allowed_updates,['message','message_reaction_count','poll',...(key?['chat_member']:[])]);assert.equal(p.drop_pending_updates,false);return Response.json({ok:true,result:true});}),true);
});
