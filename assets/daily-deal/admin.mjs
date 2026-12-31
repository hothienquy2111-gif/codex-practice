import {draw, clear, money} from './deal.mjs?v=33';

const tz = new Intl.DateTimeFormat('sv-SE',{
  timeZone:'Asia/Ho_Chi_Minh', year:'numeric', month:'2-digit', day:'2-digit',
  hour:'2-digit', minute:'2-digit', hourCycle:'h23',
});
const inputValue = date => tz.format(new Date(date)).replace(' ','T');
const statusOf = (c,now=Date.now()) => {
  if(c.mode==='draft') return 'Bản nháp';
  if(c.mode==='ended'||Date.parse(c.ends_at)<=now) return 'Đã kết thúc';
  if(c.mode==='paused') return 'Tạm ngừng';
  return Date.parse(c.starts_at)>now?'Đã lên lịch':'Đang chạy';
};
function rotationReport(host, data) {
  host.replaceChildren();
  if (!data) {
    host.textContent='Máy chủ chưa có dữ liệu xoay vòng.';
    return;
  }
  const el=(tag,text='')=>{
    const node=document.createElement(tag);
    node.textContent=text;
    return node;
  };
  const date=day=>day?day.split('-').reverse().join('/'):'Chưa chọn';
  function table(target, headings, rows) {
    if(!rows.length) {target.replaceChildren(el('p','Chưa có dữ liệu.'));return;}
    const wrap=el('div'),grid=el('table');
    wrap.className='dd31-table';
    const head=grid.createTHead().insertRow();
    for(const title of headings)head.append(el('th',title));
    const body=grid.createTBody();
    for(const values of rows) {
      const row=body.insertRow();
      values.forEach((value,i)=>{
        const cell=row.insertCell();
        cell.dataset.title=headings[i];
        cell.textContent=value;
      });
    }
    wrap.append(grid);target.replaceChildren(wrap);
  }
  const summary=el('div'),bar=el('div'),details=el('div');
  bar.className='dd31-admin-bar';
  table(summary,['Cỡ','Hợp lệ','Chưa chọn','Đã chọn','Bao phủ','Lặp dưới 7 ngày'],
    data.sizes.map(s=>[s.size+'″',s.eligible,s.never,s.used,
      s.coverage==null?'—':s.coverage.toLocaleString('vi-VN')+'%',s.exceptions]));
  function options(label,values){
    const field=el('label',label),control=el('select');
    for(const [value,title] of values)control.add(new Option(title,value));
    field.append(control);bar.append(field);
    control.onchange=()=>{page=0;render()};
    return control;
  }
  const mode=options('Xem',[['models','Lần chọn gần nhất'],['history','Lịch sử 90 ngày'],['exceptions','Lặp trong 90 ngày']]);
  const size=options('Kích cỡ',[['','Tất cả'],...data.sizes.map(s=>[s.size,s.size+' inch'])]);
  const previous=el('button','‹'),next=el('button','›'),number=el('span');
  let page=0;
  for(const [b,step,label] of [[previous,-1,'Trang trước'],[next,1,'Trang sau']]){
    b.type='button';b.className='btn btn--secondary';b.setAttribute('aria-label',label);
    b.onclick=()=>{page+=step;render()};
  }
  bar.append(previous,number,next);
  host.append(summary,bar,details);
  function render(){
    const models=mode.value==='models';
    const rows=(models?data.models:data.history).filter(x=>
      (!size.value||+size.value===x.size)&&(mode.value!=='exceptions'||x.reason));
    const pages=Math.max(1,Math.ceil(rows.length/20));
    number.textContent=(page+1)+' / '+pages;
    previous.disabled=page===0;next.disabled=page+1>=pages;
    const batch=rows.slice(page*20,page*20+20);
    if(models) table(details,['Model','Cỡ','Gần nhất'],batch.map(m=>[m.model,m.size+'″',date(m.last_seen)]));
    else table(details,['Ngày','Cỡ','Model','Lần trước','Lý do'],batch.map(r=>[
      date(r.day),r.size+'″',r.model,r.previous_day?date(r.previous_day):'Chưa từng chọn',
      r.reason==='shortage'?'Tất cả model đã lên trong 6 ngày qua':r.reason==='manual'?'Chọn thủ công':
        r.kind==='auto'?'Tự động':r.kind==='override'?'Đổi model':'Lịch thủ công']));
  }
  render();
}
export function mount(host, client, signal) {
  const sizes=[32,43,50,55,65], discounts=[100000,150000,200000,250000,250000];
  const localDay=time=>inputValue(time).slice(0,10);
  host.innerHTML = '<div class="dd31-admin"><h2>Ưu đãi mỗi ngày</h2>'+
    '<section class="dd31-auto" aria-label="Điều khiển tự động">'+
    '<div class="dd31-admin-bar"><label class="dd31-switch"><input type="checkbox" role="switch" data-auto disabled> Tự động mỗi ngày</label>'+
    '<span data-report></span><button class="btn btn--secondary" type="button" data-action="refresh">Làm mới</button></div>'+
    '<details><summary>Thống kê xoay vòng 7 ngày</summary><div data-rotation></div></details>'+
    '<details><summary>Loại trừ model</summary><div class="dd31-admin-bar">'+
    '<label>Model <select data-model></select></label><button type="button" class="btn btn--secondary" data-action="exclude">Loại trừ</button>'+
    '<label>Đã loại trừ <select data-excluded></select></label><button type="button" class="btn btn--secondary" data-action="include">Cho phép lại</button></div></details>'+
    '<details><summary>Nhật ký chạy tự động</summary><div class="dd31-history" data-log></div></details></section>'+
    '<div class="dd31-admin-bar"><label>Chiến dịch <select data-campaign></select></label>'+
    '<button type="button" class="btn btn--secondary" data-action="new">Tạo bản nháp</button>'+
    '<button type="button" class="btn btn--secondary" data-action="copy">Sao chép</button>'+
    '<button type="button" class="btn btn--secondary" data-action="tomorrow">Lập lịch ngày mai</button></div>'+
    '<p data-status role="status" aria-live="polite"></p>'+
    '<form><div class="dd31-admin-bar"><label>Tên nội bộ <input name="title" required maxlength="100"></label>'+
    '<label>Bắt đầu (giờ Việt Nam) <input name="start" required type="datetime-local"></label>'+
    '<label>Kết thúc (giờ Việt Nam) <input name="end" required type="datetime-local"></label></div>'+
    '<fieldset><legend>Nhóm kích cỡ Tivi mới</legend><div class="dd31-admin-groups"></div></fieldset>'+
    '<div class="dd31-admin-bar"><button type="submit" class="btn btn--primary">Lưu bản nháp</button>'+
    '<button type="button" class="btn btn--secondary" data-action="preview">Xem trước</button>'+
    '<button type="button" class="btn btn--secondary" data-action="activate">Kích hoạt</button>'+
    '<button type="button" class="btn btn--secondary" data-action="pause">Tạm ngừng</button>'+
    '<button type="button" class="btn btn--secondary" data-action="end">Kết thúc</button>'+
    '<button type="button" class="btn btn--secondary" data-action="delete-draft">Xóa bản nháp</button>'+
    '<button type="button" class="btn btn--secondary" data-action="history">Lịch sử</button></div></form>'+
    '<div class="dd31-admin-bar"><label>Ngày xem trước <input type="date" data-day></label>'+
    '<strong data-budget></strong></div><div class="dd31-slots"></div>'+
    '<div class="dd31 dd31-preview" hidden></div><div class="dd31-history"></div></div>';
  const get=s=>host.querySelector(s), form=get('form'), select=get('[data-campaign]'), status=get('[data-status]');
  const controls=form.elements, preview=get('.dd31-preview'), audit=get('.dd31-history:not([data-log])'), groupNodes=[];
  let automation, current=null, rows=[], busy=false, ready=false, interval, dirty=false;
  const day=get('[data-day]'),slots=get('.dd31-slots'),budget=get('[data-budget]');
  signal.addEventListener('abort',()=>resetPreview(),{once:true});
  const action=name=>get('[data-action="'+name+'"]');
  for (let i=0;i<5;i++) {
    const row=document.createElement('div');
    row.innerHTML='<label>Kích cỡ (inch) <input readonly type="number"></label>'+
      '<label>Mức giảm (đ) <input required type="number" min="1" max="999999999" step="1"></label><output></output>';
    get('.dd31-admin-groups').append(row); groupNodes.push(row);
  }
  const describe = message => {if(!signal.aborted) status.textContent=message;};
  async function call(op, args={}) {
    const result=await client.functions.invoke('daily-deal-v31',{body:{op,...args}});
    if (signal.aborted) throw Error('');
    if (result.error) {
      const code=result.error.context?.status;
      throw Error(code===403?'Phiên Admin hoặc PIN không còn hiệu lực.':
        code===409?'Dữ liệu đã thay đổi hoặc thời gian trùng chiến dịch khác. Hãy mở lại mục này.':
        code===422?'Chiến dịch chưa hợp lệ. Kiểm tra 5 nhóm có sản phẩm và khoảng thời gian.':
        'Không kết nối được Daily Deal.');
    }
    return result.data;
  }
  const auto=get('[data-auto]');
  const campaignStatus=row=>row.automatic && !automation?.enabled && statusOf(row)==='Đang chạy'?'Đã tắt tự động':statusOf(row);
  function renderAuto(state) {
    automation=state;
    rotationReport(get('[data-rotation]'),state.rotation);
    auto.checked=state.enabled;
    const labels={missing:'Thiếu model · chọn lại lúc 00:00 ngày mai',reserved:'Theo lịch thủ công',error:'Lỗi',published:'Đã tạo'};
    const describeRun=r=>tz.format(new Date(r.attempted_at))+' · '+labels[r.status]+
      (r.attempts>1?' · '+r.attempts+' lần chạy':'')+(r.last_error?' · '+(r.status==='published'?'Lỗi trước: ':'')+r.last_error:'');
    const today=state.runs.find(r=>r.day===localDay(Date.now()));
    get('[data-report]').textContent=state.enabled?(today?describeRun(today):'Đang chờ lịch 00:00 (giờ Việt Nam)'):'Đang tắt';
    get('[data-model]').replaceChildren(...state.models.map(m=>new Option(m,m)));
    get('[data-excluded]').replaceChildren(...state.excluded.map(m=>new Option(m,m)));
    get('[data-log]').replaceChildren(...state.runs.map(r=>{
      const p=document.createElement('p');
      p.textContent=describeRun(r);
      return p;
    }));
    if(!state.runs.length) get('[data-log]').textContent='Chưa có lượt chạy.';
  }
  action('refresh').onclick=()=>void run(()=>load());
  function changeAuto(op,fields) {
    void run(async()=>{
      await call(op,{revision:automation.revision,...fields});
      await load();
    });
  }
  auto.onchange=()=>{
    const enabled=auto.checked;
    auto.checked=automation.enabled;
    if(window.confirm(enabled?'Bật tự động và công khai ưu đãi mỗi ngày lúc 00:00, bắt đầu từ hôm nay?':
      'Dừng tự động và ẩn các ưu đãi tự động đang chạy?')) changeAuto('auto-set',{enabled});
  };
  for(const op of ['include','exclude']) action(op).onclick=()=>{
    const model=get(op==='include'?'[data-excluded]':'[data-model]').value;
    if(model && window.confirm(action(op).textContent+' '+model+'?')) changeAuto(op,{model});
  };
  function syncControls() {
    auto.disabled=busy||!automation||dirty;
    action('exclude').disabled=auto.disabled||!get('[data-model]').value;
    action('include').disabled=auto.disabled||!get('[data-excluded]').value;
    action('refresh').disabled=busy||dirty;
    const mode=current?.mode;
    const editable=!current||mode==='draft';
    select.disabled=busy||!ready;
    action('tomorrow').disabled=busy||!ready;
    day.disabled=busy||!current||dirty;
    slots.inert=busy;
    action('new').disabled=busy||!ready;
    action('copy').disabled=busy||!ready||!current;
    const adjust=!current?.automatic && mode==='paused' && Date.parse(current.ends_at)>Date.now();
    form.querySelectorAll('input').forEach(x=>x.disabled=busy||!ready||(!editable&&!(adjust&&x.type==='number')));
    get('[type=submit]').disabled=busy||!ready||(!editable&&!adjust);
    get('[type=submit]').textContent=adjust?'Lưu mức giảm':'Lưu bản nháp';
    action('preview').disabled=day.disabled;
    action('activate').disabled=busy||!ready||dirty||!current||!['draft','paused'].includes(mode)||Date.parse(current.ends_at)<=Date.now();
    action('pause').disabled=busy||!ready||mode!=='enabled';
    action('end').disabled=busy||!ready||!['paused','enabled'].includes(mode);
    action('delete-draft').disabled=busy||!ready||mode!=='draft';
    action('history').disabled=busy||!ready||!current;
    host.setAttribute('aria-busy',String(busy));
  }
  const resetPreview=()=> {
    clearInterval(interval); clear(preview); slots.replaceChildren(); budget.textContent='';
    audit.replaceChildren();
    for(const group of groupNodes) group.querySelector('output').value='';
  };
  function fill(row,copy=false) {
    current=copy?null:row;
    dirty=false;
    resetPreview();
    select.value=current?.id??'';
    controls.title.value=row ? row.title+(copy?' (bản sao)':'') : '';
    controls.start.value=row&&!copy?inputValue(row.starts_at):'';
    controls.end.value=row&&!copy?inputValue(row.ends_at):'';
    if(current) {
      day.min=localDay(current.starts_at);
      day.max=localDay(Date.parse(current.ends_at)-1);
      const today=localDay(Date.now());
      day.value=today<day.min?day.min:today>day.max?day.max:today;
    } else day.value='';
    groupNodes.forEach((n,i)=>{
      const [size,discount]=n.querySelectorAll('input');
      size.value=sizes[i];
      discount.value=row?.groups.find(g=>g.size===sizes[i])?.discount??discounts[i];
    });
    describe(current?campaignStatus(current):'Bản nháp chưa lưu');
  }
  async function load(id='') {
    renderAuto(await call('auto-state'));
    rows=await call('list');
    if(!Array.isArray(rows)) throw Error('Không đọc được chiến dịch.');
    const options=[new Option('Bản nháp chưa lưu',''),...rows.map(r=>new Option(r.title+' · '+campaignStatus(r),r.id))];
    select.replaceChildren(...options); ready=true;
    fill(id?rows.find(r=>r.id===id):rows.find(r=>statusOf(r)==='Đang chạy')??null);
    if(current) await inspect();
  }
  function groups() {
    const all=groupNodes.map(n=>{
      const [size,discount]=[...n.querySelectorAll('input')].map(el=>el.valueAsNumber);
      return {size,discount};
    });
    if(new Set(all.map(g=>g.size)).size!==5||
      all.some(g=>!Number.isInteger(g.size)||!sizes.includes(g.size)||!Number.isInteger(g.discount)||g.discount<1||g.discount>999999999))
      throw Error('Chọn 5 kích cỡ khác nhau và nhập mức giảm nguyên dương.');
    return all;
  }
  async function run(task) {
    if(busy||signal.aborted) return;
    busy=true; syncControls(); describe('Đang xử lý…');
    try {await task();}
    catch(e){describe(e.message||'Không thể thực hiện. Vui lòng thử lại.');}
    finally {if(!signal.aborted) {busy=false;syncControls();}}
  }
  select.onchange=()=>void run(async()=>{
    fill(rows.find(r=>r.id===select.value)??null);
    if(current) await inspect();
  });
  action('tomorrow').onclick=()=>{
    const tomorrow=localDay(Date.now()+86400000);
    fill(current,true);
    controls.title.value='Daily Deal '+tomorrow;
    controls.start.value=tomorrow+'T00:00';
    controls.end.value=localDay(Date.now()+172800000)+'T00:00';
    syncControls();
  };
  action('new').onclick=()=>{fill(null);syncControls();};
  action('copy').onclick=()=>{fill(current,true);syncControls();};
  form.oninput=()=>{dirty=true;resetPreview();syncControls();};
  form.onsubmit=e=>{
    e.preventDefault();
    void run(async()=>{
      const payload={title:controls.title.value.trim(),starts_at:controls.start.value+'+07:00',ends_at:controls.end.value+'+07:00',groups:groups()};
      if(!controls.start.value||!controls.end.value||controls.start.value>=controls.end.value) throw Error('Thời điểm kết thúc phải sau thời điểm bắt đầu.');
      const saved=await call('save',{...payload,id:current?.id,revision:current?.revision});
      await load(saved.id); describe('Đã lưu. '+statusOf(saved));
    });
  };
  const ref=()=>({id:current.id,revision:current.revision,day:day.value});
  async function inspect() {
    resetPreview();
    const offers=await call('preview',ref());
    const midnight=Date.parse(day.value+'T00:00+07:00');
    const begin=Math.max(Date.parse(current.starts_at),midnight);
    const end=Math.min(Date.parse(current.ends_at),midnight+86400000);
    const closed=current.mode==='ended'||end<=Date.now();
    const total=offers.reduce((sum,g)=>sum+(g.item&&!g.paused?g.discount:0),0);
    budget.textContent='Tổng giảm nếu bán mỗi mẫu một chiếc: '+money(total);
    for(const g of offers) {
      const row=document.createElement('div'), name=document.createElement('strong');
      name.textContent=g.size+'″ · '+(g.item?.model||'Không có mẫu đủ điều kiện')+(g.paused?' · Tạm ngừng':'');
      groupNodes[sizes.indexOf(g.size)].querySelector('output').value=g.item?
        money(g.item.before)+' → '+money(g.item.sale):'Thiếu sản phẩm';
      row.append(name);
      const mutate=(op,product_id)=>void run(async()=>{
        const next=await call(op,{...ref(),size:g.size,product_id});
        rows=rows.map(r=>r.id===next.id?next:r);
        current=next;
        await inspect();
        if(current.activated) renderAuto(await call('auto-state'));
      });
      const button=(text,fn)=>{
        const b=document.createElement('button');
        b.type='button'; b.className='btn btn--secondary'; b.textContent=text;
        b.onclick=fn; row.append(b); return b;
      };
      if(!closed && (current.automatic||!current.activated||Date.now()<begin) && g.options.length) {
        const pick=document.createElement('select');
        pick.setAttribute('aria-label','Model '+g.size+' inch');
        for(const item of g.options) pick.add(new Option(item.brand+' '+item.model,item.id));
        if(g.item) pick.value=g.item.id;
        row.append(pick);
        const swap=button('Đổi model',()=>mutate('replace',pick.value));
        pick.onchange=()=>{swap.disabled=pick.value===g.item?.id;};
        pick.onchange();
      }
      if(!closed && g.item) button(g.paused?'Tiếp tục':'Dừng mẫu',()=>mutate('toggle'));
      slots.append(row);
    }
    const tick=draw(preview,offers,{preview:true});
    const update=()=>{if(!document.hidden) tick((end-Math.max(begin,Date.now()))/1000);};
    update(); interval=setInterval(update,1000);
    describe(campaignStatus(current)+(current.automatic?' · Tạo lúc '+tz.format(new Date(current.created_at)) :''));
  }
  day.onchange=action('preview').onclick=()=>void run(inspect);
  for(const op of ['activate','pause','end','delete-draft']) {
    action(op).onclick=()=>{
      if(!current||!window.confirm(action(op).textContent+' chiến dịch “'+current.title+'”?')) return;
      void run(async()=>{
        const saved=await call(op,{id:current.id,revision:current.revision});
        await load(saved.id);
        describe(saved.id?campaignStatus(saved):'Đã xóa bản nháp. Lịch sử vẫn được giữ.');
      });
    };
  }
  action('history').onclick=()=>void run(async()=>{
    const history=await call('history',{id:current.id});
    const picks=await call('models',{id:current.id});
    const days=new Map();
    for(const p of picks) days.set(p.day,[...(days.get(p.day)||[]),p.size+'″ '+(p.model||'Trống')+(p.paused?' (dừng)':'')]);
    const schedule=document.createElement('div');
    for(const [day,models] of days) {
      const line=document.createElement('p');
      line.textContent=day+' · '+models.join(' · ');
      schedule.append(line);
    }
    const list=document.createElement('ol');
    const labels={toggle:'Đổi trạng thái mẫu',replace:'Đổi model',save:'Lưu cấu hình',activate:'Kích hoạt',pause:'Tạm ngừng',end:'Kết thúc','delete-draft':'Xóa bản nháp'};
    for(const event of history) {
      const li=document.createElement('li');
      const groups=row=>row?.day?row.day+' · '+(row.model||'Trống')+(row.paused?' (dừng)':''):(row?.groups??[]).map(g=>g.size+' inch: −'+money(g.discount)).join(', ');
      const details=document.createElement('details'), summary=document.createElement('summary');
      summary.textContent=tz.format(new Date(event.at))+' · '+(labels[event.action]??event.action);
      const before=document.createElement('p'),after=document.createElement('p');
      before.textContent='Trước: '+(groups(event.before_state)||'—');
      after.textContent='Sau: '+(groups(event.after_state)||'—');
      details.append(summary,before,after); li.append(details); list.append(li);
    }
    audit.replaceChildren(schedule,list); describe('Lịch sử chiến dịch · '+history.length+' thay đổi');
  });
  let lastDay=localDay(Date.now());
  const checkDay=setInterval(()=>{
    const now=localDay(Date.now());
    if(!document.hidden && !busy && !dirty && automation?.enabled &&
       (now!==lastDay || !automation.runs.some(r=>r.day===now && ['published','reserved','missing'].includes(r.status)))) {
      lastDay=now;
      void run(()=>load());
    }
  },30000);
  signal.addEventListener('abort',()=>clearInterval(checkDay),{once:true});
  void run(()=>load());
}
