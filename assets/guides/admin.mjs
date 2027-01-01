import {escapeHtml as e,slugify,articlePath,SITE,mediaReferences,mediaPath,AI_IMAGE_KIND} from './content.mjs';
import {compressWebp} from './image.mjs';
import {article} from './view.mjs';

const states={review:'Chờ duyệt AI',draft:'Bản nháp',rejected:'Đã từ chối',trash:'Thùng rác'};
const localDate=(url)=>new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(url));
const b=(label,action,extra='')=>'<button type="button" data-action="'+action+'" '+extra+'>'+label+'</button>';
const linkRows=s=>s.split(/\r?\n/).filter(l=>l.trim()).map(l=>{
 const at=l.indexOf('|');
 return at<0?{label:l.trim(),url:l.trim()}:{label:l.slice(0,at).trim(),url:l.slice(at+1).trim()};
});
const csv=x=>'"'+(/^\s*[=+\-@\t\r]/.test(String(x))?"'":"")+String(x).replaceAll('"','""')+'"';
const bytes=async blob=>{
 const v=new Uint8Array(await blob.arrayBuffer());
 let s='';
 for(let i=0;i<v.length;i+=8192)s+=String.fromCharCode(...v.subarray(i,i+8192));
 return btoa(s);
};

export function guideRequestFailure(status,detail){
 if(status===401||status===403)return {
   message:'Không thể xác minh quyền quản trị Cẩm nang. Hãy xác minh lại phiên Admin.',
   reverify:true
 };
 if(status===0)return {message:'Không kết nối được Cẩm nang. Kiểm tra mạng rồi thử lại.'};
 if(status>=500)return {message:'Dịch vụ Cẩm nang tạm thời không phản hồi. Vui lòng thử lại.'};
 const messages={
   'Duplicate slug':'Slug đã tồn tại.',
   'Duplicate content':'Nội dung trùng một bài hiện có.',
   'Research sources required':'Thêm nguồn tham khảo đã kiểm chứng trước khi xuất bản.',
   'Incomplete article':'Cần danh mục đang bật, tác giả, nội dung, mô tả, ảnh bìa và alt text.'
 };
 return {message:(Object.hasOwn(messages,detail)?messages[detail]:detail)||'Không thực hiện được thao tác Cẩm nang.'};
}

export function mount(host,client,signal){
 let categories=[],snapshot=null,page=0,active=null,pane='list',busy=false,mediaPurpose='cover',mediaPage=0;
 const picked=new Map(),urls=new Map();
 const revoke=()=>{
  for(const url of urls.values())URL.revokeObjectURL(url);
  urls.clear();
 };
 signal.addEventListener('abort',revoke,{once:true});
 const q=(s,scope=host)=>scope.querySelector(s);
 const options=(includeAll=false)=>'<option value="">'+(includeAll?'Tất cả':'Chọn danh mục')+'</option>'+
   categories.map(c=>'<option value="'+e(c.id)+'">'+e(c.name)+(c.archived?' · đang ẩn':'')+'</option>').join('');
 host.innerHTML='<div class="guide-cms"><div class="guide-cms-bar"><h2>Cẩm nang</h2>'+
  b('Bài viết','articles')+b('Hàng chờ AI','intake')+b('Danh mục','categories')+b('Thư viện ảnh','library')+b('Bài viết mới','new','class="guide-primary"')+
  '</div><p class="guide-cms-status" role="status" aria-live="polite"></p>'+
  b('Xác minh lại phiên','reverify','hidden')+'<div data-cms-view></div>'+
  '<dialog aria-label="Xem trước bài viết"><div class="guide-cms-bar">'+b('Desktop','desktop')+b('Mobile','mobile')+b('Đóng','close-preview')+
  '</div><div class="guide-cms-preview"></div></dialog></div>';
 const status=q('[role=status]'),reverify=q('[data-action=reverify]'),view=q('[data-cms-view]'),dialog=q('dialog');
 const say=(s,auth=false)=>{if(!signal.aborted){status.textContent=s;reverify.hidden=!auth;}};
 const req=async(op,args={})=>{
   const {data,error}=await client.functions.invoke('guides-cms',{body:{...args,op},signal});
   if(!error)return data;
   const detail=await error.context?.json?.().catch(()=>null);
   const failure=guideRequestFailure(Number(error.context?.status||error.status||0),detail?.error);
   throw Object.assign(Error(failure.message),{reverify:failure.reverify});
 };
 const run=async action=>{
   if(busy||signal.aborted)return;
   busy=true;host.setAttribute('aria-busy','true');say('');
   try{await action()}catch(err){say(err.message||'Có lỗi khi xử lý.',err.reverify);}
   finally{busy=false;host.setAttribute('aria-busy','false');}
 };
 const stateLabel=r=>r.job_id?(r.job_phase==='built'?'Đang triển khai HTML':r.job_action==='withdraw'?'Đang chờ gỡ':r.target_at&&Date.parse(r.target_at)>Date.now()?'Hẹn '+localDate(r.target_at):'Chờ build HTML'):
   r.live_rev?(r.live_rev===r.current_rev?'Đã xuất bản':'Đã xuất bản · có bản nháp mới'):states[r.state]||r.state;
 const getFilters=()=>({q:'',category:'',state:'',since:'',until:'',...Object.fromEntries(new FormData(q('[data-list-form]')))});
 const mode=(isIntake=false)=>{
   pane='list';page=0;picked.clear();
   view.innerHTML='<form class="guide-cms-bar" data-list-form><label>Tìm bài viết<input type="search" name="q" maxlength="100"></label>'+
     '<label>Danh mục<select name="category">'+options(true)+'</select></label><label>Trạng thái<select name="state"><option value="">Tất cả</option>'+
     Object.entries({...states,live:'Đã xuất bản',queued:'Chờ phát hành'}).map(([k,x])=>'<option value="'+k+'">'+x+'</option>').join('')+
     '</select></label><label>Từ ngày<input type="date" name="since"></label><label>Đến ngày<input type="date" name="until"></label>'+
     '<button type="submit">Lọc</button>'+b('Xuất CSV','csv')+'</form><p data-cms-count></p><div class="guide-cms-bar">'+
     b('Duyệt bài đã chọn','batch')+b('Bỏ chọn','clear')+'<span data-selection></span></div><div class="guide-cms-scroll"><table class="guide-cms-table">'+
     '<thead><tr><th scope="col">Chọn</th><th scope="col">Tiêu đề</th><th scope="col">Danh mục</th><th scope="col">Trạng thái</th><th scope="col">Ngày đăng</th></tr></thead><tbody></tbody></table></div>'+
     '<div class="guide-cms-bar">'+b('Trang trước','prev')+'<span data-page-number></span>'+b('Trang sau','next')+'</div>';
   if(isIntake)q('select[name=state]').value='review';
 };
 const selection=()=>{
   if(pane==='list'){
     q('[data-selection]').textContent=picked.size?picked.size+' bài đã chọn':'Chưa chọn bài';
     q('[data-action=batch]').disabled=!picked.size;
   }
 };
 async function list(){
   snapshot=await req('list',{...getFilters(),page});
   if(signal.aborted)return;
   const s=snapshot.stats;
   const statistic=Object.entries(s.categories||{}).map(([id,n])=>categories.find(c=>c.id===id)?.name+': '+n).filter(x=>!x.startsWith('undefined'));
   q('[data-cms-count]').textContent='Tổng '+s.all+' · Đã xuất bản '+s.live+' · Nháp '+s.draft+' · Chờ phát hành '+s.queued+' · Chờ duyệt '+s.review+
      (statistic.length?' | '+statistic.join(' · '):'');
   q('tbody').innerHTML=snapshot.rows.map(r=>'<tr><td>'+(r.state==='review'?'<input type="checkbox" data-review="'+e(r.id)+'" aria-label="Chọn '+e(r.title)+'" '+(picked.get(r.id)===r.current_rev?'checked':'')+'>':'')+
     '</td><td>'+b(e(r.title),'open','data-id="'+e(r.id)+'"')+'</td><td>'+e(categories.find(c=>c.id===r.category_id)?.name||'—')+
     '</td><td>'+e(stateLabel(r))+'</td><td>'+e(r.first_published?localDate(r.first_published):'—')+'</td></tr>').join('')||
     '<tr><td colspan="5">Không có bài trong bộ lọc.</td></tr>';
   q('[data-page-number]').textContent=(page+1)+' / '+Math.max(1,Math.ceil(snapshot.count/25));
   q('[data-action=prev]').disabled=page===0;q('[data-action=next]').disabled=(page+1)*25>=snapshot.count;
   selection();
 }
 function field(k,name,d,type='text',max=240){
   return '<label>'+name+'<input name="'+k+'" type="'+type+'" value="'+e(d[k])+'" maxlength="'+max+'"></label>';
 }
 function textarea(k,name,value,max=4000){
   return '<label class="guide-cms-wide">'+name+'<textarea name="'+k+'" maxlength="'+max+'">'+e(value)+'</textarea></label>';
 }
 const linkString=l=>(l||[]).map(x=>x.label+' | '+x.url).join('\n');
 function editor(a){
   pane='editor';active=a;
   const d=a?.doc||{};
   const job=a?.job;const locked=a&&['trash','rejected'].includes(a.state);
   view.innerHTML='<div class="guide-cms-bar">'+b('Về danh sách','articles')+'<strong>'+
    e(a?(states[a.state]||a.state)+(a.live_rev?' · Có bản công khai':''):'Bài viết mới')+'</strong></div>'+
    (job?'<p role="status">'+e(job.phase==='built'?'Đang triển khai HTML':job.action==='withdraw'?'Chờ gỡ bài':('Chờ build · '+localDate(job.target_at)))+'</p>':'')+
    '<form data-editor><fieldset class="guide-cms-fields" '+(locked?'disabled':'')+'><legend>Nội dung bài viết</legend>'+
    field('title','Tiêu đề',d,'text',160)+'<label>Danh mục<select name="category_id">'+options()+'</select></label>'+
    field('slug','Slug',d,'text',100)+field('author','Tác giả / đơn vị biên soạn',{author:'Anh Minh Store',...d},'text',100)+
    textarea('description','Mô tả ngắn',d.description,320)+
    '<div class="guide-cms-wide guide-cms-bar" aria-label="Định dạng bài viết">'+
     [['H2','h2'],['H3','h3'],['H4','h4'],['B','bold'],['I','italic'],['Danh sách','list'],['Đánh số','numbered'],['Bảng','table'],['Liên kết','link'],
      ['Trích dẫn','quote'],['Lưu ý','note'],['Công nghệ','tech'],['FAQ','faq'],['Ảnh','body-image']].map(([x,y])=>b(x,y)).join('')+
    '</div><label class="guide-cms-wide">Nội dung Markdown<textarea class="guide-markdown" name="body" maxlength="120000">'+e(d.body)+'</textarea></label>'+
    '<label class="guide-cms-wide">Nhập tệp Markdown<input type="file" accept=".md,text/markdown,text/plain" data-md></label>'+
    '<div class="guide-cms-bar guide-cms-wide">'+b('Chọn ảnh bìa','cover')+b('Chọn ảnh Open Graph','og')+'</div>'+
    '<input type="hidden" name="cover_id" value="'+e(d.cover_id)+'"><input type="hidden" name="og_id" value="'+e(d.og_id)+'">'+
    field('cover_alt','Alt ảnh bìa',d)+field('cover_caption','Chú thích ảnh bìa (AI được ghi tự động)',d)+
    textarea('sources','Nguồn tham khảo (mỗi dòng: tên | URL)',linkString(d.sources))+
    textarea('links','Liên kết nội bộ (mỗi dòng: tên | URL)',linkString(d.links))+
    '<div class="guide-cms-wide"><label>Sản phẩm liên quan<input name="product_query" type="search" maxlength="100"></label>'+
     b('Tìm sản phẩm','find-products')+' <div data-product-results class="guide-cms-bar"></div></div>'+
    field('products','ID sản phẩm liên quan, phân cách bằng dấu phẩy',{products:(d.products||[]).join(', ')},'text',1500)+
    '<label><span><input type="checkbox" name="featured" '+(d.featured?'checked':'')+'> Bài nổi bật</span></label>'+
    '</fieldset><details><summary>SEO và lập chỉ mục</summary><fieldset class="guide-cms-fields" '+(locked?'disabled':'')+'><legend>Metadata</legend>'+
    field('seo_title','SEO title',d,'text',90)+field('seo_description','Meta description',d,'text',220)+
    field('canonical','Canonical',d,'url',600)+field('keyword','Từ khóa mục tiêu',d,'text',160)+
    field('intent','Search intent',d,'text',80)+'<label><span><input type="checkbox" name="noindex" '+(d.noindex?'checked':'')+'> Không lập chỉ mục</span></label>'+
    '<div data-seo-preview class="guide-cms-wide"></div></fieldset></details>'+
    '<div class="guide-cms-bar"><label>Lịch xuất bản (giờ Việt Nam)<input type="datetime-local" name="at"></label>'+
      (locked?b('Khôi phục','restore'):'<button class="guide-primary" type="submit">Lưu nháp</button>'+b('Xem trước','preview'))+
      (a?.state==='review'?b('Duyệt hồ sơ','approve')+b('Từ chối','reject'):'')+
      (a?.state==='draft'&&!job?b('Xếp lịch xuất bản','publish')+(a.live_rev?b('Gỡ xuất bản','withdraw'):''):'')+
      (job?.phase==='waiting'?b('Hủy lịch','cancel'):'')+
      (a&&!locked?b('Nhân bản','duplicate'):'')+
      (a&&!a.live_rev&&!job&&a.state!=='trash'?b('Chuyển vào thùng rác','trash'):'')+'</div></form>'+
    (a?'<details><summary>Phiên bản</summary><ul>'+a.revisions.map(r=>'<li>'+e('v'+r.rev+' · '+localDate(r.created_at)+' · '+r.title)+
      (!locked&&r.rev!==a.current_rev?' '+b('Khôi phục','restore-revision','data-rev="'+r.rev+'"'):'')+'</li>').join('')+'</ul></details>':'');
   q('[name=category_id]').value=d.category_id||'';
   seo();
 }
 function seo(){
   const f=q('[data-editor]').elements;
   q('[data-seo-preview]').innerHTML='<small>'+e(SITE+articlePath(f.slug.value))+'</small><h3>'+e(f.seo_title.value||f.title.value)+'</h3><p>'+e(f.seo_description.value||f.description.value)+'</p>';
 }
 function readDoc(){
   const f=q('[data-editor]');
   const d=Object.fromEntries(new FormData(f));
   delete d.at;delete d.product_query;
   d.sources=linkRows(d.sources);d.links=linkRows(d.links);
   d.products=d.products.split(',').map(x=>x.trim()).filter(Boolean);
   d.featured=!!d.featured;d.noindex=!!d.noindex;
   return d;
 }
 async function save(){
   const data=await req('save',{id:active?.id,rev:active?.current_rev,doc:readDoc()});
   active=await req('get',{id:data.id});
   return active;
 }
 const open=async id=>editor(await req('get',{id}));
 async function preview(){
   const d=readDoc();
   const images={};
   await Promise.all(mediaReferences(d).map(async id=>{
     try{
       if(!urls.has(id)){
         const data=await req('read-image',{id});
         const blob=new Blob([Uint8Array.from(atob(data.image),c=>c.charCodeAt(0))],{type:'image/webp'});
         if(!signal.aborted)urls.set(id,URL.createObjectURL(blob));
       }
       images[id]=urls.get(id);
     }catch{ /* An unavailable image does not hide the text preview. */ }
   }));
   if(signal.aborted)return;
   q('.guide-cms-preview').innerHTML=article({...d,category:categories.find(c=>c.id===d.category_id)?.name||''},
     {preview:true,cover:images[d.cover_id]||'',images});
   dialog.showModal();
 }
 function categoryForm(c={}){
   return '<form data-cat class="guide-cms-bar"><input type="hidden" name="id" value="'+e(c.id)+'">'+
    field('name','Tên danh mục',c,'text',90)+field('slug','Slug',c,'text',100)+
    field('position','Thứ tự',{position:0,...c},'number')+
    '<label><span><input type="checkbox" name="archived" '+(c.archived?'checked':'')+'> Ẩn</span></label><button type="submit">Lưu</button></form>';
 }
 async function categoryList(){
   pane='categories';categories=await req('categories');
   view.innerHTML='<h3>Danh mục</h3>'+categoryForm()+categories.map(c=>'<details><summary>'+e(c.name)+(c.archived?' · đang ẩn':'')+'</summary>'+categoryForm(c)+'</details>').join('');
 }
 const formats={
  h2:['\n## ','\n','Tiêu đề'],h3:['\n### ','\n','Tiêu đề'],h4:['\n#### ','\n','Tiêu đề'],
  bold:['**','**','Chữ đậm'],italic:['*','*','Chữ nghiêng'],list:['\n- ','\n','Mục danh sách'],
  numbered:['\n1. ','\n','Mục danh sách'],table:['\n','\n','| Tiêu chí | So sánh |\n| --- | --- |\n| Mục | Giá trị |'],
  link:['[','](https://example.com)','Tên liên kết'],quote:['\n> ','\n','Trích dẫn'],note:['\n> [LƯU Ý] ','\n','Nội dung'],
  tech:['\n> [CÔNG NGHỆ] ','\n','Nội dung'],faq:['\n## Câu hỏi thường gặp\n\n> [FAQ] ','\n','Câu hỏi và câu trả lời'],
 };
 function insert([begin,end,fallback]){
   const t=q('[name=body]'),start=t.selectionStart,z=t.selectionEnd;
   t.setRangeText(begin+(t.value.slice(start,z)||fallback)+end,start,z,'end');t.focus();
 }
 function library(purpose,standalone=false){
   mediaPurpose=purpose;mediaPage=0;
   const form='<p>Thư viện chỉ nhận ảnh minh họa do AI tạo. Chú thích AI được hiển thị tự động khi xem trước và xuất bản. Ảnh sản phẩm thật sử dụng từ catalog.</p><form class="guide-cms-bar" data-upload><label>Ảnh mới<input name="file" type="file" accept="image/png,image/jpeg,image/webp,image/avif" required></label>'+
       '<label>Alt text<input name="alt" maxlength="240"></label><label>Chú thích bổ sung<input name="caption" maxlength="240"></label>'+
       '<label><span><input type="checkbox" name="ai_illustration" required> Ảnh AI, không phải ảnh sản phẩm hay kết quả thử nghiệm thực tế</span></label>'+
       '<button type="submit">Nén và tải lên</button></form>'+
     '<form class="guide-cms-bar" data-image-search><label>Tìm ảnh<input name="q" type="search" maxlength="100"></label><button type="submit">Tìm</button></form>'+
     '<div class="guide-cms-scroll" data-media-results></div><div class="guide-cms-bar">'+b('Trang ảnh trước','media-prev')+b('Trang ảnh sau','media-next')+'</div>';
   if(standalone){pane='media';view.innerHTML='<h3>Thư viện ảnh</h3>'+form;}
   else{
     q('[data-media-inline]')?.remove();
     const box=document.createElement('details');box.open=true;box.dataset.mediaInline='';
     box.innerHTML='<summary>Chọn ảnh</summary>'+form;view.append(box);box.scrollIntoView({block:'nearest'});
   }
 }
 async function mediaList(){
   const term=q('[data-image-search] [name=q]').value;
   const rows=await req('media',{q:term,page:mediaPage});
   q('[data-media-results]').innerHTML=rows.length?'<table class="guide-cms-media"><thead><tr><th>Ảnh</th><th>Tên & dung lượng</th><th>Alt và chú thích</th><th></th></tr></thead><tbody>'+
    rows.map(r=>'<tr><td><img width="92" height="55" loading="lazy" data-media-id="'+e(r.id)+'" alt="'+e(r.alt)+'"></td><td>'+e(r.file_name)+' · '+Math.ceil(r.bytes/1000)+' KB</td>'+
    '<td>'+e(r.alt)+'<br>'+e(r.caption)+'</td><td>'+(mediaPurpose?b('Dùng ảnh','use-image','data-id="'+e(r.id)+'" data-alt="'+e(r.alt)+'" data-caption="'+e(r.caption)+'"'):'')+'</td></tr>').join('')+'</tbody></table>':'<p>Chưa có ảnh.</p>';
   q('[data-action=media-prev]').disabled=mediaPage===0;q('[data-action=media-next]').disabled=rows.length<25;
   const images=[...view.querySelectorAll('[data-media-id]')];
   const observer=new IntersectionObserver(entries=>{
     for(const {target,intersectionRatio} of entries){
       if(!intersectionRatio)continue;
       observer.unobserve(target);
       const id=target.dataset.mediaId;
       void (async()=>{
         if(!urls.has(id)){
           const r=await req('read-image',{id});
           if(!signal.aborted)urls.set(id,URL.createObjectURL(new Blob([Uint8Array.from(atob(r.image),c=>c.charCodeAt(0))],{type:'image/webp'})));
         }
         if(target.isConnected&&urls.has(id))target.src=urls.get(id);
       })().catch(()=>{});
     }
   });
   images.forEach(i=>observer.observe(i));
   signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
 }
 async function exportCsv(){
   const filters=getFilters(),rows=[];
   for(let p=0;p<24&&!signal.aborted;p++){
     const result=await req('list',{...filters,page:p});
     rows.push(...result.rows);
     if((p+1)*25>=result.count)break;
   }
   const content=[['Tiêu đề','Slug','Trạng thái','Ngày đăng'],...rows.map(r=>[r.title,r.slug,stateLabel(r),r.first_published||''])]
      .map(row=>row.map(csv).join(',')).join('\n');
   const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\uFEFF'+content],{type:'text/csv;charset=utf-8'}));
   link.download='cam-nang.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
 }

 host.addEventListener('submit',event=>{
   const f=event.target; if(!f.matches('form'))return;
   event.preventDefault();
   void run(async()=>{
     if(f.matches('[data-list-form]')){page=0;picked.clear();await list();}
     if(f.matches('[data-editor]')){editor(await save());say('Đã lưu phiên bản. Chưa xuất bản.');}
     if(f.matches('[data-cat]')){
       const d=Object.fromEntries(new FormData(f)); await req('category-save',{...d,id:d.id||null,position:Number(d.position),archived:!!d.archived});await categoryList();say('Đã lưu danh mục.');
     }
     if(f.matches('[data-image-search]')){mediaPage=0;await mediaList();}
     if(f.matches('[data-upload]')){
       if(!f.elements.ai_illustration.checked)throw Error('Chỉ tải ảnh minh họa được tạo bằng AI.');
       const original=f.elements.file.files[0],webp=await compressWebp(original);
       await req('upload',{kind:AI_IMAGE_KIND,name:original.name,data:await bytes(webp),alt:f.elements.alt.value,caption:f.elements.caption.value});
       f.reset();mediaPage=0;await mediaList();
       say(new Intl.NumberFormat('vi-VN').format(original.size)+' → '+new Intl.NumberFormat('vi-VN').format(webp.size)+' bytes · WebP');
     }
   });
 },{signal});
 host.addEventListener('input',event=>{
   const t=event.target;
   if(pane==='editor'&&t.closest('[data-editor]')){
     if(t.name==='title'&&!active&&!q('[name=slug]').dataset.manual)q('[name=slug]').value=slugify(t.value);
     if(t.name==='slug')t.dataset.manual='true';
     seo();
   }
 },{signal});
 host.addEventListener('change',event=>{
   const t=event.target;
   if(t.dataset.review){
     const row=snapshot.rows.find(r=>r.id===t.dataset.review);
     if(t.checked&&row)picked.set(row.id,row.current_rev);else picked.delete(t.dataset.review);selection();
   }
   if(t.matches('[data-md]'))void run(async()=>{
     const f=t.files[0];if(!f||f.size>400000)throw Error('Tệp Markdown quá lớn.');
     const text=await f.text();if(text.length>120000)throw Error('Nội dung vượt giới hạn.');
     q('[name=body]').value=text;t.value='';say('Đã nhập Markdown. Chưa lưu.');
   });
 },{signal});
 host.addEventListener('click',event=>{
   const btn=event.target.closest('[data-action]');
   if(!btn)return;
   const {action,id}=btn.dataset;
   if(action==='reverify'){
     if((q('[data-editor]')||q('[data-upload]'))&&!confirm('Xác minh lại sẽ tải lại trang. Thay đổi chưa lưu có thể bị mất. Tiếp tục?'))return;
     window.location.reload();
     return;
   }
   if(action==='close-preview'){dialog.close();return;}
   if(action==='mobile'||action==='desktop'){q('.guide-cms-preview').dataset.device=action;return;}
   if(formats[action]){insert(formats[action]);return;}
   void run(async()=>{
     if(action==='articles'||action==='intake'){mode(action==='intake');await list();return;}
     if(action==='categories'){await categoryList();return;}
     if(action==='library'){library('',true);await mediaList();return;}
     if(action==='new'){editor(null);return;}
     if(action==='open'){await open(id);return;}
     if(action==='prev'||action==='next'){page+=action==='prev'?-1:1;await list();return;}
     if(action==='csv'){await exportCsv();return;}
     if(action==='clear'){picked.clear();await list();return;}
     if(action==='batch'){
       const items=[...picked].map(([id,rev])=>({id,rev}));
       if(items.length>100)throw Error('Duyệt tối đa 100 bài mỗi lần.');
       await req('approve',{items});picked.clear();await list();say('Đã duyệt hồ sơ. Chưa xuất bản.');return;
     }
     if(action==='preview'){await preview();return;}
     if(['body-image','cover','og'].includes(action)){library(action);await mediaList();return;}
     if(action==='media-prev'||action==='media-next'){mediaPage+=action==='media-prev'?-1:1;await mediaList();return;}
     if(action==='use-image'){
       if(mediaPurpose==='body-image'){
         const clean=s=>s.replace(/[\r\n\]"()]/g,' ').trim();
         const body=q('[name=body]');body.setRangeText('\n!['+clean(btn.dataset.alt)+']('+mediaPath(id)+(btn.dataset.caption?' "'+clean(btn.dataset.caption)+'"':'')+')\n',
           body.selectionStart,body.selectionEnd,'end');body.focus();
       }else{
         q('[name='+mediaPurpose+'_id]').value=id;
         if(mediaPurpose==='cover'){q('[name=cover_alt]').value=btn.dataset.alt;q('[name=cover_caption]').value=btn.dataset.caption;}
       }
       q('[data-media-inline]')?.remove();say('Đã chọn ảnh. Chưa lưu.');return;
     }
     if(action==='find-products'){
       const term=q('[name=product_query]').value.trim();
       if(term.length<2)throw Error('Nhập ít nhất 2 ký tự để tìm model.');
       const rows=await req('products',{q:term});
       q('[data-product-results]').innerHTML=rows.map(p=>b(e((p.model||'')+' '+(p.full_name||'')),'add-product','data-id="'+e(p.id)+'"')).join('')||'Không thấy sản phẩm.';
       return;
     }
     if(action==='add-product'){
       const field=q('[name=products]'),ids=[...new Set([...field.value.split(',').map(x=>x.trim()).filter(Boolean),id])];
       if(ids.length>8)throw Error('Tối đa 8 sản phẩm liên quan.');
       field.value=ids.join(', ');return;
     }
     if(!active)return;
     if(action==='publish'){
       const at=q('[name=at]').value;
       const a=await save();
       await req('publish',{id:a.id,rev:a.current_rev,at:at?at+'+07:00':undefined});
       await open(a.id);say('Đã xếp lịch. Chờ xác minh HTML thực tế.');return;
     }
     if(action==='approve'){
       const a=await save();
       await req('approve',{items:[{id:a.id,rev:a.current_rev}]});await open(a.id);say('Đã duyệt hồ sơ. Chưa xuất bản.');return;
     }
     if(action==='withdraw'&&!confirm('Xếp lịch gỡ bài này khỏi Cẩm nang công khai?'))return;
     if(action==='trash'&&!confirm('Chuyển bài vào thùng rác?'))return;
     if(['withdraw','cancel','duplicate','reject','trash','restore','restore-revision'].includes(action)){
       const result=await req(action,{id:active.id,rev:active.current_rev,from:Number(btn.dataset.rev)||undefined});
       await open(result.id||active.id);say(action==='withdraw'?'Đã xếp lịch gỡ. Nội dung vẫn công khai đến khi build được xác minh.':'Đã lưu.');
     }
   });
 },{signal});
 void run(async()=>{categories=await req('categories');mode();await list();});
}
