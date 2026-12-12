{
  const list = document.querySelector('#districts');
  const rows = [...list.children];
  const budget = document.querySelector('#budget');
  const order = document.querySelector('#order');
  const all = document.querySelector('#all');
  const map = document.querySelector('.choiceLine a');
  const links = [map, ...rows].map(a => [a, a.href]);
  let expanded = false;
  function draw() {
    const valid = budget.validity.valid;
    const limit = budget.valueAsNumber;
    for (const [a, href] of links) {
      a.href = href + (valid && limit ? '&lpmax=' + limit : '');
    }
    map.hidden = !valid;
    map.style.display = valid ? '' : 'none';
    const sorted = order.selectedIndex
      ? [...rows].sort((a,b) => a.dataset.price - b.dataset.price) : rows;
    let count = 0;
    for (const a of sorted) {
      const match = valid && (!limit || +a.dataset.price <= limit);
      if (match) count++;
      a.style.display = match && (expanded || count <= 6) ? '' : 'none';
      list.append(a);
    }
    document.querySelector('#count').textContent = !valid ? 'Укажите целую сумму от 1 ₽.'
      : !count ? 'Нет районов с такой медианой. Отдельные предложения могут быть дешевле.'
      : `Районов: ${count} из ${rows.length} с достаточным числом цен. Выберите район для перехода на карту.`;
    all.hidden = count <= 6;
    all.textContent = expanded ? 'Свернуть' : `Показать все (${count})`;
    all.setAttribute('aria-expanded', String(expanded));
  }
  budget.oninput = order.onchange = () => { expanded = false; draw(); };
  all.onclick = () => { expanded = !expanded; draw(); };
  draw();
}
