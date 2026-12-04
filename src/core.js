import { checkoutDestination } from './checkout.js';

export const MAX_BYTES=200000, MAX_PAGES=8;
export const enc=new TextEncoder();
export const slug=x=>typeof x==='string' && /^[a-z0-9][a-z0-9-]{0,39}$/.test(x);
export const revisionId=x=>typeof x==='string' && /^[a-f0-9]{32}$/.test(x);
export const filename=x=>typeof x==='string' && /^[a-z0-9][a-z0-9_-]{0,60}\.html$/.test(x);
export const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
export const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
export async function equal(a,b){if(typeof a!=='string'||typeof b!=='string')return false; const x=await sha(a),y=await sha(b);let d=0;for(let i=0;i<x.length;i++)d|=x.charCodeAt(i)^y.charCodeAt(i);return d===0;}
export function pack(files){
 if(!Array.isArray(files)||files.length<1||files.length>MAX_PAGES)throw Error('1 à 8 pages HTML attendues.');
 const names=new Set(); const clean=files.map(f=>{if(!f||!filename(f.name)||typeof f.html!=='string'||names.has(f.name))throw Error('Nom de page invalide ou dupliqué.');names.add(f.name);return {name:f.name,html:f.html};}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
 if(!names.has('index.html'))throw Error('Page index.html manquante.');
 const body=JSON.stringify(clean);if(enc.encode(body).length>MAX_BYTES)throw Error('Site trop volumineux : maximum 200 Ko.');return body;
}
const embeddedImage=/((?:<img\b[^<>]*?\s))src\s*=\s*(["'])data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})\2/gi;
function rasterSource(mime, bytes) {
 if(bytes.length<16||bytes.length%4!==0)return false;
 let head;
 try{head=atob(bytes.slice(0,16));}catch{return false;}
 if(mime==='png')return head.startsWith('\x89PNG\r\n\x1a\n');
 if(mime==='jpeg')return head.startsWith('\xff\xd8\xff');
 return head.startsWith('RIFF')&&head.slice(8)==='WEBP';
}
export function audit(body,{historical=false}={}){
 const pages=JSON.parse(body), names=new Set(pages.map(x=>x.name)), errors=[], warnings=[];
 for(const {name,html} of pages){
 const fail=x=>errors.push(`${name} : ${x}`);
 if(!/<html\b[^>]*\blang\s*=\s*["'][a-z-]+["']/i.test(html))fail('langue non déclarée');
 if(!/<title>\s*[^<\s][^<]*<\/title>/i.test(html))fail('titre absent');
 if((html.match(/<h1(?:\s|>)/gi)||[]).length!==1)fail('un titre H1 requis');
 if(!/<meta\b[^>]*name=["']description["'][^>]*content=["'][^"']+["']/i.test(html))fail('description absente');
 if(/<\s*(script|form|iframe|frame|object|embed|base|link|input|textarea|button|video|audio|foreignObject)\b/i.test(html)||/\bon[a-z]+\s*=/i.test(html)||/<meta\b[^>]*http-equiv/i.test(html))fail('contenu actif ou ressource non autorisée');
 if(/(?:@import|url\s*\()/i.test(html))fail('référence CSS externe ou non prise en charge');
 const media=html.replace(embeddedImage,(attribute,prefix,quote,mime,bytes)=>
  rasterSource(mime.toLowerCase(),bytes)?prefix:attribute);
 if(/\b(?:src|srcset|action|poster|ping)\s*=/i.test(media))fail('média externe ou attribut non pris en charge');
 const auditableLinks=html.replace(/(<a(?=[\s/>])[^<>]*?\s)href\s*=\s*(["'])([^"'<>]*)\2/gi,
  (match,prefix,quote,href)=>checkoutDestination(href,historical)?prefix:match);
 for(const m of auditableLinks.matchAll(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)){
 const raw=m[1]??m[2]??m[3]; if(!/^(?:#[a-zA-Z0-9_-]+|[a-z0-9][a-z0-9_-]{0,60}\.html(?:#[a-zA-Z0-9_-]+)?)$/.test(raw)){fail('lien non pris en charge');continue;} const target=raw.split('#')[0];if(target&&!names.has(target))fail('lien interne introuvable : '+target);
 }
 if(/noindex/i.test(html))warnings.push(`${name} : indexation interdite par le document source`);
 }
 return {ok:errors.length===0,errors,warnings,scope:'Contrôles structurels limités ; aucune certification juridique, visuelle ou de sécurité.'};
}
export const PUBLIC_CSP="sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

