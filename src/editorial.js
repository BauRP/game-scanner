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

// Classify the subject, not the brand or an incidental platform mention.
const GPU_DIRECT=/(?:\b(?:graphics cards?|discrete GPUs?|graphics processing units?|GPUs?|GeForce|Radeon RX|Intel Arc|RTX\s*\d{3,4}|GTX\s*\d{3,4}|RX\s*\d{3,4})\b|видеокарт|графическ[\p{L}]*\s+(?:процессор|ускорител))/iu;
const GPU_DRIVER=/(?:\b(?:GeForce|Game Ready|Radeon|Adrenalin|Arc|GPU|graphics)\b.{0,45}\b(?:drivers?|driver update)\b|\b(?:drivers?|driver update)\b.{0,45}\b(?:GeForce|Radeon|Arc|GPU|graphics)\b|драйвер[\p{L}]*.{0,45}(?:видеокарт|GeForce|Radeon|Arc)|(?:GeForce|Radeon|Arc).{0,45}драйвер)/iu;
const GPU_COMPANY=/\b(?:NVIDIA|AMD|Advanced Micro Devices|Intel Arc)\b/iu;
const COMPANY_IMPORTANT=/\b(?:appoints?|appointed|names? (?:a |new )?CEO|CEO (?:steps down|resigns|retires)|chief executive|acquisition|acquires?|merger|merges?|earnings|quarterly (?:results|revenue)|financial results|major layoffs|factory closure|manufacturing (?:deal|agreement)|strategic partnership|GPU roadmap)\b|назначил|генеральн[\p{L}]*\s+директор|поглощени|слияни|финансов[\p{L}]*\s+(?:результат|отч[её]т)|квартальн[\p{L}]*\s+(?:выручк|отч[её]т)|массов[\p{L}]*\s+увольнени/iu;
const CPU_SUBJECT=/\b(?:Ryzen|Threadripper|EPYC|Core i[3579]|Core Ultra|CPU|CPUs|processors?|motherboards?|BIOS|AGESA|SMU|ZenSMU|Curve Optimizer|PBO|integrated graphics|iGPU|APU)\b|процессор|материнск[\p{L}]*\s+плат|встроенн[\p{L}]*\s+график/iu;
const TOOL_SUBJECT=/\b(?:ZenSMU|Ryzen Master|MSI Afterburner|overclock(?:ing|er|ed)?|undervolt(?:ing|er|ed)?|tuning (?:tool|utility|software|app)|(?:tool|utility|software|application|app) (?:for|to) (?:tune|overclock|undervolt|monitor|benchmark)|hardware monitor(?:ing)?|stress test(?:ing)? (?:tool|utility|software)|benchmark(?:ing)? (?:tool|utility|software)|fan control (?:tool|utility|software)|Linux (?:kernel|distribution|distro)|firmware utility)\b|разгон|андервольт|утилит|программ[\p{L}]*\s+(?:для\s+)?(?:разгон|настройк|мониторинг|тестирован)|(?:графическ[\p{L}]*\s+)?приложени[\p{L}]*\s+для\s+(?:разгон|настройк|мониторинг)/iu;
const SOFTWARE_SUBJECT=/\b(?:utility|utilities|tool|software|app|application|program)\b|утилит|программ|приложени/iu;
const SOFTWARE_ACTION=/\b(?:released?|launch(?:es|ed)?|now available|new version|updated?|announc(?:es|ed)?|unveil(?:s|ed)?|introduc(?:es|ed)?)\b|выпуст|представ|выход|обнов|нов[\p{L}]*\s+верси/iu;
const GPU_GAME_FEATURE=/\b(?:DLSS|FSR|frame generation|ray tracing|FPS boost)\b|генераци[\p{L}]*\s+кадр|трассировк[\p{L}]*\s+луч/iu;
const CONSOLE_PS=/\b(?:PlayStation(?:\s*[45](?:\s*Pro)?)?|PS[45](?:\s*Pro)?|PSN|PlayStation Plus|PS Plus|Sony Interactive Entertainment|PlayStation Studios|State of Play)\b|плейстейшн/iu;
const CONSOLE_XB=/\b(?:Xbox(?:\s+(?:Series\s*[XS]|One|Game Pass|Wire|Game Studios))?|Microsoft Gaming|Xbox Games Showcase|Developer Direct)\b|иксбокс/iu;
const PC_EVIDENCE=/\b(?:Steam|Epic Games(?: Store)?|GOG|PC(?:\s+(?:version|release|gaming|players|port|Game Pass))?|Windows(?:\s+PC)?|PC Game Pass)\b|(?:^|[^\p{L}])ПК(?:$|[^\p{L}])|компьютерн[\p{L}]*\s+(?:верси|игр)/iu;
const CONSOLE_HARDWARE=/\b(?:console|consoles|PS[45](?:\s*Pro)?|PlayStation\s*[45](?:\s*Pro)?|Xbox Series\s*[XS]|Xbox One|next[- ]gen(?:eration)? Xbox|next[- ]gen(?:eration)? PlayStation)\b|консол|приставк/iu;
const CONSOLE_SYSTEM=/\b(?:system (?:software|update|firmware)|firmware update|dashboard update|backward compatibility|backwards compatibility|major outage|service outage|servers? down|security breach|cross[- ]play|cloud gaming|hardware recall|price (?:increase|cut)|official price|launch price|discontinued|ends? support|end of support|shutdown|store closure|game preservation|Developer Direct|State of Play|Xbox Games Showcase)\b|системн[\p{L}]*\s+(?:обновлени|программ)|прошивк|обратн[\p{L}]*\s+совместим|массов[\p{L}]*\s+сбо|серь[её]зн[\p{L}]*\s+сбо|отзыв[\p{L}]*\s+консол|повышени[\p{L}]*\s+цен|снижени[\p{L}]*\s+цен|прекращени[\p{L}]*\s+поддерж/iu;
const CONSOLE_EVENT=/\b(?:announc(?:es|ed|ement)?|reveal(?:s|ed)?|unveil(?:s|ed)?|launch(?:es|ed)?|release(?:s|d| date)?|debut|introduc(?:es|ed)?|coming to|arrives?|out now|now available|available now|delayed|postponed|cancelled|canceled|new model|new console|next[- ]gen(?:eration)?|exclusive|gameplay|trailer|major update|adds?|added|gets?|new games?|lineup|line-up|game pass|PS Plus|PlayStation Plus|record sales|sales milestone|free to keep|free weekend|free play days|free trial|free demo|open beta)\b|анонс|представ|выпуст|релиз|выход|выходит|выш[еёллаи]|нов[\p{L}]*\s+(?:игр|консол|модел)|эксклюзив|трейлер|геймплей|игров[\p{L}]*\s+процесс|перен[её]с|отмен|обновлени|добав|бесплатн[\p{L}]*\s+(?:игр|выходн|доступ|демо|тест)/iu;
const CONSOLE_PERSONAL=/\b(?:my|your|his|her|a user's|one user's|one player's|one owner's|a player's|a fan's|reddit user|player's|owner's)\s+(?:\w+\s+){0,3}(?:PS[45]|PlayStation|Xbox|console)|\b(?:repair(?:ing|ed)?|fix your|how to fix|teardown|modded console|jailbreak|unboxing|used console|refurbished console|one (?:player|owner|user)|a (?:player|owner|user) (?:says|reports|claims)|(?:PS[45]|Xbox|PlayStation|console) (?:broke|broken|died|overheated|caught fire))\b|у (?:одного|пользователя|игрока|владельца)|сломал|ремонт|почин|разборк|распаковк|перегрел|взлом[\p{L}]*\s+консол/iu;
const CONSOLE_LOW_VALUE=/\b(?:buying guide|best (?:PS[45]|PlayStation|Xbox|console) deals?|best deals?|best price|cheapest|black friday deal|cyber monday deal|unboxing|hands[- ]on review|how to|tips and tricks|should you buy|one fan|fan finds?|fan creates?|fan builds?|fan discovers?|fan notices?|player finds?|player discovers?)\b|как (?:купить|починить|настроить)|совет[\p{L}]*\s+по\s+покупк|один\s+(?:игрок|владелец)|фанат[\p{L}]*\s+(?:наш[её]л|сделал|обнаружил)/iu;
const UNRELATED_COMPANY=/\b(?:Microsoft|Sony)\b/iu;
const GAME_BUSINESS=/\b(?:gaming|games?|gaming division|game studios?|game development|game developer|game publisher|Xbox|PlayStation)\b|игров[\p{L}]*\s+(?:подразделени|студи|индустри)|видеоигр/iu;
export function consoleTopic(article){
 const title=String(article?.title||''),body=String(article?.description||'');
 const lead=body.slice(0,540),text=title+' '+lead;
 const ps=CONSOLE_PS.test(title),xb=CONSOLE_XB.test(title);
 const psAny=ps||CONSOLE_PS.test(lead),xbAny=xb||CONSOLE_XB.test(lead);
 const official=article?.source==='PlayStation Blog'?'playstation':article?.source==='Xbox Wire'?'xbox':'';
 // Explicit PC availability means an ordinary multiplatform game, except console-system news.
 const system=CONSOLE_SYSTEM.test(title),business=(ps||xb||UNRELATED_COMPANY.test(title))&&COMPANY_IMPORTANT.test(title)&&GAME_BUSINESS.test(text);
 const hardware=(ps||xb)&&CONSOLE_HARDWARE.test(title)&&CONSOLE_EVENT.test(title)&&!GAME_SUBJECT.test(title)&&!/\b(?:game|games|gameplay|DLC|trailer)\b|(?:^|[^\p{L}])игр[\p{L}]*\b/iu.test(title);
 const platform=ps||xb||business||((psAny||xbAny)&&CONSOLE_EVENT.test(title))||Boolean(official&&CONSOLE_EVENT.test(title));
 if((psAny||xbAny||official)&&(CONSOLE_PERSONAL.test(title)||CONSOLE_LOW_VALUE.test(title)))return {kind:'blocked'};
 if(!platform){
  if(UNRELATED_COMPANY.test(title)&&!GAME_BUSINESS.test(text)&&!GPU_DIRECT.test(title))return {kind:'blocked'};
  return {kind:'none'};
 }
 if(!system&&!business&&!hardware&&PC_EVIDENCE.test(text))return {kind:'none'};
 if(UNRELATED_COMPANY.test(title)&&!GAME_BUSINESS.test(text)&&!ps&&!xb)return {kind:'blocked'};
 const important=system||business||hardware||CONSOLE_EVENT.test(title);
 if(!important)return ps||xb?{kind:'blocked'}:{kind:'none'};
 if(RUMOR.test(title)||/\b(?:reportedly|allegedly|unconfirmed|according to (?:a |an )?(?:leak|insider))\b/i.test(lead))return {kind:'blocked'};
 return {kind:'console',platform:psAny&&xbAny?'both':psAny?'playstation':xbAny?'xbox':official||(/\bSony\b/i.test(title)?'playstation':/\bMicrosoft\b/i.test(title)?'xbox':'both')};
}
export function gpuTopic(title,description=''){
 title=String(title||'');description=String(description||'');
 const lead=description.split(/(?:[.!?]\s+|\n)/u)[0]||'';
 if(TOOL_SUBJECT.test(title)||CPU_SUBJECT.test(title)&&!GPU_DIRECT.test(title))return false;
 if(GPU_DIRECT.test(title)||GPU_DRIVER.test(title))return true;
 // GPU manufacturers' material corporate events, not every story mentioning AMD/NVIDIA.
 if(GPU_COMPANY.test(title)&&COMPANY_IMPORTANT.test(title)&&!CPU_SUBJECT.test(lead))return true;
 return !GAME_EVENT.test(title)&&GPU_DIRECT.test(lead)&&!CPU_SUBJECT.test(lead)&&!TOOL_SUBJECT.test(lead)&&!SOFTWARE_SUBJECT.test(lead);
}
export function offTopicTechnology(title,description='',source=''){
 const t=String(title||''),d=String(description||''),lead=d.split(/(?:[.!?]\s+|\n)/u)[0]||'';
 // Official game drivers may mention tuning incidentally; a standalone utility is never a news subject.
 if(TOOL_SUBJECT.test(t)||SOFTWARE_SUBJECT.test(t)&&CPU_SUBJECT.test(t+' '+lead))return true;
 if(!GAME_EVENT.test(t)&&!GAME_SUBJECT.test(t)){
  if((CPU_SUBJECT.test(t)||CPU_SUBJECT.test(lead)&&SOFTWARE_SUBJECT.test(t))&&!GPU_DIRECT.test(t))return true;
  if(SOFTWARE_SUBJECT.test(t)&&SOFTWARE_ACTION.test(t)&&!GPU_DRIVER.test(t)&&!GPU_GAME_FEATURE.test(t)&&!GAME_BUSINESS.test(t))return true;
  if((GPU_COMPANY.test(t)||GPU_COMPANY.test(lead))&&TOOL_SUBJECT.test(lead)&&!GPU_DRIVER.test(t)&&!GPU_DIRECT.test(t))return true;
 }
 // A technology-only feed cannot make generic software a gaming story.
 if(source==='TechPowerUp'&&!gpuTopic(t,d)&&!GAME_EVENT.test(t)&&!GAME_SUBJECT.test(t)&&consoleTopic({title:t,description:d,source}).kind!=='console')return true;
 return false;
}
// At most three console stories in any 20 news publications; no minimum quota.
// Require at least six prior publications and space console stories apart.
export function consoleAllowance(history){
 if(!Array.isArray(history))return {allowed:false,preferred:false};
 const recent=history.slice(0,19),count=recent.filter(x=>x?.console===true||Number(x?.console)===1).length;
 const spaced=!recent.slice(0,4).some(x=>x?.console===true||Number(x?.console)===1);
 const allowed=recent.length>=6&&spaced&&count+1<=Math.floor((recent.length+1)*15/100);
 return {allowed,preferred:allowed&&count<2};
}

// Hardware coverage is restricted to graphics cards and their manufacturers, plus approved console events.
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

// Gaming-related entertainment and instructional articles are not gaming news.
// Match the actual subject, not incidental mentions of a game's music or missions.
const MUSIC_SUBJECT=/(?:\b(?:sound[- ]?tracks?|OSTs?|original score|musical score|game music|video[- ]?game music|gaming music|music albums?|music tracks?|music playlists?|music concerts?|orchestral concerts?|concert tour|vinyl soundtrack|soundtrack vinyl|music videos?|music releases?|music awards?|music festival|music composer)\b|саунд[\s-]?трек|музыкальн[\p{L}]*\s+(?:альбом|сборник|композици|трек|плейлист|концерт|фестивал|преми)|(?:игров[\p{L}]*|из игр)\s+музык|музык[\p{L}]*\s+(?:из игр|для уютн|для прослушивани)|(?:лучши[\p{L}]*|нов[\p{L}]*|выш[еёллаи]|релиз)\s+(?:игров[\p{L}]*\s+)?(?:музык|песн|альбом))/iu;
const MUSIC_FOCUS=/(?:\b(?:best|top|listen to|listening to|streaming|playlist|composer|concert|vinyl|album|soundtrack|OST|score)\b|саунд[\s-]?трек|плейлист|альбом|композитор|концерт|музык[\p{L}]*\s+(?:из игр|для прослушивани)|(?:послушать|слушать)\s+музык)/iu;
const INSTRUCTIONAL=/(?:\b(?:walk[- ]?throughs?|step[- ]by[- ]step|how (?:to|do you|can you|you can)\s+(?:complete|beat|finish|solve|pass|clear|play through|unlock|find|get|obtain|start|win|defeat|escape|reach|enter|use|do|take down|survive|recruit|catch|build|farm|level|upgrade|earn|open|access|collect|locate|track|make|craft|activate|rescue|steal|kill|deliver|fix|perform|achieve|progress|succeed|navigate|conquer|explore|skip|choose)|(?:missions?|quests?|puzzles?|boss(?:es)?|levels?|challenges?|objectives?|collectibles?|achievements?|trophies?|gameplay|beginner.s?|starter|strategy|completion|leveling|build|crafting|loot|weapon|character)\s+(?:guide|guides|solution|solutions|tips|tricks)|(?:guide|guides) (?:to|for|on) (?:completing|beating|finishing|solving|clearing|unlocking|finding|defeating|getting|passing|the (?:mission|quest|boss|puzzle|level|challenge))|all (?:collectible|chest|item|quest|mission|map|weapon|treasure) locations|(?:tips|tricks) (?:for|to) (?:playing|beating|completing|winning|surviving))\b|прохождени[\p{L}]*\s+(?:игр|мисси|задани|квест|уровн)|(?:как|где)\s+(?:пройти|проходить|прохождени|выполнить|завершить|решить|решать|победить|одолеть|убить|найти|получить|открыть|разблокировать|добыть|начать|выиграть|собрать|добраться|попасть|прокачать|поймать|создать|скрафтить|активировать|взять|спасти|сбежать|обыграть|фармить|заработать|доставить)|(?:гайд|руководство|инструкци[\p{L}]*|совет[\p{L}]*|решени[\p{L}]*)\s+(?:по\s+)?(?:прохождени|выполнени|решени|мисси|задани|квест|уровн|босс|головолом|игр|прокачк|новичк)|(?:мисси[\p{L}]*|задани[\p{L}]*|квест[\p{L}]*|головоломк[\p{L}]*|босс[\p{L}]*)\s*[:—-]?\s*(?:гайд|прохождени|решени|инструкци|совет))/iu;
const MUSIC_EXPLICIT=/(?:\b(?:sound[- ]?tracks?|OSTs?|game music|video[- ]?game music|music (?:albums?|playlists?|concerts?)|concert tour)\b|саунд[\s-]?трек|игров[\p{L}]*\s+музык|музыкальн[\p{L}]*\s+(?:альбом|плейлист|концерт))/iu;
const OTHER_MUSIC=/(?:\b(?:music|songs?|albums?|concerts?|playlists?|singers?|musicians?|rappers?|bands?)\b|музык|песн|альбом|концерт|певец|певиц|музыкант|рэпер|плейлист)/iu;
const OTHER_MUSIC_EVENT=/(?:\b(?:album|song|single|concert|playlist|tour|music)\s+(?:release|launch|announced|out now|available|chart|festival|award)|\b(?:releases?|announces?|drops?|shares?|listen to|stream|best|top)\s+(?:a |an |the |new |best |top |\d+ ){0,4}(?:music|songs?|albums?|singles?|concerts?|playlists?)\b|(?:выш[еёллаи]|выпуст[\p{L}]*|представ[\p{L}]*|анонс[\p{L}]*|релиз|подборк[\p{L}]*|лучши[\p{L}]*)\s+(?:нов[\p{L}]*\s+)?(?:музык|песн|альбом|концерт|плейлист))/iu;
const REAL_GAME_HEADLINE=/(?:\b(?:new (?:video )?game|gameplay (?:trailer|reveal)|game (?:release|launch|announced|revealed)|release date|launch date|(?:launches|releases|out now|coming) (?:on|to|for) (?:Steam|PC|Xbox|PS[45]|PlayStation)|game update|patch notes|new missions?|new quests?)\b|(?:релиз|анонс|выход)\s+(?:нов[\p{L}]*\s+)?(?:видео)?игр|(?:нов[\p{L}]*\s+(?:видео)?игр|геймплейн[\p{L}]*\s+трейлер|дат[\p{L}]*\s+выход|нов[\p{L}]*\s+(?:мисси|задани|квест)))/iu;
// Personal gameplay footage, exploration and small modding experiments are not news.
const CREATOR_ACTOR=/(?:\b(?:modders?|modding fan|YouTubers?|streamers?|bloggers?|content creators?|TikTokers?|influencers?|speedrunners?|player|fan|reddit user|gamer)\b|моддер|блогер|ютубер|стример|тиктокер|инфлюенсер|спидраннер|(?:один\s+игрок|отдельный\s+игрок|игрок(?=\s+(?:наш[её]л|обнаруж|прош[её]л|смог|опубликовал|показал|заметил|исследу)))|фанат|пользовател[\p{L}]*\s+(?:reddit|реддит))/iu;
const CREATOR_ACTION=/(?:\b(?:sneaks? into|sneaked into|infiltrates?|infiltrated|gets? inside|got inside|breaks? into|broke into|access(?:es|ed)?|explor(?:es?|ed|ing|ation)|load(?:s|ed|ing)? (?:a |the |an )?(?:hidden |unused |secret )?map|finds?|found|discovers?|discovered|notices?|noticed|uncovers?|uncovered|shows? off|showcased? (?:his|her|their|a personal)|plays? through|played through|beats?|beat|completes?|completed|recreates?|recreated|posts?|posted|uploads?|uploaded|shares?|shared|publishes?|published|releases? (?:his|her|their|a new|two|three) videos?|streams?|streamed|tests?|tested|experiments? with|modded|modifies?|modified|manages? to|managed to|uses? (?:a |an |the )?mod to|glitches? into|glitched into|sets? (?:a |the )?(?:speedrun|speedrunning)|speedrun(?:s|ning)?)\b|проник|пробрал|исследу|изуча|изучи|загрузил|загрузи|наш[её]л|обнаруж|заметил|показал|показыва|выложил|опубликовал|записал|снял|поделил|прош[её]л|победил|выполнил|попал|воссоздал|поэкспериментир|протестировал|смог|побил\s+рекорд)/iu;
const PERSONAL_FOOTAGE=/(?:\b(?:reaction videos?|reaction to|trailer reaction|let.s play|lets play|playthrough|personal gameplay|fan footage|fan videos?|stream highlights|stream clips?|gameplay clips?|speedrun videos?|watch (?:a |this |the )?(?:player|fan|modder|streamer|YouTuber))\b|реакци[\p{L}]*\s+на\s+трейлер|летспле|летс\s*плей|нарезк[\p{L}]*\s+стрим|ролик[\p{L}]*\s+(?:блогер|стример|моддер)|запис[\p{L}]*\s+прохождени)/iu;
function creatorAnecdote(text){
 return PERSONAL_FOOTAGE.test(text)||CREATOR_ACTOR.test(text)&&CREATOR_ACTION.test(text);
}

// Plot interpretation and player decisions are not news events.
const STORY_ANALYSIS=/(?:\b(?:ending(?:s)? explained|(?:plot|story|lore|character|relationship|romance|ending|narrative) (?:analysis|breakdown|theory|theories|explained|explanation|guide|speculation)|(?:best|secret|true|alternate|alternative|good|bad|hidden) endings?|(?:all|every) endings?|(?:how|whether|will|do|can|should) (?:[\w'’-]+\s+){0,9}(?:stay together|end up together|break up|fall in love|choose between|survive the ending)|(?:what happens|what will happen) (?:if|when|to)|(?:romance|relationship|dialogue|dialog) (?:choices?|options?|outcomes?)|(?:story|plot|ending) (?:choices?|outcomes?)|(?:choose|save|kill|betray|romance) (?:or |between )?[\w'’-]+ (?:or|vs\.?) [\w'’-]+)\b|(?:разбор|анализ|объяснени[\p{L}]*|теори[\p{L}]*|обсуждени[\p{L}]*|интерпретаци[\p{L}]*)\s+(?:сюжет|концов|финал|отношени|роман|персонаж|лора)|(?:сюжет|концовк[\p{L}]*|финал[\p{L}]*|отношени[\p{L}]*|роман[\p{L}]*)\s*[:—-]?\s*(?:разбор|анализ|объясн|теори|вариант|выбор)|(?:останутс[яь]|останутся ли|будут ли|будут)\s+(?:[\p{L}\p{N}]+\s+){0,6}вместе|(?:расстанутс[яь]|расстанутся ли|сойдутся ли|поженятся ли)|(?:как|можно ли)\s+(?:сохранить|развить|начать|завести|разорвать|улучшить)\s+(?:роман|отношени)|(?:что будет|что произойд[её]т)\s+если|(?:хорош[\p{L}]*|плох[\p{L}]*|секретн[\p{L}]*|лучш[\p{L}]*|альтернативн[\p{L}]*|истинн[\p{L}]*|все)\s+концовк|(?:романтическ[\p{L}]*|сюжетн[\p{L}]*|диалогов[\p{L}]*)\s+выбор)/iu;
const RELATIONSHIP_FOCUS=/(?:\b(?:relationship between|relationship of|romance between|romantic relationship|love story|love triangle|relationship dynamics|relationship arc|relationship system|relationship mechanics|romance options|relationship choices|relationship is (?:an? )?(?:unique|exclusive|central|important) (?:part|element|feature))\b|отношени[\p{L}]*\s+(?:между|джейсон[\p{L}]*|люси[\p{L}]*|геро[\p{L}]*|персонаж[\p{L}]*)|(?:роман|любовн[\p{L}]*\s+лини[\p{L}]*)\s+(?:между|джейсон[\p{L}]*|люси[\p{L}]*)|отношени[\p{L}]*.{0,80}(?:элемент[\p{L}]*|част[\p{L}]*|особенност[\p{L}]*)\s+сюжет)/iu;
const GTA_SIX=/(?:\b(?:GTA|Grand Theft Auto)[\s:_-]*(?:VI|6|six)(?![\p{L}\p{N}])|(?:ГТА|гранд\s+тефт\s+авто)[\s:_-]*(?:VI|6|шесть)(?![\p{L}\p{N}]))/iu;
const GTA_EVENT=/(?:\b(?:release date|launch date|official (?:trailer|gameplay|announcement)|gameplay (?:trailer|reveal)|(?:first|second|third|new) trailer|launches|released today|out now|delay(?:ed|s)?|postpon(?:ed|es)|cancel(?:led|ed)|PC version|PC release|system requirements|pre[- ]orders?|pricing|price|major outage|security breach|major update|(?:announces?|confirms?|reveals?)\s+(?:the |a |its )?(?:release|launch|gameplay|trailer|PC version|delay))\b|дат[\p{L}]*\s+(?:выход|релиз)|(?:официальн[\p{L}]*|нов[\p{L}]*|перв[\p{L}]*|втор[\p{L}]*|трет[\p{L}]*)\s+трейлер|геймплейн[\p{L}]*\s+трейлер|(?:перенос|перенес|перенёс|отмен|выш[еёллаи]|релиз|предзаказ|системн[\p{L}]*\s+требовани|цен[аыуе]|крупн[\p{L}]*\s+обновлени)|верси[\p{L}]*\s+(?:для\s+)?ПК)/iu;
function newsSlug(url){try{return decodeURIComponent(new URL(url).pathname).replace(/[-_/]+/g,' ');}catch{return '';}}
export function isGtaSix(article){
 const title=String(article?.title||''),lead=String(article?.description||'').slice(0,540);
 if(GTA_SIX.test(title+' '+newsSlug(article?.url)))return true;
 // A different game compared to GTA VI is not itself GTA VI news.
 if(/\b(?:like|unlike|inspired by|compared to|before|rival|competitor|instead of)\s+(?:GTA|Grand Theft Auto)\b/i.test(lead))return false;
 return GTA_SIX.test(lead)&&!REAL_GAME_HEADLINE.test(title);
}
export function gtaAllowance(history){
 if(!Array.isArray(history))return false;
 const recent=history.slice(0,19);
 return recent.length>=9&&!recent[0]?.gta&&recent.filter(x=>x?.gta).length+1<=Math.floor((recent.length+1)/10);
}

export function excludedContent(title,description='',url=''){
 const t=String(title||'').replace(/[\u2010-\u2015]/g,'-');
 const d=String(description||'').replace(/[\u2010-\u2015]/g,'-');
 const lead=d.split(/(?:[.!?]\s+|\n)/u).slice(0,2).join(' ').slice(0,900);
 let slug='';try{slug=decodeURIComponent(new URL(url).pathname).replace(/[-_/]+/g,' ');}catch{}
 // Any soundtrack-centered headline is excluded, including game soundtracks.
 if(MUSIC_EXPLICIT.test(t)||MUSIC_SUBJECT.test(t)||OTHER_MUSIC_EVENT.test(t))return 'music_content';
 if(INSTRUCTIONAL.test(t)||INSTRUCTIONAL.test(slug))return 'gameplay_guide';
 if(STORY_ANALYSIS.test(t)||STORY_ANALYSIS.test(slug)||RELATIONSHIP_FOCUS.test(t))return 'story_analysis';
 if(creatorAnecdote(t)||creatorAnecdote(slug))return 'creator_anecdote';
 if(!REAL_GAME_HEADLINE.test(t)){
  if(MUSIC_SUBJECT.test(lead)||MUSIC_FOCUS.test(lead)&&OTHER_MUSIC.test(t)||OTHER_MUSIC_EVENT.test(lead)||MUSIC_EXPLICIT.test(slug))return 'music_content';
  if(INSTRUCTIONAL.test(lead))return 'gameplay_guide';
  if(STORY_ANALYSIS.test(lead)||RELATIONSHIP_FOCUS.test(lead))return 'story_analysis';
  if(creatorAnecdote(lead))return 'creator_anecdote';
 }
 return null;
}

export function assessArticle(article){
  const title=String(article?.title||'');
  const body=String(article?.description||'');
  const combined=(title+' '+body).trim();
  if(title.length<9||!article?.url||!article?.source)return {eligible:false,reason:'missing_source'};
  if(has(title,/\b(sponsored|advertorial|opinion|rumor roundup|roundup of deals|best cheap games)\b/i))return {eligible:false,reason:'promotional_or_opinion'};
  // Ordinary merchandise announcements are shop ads, not game releases or gaming hardware.
  if(/\b(?:merch(?:andise)?|plush(?:ies)?|figurines?|collectible(?:s)?|apparel)\b/i.test(title)&&/\b(?:pre[- ]?order|available|shop|store|sale|buy|shipping)\b/i.test(title)&&!/\b(?:gameplay|game update|expansion|game release|new game|trailer)\b/i.test(title))return {eligible:false,reason:'merchandise_promotion'};
  const excluded=excludedContent(title,body,article.url);
  if(excluded)return {eligible:false,reason:excluded};
  if(isGtaSix(article)&&!GTA_EVENT.test(title)&&!GTA_EVENT.test(newsSlug(article.url))&&!/\b(?:free to keep|free weekend|open beta|free demo|free play days|adds? new missions?)\b/i.test(title))return {eligible:false,reason:'minor_gta_news'};
  if(offTopicProduct(title,body))return {eligible:false,reason:'non_gpu_product'};
  if(offTopicTechnology(title,body,article.source))return {eligible:false,reason:'non_game_technology'};
  const screen=screenTopic(title,body);
  if(screen==='blocked')return {eligible:false,reason:'non_game_screen_content'};
  if(screen==='adaptation'){
    const rumor=RUMOR.test(title)||/\b(?:reportedly|allegedly|unconfirmed|rumou?r suggests)\b/i.test(body);
    return {eligible:true,category:CATEGORIES[rumor?14:10],rumor};
  }
  const console=consoleTopic(article);
  if(console.kind==='blocked')return {eligible:false,reason:'minor_or_unverified_console_news'};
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
  else if(gpuTopic(title,body))c=6;
  else if(has(combined,/\b(record player count|concurrent players|sales record|best[- ]selling|player record|steam charts)\b/i))c=7;
  else if(has(combined,/\b(esports?|tournament|world championship|grand final)\b/i))c=11;
  else if(has(combined,/\b(ai npc|generative ai|ai[- ]powered game|artificial intelligence in games)\b/i))c=9;
  else if(has(combined,/\b(release date|launches on|launch date|out now|launches today|available now|now available|released today)\b/i))c=2;
  else if(has(combined,/\b(announc(?:es|ed|ement)?|unveil(?:s|ed)?|reveal(?:s|ed)?|debut trailer|new trailer|gameplay trailer)\b/i))c=3;
  else if(has(combined,/\b(gta|counter[- ]strike|cs2|dota 2|minecraft|pokemon|fortnite|call of duty|roblox|elden ring|assassin.s creed)\b/i))c=8;
  if(rumor)c=14;
  return {eligible:true,category:CATEGORIES[c],rumor,...(freeLaunch?{accessType:'free_to_play'}:{})};
}

// Distinguish content for an existing game from a new game/release announcement.
const UPDATE_TITLE=/(?:\b(?:updates?|patch(?:es|ed)?|hotfix(?:es)?|bug fixes|bugfix(?:es)?|patch notes|changelog|DLC|downloadable content|expansions?|add[- ]ons?|content drop|season\s+\d+|new season|season update|battle pass|balance changes|balancing changes|roadmap update|version\s+\d+(?:\.\d+)*|v\d+\.\d+(?:\.\d+)*|quality[- ]of[- ]life improvements?|now supports?|adds? (?:new |more )?(?:maps?|characters?|skins?|modes?|quests?|weapons?|features?|localization|localisation|Russian (?:language|voice))|(?:receives?|gets?) (?:a |an )?(?:new |major |free )?(?:map|mode|character|content))\b|обновлени|патч|хотфикс|исправлени[\p{L}]*\s+(?:ошиб|баг)|дополнени|нов[\p{L}]*\s+сезон|сезон\s+\d+|боев[\p{L}]*\s+пропуск|изменени[\p{L}]*\s+баланс|верси[\p{L}]*\s+\d|добав[\p{L}]*\s+(?:нов[\p{L}]*\s+)?(?:карт|персонаж|режим|скин|оружи|русск[\p{L}]*\s+(?:язык|озвучк)))/iu;
const NEW_GAME_TITLE=/(?:\b(?:new (?:video )?game|new (?:RPG|JRPG|shooter|platformer|rogueli(?:ke|te)|horror game|survival game|strategy game|adventure game|simulation game)|new IP|new title|standalone (?:game|sequel)|sequel|prequel|remake|remaster(?:ed)?|release date|launch date|launches|launching|releases|released|out now|available now|now available|coming to (?:Steam|PC|Epic Games|GOG)|(?:leaves|exits|graduates from) early access|gameplay (?:trailer|reveal)|game (?:announced|revealed))\b|нов[\p{L}]*\s+(?:видео)?игр|нов[\p{L}]*\s+(?:шутер|ролев[\p{L}]*\s+игр|стратеги)|сиквел|приквел|ремейк|ремастер|дат[\p{L}]*\s+(?:выход|релиз)|(?:выш[еёллаи]|выходит|выход|релиз|анонс)\s+(?:нов[\p{L}]*\s+)?(?:видео)?игр|геймплейн[\p{L}]*\s+трейлер)/iu;
const RELEASE_INFO_UPDATE=/\b(?:update on (?:the )?(?:game.s |its )?(?:release|launch|development)|(?:release|launch) date update|development update|updated release date)\b|обновил[\p{L}]*\s+дат[\p{L}]*\s+выход/iu;
const URGENT_UPDATE=/\b(?:critical (?:security|vulnerability|bug|exploit|fix)|security (?:breach|vulnerability|patch|fix)|game[- ]?breaking (?:bug|issue|crash|fix)|save[- ](?:file )?(?:corruption|loss)|(?:save|progress) (?:data )?(?:loss|corruption)|(?:major|widespread) outage|servers? down|emergency (?:security |server )?(?:patch|fix)|(?:mass|widespread) crashes)\b|критическ[\p{L}]*\s+(?:уязвимост|ошиб|сбо)|утечк[\p{L}]*\s+данн|потер[\p{L}]*\s+(?:сохранени|прогресс)|массов[\p{L}]*\s+(?:сбо|вылет)|серь[её]зн[\p{L}]*\s+уязвимост/iu;
const MAJOR_CONTENT=/\b(?:major (?:content )?update|massive update|large expansion|major expansion|story expansion|new campaign|new region|new chapter|free expansion)\b|крупн[\p{L}]*\s+(?:сюжетн[\p{L}]*\s+)?(?:обновлени|дополнени)|сюжетн[\p{L}]*\s+дополнени|нов[\p{L}]*\s+(?:кампани|регион)/iu;
const TECH_UPDATE=/\b(?:drivers?|firmware|system (?:software|update)|dashboard update|BIOS)\b|драйвер|прошивк|системн[\p{L}]*\s+обновлени/iu;
export function gameUpdateKind(article,editorial=assessArticle(article)){
 if(!editorial.eligible||playerBonusPriority(article,editorial)||eventRoundup(article))return 'none';
 const title=String(article?.title||''),lead=String(article?.description||'').split(/(?:[.!?]\s+|\n)/u)[0].slice(0,540);
 if(editorial.category===CATEGORIES[10]||gpuTopic(title,lead)&&TECH_UPDATE.test(title)||consoleTopic(article).kind==='console'&&TECH_UPDATE.test(title))return 'none';
 if(URGENT_UPDATE.test(title)||UPDATE_TITLE.test(title)&&URGENT_UPDATE.test(lead))return editorial.rumor?'routine':'urgent';
 if(RELEASE_INFO_UPDATE.test(title)&&!/\b(?:patch|DLC|expansion|hotfix)\b|патч|дополнени/iu.test(title))return 'none';
 if(/\bnew (?:video )?game\s*(?:and|&)\s*(?:an? )?(?:expansion|DLC)\b/i.test(title))return 'none';
 if(UPDATE_TITLE.test(title))return MAJOR_CONTENT.test(title+' '+lead)?'major':'routine';
 // A real new-game headline is not an update merely because an excerpt mentions one.
 if(NEW_GAME_TITLE.test(title)&&!UPDATE_TITLE.test(lead))return 'none';
 if(UPDATE_TITLE.test(lead)&&(!NEW_GAME_TITLE.test(title)||/\b(?:update|patch|DLC|expansion)\b.{0,45}\b(?:launches|released|out now|available)\b/i.test(lead)))return MAJOR_CONTENT.test(lead)?'major':'routine';
 if(editorial.category===CATEGORIES[4]&&!NEW_GAME_TITLE.test(title))return MAJOR_CONTENT.test(title+' '+lead)?'major':'routine';
 return 'none';
}
export function isLimitedGameUpdate(article,editorial=assessArticle(article)){
 const kind=gameUpdateKind(article,editorial);return kind==='routine'||kind==='major';
}
export function newGameNews(article,editorial=assessArticle(article)){
 return editorial.eligible&&!editorial.rumor&&gameUpdateKind(article,editorial)==='none'&&
 [CATEGORIES[1],CATEGORIES[2],CATEGORIES[3],CATEGORIES[8]].includes(editorial.category)&&
 (NEW_GAME_TITLE.test(String(article?.title||''))||RELEASE_INFO_UPDATE.test(String(article?.title||'')));
}
// Five limited updates per rolling 20 news posts, never in consecutive news slots.
export function updateAllowance(history){
 if(!Array.isArray(history))return false;
 const recent=history.slice(0,19);
 return recent.length>=3&&!recent[0]?.update&&recent.filter(x=>x?.update).length+1<=Math.floor((recent.length+1)/4);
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
 if(!editorial.eligible)return -2;
 if(playerBonusPriority(article,editorial))return 3;
 const update=gameUpdateKind(article,editorial);
 if(update==='urgent')return 2;
 if(update==='routine')return -1;
 if(update==='major')return 0;
 if(editorial.rumor)return 0;
 const title=String(article?.title||'');
 if(eventRoundup(article)||/\b(?:major outage|security breach|gamebreaking|studio closure|studio shuts|officially cancelled)\b/i.test(title))return 2;
 if(/\b(?:grand theft auto|GTA|resident evil|elden ring|witcher|cyberpunk|half[- ]life|final fantasy|monster hunter|call of duty|battlefield|forza|god of war|hollow knight|baldur.s gate|mass effect|silent hill|death stranding)\b/i.test(title)&&/\b(?:release date|launch date|trailer|gameplay reveal|delayed|announced|major update|launches|released)\b/i.test(title))return 2;
 if(rareProject(article))return 1;
 if(newGameNews(article,editorial))return 0.5;
 return 0;
}
