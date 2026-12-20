/* Mafia QAV — коллекция «Цари Армении».
   За задания игрок получает анимированную рамку царя и его эмблему — значок рядом с ником.
   У каждого царя — своя история: откуда он, чем правил и чем запомнился. */
(function () {
  if (typeof S === 'undefined' || typeof FDECO !== 'object') return;

  const GOLD = '#f5c542', GOLD2 = '#b8860b';

  // ---------------- Цари: данные и истории ----------------
  const KINGS = {
    artashes: {
      name: 'Арташес I', title: 'Основатель', years: 'правил ок. 189–160 гг. до н. э.',
      origin: 'Основатель династии Арташесидов. Был правителем Великой Армении при державе Селевкидов.',
      bg: '#7a2e12', c1: '#8c4a1e', c2: '#e0a35a',
      task: 'Сыграй 10 партий в мафию',
      story: [
        'Арташес правил Великой Арменией от имени державы Селевкидов. В 190 году до н. э. Рим разбил селевкидского царя Антиоха III при Магнесии, и Арташес воспользовался этим: он объявил себя независимым царём.',
        'Он собрал в одно царство армянские земли вокруг Арарата. Греческий географ Страбон писал, что после этого на всех этих землях говорили на одном языке.',
        'На реке Аракс Арташес построил новую столицу — Арташат. По преданию, место для города помог выбрать карфагенский полководец Ганнибал, который скрывался при его дворе.',
        'Арташес провёл первую известную земельную реформу Армении: границы владений отмечали камнями с надписями. Несколько таких камней с его именем нашли археологи.',
      ],
    },
    artavazd: {
      name: 'Артавазд II', title: 'Царь-поэт', years: 'правил 55–34 гг. до н. э.',
      origin: 'Сын Тиграна Великого, из династии Арташесидов. Вырос при царском дворе в Арташате.',
      bg: '#1d2f6b', c1: '#22306e', c2: '#9fb5ff',
      task: 'Опубликуй 5 постов в ленте',
      story: [
        'Артавазд был одним из самых образованных царей своего времени. По словам Плутарха, он писал на греческом трагедии, речи и исторические сочинения.',
        'При его дворе работал театр. В 53 году до н. э. там ставили трагедию Еврипида «Вакханки», и прямо во время спектакля принесли весть о гибели римского полководца Красса в битве при Каррах.',
        'Армения лежала между Римом и Парфией, и Артавазду приходилось искать равновесие между ними. В 34 году до н. э. Марк Антоний обманом захватил его и увёз в Египет.',
        'В плену Артавазд отказался кланяться Клеопатре и был казнён по её приказу. Для армян он остался символом достоинства и культуры.',
      ],
    },
    pap: {
      name: 'Пап', title: 'Юный царь', years: 'правил ок. 370–374 гг.',
      origin: 'Сын царя Аршака II и царицы Парандзем, из династии Аршакидов (Аршакуни).',
      bg: '#18324a', c1: '#1f3d5a', c2: '#c9e3ff',
      task: 'Собери 60 звёзд в «Пиратском кладе»',
      story: [
        'Пап был ещё мальчиком, когда персидский царь Шапур II захватил его отца. Мать Папа, царица Парандзем, больше года обороняла от персов крепость Артагерс, а сам Пап нашёл убежище у римлян.',
        'Около 370 года он вернулся в Армению и стал царём. Вместе с полководцем Мушегом Мамиконяном Пап разбил персидское войско в битве при Дзирави.',
        'Он хотел, чтобы Армения не зависела ни от Рима, ни от Персии, и добивался, чтобы армянская церковь выбирала своего главу сама, без утверждения из Кесарии.',
        'Римский император Валент увидел в этом угрозу. В 374 году Папа убили на пиру римские военачальники. Ему было около двадцати четырёх лет.',
      ],
    },
    arshak: {
      name: 'Аршак II', title: 'Неукротимый', years: 'правил ок. 350–368 гг.',
      origin: 'Царь из династии Аршакидов (Аршакуни), правившей Арменией почти четыре века.',
      bg: '#0f4a3a', c1: '#0e5040', c2: '#e6c35c',
      task: 'Выиграй 20 партий в «Дурака»',
      story: [
        'Аршак II правил в эпоху тяжёлых войн между Римом и Сасанидской Персией. Армения оказалась между двумя империями, и царю приходилось воевать то с одной, то с другой.',
        'Он основал город Аршакаван, где принимал всех беглецов и простых людей. Знатные князья увидели в этом угрозу своей власти и разрушили город.',
        'Персидский царь Шапур II заманил Аршака на переговоры и бросил его в крепость Анхуш — «Крепость забвения»: там запрещалось даже произносить имена узников.',
        'По рассказу историка Фавстоса Бузанда, верный слуга Драстамат добился для царя одного дня свободы. Аршак устроил пир и, не желая жить в плену, покончил с собой.',
      ],
    },
    trdat: {
      name: 'Трдат III Великий', title: 'Царь-силач', years: 'правил ок. 298–330 гг.',
      origin: 'Сын царя Хосрова II, из династии Аршакидов. Детство и юность провёл в Риме.',
      bg: '#1b3f8f', c1: '#2a56b8', c2: '#ffffff',
      task: 'Выполни 30 ежедневных заданий',
      story: [
        'Когда отца Трдата убили, маленького наследника увезли в Рим. Он вырос там и прославился невероятной силой: по преданию, побеждал на состязаниях и в колесничных бегах.',
        'С помощью римлян Трдат вернул себе армянский трон. Сначала он преследовал христиан и на тринадцать лет заточил проповедника Григория в глубокую яму — на этом месте сейчас стоит монастырь Хор Вирап.',
        'По преданию, Трдат тяжело заболел, и исцелил его только Григорий. Царь принял крещение, и Армения первой в мире сделала христианство государственной религией. По традиции это произошло в 301 году, хотя историки называют и более поздние даты, вплоть до 314 года.',
        'Вместе с Григорием Просветителем Трдат построил первый собор — Эчмиадзин. Его до сих пор называют Трдатом Великим.',
      ],
    },
    ashot: {
      name: 'Ашот I Багратуни', title: 'Восстановитель царства', years: 'правил 885–890 гг.',
      origin: 'Из древнего армянского рода Багратуни. До коронации был «князем князей» Армении.',
      bg: '#8e1020', c1: '#9b1424', c2: GOLD,
      task: 'Набери 20 подписчиков',
      story: [
        'После 428 года у Армении больше четырёх веков не было своего царя: страной правили персы, а потом арабы.',
        'Ашот из рода Багратуни терпеливо объединял враждовавших армянских князей. Арабский халиф признал его «князем князей» — главой всех армянских владетелей.',
        'В 885 году и халиф, и византийский император признали Ашота царём. Так Армения снова стала царством.',
        'Ашот правил мудро и мирно, а его потомки Багратуни сделали Армению сильной и богатой. Его называют Ашотом Великим.',
      ],
    },
    gagik: {
      name: 'Гагик I Багратуни', title: 'Владыка Ани', years: 'правил 989–1020 гг.',
      origin: 'Царь из рода Багратуни. Столица его царства — город Ани в Шираке.',
      bg: '#b34a22', c1: '#c25a2c', c2: '#ffd9a8',
      task: 'Выиграй 10 партий за Доктора',
      story: [
        'При Гагике I Анийское царство достигло расцвета. Его столицу Ани называли «городом сорока ворот и тысячи и одной церкви».',
        'Ани стоял на торговых путях между Востоком и Западом. Купцы, мастера и учёные съезжались сюда со всего света.',
        'Жена Гагика, царица Катраниде, достроила главный собор Ани. Его возвёл великий архитектор Трдат, тот же мастер, что восстанавливал купол Святой Софии в Константинополе.',
        'Сам Гагик построил храм Святого Григория — Гагикашен, огромный круглый собор по образцу знаменитого Звартноца. Руины Ани стоят до сих пор.',
      ],
    },
    levon: {
      name: 'Левон I Великолепный', title: 'Первый царь Киликии', years: 'царь с 1198 г., умер в 1219 г.',
      origin: 'Из рода Рубенидов. Киликийская Армения — армянское государство у Средиземного моря.',
      bg: '#c8102e', c1: '#1c3f9e', c2: '#ff8a1a',
      task: 'Выиграй 10 партий за Шерифа',
      story: [
        'После падения Ани многие армяне переселились на юг, в Киликию у Средиземного моря. Там князья из рода Рубенидов создали новое армянское государство.',
        'Князь Левон был искусным полководцем и дипломатом. Он дружил с крестоносцами и сумел добиться, чтобы Армению признали и Запад, и Византия.',
        '6 января 1198 года (по некоторым данным — в 1199-м) Левона короновали царём в соборе Тарса. Королевские регалии от имени императора Священной Римской империи вручил архиепископ Конрад Майнцский, а ещё одну корону прислал византийский император.',
        'Левон укрепил крепости, развил торговлю через порт Айас и привлёк купцов из Венеции и Генуи. Его символом был лев — он и сейчас на гербе Армении.',
      ],
    },
    tigran: {
      name: 'Тигран II Великий', title: 'Царь царей', years: 'правил 95–55 гг. до н. э.',
      origin: 'Внук Арташеса I, из династии Арташесидов. Юность провёл заложником при дворе парфянского царя.',
      bg: '#4b145f', c1: '#5a1a74', c2: '#ffd54a',
      task: 'Собери эмблемы всех восьми царей и выиграй 50 партий в мафию',
      story: [
        'В юности Тигран был заложником у парфян. Чтобы вернуться домой и занять трон, ему пришлось отдать Парфии «семьдесят долин» армянской земли.',
        'Став царём, Тигран вернул эти земли и создал огромную державу — от Каспийского до Средиземного моря. Он принял древний титул «царь царей».',
        'Тигран построил новую столицу — Тигранакерт. На его монетах изображена армянская тиара с восьмиконечной звездой между двумя орлами.',
        'Тигран долго воевал с Римом. В 66 году до н. э. он заключил мир с полководцем Помпеем и сохранил трон и Великую Армению. Он правил сорок лет, и армяне помнят его как Тиграна Великого.',
      ],
    },
  };
  const ORDER = ['artashes', 'artavazd', 'pap', 'arshak', 'trdat', 'ashot', 'gagik', 'levon', 'tigran'];
  window.KINGS_INFO = KINGS;
  window.KING_FRAMES = Object.fromEntries(ORDER.map((id) => ['k_' + id, 'Рамка «' + KINGS[id].name + '»']));

  // ---------------- символы (в квадрате 24×24) ----------------
  const star = (cx, cy, n, R, r, fill) => `<polygon fill="${fill}" points="${Array.from({ length: n * 2 }, (_, i) => { const a = (Math.PI * i) / n - Math.PI / 2, rr = i % 2 ? r : R; return (cx + rr * Math.cos(a)).toFixed(2) + ',' + (cy + rr * Math.sin(a)).toFixed(2); }).join(' ')}"/>`;
  const SYM = {
    artashes: (c) => `<path d="M5 16.2V8.6l3.6 3 3.4-5 3.4 5 3.6-3v7.6z" fill="${c}"/><rect x="5" y="17" width="14" height="2.2" rx=".6" fill="${c}"/><circle cx="12" cy="6.4" r="1.1" fill="${c}"/>`,
    artavazd: (c) => `<path d="M18.2 4.2C11.6 5.6 7.6 10.6 7 17.2l1.7.6C10.2 12.6 13.4 8.4 18.2 4.2z" fill="${c}"/><path d="M15.4 6.6l-3 1M13.8 9l-3 .6M12.4 11.4l-2.6.4" stroke="#0005" stroke-width=".8"/><path d="M7.4 17.4L5.6 20" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`,
    pap: (c) => star(12, 12, 8, 8, 3.2, c) + `<circle cx="12" cy="12" r="1.8" fill="#fff"/>`,
    arshak: (c) => `<path d="M12 6.6l1.5 2.6 6.8-1.8-3.1 4.3 2.6.6-5.6 2-1 3.9-1.2-1.3-1.2 1.3-1-3.9-5.6-2 2.6-.6-3.1-4.3 6.8 1.8z" fill="${c}"/><circle cx="12" cy="6.4" r="1.6" fill="${c}"/>`,
    trdat: (c) => `<path d="M10.9 4.6h2.2v5.3h5.3v2.2h-5.3v7.3h-2.2v-7.3H5.6V9.9h5.3z" fill="${c}"/>${[[10.4, 4.4], [13.6, 4.4], [5.4, 9.4], [5.4, 12.6], [18.6, 9.4], [18.6, 12.6], [10.4, 19.8], [13.6, 19.8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.25" fill="${c}"/>`).join('')}`,
    ashot: (c) => `<g fill="${c}">${[0, 60, 120, 180, 240, 300].map((r) => `<path transform="rotate(${r} 12 12)" d="M12 12C11.6 8.2 14 5.4 17.2 5.6 14.6 6.6 13.2 9 12 12z"/>`).join('')}</g><circle cx="12" cy="12" r="1.7" fill="${c}"/>`,
    gagik: (c) => `<path d="M8.6 9.8L12 4.6l3.4 5.2z" fill="${c}"/><rect x="9.4" y="9.6" width="5.2" height="2.8" fill="${c}"/><rect x="7" y="12.2" width="10" height="7.4" fill="${c}"/><path d="M11 19.6v-3a1 1 0 0 1 2 0v3z" fill="#0007"/><path d="M8.6 15.2h1.2M14.2 15.2h1.2" stroke="#0006" stroke-width="1"/>`,
    levon: (c) => star(12, 13, 10, 7.6, 5.4, c) + `<circle cx="12" cy="13" r="4.4" fill="#0004"/><circle cx="12" cy="13" r="3.6" fill="${c}"/><circle cx="10.7" cy="12.4" r=".6" fill="#000a"/><circle cx="13.3" cy="12.4" r=".6" fill="#000a"/><path d="M11 14.6q1 .8 2 0" stroke="#000a" stroke-width=".6" fill="none"/><path d="M9.2 5.6l1.2 1.4L12 4.8l1.6 2.2 1.2-1.4-.4 2.4H9.6z" fill="${c}"/>`,
    tigran: (c) => `<path d="M6 19.2V11.4Q6 5 12 4.4q6 .6 6 7v7.8z" fill="${c}"/><path d="M6.6 6.6l1.2 1.2M17.4 6.6l-1.2 1.2" stroke="${c}" stroke-width="1"/>${star(12, 12.6, 8, 3.6, 1.5, '#4b145f')}<path d="M7.6 17.4l1.6-1.4 1.2 1.2M16.4 17.4l-1.6-1.4-1.2 1.2" stroke="#4b145f" stroke-width=".9" fill="none"/><rect x="5.4" y="18.6" width="13.2" height="1.8" rx=".6" fill="${c}"/>`,
  };
  // медальон-эмблема (24×24): цветной круг, золотой кант, символ
  const medal = (id) => { const k = KINGS[id]; return `<circle cx="12" cy="12" r="11" fill="${k.bg}" stroke="${GOLD}" stroke-width="1.6"/><circle cx="12" cy="12" r="9.2" fill="none" stroke="${GOLD2}" stroke-width=".5" stroke-dasharray="1 1.2"/><g transform="translate(12 12) scale(.78) translate(-12 -12)">${SYM[id](id === 'trdat' ? '#fff6d8' : GOLD)}</g>`; };

  window.kingEmblem = function (id, size = 16) {
    if (!KINGS[id]) return '';
    return `<span class="ke-badge" data-king="${id}" title="Эмблема: ${KINGS[id].name}" style="width:${size}px;height:${size}px"><svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${medal(id)}</svg></span>`;
  };
  // нажали на эмблему рядом с ником — показываем историю царя
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.ke-badge');
    if (!b || b.closest('.kg-card') || b.closest('.kg-detail')) return;
    e.stopPropagation(); e.preventDefault();
    showKing(b.dataset.king, true);
  }, true);

  // ---------------- рамки (в стиле остальных анимированных рамок) ----------------
  const P = (cx, cy, r, a) => [+(cx + r * Math.cos(a)).toFixed(2), +(cy + r * Math.sin(a)).toFixed(2)];
  const around = (n, fn, off = 0) => Array.from({ length: n }, (_, i) => fn((2 * Math.PI * i) / n + off - Math.PI / 2, i)).join('');
  const deg = (a) => +((a * 180) / Math.PI).toFixed(1);
  const anim = (attr, vals, dur, extra = '') => `<animate attributeName="${attr}" values="${vals}" dur="${dur}s" repeatCount="indefinite" ${extra}/>`;
  const spin = (dur, rev) => `<animateTransform attributeName="transform" type="rotate" from="${rev ? 360 : 0} 50 50" to="${rev ? 0 : 360} 50 50" dur="${dur}s" repeatCount="indefinite"/>`;
  const svg = (vb, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${body}</svg>`;
  const at = (x, y, s, inner, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s}) translate(-12 -12)">${inner}</g>`;
  // ---- неоновое свечение + «живое» золото ----
  const NEON = { artashes: '#ffb347', artavazd: '#7d9bff', pap: '#a8dcff', arshak: '#3dffb0', trdat: '#d6ebff', ashot: '#ff3b5c', gagik: '#ff8a3d', levon: '#ff9a2a', tigran: '#d36bff' };
  const mix = (hex, to, t) => { const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16); const ch = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t); return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1); };
  // золото с бликом, который медленно бежит по металлу
  const goldGrad = (id, dur = 6) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6d0"/><stop offset=".22" stop-color="#c9971c"/><stop offset=".45" stop-color="#fff1b8"/><stop offset=".62" stop-color="#9a6d12"/><stop offset=".82" stop-color="#ffd76a"/><stop offset="1" stop-color="#7a5410"/><animateTransform attributeName="gradientTransform" type="rotate" from="0 .5 .5" to="360 .5 .5" dur="${dur}s" repeatCount="indefinite"/></linearGradient>`;
  const defs = (k, n) => `<defs>${goldGrad('au')}
    <linearGradient id="band" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(k.c1, '#ffffff', .28)}"/><stop offset=".5" stop-color="${k.c1}"/><stop offset="1" stop-color="${mix(k.c1, '#000000', .55)}"/></linearGradient>
    <radialGradient id="halo"><stop offset=".78" stop-color="${n}" stop-opacity="0"/><stop offset=".9" stop-color="${n}" stop-opacity=".55"/><stop offset="1" stop-color="${n}" stop-opacity="0"/></radialGradient>
    <filter id="neon" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2.4"/></filter>
    <filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.1" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
  // армянский орнамент: золотая плетёнка по кольцу
  const braid = (c, r = 46, n = 24) => `<path d="${Array.from({ length: n * 2 + 1 }, (_, i) => { const [x, y] = P(50, 50, r + (i % 2 ? 2 : -2), (Math.PI * i) / n); return (i ? 'L' : 'M') + x + ' ' + y; }).join('')}" fill="none" stroke="${c}" stroke-width=".9" stroke-linejoin="round"/>`;
  const sparkle = (x, y, s, b, c = '#fff') => `<path d="M${x} ${y - 3 * s}Q${x} ${y} ${x + 3 * s} ${y}Q${x} ${y} ${x} ${y + 3 * s}Q${x} ${y} ${x - 3 * s} ${y}Q${x} ${y} ${x} ${y - 3 * s}z" fill="${c}" opacity="0" filter="url(#glow)">${anim('opacity', '0;0;1;0;0', 3.2, `keyTimes="0;.4;.5;.6;1" begin="${b}s"`)}</path>`;
  const base = (k, n, extra = '') => `
    <circle cx="50" cy="50" r="50" fill="none" stroke="url(#halo)" stroke-width="10" opacity=".9">${anim('opacity', '.45;1;.45', 2.6)}</circle>
    <circle cx="50" cy="50" r="49.6" fill="none" stroke="${n}" stroke-width="3.4" filter="url(#neon)">${anim('opacity', '.5;1;.5', 2.6)}</circle>
    <circle cx="50" cy="50" r="46" fill="none" stroke="url(#band)" stroke-width="8"/>
    <circle cx="50" cy="50" r="43" fill="none" stroke="#000" stroke-width="1.6" opacity=".45" filter="url(#glow)"/>
    <path d="M14 34A40 40 0 0 1 86 34" fill="none" stroke="#fff" stroke-width="1.4" opacity=".28" stroke-linecap="round"/>
    ${braid('url(#au)')}
    <circle cx="50" cy="50" r="50" fill="none" stroke="url(#au)" stroke-width="1.8"/>
    <circle cx="50" cy="50" r="42.2" fill="none" stroke="url(#au)" stroke-width="1.6"/>
    <circle cx="50" cy="50" r="49.9" fill="none" stroke="${n}" stroke-width=".9" filter="url(#glow)" stroke-dasharray="26 288" stroke-linecap="round">${anim('stroke-dashoffset', '0;-314', 3.4)}</circle>
    <circle cx="50" cy="50" r="42.2" fill="none" stroke="${n}" stroke-width=".8" filter="url(#glow)" stroke-dasharray="20 245" stroke-linecap="round">${anim('stroke-dashoffset', '0;265', 4.2)}</circle>
    ${extra}
    ${[[-30, 0], [70, 1.1], [160, 2.2], [235, .6], [300, 1.7]].map(([d, b]) => { const [x, y] = P(50, 50, 46 + (d % 2 ? 4 : -4), (d * Math.PI) / 180); return sparkle(x, y, 1.1, b); }).join('')}`;
  const topMedal = (id, s = 1.3) => `<g><circle cx="50" cy="8" r="${12.5 * s}" fill="${NEON[id]}" opacity=".55" filter="url(#neon)">${anim('opacity', '.3;.75;.3', 2.6)}</circle>${at(50, 8, s, medal(id))}<circle cx="50" cy="8" r="${11 * s}" fill="none" stroke="url(#au)" stroke-width="1.2"/><circle cx="50" cy="8" r="${11 * s}" fill="none" stroke="${NEON[id]}" stroke-width=".8" opacity=".9" filter="url(#glow)">${anim('r', `${11 * s};${14 * s};${11 * s}`, 2.6)}${anim('opacity', '.9;0;.9', 2.6)}</circle><ellipse cx="${50 - 4 * s}" cy="${8 - 5 * s}" rx="${4 * s}" ry="${1.6 * s}" fill="#fff" opacity=".35" transform="rotate(-25 ${50 - 4 * s} ${8 - 5 * s})"/></g>`;
  const shine = (dur = 4) => `<circle cx="50" cy="50" r="46" fill="none" stroke="#fff" stroke-width="5" opacity=".35" stroke-dasharray="8 281" filter="url(#neon)">${anim('stroke-dashoffset', '0;-289', dur)}</circle><circle cx="50" cy="50" r="46" fill="none" stroke="#fff" stroke-width="1.6" opacity=".85" stroke-dasharray="6 283">${anim('stroke-dashoffset', '0;-289', dur)}</circle>`;
  const G = (k) => k.c2 === '#ffffff' ? 'url(#au)' : 'url(#au)';

  const RING = {
    artashes: (k, n) => base(k, n, `
      <g>${spin(30)}${around(8, (a) => { const [x, y] = P(50, 50, 46, a); return `<rect x="${x - 2.2}" y="${y - 3.2}" width="4.4" height="6.4" rx="1.1" fill="#6b5a4a" stroke="url(#au)" stroke-width=".7" transform="rotate(${deg(a) + 90} ${x} ${y})"/>`; }, .2)}</g>
      ${shine(5)}${topMedal('artashes')}`),
    artavazd: (k, n) => base(k, n, `
      <g filter="url(#glow)">${spin(24, true)}${around(14, (a, i) => { const [x, y] = P(50, 50, 46, a); return `<ellipse cx="${x}" cy="${y}" rx="3.4" ry="1.5" fill="${i % 2 ? GOLD : '#ffe9a3'}" transform="rotate(${deg(a) + 45} ${x} ${y})"/>`; })}</g>
      ${shine(4)}${topMedal('artavazd')}`),
    pap: (k, n) => base(k, n, `
      ${around(10, (a, i) => { const [x, y] = P(50, 50, 46, a); return `<g opacity=".3" filter="url(#glow)">${star(x, y, 4, 3.8, 1, '#ffffff')}${anim('opacity', '.15;1;.15', 1.6 + (i % 4) * .4, `begin="${(i % 5) * .3}s"`)}</g>`; }, .3)}
      ${shine(3.6)}${topMedal('pap')}`),
    arshak: (k, n) => base(k, n, `
      <g filter="url(#glow)">${spin(5)}${around(2, (a) => { const [x, y] = P(50, 50, 46, a); return `<path d="M${x} ${y - 5.4}l3.2 5.4-3.2 5.4-3.2-5.4z" fill="url(#au)" stroke="#5a3d00" stroke-width=".5" transform="rotate(${deg(a)} ${x} ${y})"/>`; }, Math.PI / 2)}</g>
      ${around(6, (a) => { const [x, y] = P(50, 50, 46, a); return `<circle cx="${x}" cy="${y}" r="1.7" fill="${n}" filter="url(#glow)"/>`; }, .5)}
      ${topMedal('arshak')}`),
    trdat: (k, n) => `
      <g opacity=".9" filter="url(#glow)">${spin(16)}${around(24, (a, i) => { const [x1, y1] = P(50, 50, 48, a), [x2, y2] = P(50, 50, i % 2 ? 54 : 51.5, a); return `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#fff6d8" stroke-width="1.3" stroke-linecap="round">${anim('opacity', '.2;1;.2', 2, `begin="${(i % 6) * .3}s"`)}</path>`; })}</g>
      ${base(k, n)}
      ${shine(3)}${topMedal('trdat')}`,
    ashot: (k, n) => base(k, n, `
      <g>${spin(14)}${around(3, (a) => { const [x, y] = P(50, 50, 46, a); return `<g filter="url(#glow)">${at(x, y, .36, `<circle cx="12" cy="12" r="11" fill="${k.c1}" stroke="${GOLD}" stroke-width="1.4"/>` + SYM.ashot(GOLD))}</g>`; }, Math.PI / 3)}</g>
      ${shine(4.4)}${topMedal('ashot')}`),
    gagik: (k, n) => base(k, n, `
      ${around(16, (a) => { const [x, y] = P(50, 50, 46, a); return `<path d="M${x - 2} ${y + 2}v-2a2 2 0 0 1 4 0v2z" fill="#4a1606" transform="rotate(${deg(a) + 90} ${x} ${y})"/>`; })}
      ${around(8, (a, i) => { const [x, y] = P(50, 50, 46, a); return `<circle cx="${x}" cy="${y}" r="1.2" fill="#ffd27a" filter="url(#glow)">${anim('opacity', '.2;1;.4;1;.2', 2 + (i % 3) * .6, `begin="${i * .25}s"`)}</circle>`; }, Math.PI / 16)}
      ${shine(4)}${topMedal('gagik')}`),
    levon: (k, n) => base(k, n, `
      <g filter="url(#glow)">${spin(6)}<circle cx="50" cy="50" r="46" fill="none" stroke="#e8102e" stroke-width="3" stroke-dasharray="24 72"/><circle cx="50" cy="50" r="46" fill="none" stroke="#ff8a1a" stroke-width="3" stroke-dasharray="24 72" stroke-dashoffset="-48"/></g>
      ${shine(4)}${topMedal('levon')}`),
    tigran: (k, n) => `
      <g filter="url(#glow)">${around(22, (a, i) => { const [x, y] = P(50, 50, 48, a); return `<path d="M${x - 2.6} ${y}q2.6 -8 2.6 -9q0 1 2.6 9z" fill="${i % 2 ? '#ff9a1a' : '#ffd54a'}" transform="rotate(${deg(a) + 90} ${x} ${y})">${anim('opacity', '.35;1;.5;1;.35', 1 + (i % 4) * .2)}<animateTransform attributeName="transform" type="rotate" values="${deg(a) + 86} ${x} ${y};${deg(a) + 94} ${x} ${y};${deg(a) + 86} ${x} ${y}" dur="${.9 + (i % 3) * .3}s" repeatCount="indefinite"/></path>`; })}</g>
      ${base(k, n)}
      <g filter="url(#glow)">${spin(12)}${around(4, (a) => { const [x, y] = P(50, 50, 46, a); return star(x, y, 8, 3.6, 1.4, '#ffe58a'); }, Math.PI / 4)}</g>
      ${shine(2.8)}${topMedal('tigran', 1.4)}`,
  };

  const N = {};
  for (const id of ORDER) {
    const k = KINGS[id], n = NEON[id];
    N['k_' + id] = {
      ring: svg('-6 -6 112 112', defs(k, n) + RING[id](k, n)),
      corner: svg('0 0 48 48', `<defs>${goldGrad('cg', 5)}<filter id="cn" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.6"/></filter></defs><path d="M4 44V12Q4 4 12 4h32" fill="none" stroke="${n}" stroke-width="5" stroke-linecap="round" filter="url(#cn)">${anim('opacity', '.4;1;.4', 2.6)}</path><path d="M4 44V12Q4 4 12 4h32" fill="none" stroke="${k.c1}" stroke-width="4" stroke-linecap="round"/><path d="M4 44V12Q4 4 12 4h32" fill="none" stroke="url(#cg)" stroke-width="1.4" stroke-linecap="round"/><g class="kup"><circle cx="15" cy="15" r="9" fill="${n}" opacity=".5" filter="url(#cn)">${anim('opacity', '.25;.7;.25', 2.6)}</circle>${at(15, 15, .62, medal(id))}</g>`),
      crest: svg('0 0 64 22', `<defs>${goldGrad('rg', 5)}<filter id="rn" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.4"/></filter></defs><path d="M6 11h16M42 11h16" stroke="${n}" stroke-width="3" stroke-linecap="round" filter="url(#rn)"/><path d="M6 11h16M42 11h16" stroke="url(#rg)" stroke-width="1.6" stroke-linecap="round"/><circle cx="32" cy="11" r="10" fill="${n}" opacity=".5" filter="url(#rn)">${anim('opacity', '.3;.8;.3', 2.6)}</circle>${at(32, 11, .82, medal(id))}`),
      edge: [n, k.bg], neon: n,
    };
  }
  Object.assign(FDECO, N);
  // Уголки карточки камеры зеркалятся (снизу — вверх ногами). Значки в уголках (короны, кресты, подарки, капли)
  // разворачиваем обратно, чтобы они всегда стояли ровно — у всех рамок, не только у царей.
  for (const d of Object.values(FDECO)) {
    if (!d || typeof d.corner !== 'string' || d.corner.includes('class="kup"')) continue;
    const m = d.corner.match(/^(<svg[^>]*>(?:<defs>[\s\S]*?<\/defs>)?\s*<path[^>]*?\/>)([\s\S]*)(<\/svg>)\s*$/);
    if (m && m[2].trim()) d.corner = m[1] + '<g class="kup">' + m[2] + '</g>' + m[3];
  }
  const css = Object.entries(N).map(([fid, d]) => `.frame-${fid}:not(.tile)::after{content:'';position:absolute;inset:calc(-6% - 1px);border-radius:50%;pointer-events:none;z-index:2;background:url("data:image/svg+xml;utf8,${encodeURIComponent(d.ring)}") center/100% 100% no-repeat}`).join('\n')
    // свечение — неподвижная тень (анимированная тень заставляет телефон перерисовывать экран каждый кадр и греться);
    // «дыхание» неона уже есть внутри самой рамки
    + '\n' + Object.entries(N).map(([fid, d]) => `.fd-${fid}{box-shadow:inset 0 0 0 2px ${d.neon},inset 0 0 0 4px #0009,inset 0 0 24px ${d.neon}88,inset 0 0 36px ${d.edge[1]},0 0 14px ${d.neon}99}`).join('\n')
    + '\n' + Object.entries(N).map(([fid, d]) => `.frame-${fid}:not(.tile){box-shadow:0 0 8px ${d.neon},0 0 20px ${d.neon}66}`).join('\n')
    + `\n@keyframes kgNeon{0%,100%{box-shadow:0 0 6px var(--kn),0 0 14px color-mix(in srgb,var(--kn) 45%,transparent)}50%{box-shadow:0 0 10px var(--kn),0 0 26px var(--kn),0 0 44px color-mix(in srgb,var(--kn) 50%,transparent)}}`
    + `\n@keyframes kgTileNeon{0%,100%{box-shadow:inset 0 0 0 2px var(--kn),inset 0 0 0 4px #0009,inset 0 0 18px color-mix(in srgb,var(--kn) 55%,transparent),inset 0 0 30px var(--kb),0 0 8px color-mix(in srgb,var(--kn) 60%,transparent)}50%{box-shadow:inset 0 0 0 2px var(--kn),inset 0 0 0 4px #0009,inset 0 0 30px var(--kn),inset 0 0 40px var(--kb),0 0 20px var(--kn)}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ---------------- экран «Цари Армении» ----------------
  const esc2 = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const info = () => S.kingsInfo;

  window.viewKings = function () {
    const D = info();
    if (!D) return '<div class="muted center feed-empty">Загрузка…</div>';
    const got = D.list.filter((x) => x.claimed).length;
    return `<button class="link back-mini" data-tab="profile">‹ Профиль</button>
      <div class="kg-hero">
        <div class="kg-hero-t">👑 Цари Армении</div>
        <div class="kg-hero-s">Выполняй задания — получай рамки и эмблемы великих армянских царей. Эмблема видна рядом с твоим ником, а по нажатию на неё любой игрок прочитает историю царя.</div>
        <div class="kg-prog"><i style="width:${(got / D.list.length) * 100}%"></i><span>Собрано ${got} из ${D.list.length}</span></div>
      </div>
      <div class="kg-grid">${D.list.map(card).join('')}</div>`;
  };
  function card(x) {
    const k = KINGS[x.id]; if (!k) return '';
    const pct = Math.round((x.progress / x.need) * 100);
    const worn = info().emblem === x.id;
    const state = x.claimed ? (worn ? '<b class="kg-st on">Эмблема надета</b>' : '<b class="kg-st">Получено ✓</b>')
      : x.done ? '<b class="kg-st ready">Забрать награду</b>'
      : `<div class="kg-bar"><i style="width:${pct}%;background:${k.c2 === '#ffffff' ? '#7fa8ff' : k.c2}"></i></div><small>${x.progress} / ${x.need}</small>`;
    return `<button class="kg-card ${x.claimed ? 'got' : x.done ? 'ready' : 'locked'} ${x.id === 'tigran' ? 'legend' : ''}" data-kg="${x.id}" style="--kbg:${k.bg}">
      <span class="kg-av frame-demo frame-k_${x.id}">${av(S.me.avatar, 64)}</span>
      <span class="kg-emb">${kingEmblem(x.id, 26)}</span>
      <b class="kg-nm">${esc2(k.name)}</b><small class="kg-tt">${esc2(k.title)}</small>
      <small class="kg-task">${esc2(k.task)}</small>
      ${state}
    </button>`;
  }

  // карточка царя: история + задание (readOnly — открыли с чужого ника)
  function showKing(id, readOnly) {
    const k = KINGS[id]; if (!k) return;
    const x = info() && info().list.find((y) => y.id === id);
    const worn = info() && info().emblem === id;
    let act = '';
    if (x && !readOnly) {
      if (x.claimed) act = `<div class="row"><button class="btn ${worn ? 'ghost' : 'gold'}" data-kemb="${worn ? '' : id}">${worn ? 'Снять эмблему' : 'Надеть эмблему'}</button><button class="btn ghost" data-kframe="k_${id}">${S.me.frame === 'k_' + id ? 'Рамка надета' : 'Надеть рамку'}</button></div>`;
      else if (x.done) act = `<button class="btn gold wide" data-kclaim="${id}">Забрать: рамка + эмблема + ${x.coins} коинов${x.diamonds ? ' + ' + x.diamonds + ' 💎' : ''}</button>`;
      else act = `<div class="kg-need"><div class="kg-bar"><i style="width:${Math.round((x.progress / x.need) * 100)}%"></i></div><small>${esc2(k.task)}: ${x.progress} / ${x.need}</small></div>`;
    } else if (readOnly) act = `<button class="btn ghost wide" data-kopen>Как получить эту эмблему?</button>`;
    modal(`<div class="kg-detail" style="--kbg:${k.bg}">
      <div class="kg-d-top"><span class="kg-d-emb">${kingEmblem(id, 72)}</span>
        <span class="kg-av big frame-demo frame-k_${id}">${av(S.me.avatar, 84)}</span></div>
      <div class="kg-d-name">${esc2(k.name)}</div>
      <div class="kg-d-title">«${esc2(k.title)}» · ${esc2(k.years)}</div>
      <div class="kg-d-origin"><b>Откуда:</b> ${esc2(k.origin)}</div>
      <div class="kg-d-story">${k.story.map((p) => `<p>${esc2(p)}</p>`).join('')}</div>
      <div class="kg-d-task"><b>Задание:</b> ${esc2(k.task)}</div>
      ${act}
      <button class="btn ghost wide" data-close>Закрыть</button>
    </div>`);
    const root = document.getElementById('modal');
    root.querySelectorAll('[data-kclaim]').forEach((b) => (b.onclick = () => { b.disabled = true; send({ type: 'kingClaim', id: b.dataset.kclaim }); }));
    root.querySelectorAll('[data-kemb]').forEach((b) => (b.onclick = () => { send({ type: 'kingEmblem', id: b.dataset.kemb || null }); toast(b.dataset.kemb ? 'Эмблема надета' : 'Эмблема снята'); closeModal(); }));
    root.querySelectorAll('[data-kframe]').forEach((b) => (b.onclick = () => { send({ type: 'profile', frame: b.dataset.kframe }); toast('Рамка надета'); closeModal(); }));
    root.querySelectorAll('[data-kopen]').forEach((b) => (b.onclick = () => { closeModal(); goTab('kings'); }));
  }

  function bindKings() {
    app().querySelectorAll('[data-kg]').forEach((b) => (b.onclick = () => showKing(b.dataset.kg)));
  }
  const kingsBanner = () => {
    const k = S.me.kings || { claimed: 0, ready: 0, total: 9 };
    return `<button class="kg-banner" id="kingsOpen"><span class="kg-bn-embs">${['tigran', 'trdat', 'levon'].map((id) => kingEmblem(id, 30)).join('')}</span>
      <span class="kg-bn-t"><b>Цари Армении</b><small>${k.ready ? `🎁 Награды готовы: ${k.ready}` : `Собрано ${k.claimed} из ${k.total} · рамки и эмблемы за задания`}</small></span><i>›</i></button>`;
  };

  // свой профиль: баннер коллекции перед «Мои рамки»
  const origViewProfile = window.viewProfile;
  window.viewProfile = function () {
    const h = origViewProfile.apply(this, arguments);
    const i = h.indexOf('<div class="section-title">Мои рамки');
    return i >= 0 ? h.slice(0, i) + kingsBanner() + h.slice(i) : h + kingsBanner();
  };
  // чужой профиль: собранные эмблемы
  const origShow = window.showProfileOf;
  window.showProfileOf = function (u) {
    origShow.apply(this, arguments);
    if (!u || !Array.isArray(u.kingsClaimed) || !u.kingsClaimed.length) return;
    const head = document.querySelector('#modal .prof-social') || document.querySelector('#modal .profile-head');
    if (!head || document.querySelector('#modal .kg-row')) return;
    const row = document.createElement('div'); row.className = 'kg-row';
    row.innerHTML = `<div class="section-title">Эмблемы царей · ${u.kingsClaimed.length} из 9</div><div class="kg-row-list">${ORDER.filter((id) => u.kingsClaimed.includes(id)).map((id) => kingEmblem(id, 34)).join('')}</div>`;
    head.after(row);
  };

  const origGoTab = window.goTab;
  window.goTab = function (tab) { if (tab === 'kings') send({ type: 'kings' }); origGoTab(tab); };
  const origRenderMain = window.renderMain;
  window.renderMain = function () {
    origRenderMain();
    if (S.tab === 'kings') bindKings();
    if (S.tab === 'profile') { const b = document.getElementById('kingsOpen'); if (b) b.onclick = () => goTab('kings'); }
  };

  function onKings(m) {
    switch (m.type) {
      case 'kings':
        S.kingsInfo = m;
        if (S.tab === 'kings' && !S.table) render();
        if (S.kgWon) {
          const w = S.kgWon; S.kgWon = null;
          showKing(w.id);
          const t = document.querySelector('#modal .kg-detail');
          if (t) t.insertAdjacentHTML('afterbegin', `<div class="kg-won">🎉 Новая эмблема и рамка!${w.coins ? ` +${w.coins} коинов` : ''}${w.diamonds ? ` +${w.diamonds} 💎` : ''}</div>`);
        }
        return true;
      case 'kingReady': {
        const k = KINGS[m.id];
        if (k && S.tab !== 'kings') toast(`👑 Задание царя выполнено: ${k.name}! Забери награду в «Цари Армении»`);
        if (S.tab === 'kings') send({ type: 'kings' });
        return true;
      }
      case 'kingClaimed': {
        const k = KINGS[m.id]; if (!k) return true;
        if (typeof vibrate === 'function') vibrate([30, 40, 60]);
        S.kgWon = m;   // откроем историю, когда придёт обновлённый список
        return true;
      }
    }
    return false;
  }
  const origSocial = window.onSocialMessage;
  window.onSocialMessage = function (m) { if (!onKings(m) && typeof origSocial === 'function') origSocial(m); };
})();
