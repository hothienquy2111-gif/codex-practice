export const SITE = 'https://www.anhminhstore.io.vn';
export const slugValid = s => typeof s === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && s.length <= 100;
export const uid = s => typeof s === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s);
export const slugify = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .toLowerCase().replaceAll('đ','d').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100).replace(/-$/,'');
export const escapeHtml = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Cẩm nang V1 chỉ nhận ảnh minh họa AI; ảnh sản phẩm nằm ngoài thư viện này.
export const GUIDE_AI_IMAGE_LABEL = 'Ảnh minh họa được tạo bằng AI.';
export const AI_IMAGE_KIND = 'ai_illustration';
export function guideImageCaption(caption=''){
  const note=String(caption??'').trim();
  const same=note.replace(/[.。]+$/,'').toLocaleLowerCase('vi')===GUIDE_AI_IMAGE_LABEL.replace(/\.$/,'').toLocaleLowerCase('vi');
  return '<figcaption>'+(note&&!same?'<span>'+escapeHtml(note)+'</span>':'')+
    '<span class="guide-ai-image-note">'+GUIDE_AI_IMAGE_LABEL+'</span></figcaption>';
}
export const articlePath = s => slugValid(s)&&!['media','sitemap','index'].includes(s) ? '/cam-nang/'+s+'/' : '';
export const mediaPath = id => uid(id)?'/cam-nang/media/'+id.toLowerCase()+'.webp':'';
export const readingTime = body => Math.max(1,Math.ceil(String(body??'').trim().split(/\s+/).length/210));
export const dateLabel = d => new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'medium'}).format(new Date(d));
export function validWebp(bytes){
  if(!(bytes instanceof Uint8Array)||bytes.length<26||bytes.length>=200000)return false;
  const tag=i=>String.fromCharCode(...bytes.subarray(i,i+4));
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(tag(0)!=='RIFF'||tag(8)!=='WEBP'||v.getUint32(4,true)+8!==bytes.length)return false;
  let found=false, i=12;
  while(i+8<=bytes.length){
    const n=v.getUint32(i+4,true),name=tag(i),d=i+8;
    if(d+n>bytes.length||name==='ANIM'||name==='ANMF')return false;
    if(name==='VP8L'||name==='VP8 '){
      if(found)return false;
      let w,h;
      if(name==='VP8L'){
        if(n<5||bytes[d]!==0x2f)return false;
        const b=v.getUint32(d+1,true);w=(b&0x3fff)+1;h=((b>>>14)&0x3fff)+1;
      }else{
        if(n<10||bytes[d+3]!==0x9d||bytes[d+4]!==1||bytes[d+5]!==0x2a)return false;
        w=v.getUint16(d+6,true)&0x3fff;h=v.getUint16(d+8,true)&0x3fff;
      }
      if(!w||!h||w>4096||h>4096)return false;
      found=true;
    }
    i=d+n+(n%2);
  }
  return found&&i===bytes.length;
}
const imagePath=/^\/cam-nang\/media\/[a-f0-9-]{36}\.webp$/;
export function safeLink(url, internal=false) {
  if(typeof url!=='string'||url.length>600||/[\u0000-\u0020\\"'<>]/.test(url))return '';
  try{
    const u=new URL(url,SITE);
    if(url.startsWith('/')&&!url.startsWith('//')&&u.origin===SITE)return u.pathname+u.search+u.hash;
    return !internal&&url.startsWith('https://')&&!u.username&&!u.password ? u.href : '';
  }catch{return ''}
}
export const mediaReferences = a => [...new Set([a.cover_id,a.og_id,...[...String(a.body||'').matchAll(/\/cam-nang\/media\/([a-f0-9-]{36})\.webp/g)].map(x=>x[1])].filter(uid))];
const linked = (label,url) => url?'<a href="'+escapeHtml(url)+'" rel="noopener noreferrer">'+escapeHtml(label)+'</a>':escapeHtml(label);
function inline(s) {
  const tokens=/\[([^\]\n]+)\]\(([^)\n]+)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|\x60([^\x60\n]+)\x60/g;
  let last=0,out='';
  for(const m of s.matchAll(tokens)){
    out+=escapeHtml(s.slice(last,m.index));
    out+=m[1]!==undefined?linked(m[1],safeLink(m[2])):m[3]?'<strong>'+escapeHtml(m[3])+'</strong>':
      m[4]?'<em>'+escapeHtml(m[4])+'</em>':'<code>'+escapeHtml(m[5])+'</code>';
    last=m.index+m[0].length;
  }
  return out+escapeHtml(s.slice(last));
}

export function renderMarkdown(body) {
  const lines=String(body??'').replace(/\r/g,'').split('\n');
  const toc=[],used=new Map(),html=[];
  const push=(tag,content)=>html.push('<'+tag+'>'+content+'</'+tag.split(' ')[0]+'>');
  const listMark=/^(?:[-*] |\d+\. )/;
  const tableCells=line=>line.trim().replace(/^\||\|$/g,'').split('|').map(c=>c.trim());
  const image=/^!\[([^\]]*)\]\((\/cam-nang\/media\/[a-f0-9-]{36}\.webp)(?: "([^"]*)")?\)$/;
  const heading=/^(#{2,4}) (.+)$/;
  const isBlock=l=>!l.trim()||heading.test(l)||listMark.test(l)||/^(?:> |!\[|\|)/.test(l);
  for(let i=0;i<lines.length;){
    const l=lines[i++].trim();
    if(!l)continue;
    const h=l.match(heading),img=l.match(image);
    if(h){
      const tag='h'+h[1].length,base=slugify(h[2])||'muc';
      const seq=(used.get(base)||0)+1;used.set(base,seq);
      const id='m-'+base+(seq===1?'':'-'+seq);
      toc.push({id,label:h[2],level:h[1].length});
      push(tag+' id="'+id+'"',inline(h[2]));continue;
    }
    if(img&&imagePath.test(img[2])){
      push('figure','<img src="'+escapeHtml(img[2])+'" alt="'+escapeHtml(img[1])+'" loading="lazy" decoding="async">'+
        guideImageCaption(img[3]));continue;
    }
    if(listMark.test(l)){
      const type=/^\d/.test(l)?'ol':'ul';
      const items=[l.replace(listMark,'')];
      while(i<lines.length&&listMark.test(lines[i].trim())&&(/^\d/.test(lines[i].trim())===(type==='ol')))
        items.push(lines[i++].trim().replace(listMark,''));
      push(type,items.map(x=>'<li>'+inline(x)+'</li>').join(''));continue;
    }
    if(l.startsWith('> ')){
      const quote=[l.slice(2)];
      while(lines[i]?.startsWith('> '))quote.push(lines[i++].slice(2));
      const notice=quote[0].match(/^\[(LƯU Ý|CÔNG NGHỆ|FAQ)\] ?(.*)$/);
      if(notice){quote[0]=notice[2];push('aside class="guide-note"','<strong>'+notice[1]+'</strong><p>'+quote.map(inline).join('<br>')+'</p>');}
      else push('blockquote',quote.map(inline).join('<br>'));
      continue;
    }
    if(l.startsWith('|')&&/^[|:\-\s]+$/.test(lines[i]||'')&&lines[i]?.includes('-')){
      i++;
      const cells=tableCells(l);
      const row=(line,tag)=>'<tr>'+line.map(c=>'<'+tag+(tag==='th'?' scope="col"':'')+'>'+inline(c)+'</'+tag+'>').join('')+'</tr>';
      let rows='';
      while(lines[i]?.trim().startsWith('|')){
        const c=tableCells(lines[i++]);rows+=row(cells.map((_,index)=>c[index]||''),'td');
      }
      push('div class="guide-table" tabindex="0"','<table><thead>'+row(cells,'th')+'</thead><tbody>'+rows+'</tbody></table>');continue;
    }
    const paragraph=[l];
    while(i<lines.length&&!isBlock(lines[i].trim()))paragraph.push(lines[i++].trim());
    push('p',inline(paragraph.join(' ')));
  }
  return {html:html.join('\n'),toc};
}

export function normalizeArticle(input) {
  const fields={title:160,description:320,slug:100,author:100,body:120000,seo_title:90,seo_description:220,
    keyword:160,intent:80, canonical:600,cover_alt:240,cover_caption:240};
  const out={sources:[],links:[]};
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid article');
  for(const [key,limit] of Object.entries(fields)){
    const value=input[key]??'';
    if(typeof value!=='string'||value.length>limit)throw Error(key);
    out[key]=value.trim();
  }
  if(!out.title||!articlePath(out.slug))throw Error('title/slug');
  for(const k of ['category_id','cover_id','og_id']){
    if(input[k]&&!uid(input[k]))throw Error(k);
    out[k]=input[k]?.toLowerCase()||null;
  }
  if(out.canonical && out.canonical!==SITE+articlePath(out.slug))throw Error('canonical');
  out.featured=input.featured===true;
  out.noindex=input.noindex===true;
  for(const [key,internal] of [['sources',false],['links',true]]){
    const values=input[key]??[];
    if(!Array.isArray(values)||values.length>25)throw Error(key);
    out[key]=values.map(o=>{
      const url=safeLink(o?.url,internal);
      if(!url||typeof o.label!=='string'||!o.label.trim()||o.label.length>140)throw Error(key);
      return {url,label:o.label.trim()};
    });
  }
  const products=input.products??[];
  if(!Array.isArray(products)||products.length>8||products.some(p=>typeof p!=='string'||!p.trim()||p.length>180))throw Error('products');
  out.products=[...new Set(products)];
  return out;
}

export function publishable(a){
  return Boolean(a.author&&a.description&&a.body&&a.category_id&&a.cover_id&&a.cover_alt);
}

export function suggestDraft(input){
  const cut=(value,len)=>value.length<=len?value:value.slice(0,len-1).replace(/\s+\S*$/u,'')+'…';
  const sample=String(input.body??'').split(/\r?\n/).find(x=>x.trim()&&!/^\s*[#!>|*\-]/.test(x))||'';
  const excerpt=sample.replace(/<[^>]*>|\[[^\]]+\]\([^)]+\)|[*_`]/g,' ').replace(/\s+/g,' ').trim();
  const description=input.description||cut(excerpt,250);
  return {...input,description,slug:input.slug||slugify(input.title),
    seo_title:input.seo_title||cut(String(input.title??'').trim(),90),
    seo_description:input.seo_description||cut(String(description).trim(),160)};
}
