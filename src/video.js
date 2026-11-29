// Only exact URLs explicitly cleared for republication by the owner are eligible.
// HEAD verifies size and content type. No video body is fetched by Workers.
export const MAX_VIDEO_BYTES=20000000;
// Only the HEAD verifier can create an in-process proof; strings alone are not proof.
const verified=new WeakSet();
export function verifiedVideoUrl(proof,env,article){return proof&&verified.has(proof)&&(!article||proof.articleUrl===article.url)&&isApprovedVideoUrl(proof.url,env)?proof.url:null;}
function safeVideoUrl(value){
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&/\.mp4$/i.test(u.pathname)?u.href:null;}catch{return null;}
}
export function videoUrls(markup){
 const out=[];
 for(const m of String(markup||'').matchAll(/<(?:media:content|enclosure|source|video)\b[^>]*>/gi)){
  const tag=m[0],type=tag.match(/\btype\s*=\s*["']([^"']+)["']/i)?.[1];
  if(type&&type.toLowerCase()!=='video/mp4')continue;
  const value=tag.match(/\b(?:url|src)\s*=\s*["']([^"']+)["']/i)?.[1];
  const u=safeVideoUrl(value?.replace(/&amp;/g,'&'));if(u&&!out.includes(u))out.push(u);if(out.length>=4)break;
 }
 return out;
}
export function isApprovedVideoUrl(url,env){return Boolean(safeVideoUrl(url)&&String(env.APPROVED_VIDEO_URLS||'').split(/\s+/).map(safeVideoUrl).includes(url));}
export async function approvedVideo(article,env,fetchFn=fetch){
 const allowed=new Set(String(env.APPROVED_VIDEO_URLS||'').split(/\s+/).map(safeVideoUrl).filter(Boolean));
 const url=(article.videoCandidates||[]).map(safeVideoUrl).find(x=>allowed.has(x));
 if(!url)return null;
 try{const r=await fetchFn(url,{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(3500)});
  const size=r.headers.get('content-length');await r.body?.cancel().catch(()=>{});
  if(!r.ok||!/^video\/mp4(?:;|$)/i.test(r.headers.get('content-type')||'')||!size||!/^\d+$/.test(size)||Number(size)<=0||Number(size)>MAX_VIDEO_BYTES)return null;
  const proof=Object.freeze({url,bytes:Number(size),articleUrl:article.url});verified.add(proof);return proof;
 }catch{return null;}
}
