import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {renderRelease,appendSitemap} from './build.mjs';
import {overlay} from './pages-artifact.mjs';
import {prepare} from './intake.mjs';
import {article,card} from '../../assets/guides/view.mjs';
import {GUIDE_AI_IMAGE_LABEL,renderMarkdown} from '../../assets/guides/content.mjs';
const cover='22222222-2222-4222-8222-222222222222';
const category='44444444-4444-4444-8444-444444444444';
const job='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const row=i=>({
 article_id:'10000000-0000-4000-8000-'+String(i).padStart(12,'0'),category:'Công nghệ Tivi',category_slug:'cong-nghe-tivi',
 published_at:'2027-01-01T00:00:00Z',updated_at:'2027-01-01T00:00:00Z',
 doc:{title:'Tivi thử '+i,slug:'tivi-thu-'+i,author:'QA',category_id:category,cover_id:cover,cover_alt:'Tivi minh họa',
  description:'Mô tả mẫu',body:'## Bảng\n\n| Mẫu | Giá trị |\n|---|---|\n| Kích cỡ | 43 |',featured:i===1,noindex:i===3},
 job_id:i===1?job:null
});
test('500 articles, one shared image and only indexable article URLs',()=>{
 const data=renderRelease({rows:Array.from({length:500},(_,i)=>row(i+1)),retired:[{slug:'tivi-cu-da-go'}]});
 assert.equal(data.files.size,505);
 assert.equal(data.media.size,1);
 assert.equal(data.receipts.length,1);
 assert.equal((data.files.get('cam-nang/sitemap.xml').match(/<loc>/g)||[]).length,499);
 assert(!data.files.get('cam-nang/sitemap.xml').includes('/tivi-thu-3/'));
 assert.equal((data.files.get('cam-nang/index.html').match(/data-guide-more/g)||[]).length,1);
 assert.match(data.files.get('cam-nang/tivi-cu-da-go/index.html'),/noindex,follow/);
 assert.throws(()=>renderRelease({rows:[row(1),row(1)],retired:[]}),/Duplicate route/);
});

test('overlay preserves baseline sitemap entries and only overlays guide output',async()=>{
 const tmp=await mkdtemp(path.join(tmpdir(),'am-guides-'));
 try{
  const site=path.join(tmp,'_site'),source=path.join(tmp,'generated');
  const baseline='<?xml version="1.0"?><sitemapindex xmlns="urn:site"><sitemap><loc>https://www.anhminhstore.io.vn/sitemap-products.xml</loc></sitemap></sitemapindex>';
  await mkdir(site);await writeFile(path.join(site,'sitemap.xml'),baseline);
  await writeFile(path.join(site,'index.html'),'outside CMS');
  const {files}=renderRelease({rows:[row(1)],retired:[]});
  for(const [file,content] of files){
   const p=path.join(source,file);await mkdir(path.dirname(p),{recursive:true});await writeFile(p,content);
  }
  assert.equal(await overlay(source,site),files.size);
  assert.equal(await readFile(path.join(site,'index.html'),'utf8'),'outside CMS');
  assert.equal(await readFile(path.join(site,'sitemap.xml'),'utf8'),appendSitemap(baseline));
  assert.equal(await overlay(source,site),files.size);
  assert.equal((await readFile(path.join(site,'sitemap.xml'),'utf8')).split('/cam-nang/sitemap.xml').length,2);
  await writeFile(path.join(source,'index.html'),'unexpected');
  await assert.rejects(overlay(source,site),/Unexpected publication file/);
 }finally{await rm(tmp,{recursive:true,force:true})}
});
test('AI proposal fills safe slug and resolves attachments, does not return publish state',()=>{
 const result=prepare({...row(1).doc,title:'Điện tử 2027',slug:'',cover_id:'main',
  sources:[{label:'Tài liệu',url:'https://example.com/reference'}]}, {main:{id:cover}});
 assert.equal(result.slug,'dien-tu-2027');
 assert.equal(result.cover_id,cover);
 assert(!('state' in result));
 assert.throws(()=>prepare({...row(1).doc,sources:[]}),/source/);
});

test('AI illustration attribution survives static build and admin preview, without article AI badge',()=>{
 const base=row(1);
 base.doc.body+='\n\n![Minh họa](/cam-nang/media/'+cover+'.webp "<ảnh & chú thích>")';
 base.doc.cover_caption='Màn hình minh họa';
 const output=renderRelease({rows:[base],retired:[]});
 const html=output.files.get('cam-nang/tivi-thu-1/index.html');
 const count=(str)=>str.split(GUIDE_AI_IMAGE_LABEL).length-1;
 assert.equal(count(html),2);
 assert.match(html,/Màn hình minh họa/);
 assert.match(html,/&lt;ảnh &amp; chú thích&gt;/);
 assert(!html.includes('Bài viết được biên soạn với sự hỗ trợ của AI'));
 assert.equal(count(output.files.get('cam-nang/index.html')),2); // featured and latest card
 const preview=article({...base.doc,category:base.category},{preview:true,cover:'blob:cover',images:{[cover]:'blob:body'}});
 assert.equal(count(preview),2);
 assert.match(preview,/src="blob:body"/);
 assert.equal(count(renderMarkdown('![Ảnh](/cam-nang/media/'+cover+'.webp)').html),1);
 assert.equal(count(renderMarkdown('![Ảnh](/cam-nang/media/'+cover+'.webp "'+GUIDE_AI_IMAGE_LABEL+'")').html),1);
 assert.equal(count(card({slug:'bai-khong-anh',title:'Không ảnh',description:'',category:'Khác',published_at:base.published_at,minutes:1})),0);
 assert.equal(count(article({title:'Không ảnh',description:'',author:'Anh Minh Store',body:'Nội dung kiến thức'},{preview:true,cover:''})),0);
});
