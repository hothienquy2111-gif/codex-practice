import {SITE,escapeHtml as e,articlePath,mediaPath,readingTime,dateLabel,renderMarkdown,safeLink,guideImageCaption,GUIDE_AI_IMAGE_LABEL} from './content.mjs';

const logo='<img src="/assets/v3/branding/anh-minh.webp" width="56" height="56" alt="">';
export const header='<header class="guide-site-head"><div class="guide-wrap guide-head-inner"><a class="guide-logo" href="/" aria-label="Trang chủ Anh Minh Store">'+logo+'<strong>Anh Minh Store</strong></a>'+
  '<nav aria-label="Điều hướng"><a href="/tivi/tivi-moi.html">Tivi mới</a><a href="/san-pham-gia-dinh.html">Gia dụng</a><a href="/cam-nang/" aria-current="page">Cẩm nang</a><a href="/lien-he.html">Liên hệ</a></nav></div></header>';
export const footer='<footer class="guide-site-foot"><div class="guide-wrap"><strong>Anh Minh Store</strong> <a href="/">Trang chủ</a> <a href="/cam-nang/">Cẩm nang</a> <a href="/lien-he.html">Liên hệ</a></div></footer>';
const pathLink=(label,path)=>'<a href="'+e(path)+'">'+e(label)+'</a>';
export function card(a){
 const href=articlePath(a.slug);
 if(!href)return '';
 const image=mediaPath(a.cover_id);
 return '<article class="guide-card"><a href="'+href+'" class="guide-card-link">'+
   (image?'<img src="'+image+'" alt="'+e(a.cover_alt)+'" loading="lazy" width="640" height="360"><small class="guide-card-image-note">'+GUIDE_AI_IMAGE_LABEL+'</small>':'')+
   '<div class="guide-card-copy"><span class="guide-kicker">'+e(a.category)+'</span><h3>'+e(a.title)+'</h3><p>'+e(a.description)+'</p>'+
   '<small><time datetime="'+e(a.published_at)+'">'+dateLabel(a.published_at)+'</time> · '+a.minutes+' phút đọc</small></div></a></article>';
}
export function breadcrumb(a){
 return '<nav class="guide-crumb" aria-label="Đường dẫn">'+pathLink('Trang chủ','/')+' <span>›</span> '+
   (a?pathLink('Cẩm nang','/cam-nang/')+' <span>›</span> <span>'+e(a.title)+'</span>':'<span>Cẩm nang</span>')+'</nav>';
}
const links=(items)=>items?.length?'<ul>'+items.map(l=>'<li>'+pathLink(l.label,safeLink(l.url))+'</li>').join('')+'</ul>':'';
export function article(a,{related=[],preview=false,cover,images={}}={}){
 let {html,toc}=renderMarkdown(a.body);
 for(const [id,url] of Object.entries(images)){
   if(mediaPath(id)&&/^blob:/.test(url))html=html.replaceAll('src="'+mediaPath(id)+'"','src="'+e(url)+'"');
 }
 const img=cover??mediaPath(a.cover_id);
 const dates=a.published_at?'<time datetime="'+e(a.published_at)+'">'+dateLabel(a.published_at)+'</time>'+
   (a.updated_at&&a.updated_at!==a.published_at?' · Cập nhật '+dateLabel(a.updated_at):'')+' · ':'';
 return '<div class="guide-wrap">'+breadcrumb(a)+'<article class="guide-story"><header class="guide-story-head"><span class="guide-kicker">'+e(a.category)+'</span><h1>'+e(a.title)+'</h1>'+
 '<p class="guide-lead">'+e(a.description)+'</p><p class="guide-byline">'+e(a.author)+' · '+dates+readingTime(a.body)+' phút đọc</p></header>'+
 (img?'<figure class="guide-cover"><img src="'+e(img)+'" alt="'+e(a.cover_alt)+'" width="1280" height="720" fetchpriority="high">'+
 guideImageCaption(a.cover_caption)+'</figure>':'')+
 (toc.length?'<nav class="guide-toc" aria-label="Mục lục"><strong>Mục lục</strong><ol>'+
   toc.map(t=>'<li class="guide-level-'+t.level+'">'+pathLink(t.label,'#'+t.id)+'</li>').join('')+'</ol></nav>':'')+
 '<div class="guide-prose">'+html+'</div>'+
 (a.links?.length?'<section><h2>Đọc thêm</h2>'+links(a.links)+'</section>':'')+
 (a.sources?.length?'<section><h2>Nguồn tham khảo</h2>'+links(a.sources)+'</section>':'')+
 (!preview?'<div class="guide-actions"><a class="guide-primary" href="https://zalo.me/0905111223" rel="noopener noreferrer" target="_blank">Hỏi qua Zalo</a><button type="button" data-guide-share>Chia sẻ bài viết</button><span role="status" data-guide-share-status></span></div>':'')+
 '</article>'+
 (a.products?.length&&!preview?'<section class="guide-shelf" data-guide-products="'+e(JSON.stringify(a.products))+'" hidden><h2>Sản phẩm liên quan</h2><div class="guide-grid"></div></section>':'')+
 (related.length?'<section class="guide-shelf"><h2>Bài viết liên quan</h2><div class="guide-grid">'+related.map(card).join('')+'</div></section>':'')+'</div>';
}

export function roundup(rows,categories){
 const highlights=rows.filter(x=>x.featured).slice(0,4);
 return '<div class="guide-wrap">'+breadcrumb()+'<header class="guide-title"><h1>Cẩm nang</h1><p>Kinh nghiệm chọn mua, sử dụng và bảo dưỡng thiết bị gia đình.</p></header>'+
 '<form class="guide-filters" data-guide-filters role="search"><label>Tìm bài viết<input name="q" type="search" maxlength="100" placeholder="Tìm theo tiêu đề hoặc nội dung"></label>'+
 '<label>Danh mục<select name="category"><option value="">Tất cả</option>'+categories.map(x=>'<option value="'+e(x.slug)+'">'+e(x.name)+'</option>').join('')+'</select></label><button type="submit">Tìm kiếm</button></form>'+
 (highlights.length?'<section class="guide-shelf" data-guide-featured><h2>Bài nổi bật</h2><div class="guide-grid">'+highlights.map(card).join('')+'</div></section>':'')+
 '<section class="guide-shelf"><h2>Bài viết mới nhất</h2><p role="status" data-guide-status '+(rows.length?'hidden':'')+'>'+(rows.length?'':'Chưa có bài viết.')+'</p>'+
 '<div class="guide-grid" data-guide-list>'+rows.slice(0,12).map(card).join('')+'</div>'+
 '<button type="button" data-guide-more '+(rows.length>12?'':'hidden')+'>Xem thêm</button></section></div>';
}
