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
