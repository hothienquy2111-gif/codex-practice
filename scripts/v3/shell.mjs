import { readFileSync } from 'node:fs';
const search = '<form class="am-v3-search" action="/search.html" method="get" role="search" aria-label="Tìm kiếm tivi"><input type="search" name="search" aria-label="Từ khóa tìm kiếm" placeholder="Tìm tivi, hãng, model…" required /><button type="submit" aria-label="Tìm kiếm">Tìm</button></form>';
const home = readFileSync(new URL('../../index.html', import.meta.url),'utf8');
const absoluteLinks = fragment => fragment.replace(/(href|src)="(?!\/|https?:|tel:|mailto:)/g, '$1="/');
const top = absoluteLinks(home.match(/<header class="site-header"[\s\S]*?<\/header>/)[0])
  .replace(/<form class="search-box"[\s\S]*?<\/form>/, search)
  .replace('nav-link is-active','nav-link')
  .replace('href="/#trang-chu"', 'href="/"');
const bottom = absoluteLinks(home.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)[0])
  .replace(/\s*<nav class="tv-size-hub-links"[\s\S]*?<\/nav>/, '')
  .replace('<nav aria-label="Sản phẩm và dịch vụ">','<nav aria-label="Sản phẩm và dịch vụ"><a href="/san-pham/">Sản phẩm</a><a href="/lien-he.html">Liên hệ cửa hàng</a>');
export { top, bottom };
export const navigationScript = '<script src="/assets/v3/navigation.js?v=r0410"></script>';
export const backLink = '<div class="container am-return"><a href="/" data-am-back><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>Quay lại</a></div>';

export function withNavigation(html, home) {
  let result = html.replaceAll('r04lucky','r04premium').replace('search-page.js?v=dedicated-search-1','search-page.js?v=r04premium');
  result = result.replace(/(storefront\.css|interactions\.js|navigation\.js)\?v=[\w-]+/g,'$1?v=r0410')
    .replace(/review\.css\?v=[\w-]+/g,'review.css?v=r04101');
  if (!result.includes('/assets/v3/navigation.js')) result = result.replace('</head>', navigationScript+'\n</head>');
  if (home) return result.replace(/v2-showcase\.js\?v=[\w-]+/,'v2-showcase.js?v=r04103');
  if (result.includes('data-am-back')) return result;
  return result.replace(/<button class="search-page__back"[^>]*>[\s\S]*?<\/button>/g,'')
    .replace(/<a [^>]*>[^<]*(?:Quay lại|Về trang chủ)[^<]*<\/a>/g,'')
    .replace(/<main\b/,backLink+'\n  <main');
}
