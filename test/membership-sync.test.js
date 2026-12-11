import test from 'node:test';
import assert from 'node:assert/strict';
import {syncMembershipJournal,JOURNAL_REPO} from '../src/membership-sync.js';
const at=Date.parse('2026-12-11T00:00:00Z');
const repo={private:true,visibility:'private',id:123,full_name:JOURNAL_REPO,default_branch:'main',archived:false,fork:false};
const db={prepare(sql){return {run:async()=>({}),all:async()=>({results:[{display_name:'Тестовый участник',action:'left',event_at:1700000000}]})};}};
const env={DB:db,ADMIN_KEY:'admin-test',TELEGRAM_BOT_TOKEN:'telegram-test',TELEGRAM_CHAT_ID:'@gamescannews',MEMBERSHIP_GITHUB_TOKEN:'github-test'};
const json=(obj,status=200)=>Response.json(obj,{status});
function mock({target=repo,second=target,previous,writeStatus=201,count=16}={}){
 let reads=0;const calls=[];
 const fetch=async(url,opt)=>{
  calls.push({url,opt});
  if(url.includes('api.telegram.org')){
   assert.equal(opt.redirect,'error');
   if(url.endsWith('/getChatMemberCount'))return json({ok:true,result:count});
   if(url.endsWith('/getWebhookInfo'))return json({ok:true,result:{url:'https://worker.test/telegram-webhook',allowed_updates:['chat_member']}});
   assert.fail('must never send a Telegram message');
  }
  assert.equal(opt.headers.Authorization,'Bearer github-test');assert.equal(opt.redirect,'error');
  if(url.endsWith('/'+JOURNAL_REPO))return json(++reads===1?target:second);
  if(url.endsWith('?ref=main'))return previous?json({type:'file',sha:'a'.repeat(40),encoding:'base64',content:Buffer.from(JSON.stringify(previous)).toString('base64')}):json({},404);
  if(opt.method==='PUT')return json({},writeStatus);
  assert.fail('unexpected request');
 };
 return {fetch,calls};
}
test('private export fails closed without configuration or with a public repository',async()=>{
 assert.equal((await syncMembershipJournal({...env,MEMBERSHIP_GITHUB_TOKEN:''},async()=>assert.fail('network'),at)).status,'not_configured');
 const f=mock({target:{...repo,private:false,visibility:'public'}});
 assert.equal((await syncMembershipJournal(env,f.fetch,at)).status,'unsafe_destination');
 assert.equal(f.calls.length,1);
 const g=mock({second:{...repo,private:false,visibility:'public'}});
 assert.equal((await syncMembershipJournal(env,g.fetch,at)).status,'unsafe_destination');
 assert.equal(g.calls.some(x=>x.opt.method==='PUT'),false);
});
test('sync writes only names, events, time and count to the designated private file',async()=>{
 const f=mock();assert.equal((await syncMembershipJournal(env,f.fetch,at)).status,'synced');
 const w=f.calls.find(x=>x.opt.method==='PUT');assert.ok(w.url.endsWith('/contents/membership-journal.json'));
 const body=JSON.parse(w.opt.body);const snapshot=JSON.parse(Buffer.from(body.content,'base64').toString('utf8'));
 assert.equal(snapshot.as_of,new Date(at).toISOString());assert.equal(snapshot.subscriber_count,16);assert.equal(snapshot.membership_events_enabled,true);
 assert.deepEqual(snapshot.events,[{name:'Тестовый участник',event:'left',time:'2023-11-14T22:13:20.000Z'}]);
 assert.doesNotMatch(JSON.stringify(snapshot),/telegram-test|github-test|admin-test|username|chat_id|user_id/);
 assert.equal(body.branch,'main');assert.equal(body.sha,undefined);
 const again=mock({previous:snapshot});
 assert.equal((await syncMembershipJournal(env,again.fetch,at+1000)).status,'unchanged');
 assert.equal(again.calls.some(x=>x.opt.method==='PUT'),false);
 const conflict=mock({previous:snapshot,count:15,writeStatus:409});
 assert.equal((await syncMembershipJournal(env,conflict.fetch,at+1000)).status,'retry_later');
 assert.equal(JSON.parse(conflict.calls.find(x=>x.opt.method==='PUT').opt.body).sha,'a'.repeat(40));
});
test('private sync retries safely and reports errors without names',async()=>{
 assert.deepEqual(await syncMembershipJournal(env,async()=>{throw Error('network unavailable');},at),{status:'sync_unavailable'});
});
