import {draw, showGroup, money} from './deal.mjs?v=31';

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
export function mount(host, client, signal) {
  host.innerHTML = '<div class="dd31-admin"><h2>Ưu đãi mỗi ngày</h2>'+
    '<div class="dd31-admin-bar"><label>Chiến dịch <select data-campaign></select></label>'+
    '<button type="button" class="btn btn--secondary" data-action="new">Tạo bản nháp</button>'+
    '<button type="button" class="btn btn--secondary" data-action="copy">Sao chép</button></div>'+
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
    '<div class="dd31 dd31-preview" hidden></div><div class="dd31-history"></div></div>';
  const get=s=>host.querySelector(s), form=get('form'), select=get('select'), status=get('[data-status]');
  const controls=form.elements, preview=get('.dd31-preview'), audit=get('.dd31-history'), groupNodes=[];
  let current=null, rows=[], busy=false, ready=false, dialog, dirty=false;
  signal.addEventListener('abort',()=>{if(dialog?.open) dialog.close();},{once:true});
  const action=name=>get('[data-action="'+name+'"]');
  for (let i=0;i<5;i++) {
    const row=document.createElement('div');
    row.innerHTML='<label>Kích cỡ (inch) <input required type="number" min="15" max="200" step="1"></label>'+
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
  function syncControls() {
    const mode=current?.mode;
    const editable=!current||['draft','paused'].includes(mode);
    select.disabled=busy||!ready;
    action('new').disabled=busy||!ready;
    action('copy').disabled=busy||!ready||!current;
    form.querySelectorAll('input').forEach(x=>x.disabled=busy||!ready||!editable);
    get('[type=submit]').disabled=busy||!ready||!editable;
    action('preview').disabled=busy||!ready;
    action('activate').disabled=busy||!ready||dirty||!current||!editable||Date.parse(current.ends_at)<=Date.now();
    action('pause').disabled=busy||!ready||mode!=='enabled';
    action('end').disabled=busy||!ready||!['paused','enabled'].includes(mode);
    action('delete-draft').disabled=busy||!ready||mode!=='draft';
    action('history').disabled=busy||!ready||!current;
    host.setAttribute('aria-busy',String(busy));
  }
  const resetPreview=()=> {
    preview.hidden=true; preview.replaceChildren();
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
    groupNodes.forEach((n,i)=>{
      const [size,discount]=n.querySelectorAll('input');
      size.value=row?.groups[i]?.size??[32,43,50,55,65][i];
      discount.value=row?.groups[i]?.discount??'';
    });
    describe(current?statusOf(current):'Bản nháp chưa lưu');
  }
  async function load(id='') {
    rows=await call('list');
    if(!Array.isArray(rows)) throw Error('Không đọc được chiến dịch.');
    const options=[new Option('Bản nháp chưa lưu',''),...rows.map(r=>new Option(r.title+' · '+statusOf(r),r.id))];
    select.replaceChildren(...options); ready=true; fill(rows.find(r=>r.id===id)??null);
  }
  function groups() {
    const all=groupNodes.map(n=>{
      const [size,discount]=[...n.querySelectorAll('input')].map(el=>el.valueAsNumber);
      return {size,discount};
    });
    if(new Set(all.map(g=>g.size)).size!==5||
      all.some(g=>!Number.isInteger(g.size)||g.size<15||g.size>200||!Number.isInteger(g.discount)||g.discount<1||g.discount>999999999))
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
  select.onchange=()=>{fill(rows.find(r=>r.id===select.value)??null);syncControls();};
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
  action('preview').onclick=()=>void run(async()=>{
    const offers=await call('preview',{groups:groups()});
    offers.forEach(o=>{
      const row=groupNodes.find(n=>n.querySelector('input').valueAsNumber===o.size);
      if(row) row.querySelector('output').value=o.count+' sản phẩm'+(o.first?' · '+money(o.first.before)+' → '+money(o.first.sale):'');
    });
    const tick=draw(preview,offers,{preview:true,show:size=>{
      const g=offers.find(o=>o.size===size);
      if(g) dialog=showGroup(g);
    }});
    const date=controls.end.value ? Date.parse(controls.end.value+'+07:00') : Date.now();
    tick((date-Date.now())/1000);
    preview.hidden=false; describe('Bản xem trước · Chưa phát hành.');
  });
  for(const op of ['activate','pause','end','delete-draft']) {
    action(op).onclick=()=>{
      if(!current||!window.confirm(action(op).textContent+' chiến dịch “'+current.title+'”?')) return;
      void run(async()=>{
        const saved=await call(op,{id:current.id,revision:current.revision});
        await load(saved.id);
        describe(saved.id?statusOf(saved):'Đã xóa bản nháp. Lịch sử vẫn được giữ.');
      });
    };
  }
  action('history').onclick=()=>void run(async()=>{
    const history=await call('history',{id:current.id});
    const list=document.createElement('ol');
    const labels={save:'Lưu cấu hình',activate:'Kích hoạt',pause:'Tạm ngừng',end:'Kết thúc','delete-draft':'Xóa bản nháp'};
    for(const event of history) {
      const li=document.createElement('li');
      const groups=row=>(row?.groups??[]).map(g=>g.size+' inch: −'+money(g.discount)).join(', ');
      const details=document.createElement('details'), summary=document.createElement('summary');
      summary.textContent=tz.format(new Date(event.at))+' · '+(labels[event.action]??event.action);
      const before=document.createElement('p'),after=document.createElement('p');
      before.textContent='Trước: '+(groups(event.before_state)||'—');
      after.textContent='Sau: '+(groups(event.after_state)||'—');
      details.append(summary,before,after); li.append(details); list.append(li);
    }
    audit.replaceChildren(list); describe('Lịch sử chiến dịch · '+history.length+' thay đổi');
  });
  void run(()=>load());
}
