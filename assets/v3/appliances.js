// Canonical wire keys match products.subcategory. The finer type stays in JSONB.
(function (root) {
  const schemas = {
    "tu-lanh": {
      "title": "Tủ lạnh",
      "schema": {
        "Tổng quan": [
          "Dung tích tổng",
          "Dung tích sử dụng",
          "Kiểu tủ",
          "Số cửa"
        ],
        "Làm lạnh và bảo quản": [
          "Inverter",
          "Công nghệ làm lạnh",
          "Khử mùi",
          "Kháng khuẩn"
        ],
        "Điện năng và tiết kiệm năng lượng": [
          "Điện năng tiêu thụ"
        ],
        "Thông tin lắp đặt": [
          "Kích thước",
          "Khối lượng"
        ],
        "Tiện ích": [
          "Tiện ích"
        ],
        "Xuất xứ và bảo hành": [
          "Bảo hành"
        ]
      }
    },
    "may-giat": {
      "title": "Máy giặt",
      "schema": {
        "Tổng quan": [
          "Khối lượng giặt",
          "Khối lượng sấy",
          "Kiểu cửa",
          "Kiểu lồng giặt"
        ],
        "Giặt và sấy": [
          "Động cơ",
          "Inverter",
          "Tốc độ vắt",
          "Chương trình giặt",
          "Công nghệ giặt",
          "Công nghệ sấy"
        ],
        "Điện năng và tiết kiệm năng lượng": [
          "Điện năng tiêu thụ"
        ],
        "Thông tin lắp đặt": [
          "Kích thước",
          "Khối lượng"
        ],
        "Tiện ích": [
          "Tiện ích"
        ],
        "Xuất xứ và bảo hành": [
          "Bảo hành"
        ]
      }
    },
    "dieu-hoa": {
      "title": "Điều hoà",
      "schema": {
        "Tổng quan": [
          "Công suất làm lạnh",
          "Kiểu máy",
          "Chiều hoạt động"
        ],
        "Điều hòa không khí": [
          "Inverter",
          "Hiệu suất năng lượng",
          "Môi chất lạnh",
          "Công nghệ lọc không khí"
        ],
        "Thông tin lắp đặt": [
          "Kích thước dàn nóng",
          "Kích thước dàn lạnh"
        ],
        "Tiện ích": [
          "Tiện ích"
        ],
        "Xuất xứ và bảo hành": [
          "Bảo hành"
        ]
      }
    },
    "do-gia-dung": {
      "title": "Đồ gia dụng",
      "variants": {
        "Nồi cơm điện": [
          "Lòng nồi",
          "Chế độ nấu"
        ],
        "Ấm siêu tốc": [
          "Tự ngắt",
          "Loại đế"
        ],
        "Nồi chiên không dầu": [
          "Dải nhiệt",
          "Hẹn giờ"
        ],
        "Máy sấy": [
          "Khối lượng sấy",
          "Công nghệ sấy",
          "Kiểu máy",
          "Công suất điện",
          "Chương trình sấy",
          "Tiết kiệm điện"
        ],
        "Tủ đông": [
          "Dung tích sử dụng",
          "Số ngăn",
          "Kiểu tủ",
          "Dải nhiệt độ",
          "Công nghệ làm lạnh",
          "Điện năng tiêu thụ"
        ],
        "Máy lọc không khí": [
          "Diện tích sử dụng",
          "Lưu lượng gió",
          "Bộ lọc"
        ],
        "Máy lọc nước": [
          "Công suất lọc",
          "Số lõi lọc",
          "Công nghệ lọc"
        ]
      },
      "schema": {
        "Tổng quan": [
          "Loại sản phẩm",
          "Dung tích",
          "Công suất",
          "Chất liệu",
          "Chức năng"
        ],
        "Thông tin lắp đặt": [
          "Kích thước",
          "Khối lượng"
        ],
        "Tiện ích": [
          "Tiện ích"
        ],
        "Xuất xứ và bảo hành": [
          "Bảo hành"
        ]
      }
    }
  };
  const wash = ['Khối lượng giặt','Kiểu cửa','Kiểu lồng giặt','Inverter','Động cơ','Tốc độ vắt','Chương trình giặt','Công nghệ giặt'];
  const fields = {
    'Máy giặt': wash,
    'Máy giặt sấy': [wash[0],'Khối lượng sấy','Công nghệ sấy',...wash.slice(1)],
    'Tủ lạnh': ['Dung tích sử dụng','Kiểu tủ','Inverter','Công nghệ làm lạnh','Số cửa','Điện năng tiêu thụ','Kích thước'],
    'Điều hòa': [...schemas['dieu-hoa'].schema['Tổng quan'],'Inverter','Môi chất lạnh','Hiệu suất năng lượng','Công nghệ lọc không khí'],
    ...schemas['do-gia-dung'].variants,
    'Gia dụng khác': ['Chất liệu','Chức năng','Công suất']
  };
  const units = {'Khối lượng giặt':'kg','Khối lượng sấy':'kg','Dung tích sử dụng':'lít','Công suất làm lạnh':'BTU'};
  const fold = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replaceAll('đ','d').trim();
  const safe = v => v && !/bao hanh|warranty|^(null|undefined|nan|n\/a|dang cap nhat)$/i.test(fold(v));
  const isHome = p => p?.category === 'san-pham-gia-dinh' || Object.hasOwn(schemas,p?.subcategory);
  const groupKey = type => type === 'Máy giặt sấy' ? 'may-giat' :
    Object.keys(schemas).find(k=>fold(schemas[k].title)===fold(type)) || 'do-gia-dung';
  const specs = p => (Array.isArray(p.specifications)?p.specifications:[]).flatMap(g=>Array.isArray(g?.rows)?g.rows:[]);
  const value = (p,key) => specs(p).find(r=>fold(r?.label)===fold(key))?.value;
  function typeOf(p) {
    if (p.subcategory==='may-giat' && (quantity(value(p,'Khối lượng sấy'),'kg') || fold(p.type)==='may giat say')) return 'Máy giặt sấy';
    const name = p.subcategory==='do-gia-dung' ? value(p,'Loại sản phẩm') || p.type : schemas[p.subcategory]?.title || p.type;
    return Object.keys(fields).find(k=>fold(k)===fold(name)) || 'Gia dụng khác';
  }
  function quantity(raw, unit) {
    if (!unit) return 0;
    const s=fold(raw);
    const match=unit==='BTU' ? s.match(/^(\d{1,3}(?:[., ]\d{3})+|\d+)\s*btu(?:\/h)?(?:\s*\(\d+(?:[.,]\d+)?\s*hp\))?$/) :
      s.match(unit==='kg'? /^(\d+(?:[.,]\d+)?)\s*kg$/ : /^(\d+(?:[.,]\d+)?)\s*l(?:it)?$/);
    if(!match) return 0;
    const n=Number(unit==='BTU'?match[1].replace(/[., ]/g,''):match[1].replace(',','.'));
    return Number.isFinite(n) ? n : 0;
  }
  const display = (n,unit) => n ? n.toLocaleString('vi-VN')+' '+unit : '';
  function info(p) {
    const type=typeOf(p), label=fields[type][0], unit=units[label];
    const raw=value(p,label);
    const amount=quantity(raw || p.capacity_or_size || p.capacityOrSize,unit);
    return {type,label,unit,amount,metric:display(amount,unit),brand:String(p.brand||'').trim().toUpperCase()};
  }
  function select(rows, state={}) {
    return rows.filter(({brand,type,metric})=>(!state.brand||brand===state.brand) &&
      (!state.type||type===state.type) && (!state.metric||metric===state.metric));
  }
  function related(current, rows) {
    const a=info(current), price=root.AnhMinhCard.priceAmount;
    const priceGap=p=>price(p.price)&&price(current.price)?Math.abs(price(p.price)-price(current.price)):Infinity;
    const distance=x=>!a.amount?0:x.amount?Math.abs(x.amount-a.amount):Infinity;
    const technology=p=>fields[a.type].slice(1).filter(k=>value(current,k)&&value(current,k)===value(p,k)).length;
    return rows.filter(p=>p.id!==current.id && isHome(p) && p.is_active!==false && p.isActive!==false && typeOf(p)===a.type)
      .map(p=>({p,...info(p),tech:technology(p)}))
      .sort((x,y)=>distance(x)-distance(y)||Number(y.brand===a.brand)-Number(x.brand===a.brand)||priceGap(x.p)-priceGap(y.p)||y.tech-x.tech)
      .slice(0,10).map(x=>x.p);
  }
  function query(input,products) {
    const q=fold(input);
    const rows=products.filter(p=>isHome(p) && p.is_active!==false && p.isActive!==false).map(p=>({p,...info(p)}));
    const direct=rows.find(x=>x.p.model && q.split(/\s+/).includes(fold(x.p.model)));
    const type=Object.keys(fields).sort((a,b)=>b.length-a.length).find(t=>q.includes(fold(t))) || (q.includes('may lanh')?'Điều hòa':'');
    if (!type && !direct && !/gia dung|san pham gia dinh/.test(q)) return null;
    if (/bao hanh/.test(q)) return 'Anh/chị có thể trao đổi trực tiếp với Anh Minh Store về mẫu sản phẩm mình quan tâm.';
    const brand=rows.find(x=>x.brand && (' '+q+' ').includes(' '+fold(x.brand)+' '))?.brand;
    const token=q.match(/\d+(?:[.,]\d+)?\s*(?:kg|lit|l\b|btu|hp)/)?.[0];
    const hits=direct?[direct]:select(rows,{type,brand}).filter(x=>!token||x.amount && quantity(token,x.unit)===x.amount);
    return hits.length ? hits.slice(0,4).map(x=>[x.p.full_name||x.p.fullName,x.p.model,x.metric,x.p.price].filter(Boolean).join(' · ')).join('\n') :
      'Hiện chưa có mẫu phù hợp trong danh mục công khai. Anh/chị có thể liên hệ cửa hàng để được tư vấn thêm.';
  }
  const api={schemas,fields,units,fold,safe,isHome,groupKey,value,info,select,related,query,quantity};
  if(typeof module!=='undefined') module.exports=api;
  else root.AMAppliances=api;
})(globalThis);
