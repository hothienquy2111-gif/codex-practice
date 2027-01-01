import {createHash} from 'node:crypto';
import {mkdir,writeFile,readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {articlePath,escapeHtml as e,SITE,mediaPath,mediaReferences,normalizeArticle,publishable,readingTime,uid,validWebp} from '../../assets/guides/content.mjs';
import {header,footer,article,roundup} from '../../assets/guides/view.mjs';

const CSP="default-src 'self'; base-uri 'self'; object-src 'none'; script-src 'self' https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' https://urmpvtwmjsdptvhuains.supabase.co data: blob:; connect-src 'self' https://urmpvtwmjsdptvhuains.supabase.co; frame-src 'none'; form-action 'self'";
const jsonLd = x=>JSON.stringify(x).replaceAll('<','\\u003c');
const seoUrl = p=>SITE+p;
export const sha256 = body=>createHash('sha256').update(body).digest('hex');
const xmlDecl = '<?xml version="1.0" encoding="UTF-8"?>\n';
const articleSitemap = seoUrl('/cam-nang/sitemap.xml');
const indexOf = xml=>xml.indexOf('</sitemapindex>');

export function appendSitemap(xml){
 const index=indexOf(xml);
 if(index<0||index!==xml.lastIndexOf('</sitemapindex>')||!xml.includes('<sitemapindex '))throw Error('Invalid baseline sitemap index');
 if(xml.includes('<loc>'+articleSitemap+'</loc>'))return xml;
 return xml.slice(0,index)+'  <sitemap>\n    <loc>'+articleSitemap+'</loc>\n  </sitemap>\n'+xml.slice(index);
}

export function page({title,description='',url,noindex=false,og='',structured=[],body,job='',withProducts=false,preview=false}){
 return '<!doctype html>\n<html lang="vi">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'+
 '<meta http-equiv="Content-Security-Policy" content="'+e(CSP)+'">\n<title>'+e(title)+'</title>\n'+
 '<meta name="description" content="'+e(description)+'">\n'+(noindex||preview?'<meta name="robots" content="noindex,follow">\n':'')+
 (url?'<link rel="canonical" href="'+e(url)+'">\n<meta property="og:url" content="'+e(url)+'">\n':'')+
 '<meta property="og:title" content="'+e(title)+'">\n<meta property="og:description" content="'+e(description)+'">\n'+
 (og?'<meta property="og:image" content="'+e(og)+'">\n':'')+(job?'<meta name="am-guides-job" content="'+e(job)+'">\n':'')+
 '<link rel="icon" href="/favicon.ico"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/assets/guides/guides.css">\n'+
 structured.map(data=>'<script type="application/ld+json">'+jsonLd(data)+'</script>').join('\n')+
 '\n</head>\n<body class="guide-page">'+header+'<main id="noi-dung-chinh">'+body+'</main>'+footer+
 (withProducts?'<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js"></script><script src="/supabase-config.js"></script><script src="/assets/v3/product-card.js"></script>':'')+
 '<script type="module" src="/assets/guides/store.mjs"></script></body></html>\n';
}

export function record(a){
 return {title:a.title,slug:a.slug,description:a.description,cover_id:a.cover_id,cover_alt:a.cover_alt,
  category:a.category,category_slug:a.category_slug,minutes:readingTime(a.body),featured:a.featured,published_at:a.published_at};
}
function structured(a,url) {
 const entity={'@context':'https://schema.org','@type':'Article',headline:a.title,datePublished:a.published_at,dateModified:a.updated_at,
   image:seoUrl(mediaPath(a.cover_id)),description:a.description,author:{'@type':a.author==='Anh Minh Store'?'Organization':'Person',name:a.author},
   publisher:{'@type':'Organization',name:'Anh Minh Store',url:SITE},mainEntityOfPage:url};
 const crumb={'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
  ['Trang chủ',SITE+'/'],['Cẩm nang',SITE+'/cam-nang/'],[a.title,url]
 ].map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))};
 return [entity,crumb];
}
const date = x=>new Date(x).toISOString();
function viewRow(o){
 const a=normalizeArticle(o.doc);
 if(!publishable(a)||!uid(o.article_id)||typeof o.category!=='string'||!articlePath(o.category_slug))throw Error('Invalid public article');
 return {...a,category:o.category,category_slug:o.category_slug,published_at:date(o.published_at),updated_at:date(o.updated_at),
   article_id:o.article_id,job_id:o.job_id};
}

export function renderRelease(snapshot,{preview=false}={}){
 if(!snapshot||!Array.isArray(snapshot.rows)||snapshot.rows.length>500||!Array.isArray(snapshot.retired)||snapshot.retired.length>6000)
    throw Error('Invalid snapshot');
 const rows=snapshot.rows.map(viewRow).sort((a,b)=>b.published_at.localeCompare(a.published_at)||a.slug.localeCompare(b.slug));
 const cards=rows.map(record), categories=[...new Map(cards.map(a=>[a.category_slug,{slug:a.category_slug,name:a.category}])).values()];
 const paths=new Set();
 const files=new Map(),receipts=[],media=new Set();
 for(const a of rows){
   const p=articlePath(a.slug),url=seoUrl(p);
   if(paths.has(p))throw Error('Duplicate route');
   paths.add(p);
   for(const id of mediaReferences(a))media.add(id);
   const related=rows.filter(b=>a!==b&&a.category_id===b.category_id).slice(0,4).map(record);
   const out=page({title:a.seo_title||a.title,description:a.seo_description||a.description,url,job:a.job_id,
     noindex:a.noindex,og:seoUrl(mediaPath(a.og_id||a.cover_id)),structured:structured(a,url),
     withProducts:!!a.products.length,body:article(a,{related}),preview});
   files.set(p.slice(1)+'index.html',out);
   if(a.job_id)receipts.push({id:a.job_id,slug:a.slug,sha:sha256(out)});
 }
 for(const o of snapshot.retired){
   const p=articlePath(o.slug),dest=articlePath(o.to_slug);
   if(!p||p===dest||paths.has(p))throw Error('Invalid retired route');
   paths.add(p);
   const url=dest?seoUrl(dest):'';
   const body='<div class="guide-wrap guide-title"><h1>'+ (dest?'Bài viết đã chuyển địa chỉ':'Bài viết không còn công khai')+'</h1><p><a href="'+e(dest||'/cam-nang/')+'">'+(dest?'Đọc bài viết':'Về Cẩm nang')+'</a></p></div>';
   const out=page({title:'Cẩm nang | Anh Minh Store',noindex:true,url,job:o.job_id,body,preview});
   files.set(p.slice(1)+'index.html',out);
   if(o.job_id)receipts.push({id:o.job_id,slug:o.slug,sha:sha256(out)});
 }
 files.set('cam-nang/index.html',page({title:'Cẩm nang điện máy | Anh Minh Store',description:'Kinh nghiệm chọn mua, sử dụng và bảo dưỡng thiết bị gia đình.',
   url:seoUrl('/cam-nang/'),body:roundup(cards,categories),preview}));
 files.set('cam-nang/index.json',JSON.stringify({rows:cards,categories}));
 files.set('cam-nang/search.json',JSON.stringify(Object.fromEntries(rows.map(a=>[a.slug,
   (a.title+' '+a.description+' '+a.body).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replaceAll('đ','d').replace(/[^a-z0-9]+/g,'-')]))));
 files.set('cam-nang/sitemap.xml',xmlDecl+'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+(!preview?
   rows.filter(a=>!a.noindex).map(a=>'  <url><loc>'+e(seoUrl(articlePath(a.slug)))+'</loc><lastmod>'+e(a.updated_at.slice(0,10))+'</lastmod></url>\n').join(''):'')+'</urlset>\n');
 return {files,receipts,media};
}
async function main(){
 const [manifest,assets,output,baseline]=process.argv.slice(2);
 if(!manifest||!assets||!output||!baseline)throw Error('Usage: node scripts/guides/build.mjs MANIFEST PRIVATE_MEDIA NEW_OUTPUT BASELINE_SITEMAP');
 try{await stat(output);throw Error('Output directory already exists; supply a new artifact directory')}catch(err){if(err.code!=='ENOENT')throw err}
 const src=JSON.parse(await readFile(manifest,'utf8'));
 const {files,receipts,media}=renderRelease(src,{preview:src.preview===true});
 const index=appendSitemap(await readFile(baseline,'utf8'));
 for(const id of media){
   const bytes=await readFile(path.join(assets,id+'.webp'));
   if(!validWebp(bytes))throw Error('Invalid WebP: '+id);
   files.set(mediaPath(id).slice(1),bytes);
 }
 for(const [file,bytes] of files){
   const dest=path.join(output,file);
   await mkdir(path.dirname(dest),{recursive:true});await writeFile(dest,bytes);
 }
 await writeFile(path.join(output,'sitemap.xml'),index);
 // Never expose job receipts through the public artifact.
 await writeFile(output+'.receipts.json',JSON.stringify(receipts,null,2));
 console.log('Built '+src.rows.length+' article(s), '+media.size+' image(s).');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) await main();
