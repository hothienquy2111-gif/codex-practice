const money = v => v.toLocaleString('vi-VN')+'đ';
export function productUrl(id, path) {
  const url = /^\/san-pham\/[a-z0-9-]+\.html$/.test(path) ? path :
    '/product-detail.html?id='+encodeURIComponent(id);
  return 'https://www.anhminhstore.io.vn'+url;
}

export function message(product, source, deal, url, now=Date.now()) {
  const {name,model,type,appliance}=product;
  const label=[name, model && !name?.toUpperCase().includes(model.toUpperCase()) ? model : ''].filter(Boolean).join(' · ');
  let question='Nhờ cửa hàng tư vấn thêm về sản phẩm này.';
  if (source==='tet') question='Nhờ cửa hàng tư vấn chương trình BOX Tết áp dụng cho sản phẩm này.';
  else if (appliance) question='Sản phẩm còn hàng không? Nhờ cửa hàng tư vấn giao hàng và lắp đặt.';
  else if (/^(tivi|tv) cũ$/i.test(type)) question='Nhờ cửa hàng cho biết tình trạng thực tế của máy và thời hạn bảo hành.';
  else if (/^(tivi|tv) mới$/i.test(type)) {
    question='Máy còn hàng không? Nhờ cửa hàng tư vấn tính năng và chính sách bảo hành.';
    if (deal?.expires>now && Number.isSafeInteger(deal.before) && Number.isSafeInteger(deal.sale)
        && deal.sale>0 && deal.before>deal.sale) {
      question='Mình muốn nhận Ưu đãi mỗi ngày với giá '+money(deal.sale)+' (giảm '+money(deal.before-deal.sale)+'). Nhờ cửa hàng tư vấn thêm.';
    }
  }
  return 'Chào Anh Minh Store, mình quan tâm '+label+'.\n'+question+'\n'+url;
}
