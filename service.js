// Учебные наборы D. Контакты не отправляются и не сохраняются.
const service = document.querySelector('[data-service]').dataset.service;
const form = document.querySelector('#criteria');
const result = document.querySelector('#result');
const modal = document.querySelector('dialog');
const content = document.querySelector('#dialogBody');
const badge = '<span class="demo">Учебный пример</span>';
const fmt = n => Math.round(n).toLocaleString('ru-RU');
const rub = n => fmt(n) + ' ₽';
const plots = [
  ['Новинки','Истра',10,1600000,'Объявление','Подъезд и ЛЭП'],
  ['Дарна','Истра',12,1850000,'Объявление','Границы участка'],
  ['Яхрома','Дмитров',8,1140000,'Госторги','Условия аукциона'],
  ['Высоковск','Клин',14,1780000,'Банкротные торги','Документы лота']
];
const regions = {
  Истра:[184000,214,37,18,173000,411,164000,623],
  Дмитров:[142000,186,29,11,136000,365,129000,548],
  Клин:[126000,158,33,14,119000,311,116000,451],
  Одинцово:[231000,241,44,26,219000,468,210000,701]
};
const labels = {pick:'подборку', price:'расчёт', check:'отчёт', area:'обзор'};
let data, matches = [], selected = [], saved = false, notify = false;
let logged = sessionStorage.getItem('d-demo-login') === 'yes';
const storage = 'd-demo-' + service;
const button = (cmd, text, primary=false) =>
  `<button type="button" class="${primary?'action':'subtle'}" data-do="${cmd}">${text}</button>`;
const row = (name, value, note='') => `<div class="resultRow"><div>${name}</div><div><strong>${value}</strong>${note?`<p>${note}</p>`:''}</div></div>`;
function table(names, rows) {
  return `<div class="comparison" style="--cols:${names.length}"><table><thead><tr><th>Показатель</th>${names.map(n=>`<th scope="col">${n}</th>`).join('')}</tr></thead>
  <tbody>${rows.map(([key, values])=>`<tr><th scope="row">${key}</th>${values.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function heading(title) {
  return `<div class="resultTop"><div>${badge}<h2>${title}</h2></div>${button('edit','Изменить условия')}</div>`;
}
function actions() {
  const name = selected.length > 1 ? 'сравнение' : labels[service];
  if (!saved) return `<div class="bar"><p>${logged?'Сохранение действует в этой вкладке.':'Вход по телефону сохранит ваш результат в этой вкладке.'}</p>${button('save','Сохранить '+name,true)}</div>`;
  return `<div class="bar"><div><strong>Сохранено в этой вкладке</strong><p>${notify?'Telegram подключён в деморежиме. Отправки нет.':'Об уведомлениях можно решить позже.'}</p></div>
  <div class="choice">${button(notify?'off':'notify',notify?'Отключить Telegram':'Уведомления в Telegram')}${button('print','Распечатать')}${button('forget','Удалить')}</div></div>`;
}
function pick() {
  matches = plots.map((_,i)=>i).filter(i=>{
    const [,region,size,price,source] = plots[i];
    return (data.region.startsWith('Все')||region===data.region) && size>=+data.size && price<=+data.budget &&
      (data.source.startsWith('Все')||source===data.source);
  });
  if (!matches.length) return heading('В примере нет подходящих участков') + '<p>Попробуйте увеличить бюджет или снять фильтр по району.</p>' + button('reset','Сбросить фильтры');
  let html = heading(`Участки до ${rub(data.budget)} · ${matches.length}`) +
    '<p>Для торгов указана стартовая цена. Итог зависит от хода аукциона.</p>';
  for (const i of matches) {
    const [name,region,size,price,source] = plots[i];
    const on = selected.includes(i);
    html += `<div class="resultRow"><div><h3>${name}, ${size} соток</h3><p>${region} · ${source}</p></div>
      <div><strong>${rub(price)}</strong><p>${rub(price/size)} за сотку</p></div>
      <div class="choice">${i<2?`<a class="save" href="ocenka-uchastka.html?plot=${i}#example">Оценить</a>`:''}
      <button class="subtle" aria-pressed="${on}" data-do="plot-${i}">${on?'Убрать из сравнения':'Добавить к сравнению'}</button></div></div>`;
  }
  if (matches.length>1) html += `<p class="byline" role="status">${selected.length<2?`Для сравнения выберите ещё ${2-selected.length} ${selected.length?'участок':'участка'}.`:'В сравнении: '+selected.length+' из 3'}</p>`;
  if (selected.length>1) {
    const list=selected.map(i=>plots[i]);
    html+=table(list.map(p=>p[0]),[
      ['Площадь, соток',list.map(p=>p[2])],['Цена, ₽',list.map(p=>fmt(p[3]))],
      ['₽ за сотку',list.map(p=>fmt(p[3]/p[2]))],['Источник',list.map(p=>p[4])],['Что проверить',list.map(p=>p[5])]]);
  }
  return html + actions();
}
function price() {
  const sample = data.place.startsWith('Новинки') ?
    [179000,190000,198000,198000,220000,231000] : [142000,148000,151000,152000,154000,155000,161000,162000,163000];
  const middle = Math.floor(sample.length/2);
  const median = (sample[middle]+sample[Math.floor((sample.length-1)/2)])/2;
  const estimate = median * data.size;
  const diff = (data.price/estimate-1)*100;
  const delta = Math.round(Math.abs(diff));
  const title = delta ? `Цена на ${fmt(delta)}% ${diff<0?'ниже':'выше'} медианы` : 'Цена близка к медиане';
  return heading(title)+
    `<p>${data.place} · ${Number(data.size).toLocaleString('ru-RU')} сот. · ${sample.length} сделок за год</p>`+
    row('Цена продавца',rub(data.price),rub(data.price/data.size)+' за сотку')+
    row('По медиане сделок',rub(estimate),rub(median)+' за сотку')+
    row('Разница',rub(Math.abs(estimate-data.price)))+
    `<div class="story"><h3>Что спросить у продавца</h3><p>${data.place.startsWith('Новинки')?'Есть ли оформленный подъезд? Где проходит охранная зона ЛЭП?':'Совпадают ли границы на местности с границами в документах?'}</p>
    <details><summary>Как получился расчёт</summary><p>Цены за сотку по возрастанию: ${sample.map(fmt).join('; ')} ₽. Медиана — ${rub(median)}. Умножаем её на площадь и сравниваем с ценой продавца. Это ориентир, а не гарантия цены продажи.</p></details></div>`+actions();
}
function check() {
  return heading('Новинки · 10 соток')+`<p>${data.kn} · Истринский округ</p>`+
    row('Площадь участка','1 000 м²')+row('Разрешённое использование','ИЖС')+
    row('Кадастровая стоимость',rub(1240000))+
    `<div class="story"><h3>Что требует внимания</h3><p>По северной части проходит линия электропередачи, с востока к участку примыкает ручей. Остался вопрос о подъезде.</p></div>`+
    (saved ? row('Охранная зона ЛЭП','Сверьте место будущего дома с границей зоны.')+
      row('Водоохранная зона','Запросите схему ограничений у ручья.')+
      row('Подъезд','Уточните, кому принадлежит проезд, и попросите документы на доступ.')+
      '<p>В примере использованы условные сведения. Для сделки проверьте актуальную выписку ЕГРН и местные правила.</p>'+actions():
      `<div class="bar"><p>В полном отчёте — что уточнить и какие документы запросить.</p>${button('save','Открыть полный отчёт',true)}</div>`);
}
function area() {
  const offset = {'12 месяцев':0,'24 месяца':4,'36 месяцев':6}[data.period];
  const values = i=>selected.map(r=>regions[r][i]);
  const options = Object.keys(regions).filter(k=>!selected.includes(k));
  const lead=regions[data.area][offset];
  let html=heading(`${data.area} · ${data.period}`)+
    `<div class="story"><div class="stat">${rub(lead)} за сотку</div><p>Медиана по сделкам за выбранный период. Объявления и торги показаны на дату примера.</p></div>`+
    table(selected,[['Цена сотки, ₽',values(offset).map(fmt)],['Сделок',values(offset+1)],['Объявлений',values(2)],['Лотов на торгах',values(3)]]);
  if (selected.length>1) html+=`<div class="choice">${selected.slice(1).map(r=>button('remove-'+r,'Убрать: '+r)).join('')}</div>`;
  if (selected.length<3) html+=`<div class="bar"><select id="another" aria-label="Район для сравнения">${options.map(o=>`<option>${o}</option>`).join('')}</select>${button('add','Добавить район к сравнению')}</div>`;
  return html + actions();
}
function render(focus=true) {
  result.innerHTML = {pick,price,check,area}[service]();
  result.hidden=false;
  if (focus) {
    result.focus({preventScroll:true});
    result.scrollIntoView({block:'start'});
  }
}
function start() {
  data=Object.fromEntries(new FormData(form));
  if (service==='check' && data.kn!=='50:08:0000000:101') return location.assign('https://zemobzor.ru/reports/'+data.kn);
  selected=service==='area'?[data.area]:[];
  saved=notify=false;
  render();
}
form.onsubmit=e=>{e.preventDefault();start()};
form.oninput=()=>{result.hidden=true};
function store() {
  saved=true;
  sessionStorage.setItem(storage, JSON.stringify({data,selected,notify}));
  modal.close();
  render();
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
document.addEventListener('click',e=>{
  const cmd=e.target.closest('[data-do]')?.dataset.do;
  if (!cmd) return;
  if (cmd==='cancel') return modal.close();
  if (cmd==='save') return save();
  if (cmd==='notify') return telegram();
  if (cmd==='off') {notify=false;return store()}
  if (cmd==='print') return window.print();
  if (cmd==='forget') {sessionStorage.removeItem(storage);saved=notify=false;return render()}
  if (cmd==='edit') {form.scrollIntoView({block:'center'});return form.elements[0].focus({preventScroll:true})}
  if (cmd==='reset') {form.reset();return start()}
  if (cmd.startsWith('plot-')) {
    const id=Number(cmd.slice(5));
    if (selected.includes(id)) selected=selected.filter(n=>n!==id);
    else if (selected.length<3) selected.push(id);
    else {result.querySelector('[role=status]').textContent='Уберите один из трёх участков, чтобы добавить другой.';return}
  } else if (cmd==='add') selected.push(document.querySelector('#another').value);
  else if (cmd.startsWith('remove-')) selected=selected.filter(r=>r!==cmd.slice(7));
  saved=notify=false;
  render(false);
  result.querySelector(`[data-do="${cmd}"]`)?.focus({preventScroll:true});
});
const previous = JSON.parse(sessionStorage.getItem(storage)||'null');
if (location.hash==='#example'||location.hash==='#save') {
  const id = new URLSearchParams(location.search).get('plot');
  if (service==='price' && id==='1') {
    form.elements.place.selectedIndex=1;
    form.elements.price.value=plots[1][3];
    form.elements.size.value=plots[1][2];
  }
  const saving = location.hash==='#save';
  history.replaceState(null,'',location.pathname+location.search);
  start();
  if (saving) save();
} else if (previous) {
  for (const [k,v] of Object.entries(previous.data)) form.elements[k].value=v;
  ({data,selected,notify}=previous);
  saved=true;
  render(false);
}
