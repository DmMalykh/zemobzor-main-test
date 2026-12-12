{
  const list = document.querySelector('#districts');
  const template = list.firstElementChild.cloneNode(true);
  const region = document.querySelector('.atlas').dataset.region;
  const size = document.querySelector('#size');
  const budget = document.querySelector('#budget');
  const order = document.querySelector('#order');
  const all = document.querySelector('#all');
  const format = n => n.toLocaleString('ru-RU');
  const params = new URLSearchParams(location.search);
  if (Object.hasOwn(atlasSlices, params.get('area'))) size.value = params.get('area');
  if (/^[1-9]\d{0,11}$/.test(params.get('budget'))) budget.value = params.get('budget');
  if (order && params.get('sort') === 'price') order.selectedIndex = 1;
  const countText = document.querySelector('#count');
  const siblings = [...document.querySelectorAll('main a[href^="atlas"]:not(.entry), main a[href^="./atlas-"]')];
  for (const a of siblings) a.dataset.base = a.getAttribute('href');
  function row(item, url, max, caption) {
    const a = template.cloneNode(true);
    a.href = url;
    a.dataset.price = item.price;
    a.querySelector('strong').firstChild.textContent = item.name + ' →';
    a.querySelector('i').style.width = 100 * item.price / max + '%';
    const cells = a.querySelectorAll(':scope > span');
    cells[0].firstChild.textContent = format(item.price) + ' ₽';
    cells[1].firstChild.textContent = format(item.unit) + ' ₽';
    cells[2].firstChild.textContent = format(item.deals);
    cells[2].querySelector('small').textContent = 'с ценой: ' + format(item.priced);
    if (caption) {
      const extra = document.createElement('small');
      extra.textContent = caption;
      a.querySelector('strong').append(extra);
    }
    return a;
  }
  let expanded = false;
  const district = document.querySelector('#findDistrict');
  if (district) {
    const districts = new Map();
    for (const slice of Object.values(atlasSlices)) {
      for (const y of slice[region].rows) districts.set(y.code,y.name);
    }
    for (const [code,name] of [...districts].sort((a,b) => a[1].localeCompare(b[1],'ru'))) {
      district.add(new Option(name,code,false,code === params.get('district')));
    }
    district.onchange = draw;
    for (const button of document.querySelectorAll('[data-copy]')) {
      button.onclick = async () => {
        const url = document.getElementById(button.dataset.copy).href;
        const status = document.querySelector('#copyStatus');
        const manual = document.querySelector('#manualLink');
        manual.hidden = true;
        try {
          await navigator.clipboard.writeText(url);
          status.textContent = 'Ссылка скопирована.';
        } catch {
          manual.value = url;
          manual.hidden = false;
          manual.select();
          status.textContent = 'Скопируйте выделенную ссылку.';
        }
      };
    }
  }
  function draw() {
    const valid = budget.validity.valid && (!budget.value || budget.valueAsNumber < 1e12);
    const limit = budget.valueAsNumber;
    const query = new URLSearchParams({area:size.value});
    if (valid && limit) query.set('budget',limit);
    if (order?.selectedIndex) query.set('sort','price');
    for (const a of siblings) {
      const [path, anchor] = a.dataset.base.split('#');
      a.href = path + '?' + query + (anchor ? '#' + anchor : '');
    }
    if (district?.value) query.set('district',district.value);
    history.replaceState(null, '', '?' + query + location.hash);
    const areas = atlasSlices[size.value];
    const matches = x => !limit || x.price <= limit;
    list.replaceChildren();
    countText.textContent = valid ? '' : 'Укажите целую сумму от 1 до 999 999 999 999 ₽.';
    if (!region) {
      if (!valid) return;
      const max = Math.max(...Object.values(areas).map(x => x.price));
      for (const code of ['50','66','47','40']) {
        const x = areas[code];
        const n = x.rows.filter(matches).length;
        const caption = limit ? `В бюджете по медиане: ${n} из ${x.rows.length} районов` : `Районов с ценами: ${n}`;
        list.append(row(x, `atlas-${code}.html?${query}`, max, caption));
      }
      countText.textContent = limit ? 'Цены показаны по всей области. Под названием — сколько районов укладывается в бюджет по медиане.' : '';
      return;
    }
    const x = areas[region];
    const [lo,hi] = size.value.split('-');
    document.querySelector('#areaText').textContent = `ИЖС от ${lo} до ${hi} соток, не включая ${hi}.`;
    const values = [format(x.price)+' ₽',format(x.unit)+' ₽',format(x.deals),format(x.priced)];
    document.querySelectorAll('.facts4 dd').forEach((el,i) => el.textContent = values[i]);
    document.querySelector('#spread').textContent = `Средние 50 % цен в области — от ${format(x.low)} до ${format(x.high)} ₽ за сотку.`;
    const map = `https://zemobzor.ru/map#region=${region}&lk=1&area=${size.value}` + (valid && limit ? '&lpmax='+limit : '');
    for (const a of document.querySelectorAll('.serviceIntro .action,.choiceLine .action')) {
      a.href = map;
      a.style.display = valid ? '' : 'none';
    }
    const rows = x.rows;
    const ads = map + '&platform=listings' + (district.value ? '&rayon='+district.value : '');
    document.querySelector('#allMap').href = ads;
    document.querySelector('#findMap').href = ads + '&lcheap=1';
    document.querySelector('#findScope').textContent = valid
      ? `ИЖС от ${lo} до ${hi} соток, не включая ${hi}` + (limit ? ` · до ${format(limit)} ₽` : ' · любая цена')
      : 'Исправьте бюджет в начале страницы.';
    document.querySelector('#manualLink').hidden = true;
    document.querySelector('#copyStatus').textContent = '';
    for (const el of document.querySelectorAll('#findings .caseactions')) el.hidden = !valid;
    const leader = rows.reduce((a,b) => a.deals >= b.deals ? a : b);
    document.querySelector('#lead').textContent = `Среди районов с 15 и более известными ценами за год лидирует ${leader.name}. Всего сделок: ${format(leader.deals)}, из них с ценой: ${format(leader.priced)}.`;
    document.querySelector('#scope').textContent = `от ${lo} до ${hi} соток, не включая ${hi}`;
    const periods = document.querySelector('#periods');
    periods.replaceChildren();
    const dates = ['Октябрь 2024 — июнь 2025','Октябрь 2025 — июнь 2026','Отдельно: июль — сентябрь 2026'];
    [...x.activity,x.third].forEach(([total,priced],i) => {
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = dates[i];
      dd.textContent = `Всего: ${format(total)} · с ценой: ${format(priced)} (${Math.round(100*priced/total)} %)`;
      periods.append(dt,dd);
    });
    document.querySelector('#reliability').textContent = (x.houseWarning ? 'В части записей цена могла включать дом. ' : '') +
      'Число зарегистрированных сделок зависит и от полноты данных. По нему нельзя судить, как быстро продастся конкретный участок.';
    const median = document.querySelector('#districtMedian');
    const chosen = rows.find(y => y.code === district.value);
    median.hidden = !district.value || !valid;
    median.textContent = chosen
      ? `Медиана за участок в районе — ${format(chosen.price)} ₽, в области — ${format(x.price)} ₽. В районе известны цены ${format(chosen.priced)} из ${format(chosen.deals)} сделок.`
      : 'Для этой площади в районе недостаточно известных цен. Посмотреть объявления можно на карте.';
    const filtered = valid ? rows.filter(matches) : [];
    if (order.selectedIndex) filtered.sort((a,b) => a.price - b.price);
    const max = Math.max(...rows.map(y => y.price));
    for (const y of filtered.slice(0,expanded ? filtered.length : 6)) {
      list.append(row(y, map+'&rayon='+y.code, max));
    }
    const count = filtered.length;
    if (valid) countText.textContent = !count ? 'Нет районов с такой медианой. Отдельные предложения могут быть дешевле.'
      : `Районов: ${count} из ${rows.length} с достаточным числом цен. Выберите район для перехода на карту.`;
    all.hidden = count <= 6;
    all.textContent = expanded ? 'Свернуть' : `Показать все (${count})`;
    all.setAttribute('aria-expanded', String(expanded));
  }
  budget.oninput = size.onchange = () => { expanded = false; draw(); };
  if (order) order.onchange = budget.oninput;
  if (all) all.onclick = () => { expanded = !expanded; draw(); };
  draw();
}
