const form = document.querySelector('.lookup');
const number = form.elements.kn;
number.addEventListener('input', () => {
  number.value = number.value.replace(/\s+/g, '');
});
form.addEventListener('submit', event => {
  event.preventDefault();
  location.assign('https://zemobzor.ru/reports/' + number.value);
});
