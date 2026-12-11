const $ = s=>document.querySelector(s);
const service=$('.service').dataset.service, form=$('#criteria'), f=form.elements;
const result=$('#result'), modal=$('dialog'), content=$('#dialogBody');
const site='https://zemobzor.ru', local=location.origin===site;
const knRE=/^\d{2}:\d{2}:\d{6,7}:\d+$/;
const fmt=n=>Math.round(n).toLocaleString('ru-RU'), rub=n=>fmt(n)+' ₽';
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const link=(url,label,main=false)=>`<a class="${main?'action':'save'}" href="${esc(url)}">${label} ↗</a>`;
const storage='d-v3-'+service;
let data={},selected=[],saved=false,notify=false,logged=sessionStorage.getItem('d-demo-login')==='yes';
const button=(cmd,text,primary=false)=>`<button type="button" class="${primary?'action':'subtle'}" data-do="${cmd}">${text}</button>`;
const badge='';
const row=(a,b)=>`<div class="resultRow"><div>${a}</div><strong>${b}</strong></div>`;
const values=()=>Object.fromEntries(new FormData(form));
const mapLink=p=>site+'/map#'+new URLSearchParams(Object.entries(p).filter(([,v])=>v!==''&&v!=null));
const label=e=>esc(e.selectedOptions[0].textContent);
const catalog=fetch('places.json').then(r=>r.json()).catch(()=>({places:{},stats:[]}));
let places={},request,delay;
const area=service==='area';
function kindCode(k){return k==='garden'?'4|5':k==='all'?'':k}
function mapData(place,filters){
  const {village,ll,...geo}=place?.patch||{};
  const {kind,per,lpmin,lpmax,platform,amin,amax}=filters;
  return {...geo,ll,lk:kindCode(kind),per,lpmin,lpmax,platform,area:amin||amax?`${amin}-${amax}`:''};
}
function territory(p){
  const {region,rayon,village,cad_quarter}=p.patch;
  return !region?'Адрес':village?'Населённый пункт · '+(places[rayon]?.name||rayon):cad_quarter?'Квартал · '+(places[rayon]?.name||rayon):rayon?'Район · '+(places[region]?.name||region):'Регион';
}
function choice(id){
  const p=places[id];
  return `<button type="button" data-place="${esc(id)}">${esc(p.name)}<small>${esc(territory(p))}</small></button>`;
}
function showPlaces(){
  $('#chips').innerHTML=selected.map(id=>`<button type="button" data-remove="${esc(id)}" aria-label="Убрать ${esc(places[id].name)}">${esc(places[id].name)} ×</button>`).join('');
  $('#quick').innerHTML=['50','50:08','v21281','50:08:0010201'].filter(id=>places[id]&&!selected.includes(id)).map(id=>`<button type="button" data-place="${id}">+ ${esc(places[id].name)}</button>`).join('');
  $('#quick').hidden=selected.length>=(area?10:1);
  if(area) $('#plus').disabled=selected.length>=10;
}
function addPlace(id){
  if(!places[id])return;
  if(selected.includes(id))return warn('Это место уже добавлено.');
  if(selected.length===10)return warn('Уберите одно место, чтобы добавить другое.');
  selected=area?[...selected,id]:[id];
  f.where.value='';
  request?.abort();clearTimeout(delay);
  $('#options').replaceChildren();warn('');showPlaces();dirty();
}
function warn(text){$('#warning').textContent=text}
function clean(v){return v.toLowerCase().replaceAll('ё','е').trim().replace(/\s+(район|р-н)$/,'')}
function matches(q){
  const key=clean(q);
  if(/^\d{2}:\d{2}(?::\d{6,7})?$/.test(key)&&!places[key]&&!/:0{6,7}$/.test(key)){
    const [region]=key.split(':');
    if(places[region])places[key]={name:key,patch:{region,rayon:key.slice(0,5),cad_quarter:key.length>5?key:''},values:{}};
  }
  return Object.keys(places).filter(id=>!selected.includes(id)&&(clean(places[id].name).includes(key)||id.startsWith(key)))
    .sort((a,b)=>Number(b===key||clean(places[b].name)===key)-Number(a===key||clean(places[a].name)===key)).slice(0,8);
}
function suggestions(){
  const q=f.where.value.trim();
  warn('');
  $('#options').innerHTML=q?matches(q).map(choice).join(''):'';
  if(q&&!$('#options').children.length)warn('Нет в локальном списке. Введите номер квартала или найдите место на карте.');
}
function addressQuery(q){
  clearTimeout(delay);request?.abort();
  if(!local||q.length<3||!/[а-яё]/i.test(q))return;
  request=new AbortController();
  const {signal}=request;
  delay=setTimeout(async()=>{
    const items=[];
    await Promise.all((f.where?['search','addr']:['addr']).map(async path=>{
      try{
        const r=await fetch('/api/'+path+'?q='+encodeURIComponent(q),{signal});
        for(const x of (await r.json()).items||[]){
          if(!x.patch&&!x.center)continue;
          if(x.type==='parcel')continue;
          const id=x.patch?.village?'city:'+x.name+':'+x.patch.rayon:x.patch?.cad_quarter||x.patch?.rayon||x.patch?.region||'at:'+x.center;
          if(!places[id]){
            const patch={...x.patch};
            if(x.center&&(!x.patch||patch.village))patch.ll=x.center.slice().reverse().join(',');
            places[id]={name:x.name,patch,values:{}};
          }
          items.push(id);
        }
      }catch{}
    }));
    if(signal.aborted)return;
    if(f.where)suggestions();
    else $('#options').innerHTML=items.map(choice).join('');
  },350);
}
function resolvePlace(){
  const q=f.where.value.trim();
  if(!q)return !area||selected.length>0;
  const ids=matches(q);
  const exact=ids.filter(id=>id===q||clean(places[id].name)===clean(q));
  if(exact.length===1){addPlace(exact[0]);return !f.where.value}
  suggestions();
  warn(ids.length?'Уточните место из списка.':'Место не найдено. Попробуйте код района или квартала.');
  if(!ids.length)$('#options').innerHTML=button('copy','Скопировать запрос и открыть карту ↗');
  return false;
}
function dirty(){saved=notify=false;result.hidden=true}
function geography(){
  if(!resolvePlace()){
    if(!f.where.value)warn('Добавьте место для обзора.');
    f.where.focus();return false;
  }
  if(!area)for(const k of ['a','lp']){
    const lo=f[k+'min'].value,hi=f[k+'max'].value;
    if(hi&&(+hi<+lo||k==='a'&&+hi===+lo)){
      warn('Проверьте границы: '+(k==='a'?'верхняя площадь должна быть больше нижней.':'максимальная цена меньше минимальной.'));
      f[k+'max'].focus();return false;
    }
  }
  return true;
}
function actions(){
  if(saved)return `<div class="bar"><strong>Сохранено в этой вкладке</strong>${button(notify?'off':'notify',notify?'Отключить Telegram':'Уведомления в Telegram')}${button('forget','Удалить')}</div>`;
  return `<div class="choice">${button('save','Сохранить '+({pick:'поиск',area:'сравнение',price:'расчёт',check:'участок'})[service])}</div>`;
}
function pick(){
  const p=places[selected[0]],v=mapData(p,data);
  const range=(a,b,unit)=>[a?'от '+Number(a).toLocaleString('ru'): '',b?(unit==='соток'?'меньше ':'до ')+Number(b).toLocaleString('ru'):''].filter(Boolean).join(' ')+' '+unit;
  const canCompare=['all','1','2','6'].includes(data.kind)&&p?.patch.region;
  return `<h2>${p?esc(p.name):'Вся Россия'} · ${label(f.kind)}</h2>`+
    row('Источник',label(f.platform))+(v.area?row('Площадь',range(data.amin,data.amax,'соток')):'')+
    (data.lpmin||data.lpmax?row('Цена',range(data.lpmin,data.lpmax,'₽')):'')+
    `<div class="choice">${link(mapLink(v),'Показать на карте',true)}${canCompare?`<a class="save" href="obzor-rayona.html?places=${encodeURIComponent(selected[0])}&kind=${data.kind}">Сделки по месту и виду →</a>`:''}</div>`+
    (canCompare?'<p class="caption">В обзоре сделок не применяются границы цены и площади из поиска предложений.</p>':'');
}
async function numbers(p){
  const key=data.kind+(data.per==='y1'?'':data.per);
  if(!local)return p.values[key];
  const {ll,...geo}=p.patch;
  if(!geo.region)return;
  const {stats}=await catalog;
  const group={1:stats[0]?.items[0],2:stats[0]?.items[1],garden:stats[1],6:stats[2]}[data.kind];
  if(data.kind!=='all'&&!group)return;
  const params={...geo,tab:'stats',with_house:true,q_from:{all:'2024-Q1',y1:'2025-Q4',y2:'2024-Q4'}[data.per],q_to:'2026-Q3'};
  if(group){params.segment=group.segments.join('|');if(group.subsegments)params.subsegment=group.subsegments.join('|')}
  try{
    const r=await fetch('/api/view?'+new URLSearchParams(params));
    const s=(await r.json()).sum;
    if(geo.village&&(s.village?.name!==p.name||s.village?.rayon!==geo.rayon))return;
    return [s.deals,s.median_rub_sotka,s.n_priced];
  }catch{return p.values[key]}
}
async function compare(){
  const list=selected.map(id=>places[id]);
  const series=await Promise.all(list.map(numbers));
  const base=series[0]?.[2]>=3?series[0][1]:null;
  return `<h2>${label(f.kind)} · ${label(f.per)}</h2><p>Продажи с ${ {y1:'IV квартала 2025',y2:'IV квартала 2024',all:'I квартала 2024'}[data.per]} по III квартал 2026 года, включая сделки с домами. С июля 2026 года изменилась методика учёта цен.</p>`+
    list.map((p,i)=>{
      const [count,price,n]=series[i]||[],valid=n>=3&&price>0;
      const delta=base&&valid?Math.round((price/base-1)*100):null;
      const {region,rayon,cad_quarter,village}=p.patch;
      const deals=mapLink({region,rayon,cad_quarter,per:data.per}).replace('/map#','/deals#');
      return `<div class="resultRow"><div><h3>${esc(p.name)}</h3><p>${esc(territory(p))}</p></div><div><strong>${valid?rub(price)+' за сотку':count===undefined?'Нет среза':'Мало данных'}</strong>
      <p>${count===undefined?'Нет данных по этому фильтру':`Сделок: ${fmt(count)} · с ценой: ${fmt(n||0)}`}</p></div>
      <div>${i&&delta!==null?`<mark>${delta>0?'+':''}${delta}%</mark> `:''}${link(mapLink(mapData(p,data)),'Карта')} ${region&&!village?link(deals,'Все виды') :''}</div></div>`;
    }).join('')+
    `<p class="caption">Медиана за сотку. Разница — к первому месту. При числе цен меньше трёх медиану не показываем. Ссылка «Все виды» откроет статистику без фильтра вида.</p>`;
}
function coordinates(q){
  const m=q.match(/^([+-]?\d{1,2}(?:[.,]\d+)?)(?:\s*[,;]\s*|\s+)([+-]?\d{1,3}(?:[.,]\d+)?)$/);
  if(!m)return;
  const pair=m.slice(1).map(x=>Number(x.replace(',','.')));
  if(Math.abs(pair[0])<=90&&Math.abs(pair[1])<=180)return pair.join(',');
}
function parcel(kn){
  const region=kn.slice(0,2),rayon=kn.slice(0,5),cad_quarter=kn.slice(0,kn.lastIndexOf(':'));
  return {region,rayon,cad_quarter,kn};
}
async function plot(){
  const q=(data.kn||data.plot||'').trim(),kn=knRE.test(q)?q:'',ll=coordinates(q);
  const p=kn?parcel(kn):{ll},district=places[p.rayon];
  let html=`<h2>${esc(q)}</h2>`;
  if(!ll&&!kn)return html+`<p>Выберите точный контур в поиске карты, затем укажите его кадастровый номер. Адрес может относиться к нескольким участкам.</p>${button('copy','Скопировать адрес и открыть карту ↗')}`;
  if(kn)html+=row('Кадастровый квартал',p.cad_quarter)+(district?row('Район',esc(district.name)):'');
  const map=link(mapLink(p),'Найти контур на карте');
  if(service==='check'){
    return html+`<div class="story"><h3>Сколько земли останется под дом?</h3><p>Сначала сверьте категорию, ВРИ и площадь. Затем посмотрите, пересекают ли контур охранные зоны или зоны подтопления. По одному номеру нельзя подтвердить возможность строительства.</p></div>
    <div class="choice">${link(site+'/reports/'+kn,'Открыть отчёт по участку',true)}${map}<a class="save" href="ocenka-uchastka.html?kn=${kn}">Оценить участок →</a></div>`;
  }
  if(data.size&&data.price)html+=row('Продавец просит за сотку',rub(data.price/data.size));
  let market;
  if(kn&&local)try{
    const r=await fetch('/api/layers/object?key=plot:'+kn);
    if(r.ok)market=(await r.json()).ratings?.market;
  }catch{}
  if(market?.model_ppa_m2>0&&!market.price_locked&&!market.missing){
    const value=market.model_ppa_m2*100*(Number(data.size)||1);
    html+=row('Оценка Земобзора',rub(value)+(data.size?'':' за сотку'));
    if(data.size&&data.price)html+=row('Разница с ценой продавца',rub(Math.abs(value-data.price)));
  }else html+=`<p>${kn?'Оценка Земобзора доступна в карточке на карте после входа, если для участка есть расчёт.':'Выберите участок в указанной точке на карте, чтобы открыть его оценку.'}</p>`;
  if(district?.values.all)html+=row('Медиана района · все виды за год',rub(district.values.all[1])+' за сотку');
  return html+`<div class="choice">${map}${kn?`<a class="save" href="proverka-uchastka.html?kn=${kn}">Проверить участок →</a>`:''}</div><div class="choice">${['listings','torgi','tb'].map((platform,i)=>link(mapLink({...p,platform}),['Объявления рядом','Госторги','Банкротные торги'][i])).join('')}</div>`;
}
let seq=0;
async function render(focus=true){
  const run=++seq;
  $('.tour').open=false;
  const body=await (area?compare():service==='pick'?pick():plot());
  if(run!==seq)return;
  result.innerHTML=body+actions();
  result.hidden=false;
  if(focus)result.scrollIntoView({block:'start'});
}
function start(){
  if(f.where&&!geography())return;
  data=values();saved=notify=false;render();
}
form.onsubmit=e=>{e.preventDefault();start()};
form.oninput=e=>{
  seq++;dirty();
  if(e.target===f.where)suggestions();
  if(e.target===f.plot||e.target===f.where)addressQuery(e.target.value.trim());
};
form.onreset=()=>{
  seq++;selected=[];dirty();request?.abort();clearTimeout(delay);
  if($('#options'))$('#options').replaceChildren();
  if(f.where){warn('');showPlaces()}
};
function store(){
  saved=true;
  sessionStorage.setItem(storage,JSON.stringify({data,selected,notify,custom:selected.map(id=>places[id])}));
  modal.close();render();
}
function step(title, description, fields, submit, done) {
  content.innerHTML = `${badge}<h2 id="modal-heading">${title}</h2><p>${description}</p>
    <form autocomplete="off">${fields}<button class="action">${submit}</button></form>
    ${button('cancel','Вернуться к результату')}`;
  if (!modal.open) modal.showModal();
  content.querySelector('form').onsubmit=e=>{e.preventDefault();done()};
  content.querySelector('input,button').focus();
}
function save() {
  if (logged) return store();
  step('Вход по телефону','Для примера используйте тестовый номер. SMS не отправляется, данные остаются в браузере.',
    '<label>Телефон<input type="tel" value="+7 000 000-00-00" required pattern="(?:\\+7|8)(?:[ \\-]?[0-9]){10}" title="Номер из 11 цифр с +7 или 8"></label>',
    'Получить код',()=>step('Подтверждение телефона','Код для примера: 1234. После подтверждения вернём вас к результату.',
      '<label>Код из SMS<input inputmode="numeric" required pattern="1234" maxlength="4" title="В деморежиме введите 1234"></label>',
      'Подтвердить',()=>{logged=true;sessionStorage.setItem('d-demo-login','yes');store()}));
}
function telegram() {
  const what={pick:'новые участки по вашим условиям',price:'новые сделки рядом',area:'изменение цен в районе',check:'изменения в отчёте'};
  step('Уведомления в Telegram','Раз в неделю — '+what[service]+'. Это демонстрация, сообщения не отправляются.',
    '<label>Имя в Telegram<input required pattern="@[a-zA-Z][a-zA-Z0-9_]{4,31}" title="Например, @example_user" placeholder="@example_user"></label>',
    'Продолжить',()=>step('Подключение Telegram','В сервисе вы подтвердите подписку в боте. В примере можно завершить этот шаг здесь.','','Подтвердить в деморежиме',()=>{notify=true;store()}));
}
modal.querySelector('.dismiss').onclick=()=>modal.close();
modal.onclose=()=>content.replaceChildren();
const tour=$('#tourBody');
const examples=[['Новинки',10,1600000],['Дарна',12,1850000],['Яхрома',8,1140000]];
let chosen=[];
function tourRender(){
  const note='<p class="caption">Условные данные для знакомства с сервисом. Они не относятся к введённому участку.</p>';
  if(area){tour.innerHTML='<p>Выберите регион, добавьте район, затем посёлок и квартал. Первая строка — база сравнения. Все места сравниваются за один период.</p><a class="save" href="obzor-rayona.html?places=50,50:08,v21281,50:08:0010201">Сравнить четыре места →</a>';return}
  if(service==='pick'){
    tour.innerHTML=note+examples.map(([name,size,price],i)=>`<div class="resultRow"><strong>${name} · ${size} сот.</strong>${rub(price)}${button('plot-'+i,chosen.includes(i)?'Убрать':'Добавить к сравнению')}</div>`).join('')+
    (chosen.length<2?'<p>Добавьте хотя бы два предложения.</p>':chosen.map(i=>row(examples[i][0],rub(examples[i][2]/examples[i][1])+' за сотку')).join(''));return
  }
  if(service==='check')tour.innerHTML=note+`<h3>Из 10 соток 7,8 вне отмеченных зон</h3><p>Охранная зона пересекает северную границу. Это повод проверить положение дома и въезда до задатка.</p>`+
    row('Категория','ЗНП · населённые пункты')+row('ВРИ','ИЖС')+row('Площадь','1 000 м²')+row('Кадастровая стоимость','1 240 000 ₽')+row('Зона ПЗЗ','Ж-1')+row('Пересечение с зоной ЛЭП','220 м² · 22%')+row('Подтопление','Нужна проверка')+
    '<p>В отчёте — границы зон, документы ПЗЗ и ограничения. Площадь вне отмеченных зон не равна площади застройки.</p>';
  if(service==='price')tour.innerHTML=note+'<h3>Оценка Земобзора · 10 соток</h3><div class="stat">1 920 000 ₽</div><p>Диапазон модели: 1,78–2,06 млн ₽. Продавец просит на 320 000 ₽ меньше оценки.</p>'+
    row('Цена продавца','1 600 000 ₽')+row('Медиана сделок · 6 продаж','198 000 ₽/сотка')+row('Объявления · 12 предложений','213 000 ₽/сотка')+row('Госторги · 3 старта продаж','158 000 ₽/сотка')+row('Торги по банкротству · 4 старта','146 000 ₽/сотка')+'<p>Стартовые цены и запросы продавцов — ориентиры, а не суммы состоявшихся сделок.</p>';
}
tourRender();
document.addEventListener('click',async e=>{
  const el=e.target.closest('button');
  if(!el)return;
  const {place,remove,do:cmd}=el.dataset;
  if(place){
    if(f.where)addPlace(place);
    else {f.plot.value=places[place].patch.ll;$('#options').replaceChildren()}
    return;
  }
  if(remove){selected=selected.filter(id=>id!==remove);showPlaces();dirty();return}
  if(el.id==='plus'){
    if(f.where.value)resolvePlace();
    else {f.where.focus();suggestions()}
    return;
  }
  if(!cmd)return;
  if(cmd==='copy'){
    const input=f.where||f.plot;
    try{await navigator.clipboard.writeText(input.value);window.open(site+'/map','_blank','noopener')}
    catch{input.select();$('#options').innerHTML=link(site+'/map','Скопируйте текст и откройте карту')}
  }
  if(cmd==='cancel')modal.close();
  if(cmd==='save')save();
  if(cmd==='notify')telegram();
  if(cmd==='off'){notify=false;store()}
  if(cmd==='forget'){sessionStorage.removeItem(storage);saved=notify=false;render()}
  if(cmd.startsWith('plot-')){
    const i=+cmd.slice(5);
    chosen=chosen.includes(i)?chosen.filter(x=>x!==i):[...chosen,i];tourRender();
  }
});
catalog.then(c=>{
  places=c.places;
  if(f.kind){
    for(const group of c.kinds||[]){
      const options=document.createElement('optgroup');
      options.label=group.label;
      if(area&&group.items.some(item=>item.code===4)){
        f.kind.add(new Option(group.label,'garden'));
        continue;
      }
      for(const item of group.items){
        if(area&&![1,2,6].includes(item.code))continue;
        options.append(new Option(item.label,item.code));
      }
      if(options.children.length)f.kind.append(options);
    }
  }
  const q=new URLSearchParams(location.search);
  const previous=JSON.parse(sessionStorage.getItem(storage)||'null');
  if(q.has('kn')&&knRE.test(q.get('kn'))&&(f.plot||f.kn))(f.plot||f.kn).value=q.get('kn');
  if(f.where&&q.has('places')){
    q.get('places').split(',').forEach(id=>{if(/^\d{2}:\d{2}(?::\d{6,7})?$/.test(id))matches(id)});
    selected=[...new Set(q.get('places').split(','))].filter(id=>Object.hasOwn(places,id)).slice(0,area?10:1);
    if(q.has('kind')&&Array.from(f.kind.options).some(o=>o.value===q.get('kind')))f.kind.value=q.get('kind');
    if(selected.length)start();
  }else if(previous&&!location.search){
    ({data,selected,notify}=previous);
    selected.forEach((id,i)=>places[id]??=previous.custom[i]);
    Object.entries(data).forEach(([key,v])=>f[key].value=v);
    saved=true;render(false);
  }
  if(f.where)showPlaces();
});
