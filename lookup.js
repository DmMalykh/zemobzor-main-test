const search = document.querySelector('.lookup');
if (search) {
  const field = search.querySelector('input');
  const fullHint = field.placeholder;
  const mobile = matchMedia('(max-width: 470px)');
  const hint = () => field.placeholder = mobile.matches ? 'Кад. номер, адрес, координаты' : fullHint;
  hint();
  mobile.addEventListener('change', hint);
  const note = document.querySelector('.searchnote');
  const host = 'https://zemobzor.ru';
  const local = location.origin === host;
  const kn = /^\d{2}:\d{2}:\d{6,7}:\d+$/;
  const coords = /^([+-]?\d{1,2}(?:[.,]\d+)?)(?:\s*[,;]\s*|\s+)([+-]?\d{1,3}(?:[.,]\d+)?)$/;
  let pending;
  let timer;
  function show(text) {
    note.textContent = text;
  }
  function point(lat, lon) {
    return `${host}/map#ll=${lat},${lon}&mm=price`;
  }
  function handoff(address) {
    show('Подсказки адресов работают на карте Земобзора. ');
    const link = document.createElement('a');
    link.href = host + '/map';
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = 'Скопировать адрес и открыть карту ↗';
    link.onclick = async () => {
      try {
        await navigator.clipboard.writeText(address);
        show('Адрес скопирован. Вставьте его в поиск на карте.');
      } catch {
        field.select();
        show('Скопируйте выделенный адрес и вставьте в поиск карты.');
      }
    };
    note.append(link);
  }
  async function suggest(address) {
    pending = new AbortController();
    const {signal} = pending;
    show('Ищем адрес…');
    try {
      const response = await fetch('/api/addr?q=' + encodeURIComponent(address), {signal});
      if (!response.ok) throw Error();
      const data = await response.json();
      if (signal.aborted) return;
      const items = data.items?.filter(item => item.center) || [];
      if (!items.length) return handoff(address);
      show('');
      for (const item of items) {
        const link = document.createElement('a');
        link.textContent = item.name + (item.exact ? '' : ' · центр населённого пункта');
        link.href = point(item.center[1], item.center[0]);
        note.append(link, document.createElement('br'));
      }
    } catch {
      if (!signal.aborted) handoff(address);
    }
  }
  field.addEventListener('input', () => {
    clearTimeout(timer);
    pending?.abort();
    show('');
    const q = field.value.trim();
    if (local && q.length >= 3 && /[а-яё]/i.test(q)) timer = setTimeout(() => suggest(q), 400);
  });
  search.onsubmit = event => {
    event.preventDefault();
    clearTimeout(timer);
    pending?.abort();
    const q = field.value.trim();
    const value = q.replace(/\s+/g, '');
    if (kn.test(value)) return location.assign(host + '/reports/' + value);
    const pair = q.match(coords);
    if (pair) {
      const [lat, lon] = pair.slice(1).map(n => Number(n.replace(',', '.')));
      if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return location.assign(point(lat, lon));
      return show('Широта от −90 до 90, долгота от −180 до 180.');
    }
    if (/[а-яёa-z]/i.test(q)) return local ? suggest(q) : handoff(q);
    show('Пример номера: 50:08:0000000:101. Координаты: 55.9061, 36.8601.');
  };
}
