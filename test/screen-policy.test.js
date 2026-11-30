import test from 'node:test';
import assert from 'node:assert/strict';
import {assessArticle,screenTopic,CATEGORIES} from '../src/editorial.js';
import {verifyDraft,EditorialSkip,writePost} from '../src/ai.js';
import {photoCandidates} from '../src/photo-selection.js';
import {composePost,publishPost,sendPublisherPhoto} from '../src/telegram.js';
const a=(title,description='',n=1)=>({title,description,source:'IGN',url:'https://www.ign.com/articles/story-'+n,publishedAt:Date.now()});
const blocked=[
 ['Hexed earns just $57 million in its first five days at the box office','Disney animated movie grossed $32 million domestically and $25 million overseas.'],
 ['Disney Hexed collects $57 million in five days','The original animated film disappointed in theaters.'],
 ['New Marvel movie trailer revealed','The film hits theaters next summer.'],
 ['Netflix series announces season 2','The show is returning next year.'],
 ['New HBO series sets premiere date','A drama based on a novel.'],
 ['Star Wars film breaks box office record','The franchise also has video games.'],
 ['Disney movie adaptation of a novel revealed','A new film.'],
 ['The Witcher film announced','The movie is based on a novel, not a video game adaptation.'],
 ['New video game studio founder produces a movie','The original film is unrelated to the game.'],
 ['«Hexed» собрал 57 млн долларов за пять дней в прокате','Фильм Disney не привлёк зрителей.'],
 ['Новый мультфильм собрал рекордные кассовые сборы','Премьера в кинотеатрах.'],
 ['Показали трейлер нового сериала Netflix','Сериал основан на романе.'],
 ['Фильм по мотивам книги выходит в декабре','В нём есть отсылки к видеоиграм.'],
 ['Фильм Doom представлен','Это не экранизация игры.'],
 ['Фильм Doom представлен','Он не является экранизацией игры.']
];
for(const [title,description] of blocked)test('reject non-game screen: '+title,()=>assert.equal(assessArticle(a(title,description)).eligible,false));
const allowed=[
 ['Fallout TV series sets release date','The show is based on the Fallout video game series.'],
 ['Minecraft movie breaks box office record','The film is based on the popular Minecraft video game.'],
 ['New video game movie adaptation announced','The film will arrive next year.'],
 ['HBO series based on The Last of Us video game renewed','The adaptation returns.'],
 ['Появился трейлер фильма по мотивам видеоигры Doom','Премьера состоится в декабре.'],
 ['Doom gameplay trailer revealed','The game features cinematic cutscenes.'],
 ['New game based on a movie launches on Steam','The playable adventure is out now.'],
 ['A new video game adaptation of a movie announced','The game is coming to PC.'],
 ['Doom patch notes remove film grain','The game update improves visuals.'],
 ['Fortnite in-game movie event revealed','Players can join the event.'],
 ['NVIDIA unveils GeForce RTX 5090 graphics card','The GPU improves movie mode rendering.']
];
for(const [title,description] of allowed)test('allow real game or adaptation: '+title,()=>assert.equal(assessArticle(a(title,description)).eligible,true));
test('confirmed game adaptation has its own category',()=>{
 assert.equal(assessArticle(a(...allowed[0])).category,CATEGORIES[10]);
 assert.equal(assessArticle(a('Minecraft movie reportedly delayed','The film is based on the Minecraft video game.')).category,CATEGORIES[14]);
});
test('screen filter excludes the exact incident before any image or model work',async()=>{
 const seen=[],bad=a(...blocked[0],1),good=a('Doom gameplay trailer revealed','',2);
 for await(const selection of photoCandidates([bad,good],{findImage:async x=>{seen.push(x.title);return null;}}))assert.equal(selection.article.title,good.title);
 assert.deepEqual(seen,[good.title]);
});
const draft={headline:'«Hexed» собрал 57 млн долларов',body:'Фильм Disney заработал 57 млн долларов в кинотеатрах.'};
const goodDraft={headline:'Новый трейлер Doom',body:'Разработчики показали игровой процесс.'};
test('AI rejects off-topic original and generated output independently',()=>{
 assert.throws(()=>verifyDraft(goodDraft,a(...blocked[0])),/non_game_screen_content/);
 assert.throws(()=>verifyDraft(draft,a('Doom gameplay trailer revealed')),/non_game_screen_content/);
});
test('both model prompts require a direct video game adaptation and reject cinema',async()=>{
 let calls=0;
 await assert.rejects(writePost(a(...blocked[0]),{AI:{run:async(_model,options)=>{calls++;assert.match(options.messages[0].content,/Запрещены новости про обычные фильмы/);return {publish:true,...draft};}}}),EditorialSkip);
 assert.equal(calls,2);
});
test('final Telegram guard rejects source and draft and never sends a photo',async()=>{
 let calls=0;const network=async()=>{calls++;throw Error('must not send');};
 const bad=a(...blocked[0]),good=a('Doom gameplay trailer revealed');
 await assert.rejects(publishPost(draft,bad,{},network),/non_game_screen_content/);
 await assert.rejects(sendPublisherPhoto(draft,good,{bytes:new Uint8Array([1]),mime:'image/png'},{},network),/non_game_screen_content/);
 assert.equal(calls,0);
 const caption=composePost({headline:'Новый сезон сериала Fallout',body:'Сериал по мотивам видеоигры Fallout возвращается.'},a(...allowed[0]));
 assert.match(caption,/#Экранизации$/);
 assert.doesNotMatch(caption,/Официально подтверждено|Пока не подтверждено|Информация опровергнута/);
});
