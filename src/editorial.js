// Editorial policy is deterministic and separate from the language model.
// The model is a Russian-language editor, not a source of facts.
export const CATEGORIES = Object.freeze([
  'Бесплатные качественные игры',
  'Главные игровые новости',
  'Новые игры и релизы',
  'Анонсы и трейлеры',
  'Крупные обновления',
  'Большие скидки и распродажи',
  'Игровое железо и производительность',
  'Рекорды и популярность игр',
  'Новости популярных игровых серий',
  'ИИ в видеоиграх',
  'Экранизации игр',
  'Крупный киберспорт',
  'Демо и открытые тестирования',
  'Серьёзные проблемы и исправления',
  'Подтверждённые утечки и слухи',
  'Громкие события в игровых и технологических компаниях'
]);
const has=(s,re)=>re.test(s);
const GIVEAWAY=/(?:\b(?:free to keep|free game(?:s)?|giveaway|100% off|claim for free|free for a limited time|free on (?:epic|steam|gog))\b|бесплатн(?:ая|ые|о|ую) (?:игр|раздач))/i;
const PERMANENT_FREE=/\b(free[- ]to[- ]play|f2p|always free|permanently free|free demo|free trial|weekend trial|free weekend)\b/i;
const QUALITY_SIGNAL=/\b(aaa|aa game|award[- ]winning|critically acclaimed|highly rated|top rated|hit game|blockbuster|best[- ]selling|major release|overwhelmingly positive|very positive|90% positive)\b|\b(gta|grand theft auto|red dead redemption|cyberpunk|the witcher|doom|elden ring|baldur.s gate|resident evil|civilization|assassin.s creed|forza|minecraft|stardew valley|hollow knight|god of war|mass effect)\b/i;
const RUMOR=/\b(rumou?r|leak(?:ed)?|reportedly|allegedly|unconfirmed|unverified|insider|speculation|might|could|слух|утечк)\b/i;


// Film coverage is opt-in: a game publisher's name or a gaming site is not evidence
// that a movie is an adaptation. Only direct game adaptations and real game news qualify.
const SCREEN=/\b(?:movies?|films?|cinemas?|theat(?:er|re)s?|box[- ]office|theatrical|opening weekend|opening[- ]day gross|ticket sales|TV (?:show|series|adaptation|drama)|television (?:show|series|adaptation)|animated (?:feature|movie|film|series|show)|live[- ]action (?:movie|film|series|show|adaptation)|Netflix (?:series|show|movie|film)|HBO (?:series|show|drama)|Disney\+ (?:series|show|movie|film)|streaming (?:series|show|service)|season finale|film adaptation|movie adaptation|cinematic universe|Oscar(?:s)?|Academy Awards)\b|мультфильм|кинотеатр|кинопрокат|кассов[\p{L}]*\s+сбор|кинокартин|кинофильм|фильм|сериал|экранизац|анимационн[\p{L}]*\s+(?:лент|картин|сериал)|телешоу|телевизионн[\p{L}]*\s+(?:шоу|сериал)/iu;
const SCREEN_RECEIPTS=/\bbox[- ]office\b|\b(?:theatrical|cinema|theat(?:er|re))\s+(?:release|run|gross|debut|opening)\b|\b(?:grossed|grosses|earned|earns|made|makes|raked in|takes in|opened with|opens with)\b.{0,65}\b(?:million|billion)\b.{0,80}\b(?:worldwide|domestic|overseas|theaters?|cinemas?|opening weekend|days in release)\b|кассов[\p{L}]*\s+сбор|кинопрокат|(?:собра[ллаи]|заработа[ллаи])[\s\S]{0,65}(?:млн|миллион|млрд)[\s\S]{0,80}(?:прокат|кинотеатр)/iu;
const GAME_ADAPTATION=/\b(?:based on|adapted from|adaptation of|inspired by)\s+(?:(?:the|a|an|popular|hit|beloved|original|successful|classic|best[- ]selling|award[- ]winning)\s+){0,5}(?:[\w'’:-]+\s+){0,8}(?:video[- ]?games?|game series|game franchise|gaming franchise|computer games?)\b|\b(?:video[- ]?game|computer[- ]game|game[- ]to[- ]screen)\s+(?:movie|film|TV|television|screen|live[- ]action|animated|Netflix|HBO)?\s*(?:adaptations?|movies?|films?|series|shows?)\b|\b(?:video[- ]?games?|game series|game franchise)\b.{0,60}\b(?:gets?|getting|receives?|receiving|adapted into|turned into|becomes?)\b.{0,40}\b(?:movies?|films?|TV series|television series|animated series|live[- ]action adaptation)\b|(?:по мотивам|на основе|основан[\p{L}]*\s+на|экранизац[\p{L}]*|адаптац[\p{L}]*|по)\s+(?:[\p{L}\p{N}«»"'’:-]+\s+){0,5}(?:видеоигр[\p{L}]*|компьютерн[\p{L}]*\s+игр[\p{L}]*|игров[\p{L}]*\s+(?:сери[\p{L}]*|франшиз[\p{L}]*)|игр[еуыа])(?=$|[^\p{L}])/iu;
const NOT_ADAPTATION=/\b(?:not (?:an? |the )?(?:video[- ]?game |game )?adaptation|not based on|unrelated to (?:the |a )?(?:video )?game|original (?:movie|film|screenplay|story) (?:not|unrelated))\b|не (?:(?:является )?экранизац|основан[\p{L}]* на игр|по мотивам игр)|не связан[\p{L}]*\s+с\s+(?:видео)?игр/iu;
const GAME_SUBJECT=/\b(?:gameplay|playable|game update|game release|game launch|game adaptation|video[- ]?game adaptation of|in[- ]game|patch notes|DLC|game expansion|playtest|game demo|open beta|(?:launches|releases|coming|available|out now) (?:on|for) (?:Steam|PC|PS[45]|PlayStation|Xbox|Nintendo Switch)|game (?:based on|adapted from|inspired by)|video[- ]?game (?:based on|adapted from|inspired by))\b|игров[\p{L}]*\s+процесс|геймплей|внутриигров|обновлени[\p{L}]*\s+игр|дополнени[\p{L}]*\s+к\s+игр|(?:игр[\p{L}]*|видеоигр[\p{L}]*)\s+(?:по мотивам|на основе|выходит|вышла|вышел)|(?:релиз|выход|анонс)\s+(?:новой\s+)?(?:видео)?игр|демоверси|бета[- ]?тест/iu;
const GAME_TECH=/\b(?:film grain|film[- ]grain|film simulation|movie mode|movie editor|theater mode|theatre mode|cinematic mode)\b|пл[её]ночн[\p{L}]*\s+зернист|режим кинотеатра/giu;
function screenText(s){return String(s||'').replace(GAME_TECH,' ');}
function screenLead(s){return screenText(s).split(/\n|[.!?]\s+/u).slice(0,2).join(' ').slice(0,900);}
export function screenTopic(title,description=''){
 const t=screenText(title),lead=screenLead(description),evidence=t+' '+lead;
 const titleScreen=SCREEN.test(t)||SCREEN_RECEIPTS.test(t);
 const leadScreen=SCREEN.test(lead)||SCREEN_RECEIPTS.test(lead);
 // A real game can be based on a film or contain a movie tie-in. Do not confuse
 // this with a film based on a game. A box-office headline is never game news.
 const gameMain=GAME_SUBJECT.test(t)||(!titleScreen&&GAME_SUBJECT.test(lead));
 if(!titleScreen&&!leadScreen)return 'none';
 if(gameMain&&!SCREEN_RECEIPTS.test(t)&&!/\b(?:movie|film|TV series|television series)\s+(?:trailer|premiere|review|release date|casting)\b|(?:трейлер|премьера|рецензия|дата выхода)\s+(?:мультфильм|фильм|сериал)/iu.test(t))return 'game';
 if(GAME_ADAPTATION.test(evidence)&&!NOT_ADAPTATION.test(evidence))return 'adaptation';
 return 'blocked';
}
export function offTopicScreen(title,description=''){return screenTopic(title,description)==='blocked';}

// Hardware coverage is restricted to graphics cards and their manufacturers.
// A gaming label or a sale does not make a peripheral a game.
const NON_GPU_PRODUCT=/(?:\b(?:headphones?|earphones?|earbuds?|headsets?|gaming mice|gaming mouse|mouse(?:pad|[- ]pads?)?|mice|keyboards?|keycaps?|wrist[- ]rests?|(?:seat|gaming|lumbar|memory[- ]foam)[- ](?:cushions?|pillows?)|cushions?|pillows?|monitors?|televisions?|(?:smart|oled|mini[- ]led|4k|gaming)[- ]tv(?:s)?|tv(?:s)?|gaming chairs?|office chairs?|desks?|controllers?|gamepads?|joysticks?|microphones?|webcams?|speakers?|soundbars?|smartphones?|tablets?|smartwatches?|laptops?|handheld(?:s| pcs?| consoles?)|(?:gaming|desktop|mini)[- ]pcs?|cpus?|processors?|motherboards?|ssds?|hard drives?|memory kits?|ram kits?|power supplies|psus?|pc cases?|coolers?|routers?|docking stations?|usb hubs?|chargers?|cables?|accessor(?:y|ies)|peripherals?|gadgets?)\b|(?:наушник|гарнитур|клавиатур|коврик|подуш|подставк|монитор|телевизор|мышк|игров(?:ая|ые|ую|ых)\s+мыш|кресл|геймпад|контроллер|джойстик|микрофон|веб[- ]?камер|саундбар|колонк|смартфон|планшет|смарт[- ]?час|ноутбук|процессор|материнск\p{L}*\s+плат|накопител|оперативн\p{L}*\s+памят|блок\p{L}*\s+питани|аксессуар|перифери|гаджет))/iu;
const GPU_TOPIC=/(?:\b(?:graphics cards?|graphics processing units?|gpus?|geforce|radeon|intel arc|rtx\s*\d{3,4}|gtx\s*\d{3,4}|rx\s*\d{3,4}|dlss|fsr|frame generation|nvidia|amd)\b|видеокарт|графическ\p{L}*\s+(?:процессор|ускорител))/iu;
const GAME_EVENT=/(?:\b(?:gameplay|game release|game update|patch notes|in[- ]game|new season|game trailer|game expansion|dlc|playtest|open beta|closed beta|game demo|game launch|game developer|game studio|video games?)\b|игров\p{L}*\s+процесс|обновлени\p{L}*\s+игр|релиз\p{L}*\s+игр|трейлер|видеоигр|дополнени\p{L}*\s+к\s+игр)/iu;
const SHOPPING=/(?:\b(?:deal(?:s)?|discount(?:s|ed)?|sale|save|off|price drop|black friday|cyber monday|buy|shopping|gift edition|review|best|cheapest|bargain|amazon|best buy|pre[- ]?order|launch(?:es|ed)?|unveil(?:s|ed)?|announc(?:es|ed)?)\b|[$€£]|\d+\s*%|скидк|распродаж|снизил|подешев|купить|цен[аыуе]|черн\p{L}*\s+пятниц|ч[её]рн\p{L}*\s+пятниц|киберпонедельник|предзаказ|представил|обзор)/iu;
// Input support inside a real game is not a peripheral product announcement.
const GAME_INPUT_SUPPORT=/(?:\b(?:adds?|added|gets?|supports?|support for|introduces?)\s+(?:full\s+|native\s+)?(?:keyboard(?:\s+and\s+mouse)?|mouse(?:\s+and\s+keyboard)?|controller|gamepad|headset)\s+support\b|\b(?:keyboard and mouse|mouse and keyboard|controller|gamepad)\s+support\s+(?:comes|arrives|added|is added)\b|поддержк\p{L}*\s+(?:клавиатур|мыш|геймпад|контроллер))/iu;
export function offTopicProduct(title,description=''){
  title=String(title||'');description=String(description||'');
  title=title.replace(/\b(?:TV|television)\s+(?:series|show|adaptation|drama)\b/gi,'screen work');
  const gameSupport=GAME_INPUT_SUPPORT.test(title)&&!SHOPPING.test(title);
  if(NON_GPU_PRODUCT.test(title)&&!gameSupport)return true;
  // Catch generic shopping headlines whose actual product is only named in the excerpt.
  // Do not reject legitimate game or GPU news because a peripheral is mentioned incidentally.
  if(!GPU_TOPIC.test(title)&&!GAME_EVENT.test(title)&&!gameSupport&&SHOPPING.test(title)){
    const lead=description.split(/(?:[.!?]\s+|\n)/u)[0]||'';
    if(NON_GPU_PRODUCT.test(lead)&&!GPU_TOPIC.test(lead)&&!GAME_EVENT.test(lead))return true;
  }
  return false;
}


// Detect actual opportunities to play, rather than every mention of the word "free".
const OPEN_PLAY=/(?:\b(?:free (?:weekends?|trials?|demos?|playtests?|(?:open )?tests?|access|play days)|(?:open|public) (?:beta|playtest|test(?:ing)?)|weekend trials?|demo available|play(?: [\w'-]+){0,5} for free (?:this|until|through|during|over|on)|free to play (?:this weekend|until|through|for a limited time)|(?:play|try|test) (?:the )?(?:game|update|expansion|full game) (?:for )?free|(?:play|try) for free|(?:game|games) (?:are |is )?free (?:this weekend|until|through))\b|бесплатн\p{L}*\s+(?:выходн|тест|доступ|демо)|открыт\p{L}*\s+(?:бета|тест)|(?:поиграть|попробовать|пройти)\s+бесплатно)/iu;
const EXPIRED_PLAY=/(?:\b(?:free weekend|free trial|free access|open beta|playtest|free test|free play days) (?:has |already |has already )?(?:ended|expired|closed|is over)\b|\bno longer (?:available|playable) for free\b|бесплатн\p{L}*\s+(?:доступ|выходн\p{L}*|тест)\s+(?:заверш|законч))/iu;
// Confirmed player opportunities always outrank routine news, including across photo modes.
export function playerBonusPriority(article,editorial=assessArticle(article)){
  if(!editorial.eligible||editorial.rumor)return 0;
  const text=String(article?.title||'')+' '+String(article?.description||'');
  if(EXPIRED_PLAY.test(text))return 0;
  if(editorial.accessType==='giveaway')return 1;
  if(editorial.accessType==='trial'&&OPEN_PLAY.test(text)&&!/\b(?:closed beta|invite[- ]only|subscription required|active subscription|requires (?:an? )?(?:active )?subscription|paid access|paid trial|game pass members|ps plus members)\b/i.test(text))return 1;
  if(editorial.accessType==='addon'&&/\b(?:free to keep|keep forever|claim for free|100% off|free for a limited time)\b/i.test(text)&&!/\b(?:subscription required|active subscription|requires (?:an? )?(?:active )?subscription)\b/i.test(text))return 1;
  return 0;
}

export function assessArticle(article){
  const title=String(article?.title||'');
  const body=String(article?.description||'');
  const combined=(title+' '+body).trim();
  if(title.length<9||!article?.url||!article?.source)return {eligible:false,reason:'missing_source'};
  if(has(title,/\b(sponsored|advertorial|opinion|rumor roundup|roundup of deals|best cheap games)\b/i))return {eligible:false,reason:'promotional_or_opinion'};
  // Ordinary merchandise announcements are shop ads, not game releases or gaming hardware.
  if(/\b(?:merch(?:andise)?|plush(?:ies)?|figurines?|collectible(?:s)?|apparel)\b/i.test(title)&&/\b(?:pre[- ]?order|available|shop|store|sale|buy|shipping)\b/i.test(title)&&!/\b(?:gameplay|game update|expansion|game release|new game|trailer)\b/i.test(title))return {eligible:false,reason:'merchandise_promotion'};
  if(offTopicProduct(title,body))return {eligible:false,reason:'non_gpu_product'};
  const screen=screenTopic(title,body);
  if(screen==='blocked')return {eligible:false,reason:'non_game_screen_content'};
  if(screen==='adaptation'){
    const rumor=RUMOR.test(title)||/\b(?:reportedly|allegedly|unconfirmed|rumou?r suggests)\b/i.test(body);
    return {eligible:true,category:CATEGORIES[rumor?14:10],rumor};
  }
  // A free-to-play launch is a release, not a temporary giveaway.
  const newRelease=has(title,/\b(now available|available now|out now|launch(?:es|ed)?|release(?:d| date)?|announc(?:es|ed|ement))\b/i);
  const freeLaunch=newRelease&&has(combined,/\b(free[- ]to[- ]play|f2p)\b/i)&&!has(combined,/\b(free to keep|giveaway|100% off|claim for free|free for a limited time|free trial|free weekend)\b/i);
  const trial=OPEN_PLAY.test(combined)||has(combined,/\b(free demo|demo available|free trial|free weekend|weekend trial|play for free (?:this|until)|open beta|closed beta|playtest)\b/i);
  const keep=has(combined,/\b(free to keep|keep forever|claim for free|100% off)\b/i);
  const ownership=has(combined,/\b(free to keep|keep forever|yours to keep|permanent ownership)\b/i);
  const rumor=has(title,RUMOR)||has(body,/\b(?:reportedly|allegedly|unconfirmed|according to (?:a |an )?(?:leak|insider)|rumou?r suggests)\b/i);
  const subscription=has(combined,/\b(game pass|playstation plus|ps plus|ea play|subscription|prime gaming)\b|\bubisoft\+/i);
  const expansion=has(title,/\b(dlc|expansion|add-on|downloadable content|skin pack)\b/i);
  const earlyAccess=has(title,/\b(early access|pre[- ]?order|delayed|postponed|release date)\b/i);
  const exitsEarlyAccess=has(title,/\b(?:leaves|exits|out of|ends|graduat(?:es|ed|ing) from) early access\b/i);
  const expired=has(combined,/\b(giveaway (?:has )?ended|offer (?:has )?expired|no longer free|deal (?:has )?ended)\b/i);
  if(has(title,/\b(?:giveaway ends|last chance|final hours)\b/i)&&has(body,/\b(?:giveaway|offer|promotion|deal) (?:has |already |has already )?(?:ended|expired)\b|\bno longer available for free\b/i))return {eligible:false,reason:'expired_giveaway'};
  if(trial&&EXPIRED_PLAY.test(combined))return {eligible:false,reason:'expired_trial'};
  if(expired&&has(combined,GIVEAWAY))return {eligible:false,reason:'expired_giveaway'};
  if(subscription&&has(combined,GIVEAWAY)&&!freeLaunch&&(!keep||has(combined,/\b(?:subscription required|active subscription|requires (?:an? )?(?:active )?subscription)\b/i)))return {eligible:true,category:CATEGORIES[rumor?14:1],rumor,accessType:'subscription'};
  if(expansion&&has(combined,GIVEAWAY)&&!freeLaunch)return {eligible:true,category:CATEGORIES[rumor?14:4],rumor,accessType:'addon'};
  if(earlyAccess&&!trial&&!keep&&!exitsEarlyAccess)return {eligible:true,category:CATEGORIES[rumor?14:2],rumor,accessType:'pre_release'};
  // Time-limited access is not ownership, even when a headline says "free game".
  if(trial&&!ownership)return {eligible:true,category:CATEGORIES[rumor?14:12],rumor,accessType:'trial'};
  if(has(combined,GIVEAWAY)&&!freeLaunch){
    if(has(combined,PERMANENT_FREE))return {eligible:false,category:CATEGORIES[0],reason:'not_a_paid_game_giveaway'};
    if(!has(combined,QUALITY_SIGNAL))return {eligible:false,category:CATEGORIES[0],reason:'giveaway_quality_not_verified'};
    return {eligible:true,category:CATEGORIES[rumor?14:0],rumor,accessType:'giveaway'};
  }
  if(exitsEarlyAccess)return {eligible:true,category:CATEGORIES[rumor?14:2],rumor,accessType:'full_release'};
  let c=freeLaunch?2:1;
  if(has(combined,/\b(ceo|chief executive|resign(?:ed|ation)?|fired|rehir(?:ed|ing)|reinstat(?:ed|ement)|layoffs?|laying off|studio closure|studio shuts|acquisition|acquired|merger|executive|board of directors)\b/i))c=15;
  else if(has(combined,/\b(major outage|servers? down|security breach|critical bug|gamebreaking|shutdown|delisted|vulnerability)\b/i))c=13;
  else if(has(combined,/\b(major update|season update|new season|patch notes|expansion|dlc|update brings)\b/i))c=4;
  else if(has(combined,/\b(open beta|closed beta|playtest|demo available|steam next fest|free demo)\b/i))c=12;
  else if(has(combined,/\b(discount|steam sale|epic sale|50% off|75% off|sale begins|price drop)\b/i))c=5;
  else if(has(combined,/\b(nvidia|amd|radeon|geforce|intel arc|gpu|graphics card|dlss|fsr|frame generation|fps boost)\b/i))c=6;
  else if(has(combined,/\b(record player count|concurrent players|sales record|best[- ]selling|player record|steam charts)\b/i))c=7;
  else if(has(combined,/\b(esports?|tournament|world championship|grand final)\b/i))c=11;
  else if(has(combined,/\b(ai npc|generative ai|ai[- ]powered game|artificial intelligence in games)\b/i))c=9;
  else if(has(combined,/\b(release date|launches on|launch date|out now|launches today|available now|now available|released today)\b/i))c=2;
  else if(has(combined,/\b(announc(?:es|ed|ement)?|unveil(?:s|ed)?|reveal(?:s|ed)?|debut trailer|new trailer|gameplay trailer)\b/i))c=3;
  else if(has(combined,/\b(gta|counter[- ]strike|cs2|dota 2|minecraft|pokemon|fortnite|call of duty|roblox|elden ring|assassin.s creed)\b/i))c=8;
  if(rumor)c=14;
  return {eligible:true,category:CATEGORIES[c],rumor,...(freeLaunch?{accessType:'free_to_play'}:{})};
}

// Explicit editorial tiers: genuine bonuses first, important confirmed news next.
// Rare projects need a concrete gameplay/reveal signal; "indie" alone is insufficient.
export function eventRoundup(article){
 return /\b(?:state of play|game awards|summer game fest|gamescom|nintendo direct|xbox games showcase|pc gaming show|developer direct|tokyo game show)\b/i.test(article?.title||'')&&/\b(?:everything announced|all (?:the )?announcements|round[- ]?up|recap|highlights|all (?:the )?reveals|what was announced|every announcement|biggest announcements|every game revealed)\b/i.test(article?.title||'');
}
export function rareProject(article){
 const title=String(article?.title||''),context=title+' '+String(article?.description||'');
 const independent=/\b(?:indie|independent (?:game|studio|developer)|solo (?:developer|dev)|one[- ]person (?:studio|team)|one[- ]man (?:team|studio)|fan[- ]made|fan project|experimental game|unusual game|unique mechanic)\b/i.test(context);
 const event=/\b(?:gameplay|trailer|demo|revealed|announced|launches|released|playtest|coming to steam|release date|steam next fest)\b/i.test(context);
 const specific=/\b(?:game|gameplay|platformer|rogueli(?:ke|te)|RPG|shooter|simulation|puzzle|adventure|strategy|survival|horror|metroidvania|visual novel|deckbuilder|city builder)\b/i.test(context);
 const excluded=/\b(?:best (?:indie )?games|top \d+|roundup|gift card|bundle|sponsored|interview|opinion)\b/i.test(title);
 return independent&&event&&specific&&!excluded;
}
export function newsPriority(article,editorial=assessArticle(article)){
 if(!editorial.eligible||editorial.rumor)return 0;
 if(playerBonusPriority(article,editorial))return 3;
 const title=String(article?.title||'');
 if(eventRoundup(article)||/\b(?:major outage|security breach|gamebreaking|studio closure|studio shuts|officially cancelled)\b/i.test(title))return 2;
 if(/\b(?:grand theft auto|GTA|resident evil|elden ring|witcher|cyberpunk|half[- ]life|final fantasy|monster hunter|call of duty|battlefield|forza|god of war|hollow knight|baldur.s gate|mass effect|silent hill|death stranding)\b/i.test(title)&&/\b(?:release date|launch date|trailer|gameplay reveal|delayed|announced|major update|launches|released)\b/i.test(title))return 2;
 if(rareProject(article))return 1;
 return 0;
}
