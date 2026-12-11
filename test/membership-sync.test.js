import test from 'node:test';
import assert from 'node:assert/strict';
import {departureSummary,MEMBERSHIP_ORIGIN} from '../src/membership-sync.js';
import {ensureMembershipTracking,webhookSecret} from '../src/audience.js';
import {shortDisplayName} from '../src/membership.js';
import worker from '../src/index.js';
const now=Date.parse('2026-12-11T00:00:00Z');
const db={prepare(sql){return {run:async()=>({}),first:async()=>{assert.match(sql,/WHERE action='left'/);return {display_name:'Андрей Фамилия',event_at:1700000000};}};}};
const env={DB:db,ADMIN_KEY:'admin-test',TELEGRAM_BOT_TOKEN:'telegram-test',TELEGRAM_CHAT_ID:'@gamescannews'};
function telegram(info={url:MEMBERSHIP_ORIGIN+'/telegram-webhook',allowed_updates:['message','chat_member']}){
 const calls=[];
 return {calls,fetch:async(url,opt)=>{
  calls.push({url,opt});
  assert.match(url,/^https:\/\/api\.telegram\.org\/bottelegram-test\//);
  if(url.endsWith('/getWebhookInfo'))return Response.json({ok:true,result:info});
  if(url.endsWith('/getChatMemberCount'))return Response.json({ok:true,result:16});
  if(url.endsWith('/setWebhook'))return Response.json({ok:true,result:true});
  assert.fail('must never send a message');
 }};
}
test('minimal departure summary never returns surname, profile, credentials, or other members',async()=>{
 const f=telegram(),d=await departureSummary(env,f.fetch,now);
 assert.deepEqual(d,{service:'game-scanner',as_of:new Date(now).toISOString(),tracking:'enabled',last_departure:'Андрей',departure_day:'2023-11-15',subscriber_count:16});
 assert.doesNotMatch(JSON.stringify(d),/Фамилия|username|user_id|telegram-test|admin-test|gamescannews/);
 assert.equal(f.calls.length,2);
 for(const value of ['@name','https://example.org','12345','🙂',''])assert.equal(shortDisplayName(value),null);
 assert.equal(shortDisplayName('Семён Иванов'),'Семён');
});
test('empty journal and missing configuration never fabricate departures',async()=>{
 const f=telegram({url:'',allowed_updates:[]});
 const empty={prepare(){return {run:async()=>({}),first:async()=>null};}};
 const d=await departureSummary({...env,DB:empty},f.fetch,now);
 assert.equal(d.tracking,'not_enabled');assert.equal(d.last_departure,null);
 assert.equal((await departureSummary({},async()=>assert.fail('network'),now)).tracking,'not_configured');
 const unavailable=await departureSummary({...env,DB:{prepare(){throw Error('offline');}}},f.fetch,now);
 assert.equal(unavailable.tracking,'storage_unavailable');assert.equal(unavailable.last_departure,null);
 const res=await worker.fetch(new Request('https://worker.test/chatgpt-departure',{method:'POST'}),{});
 assert.equal(res.status,405);
 const get=await worker.fetch(new Request('https://worker.test/chatgpt-departure'),{});
 assert.equal(get.headers.get('X-Robots-Tag'),'noindex, nofollow, noarchive');
 assert.equal((await get.json()).tracking,'not_configured');
});
test('automatic setup enables only the existing bot webhook, preserves existing update types',async()=>{
 const f=telegram({url:MEMBERSHIP_ORIGIN+'/telegram-webhook',allowed_updates:['message','poll_answer']});
 assert.equal(await ensureMembershipTracking(env,f.fetch),'enabled');
 const payload=JSON.parse(f.calls[1].opt.body);
 assert.equal(payload.url,MEMBERSHIP_ORIGIN+'/telegram-webhook');assert.equal(payload.secret_token,await webhookSecret(env.TELEGRAM_BOT_TOKEN));
 assert.equal(payload.drop_pending_updates,false);assert.ok(payload.allowed_updates.includes('chat_member'));assert.ok(payload.allowed_updates.includes('poll_answer'));
 const active=telegram();assert.equal(await ensureMembershipTracking(env,active.fetch),'enabled');assert.equal(active.calls.length,1);
 const other=telegram({url:'https://other.test/webhook',allowed_updates:['message']});
 assert.equal(await ensureMembershipTracking(env,other.fetch),'other_webhook');assert.equal(other.calls.length,1);
 const fresh=telegram({url:'',allowed_updates:[]});assert.equal(await ensureMembershipTracking(env,fresh.fetch),'enabled');assert.equal(fresh.calls.length,2);
 assert.equal(await ensureMembershipTracking({},async()=>assert.fail('network')),'not_configured');
});
