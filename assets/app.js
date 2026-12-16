// shortcut: заявка уходит в WhatsApp менеджера (бэкенда нет); при подключении CRM/почты заменить на fetch() к обработчику.
document.querySelectorAll('form.js-lead').forEach(function (f) {
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!f.reportValidity()) return;
    var lines = ['Заявка с сайта: ' + document.title];
    new FormData(f).forEach(function (v, k) { if (String(v).trim()) lines.push(k + ': ' + v); });
    var text = encodeURIComponent(lines.join('\n'));
    var wa = 'https://api.whatsapp.com/send?phone=79175374678&text=' + text;
    f.querySelector('.js-wa').href = wa;
    f.querySelector('.js-mail').href = 'mailto:info@gc-step.ru?subject=' + encodeURIComponent('Заявка с сайта') + '&body=' + text;
    window.open(wa, '_blank', 'noopener');
    f.classList.add('is-sent');
  });
});

// габариты: подбор машины и чертёж в форме заявки, быстрый ввод на главной
// shortcut: длины кузовов малых машин и пороги негабарита заданы приблизительно — подтвердить у логиста
(function () {
  var form = document.querySelector('form.js-lead');
  if (!form) return;
  // название, до т, длина, ширина, высота кузова (м), задних осей
  var TRUCKS = [
    ['Газель Next: до 3 т, 18 м³', 3, 4.2, 2, 2.2, 1],
    ['грузовик Dongfeng: до 5 т, 20 м³', 5, 4.5, 2.1, 2.2, 1],
    ['ГАЗон Next: до 8 т, 48 м³', 8, 7.2, 2.45, 2.7, 1],
    ['фура: до 20 т, 92–100 м³', 20, 13.6, 2.45, 2.7, 3]
  ];
  var q = function (c) { return form.querySelector(c); };
  var field = function (k) { return q('[data-dim="' + k + '"]'); };
  var fmt = function (n) { return String(Math.round(n * 10) / 10).replace('.', ','); };
  var attr = function (c, a) { for (var k in a) q(c).setAttribute(k, a[k]); };
  function draw() {
    var v = {};
    ['l', 'w', 'h', 'm'].forEach(function (k) { v[k] = parseFloat(field(k).value.replace(',', '.')) || 0; });
    var full = v.l && v.w && v.h;
    var l = Math.min(v.l || 3, 20), w = Math.min(v.w || 1.6, 6), h = Math.min(v.h || 1.6, 5);
    var truck = TRUCKS.filter(function (t) { return v.m <= t[1] && v.l <= t[2] && v.w <= t[3] && v.h <= t[4]; })[0];
    var box = truck || null;
    var len = box ? box[2] : Math.max(13.6, l + 1.8);           // длина кузова или платформы
    var end = 5.8 + len;
    var axles = box ? box[5] : 3;
    var wheels = '';
    for (var i = 0; i < axles; i++) wheels += '<circle cx="' + (end - 1 - i * 1.3) + '" cy="-.55" r=".55"/>';
    q('.r-rear').innerHTML = wheels;
    attr('.r-side', { y: -1.15 - h, width: l, height: h });
    attr('.r-back', { x: -w / 2, y: -1.15 - h, width: w, height: h });
    attr('.r-deck', { width: end - 4.2 });
    attr('.r-box', { width: len + .3, height: box ? box[4] : 0, y: -1.15 - (box ? box[4] : 0) });
    attr('.r-boxback', box ? { x: -box[3] / 2, width: box[3], height: box[4], y: -1.15 - box[4] } : { height: 0 });
    q('.rig__limit').style.display = box ? 'none' : '';
    attr('.rig svg', { viewBox: '-.3 -6.6 ' + (end + 1) + ' 7' });
    var why = [];
    if (v.w > 2.55) why.push('ширина больше 2,55 м');
    if (v.h && v.h + 0.9 > 4) why.push('высота с тралом ' + fmt(v.h + 0.9) + ' м');
    if (v.l > 13.6) why.push('длиннее стандартного полуприцепа');
    if (v.m > 20) why.push('тяжелее 20 т');
    q('.rig__verdict').textContent = why.length
      ? 'Негабарит: ' + why.join(', ') + '. Нужен трал, проверим маршрут и разрешения.'
      : !full ? 'Введите размеры, и подберём машину.'
      : truck ? 'Подойдёт ' + truck[0] + '.'
      : 'В стандартный кузов не помещается: повезём на трале или открытой площадке.';
  }
  form.addEventListener('input', draw);
  var quick = document.querySelector('form.js-quick');
  if (quick) quick.addEventListener('submit', function (e) {
    e.preventDefault();
    quick.querySelectorAll('[data-dim]').forEach(function (i) { if (i.value) field(i.dataset.dim).value = i.value; });
    draw();
    q('.rig').scrollIntoView({ block: 'center' });
  });
  draw();
})();

// фильтр кейсов по типу груза
(function () {
  var bar = document.querySelector('.filter');
  if (!bar) return;
  bar.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    bar.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
    document.querySelectorAll('.js-cases > a').forEach(function (c) { c.hidden = !!b.dataset.cat && c.dataset.cat !== b.dataset.cat; });
  });
})();

// подсказки городов в заявке; код КЛАДР выбранного города лежит в input.dataset.kladr (для CRM)
// shortcut: Россия — справочник 2021 г., мир — GeoNames от 5000 жителей (пересборка: make_cities.py); прочее вписывается руками
(function () {
  var inputs = document.querySelectorAll('form.js-lead input[name="Откуда"], form.js-lead input[name="Куда"]');
  var cities;
  function load() {
    return cities || (cities = fetch('/assets/cities.json?v=2').then(function (r) { return r.ok ? r.json() : []; }).then(function (l) { l.forEach(function (c) { c.n = norm(c[0]); }); return l; }).catch(function () { cities = null; return []; }));
  }
  function norm(s) { return s.toLowerCase().replace(/ё/g, 'е').trim(); }
  function find(list, q) {
    var head = [], rest = [];
    for (var i = 0; i < list.length && head.length < 7; i++) {
      var n = list[i].n;
      if (n.indexOf(q) === 0) head.push(list[i]);
      else if (rest.length < 7 && (n.indexOf(' ' + q) > 0 || n.indexOf('-' + q) > 0)) rest.push(list[i]);
    }
    return head.concat(rest).slice(0, 7);
  }
  inputs.forEach(function (inp) {
    var box = document.createElement('ul'), found = [], cur = -1;
    box.className = 'suggest'; box.id = inp.id + '-list'; box.setAttribute('role', 'listbox'); box.hidden = true;
    inp.parentNode.classList.add('has-suggest');
    inp.parentNode.appendChild(box);
    inp.setAttribute('autocomplete', 'off'); inp.setAttribute('role', 'combobox');
    inp.setAttribute('aria-autocomplete', 'list'); inp.setAttribute('aria-controls', box.id); inp.setAttribute('aria-expanded', 'false');

    function close() { box.hidden = true; cur = -1; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); }
    function pick(c) { inp.value = c[1] ? c[0] + ', ' + c[1] : c[0]; inp.dataset.kladr = c[2]; close(); }
    function mark(i) {
      cur = i;
      Array.prototype.forEach.call(box.children, function (li, k) { li.setAttribute('aria-selected', k === i); });
      inp.setAttribute('aria-activedescendant', box.id + '-' + i);
    }
    inp.addEventListener('focus', load);
    inp.addEventListener('input', function () {
      delete inp.dataset.kladr;
      var q = norm(inp.value);
      if (q.length < 2) return close();
      load().then(function (list) {
        if (norm(inp.value) !== q || document.activeElement !== inp) return;
        found = find(list, q);
        box.textContent = '';
        found.forEach(function (c, i) {
          var li = document.createElement('li'), small = document.createElement('small');
          li.id = box.id + '-' + i; li.setAttribute('role', 'option'); li.textContent = c[0];
          small.textContent = c[1]; li.appendChild(small);
          // pointerdown гасим, чтобы поле не потеряло фокус до click
          li.addEventListener('pointerdown', function (e) { e.preventDefault(); });
          li.addEventListener('click', function () { pick(c); });
          box.appendChild(li);
        });
        cur = -1; box.hidden = !found.length; inp.setAttribute('aria-expanded', String(!!found.length));
      });
    });
    inp.addEventListener('keydown', function (e) {
      if (box.hidden) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        mark(e.key === 'ArrowDown' ? (cur + 1) % found.length : (cur <= 0 ? found.length : cur) - 1);
      } else if (e.key === 'Enter' && cur >= 0) { e.preventDefault(); pick(found[cur]); }
      else if (e.key === 'Escape') close();
    });
    inp.addEventListener('blur', close);
  });
})();
