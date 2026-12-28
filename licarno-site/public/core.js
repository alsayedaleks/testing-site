/* Shared by the public site and the admin panel: content, storage and the drawing of every page section.
   The admin panel edits S, the site draws S. So what staff publish is what visitors see.
   [[text]] in any text marks data that Licarno still has to provide: the site shows it with a dashed outline. */
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const clone = o => JSON.parse(JSON.stringify(o)), uid = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const get = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
const set = (o, p, v) => { const k = p.split('.'), l = k.pop(); k.reduce((a, x) => a[x], o)[l] = v; };
const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c;

/* ---------- starting content ---------- */
const B = (type, d) => ({ id: uid(), type, ...d });
const CAT_ICON = {
  icu: 'M3 21h8l4-11 7 21 5-14 2 4h8',
  endo: 'M8 4v9a6 6 0 0 0 12 0V9a5 5 0 0 1 10 0v13a11 11 0 0 1-11 11H9M5 4h6M9 30v6',
  cardio: 'M20 34S5 25 5 14.500A7.500 7.500 0 0 1 20 11a7.500 7.500 0 0 1 15 3.500C35 25 20 34 20 34zM11 19h5l3-5 4 9 2-4h4',
  xray: 'M7 4h26v32H7zM20 9v22M13 14c4-2 10-2 14 0M13 20c4-2 10-2 14 0M14 26c4-2 8-2 12 0',
  us: 'M15 4h10v9l-3 4h-4l-3-4zM12 23c5 4 11 4 16 0M9 28c7 6 15 6 22 0M6 33c9 7 19 7 28 0',
  beds: 'M4 10v22M4 26h32v6M36 26v-5a4 4 0 0 0-4-4H15v9M9.500 17.500a2.500 2.500 0 1 0 .1 0' };
const seedCats = () => [
  ['icu', 'Реанімація та життєзабезпечення', '', 'Монітори пацієнта, апарати ШВЛ, шприцеві насоси, компресори', []],
  ['monitor', 'Монітори пацієнта', 'icu', 'Спостереження за станом пацієнта у стаціонарі та реанімації', ['Діагональ екрана', 'Сенсорний екран', 'Кількість кривих на екрані', 'Базові параметри', 'Додаткові модулі', 'Вікові групи', 'Робота від акумулятора', 'Вага', 'Гарантія']],
  ['vent', 'Апарати штучної вентиляції легень', 'icu', 'Стаціонарні та портативні апарати ШВЛ', ['Режими вентиляції', 'Дихальний об’єм', 'Вікові групи', 'Екран', 'Транспортування пацієнта', 'Робота від акумулятора', 'Вага', 'Гарантія']],
  ['pump', 'Шприцеві насоси', 'icu', 'Точне введення препаратів', ['Діапазон швидкості', 'Точність', 'Об’єм шприців', 'Рівні тривоги оклюзії', 'Бібліотека препаратів', 'Робота від акумулятора', 'Вага', 'Гарантія']],
  ['comp', 'Медичні повітряні компресори', 'icu', 'Стиснене повітря для дихальної апаратури', ['Подача повітря', 'Робочий тиск', 'Рівень шуму', 'Осушувач повітря', 'Колеса з фіксацією', 'Вага', 'Гарантія']],
  ['endo', 'Ендоскопія', '', 'Колоноскопи, бронхоскопи, відеопроцесори, інсуфлятори, водяні помпи', ['Діаметр', 'Робоча довжина', 'Кут огляду', 'Сумісність', 'Гарантія']],
  ['cardio', 'Кардіологія', '', 'Обладнання для кардіологічної діагностики з максимальною точністю результатів', ['Кількість каналів', 'Екран', 'Друк', 'Робота від акумулятора', 'Гарантія']],
  ['xray', 'Рентген обладнання', '', 'Мобільні зразки, модульні системи, устаткування з цифровим зображенням', ['Розмір детектора', 'Потужність генератора', 'Час до появи знімка', 'Положення пацієнта', 'Автоматичне позиціювання', 'Потрібна площа', 'Гарантія']],
  ['us', 'Ультразвукове обладнання', '', 'Апарати для ультразвукових досліджень', ['Діагональ екрана', 'Порти для датчиків', 'Режими сканування', 'Вага', 'Гарантія']],
  ['beds', 'Функціональні ліжка та медичні меблі', '', 'Ліжка, матраци, медвізки, приліжкові столики, тумби', ['Кількість секцій', 'Керування', 'Навантаження', 'Розміри', 'Гарантія']]
].map(([id, n, parent, sub, specs]) => ({ id, n, parent, sub, specs }));
/* Files that the prototype draws itself; an uploaded PDF has no "gen" */
const seedDocs = () => [['catalogue', 'Каталог', 'Каталог', 'open', '2 сторінки'], ['sheet', 'Технічний опис', 'Каталог', 'open', '1 сторінка'], ['full', 'Детальний каталог', 'Каталог', 'form', '3 сторінки'], ['service', 'Сервісна документація', 'Інструкція', 'approve', '1 сторінка']]
  .map(([gen, title, type, access, size]) => ({ id: gen, gen, title, type, access, size, n: gen + '.pdf' }));
const seedProducts = () => {
  const cats = seedCats(), cat = id => cats.find(c => c.id === id);
  const base = (id, c, name, price, desc, img, vals, feats) => ({ id, name, cat: cat(c).n, maker: '', price: price ? String(price) : '', ask: !price, desc, nameRu: '', descRu: '',
    photos: [{ n: name, src: img }], feats, specs: cat(c).specs.map((k, i) => ({ k, v: vals?.[i] || '' })), docs: seedDocs(), status: 'live', step: 0, seen: 4 });
  const real = (id, c, name, price, desc, feat) => base(id, c, name, price, desc, `img/${id}.jpg`, null, [feat, '[[Назва переваги]]: Одне речення про користь для лікаря або закладу.', '[[Назва переваги]]: Одне речення про користь для лікаря або закладу.']);
  const demo = (id, c, name, price, vals, feats) => base(id, c, name, price, 'Вигадана модель. Вона показує, як виглядає повністю заповнена сторінка.', `img/demo-${c}.svg`, vals, feats);
  const Y = '12 місяців';
  return [
    real('cm100', 'comp', 'Компресор повітряний медичний CM100', 190000, 'Медичний повітряний компресор на колесах.', 'Мобільна основа: Корпус стоїть на чотирьох колесах, тож його легко пересунути.'),
    real('q7', 'monitor', 'Модульний монітор пацієнта Q7', 140000, 'Модульний монітор для спостереження за станом пацієнта.', 'Модульна конструкція: Модулі встановлюються збоку корпуса.'),
    real('ms37', 'pump', 'Шприцевий насос MS37 TCI', 100000, 'Шприцевий насос для точного введення препаратів.', 'Режим TCI: Введення препарату за цільовою концентрацією.'),
    real('sh200', 'vent', 'Портативний апарат ШВЛ SH200', 0, 'Портативний апарат штучної вентиляції легень.', 'Портативний корпус: Є ручка для перенесення.'),
    real('visionu', 'xray', 'Рентген цифровий універсальний Vision U', 0, 'Цифровий універсальний рентген апарат.', 'Цифровий та універсальний: Один апарат для різних досліджень.'),
    demo('monitor-a', 'monitor', 'Монітор пацієнта, зразок А', 95000, ['12 дюймів', 'Так', '8', 'ЕКГ, SpO₂, НІАТ, температура', 'Немає', 'Дорослі, діти', '2 години', '4 кг', Y], ['Легкий для перенесення: Вага 4 кг і ручка зверху.', 'Усе базове в комплекті: ЕКГ, SpO₂, НІАТ і температура без доплати.', 'Сенсорне керування: Налаштування просто на екрані.']),
    demo('monitor-b', 'monitor', 'Монітор пацієнта, зразок Б', 168000, ['15 дюймів', 'Так', '12', 'ЕКГ, SpO₂, НІАТ, температура', 'Капнографія, інвазивний тиск', 'Дорослі, діти, новонароджені', '4 години', '6,5 кг', Y], ['Великий екран: 15 дюймів і до 12 кривих одночасно.', 'Для всіх вікових груп: Від новонароджених до дорослих.', 'Довга автономна робота: До 4 годин від акумулятора.']),
    demo('pump-a', 'pump', 'Шприцевий насос, зразок А', 42000, ['0,1–1200 мл/год', '±2 %', '10, 20, 50 мл', '3', 'Ні', '6 годин', '2 кг', Y], ['Простий старт: Три кроки до початку інфузії.', 'Компактний: Вага 2 кг.', 'Поширені шприци: 10, 20 і 50 мл.']),
    demo('pump-b', 'pump', 'Шприцевий насос, зразок Б', 78000, ['0,1–2000 мл/год', '±1,8 %', '5, 10, 20, 30, 50 мл', '10', 'Так', '10 годин', '2,3 кг', Y], ['Бібліотека препаратів: Готові налаштування для відділення.', 'Гнучка тривога: 10 рівнів оклюзії.', 'Довга робота: 10 годин від акумулятора.']),
    demo('vent-a', 'vent', 'Апарат ШВЛ, зразок А', 260000, ['VCV, PCV, SIMV', '50–2000 мл', 'Дорослі, діти', '7 дюймів', 'Так', '4 години', '5 кг', Y], ['Для транспортування: Вага 5 кг, кріплення в авто.', 'Основні режими: VCV, PCV і SIMV.', 'Автономність: 4 години без мережі.']),
    demo('vent-b', 'vent', 'Апарат ШВЛ, зразок Б', 540000, ['VCV, PCV, SIMV, PSV, CPAP', '20–2000 мл', 'Дорослі, діти, новонароджені', '15 дюймів', 'Ні', '2 години', '28 кг', Y], ['Більше режимів: П’ять режимів вентиляції.', 'Для всіх вікових груп: Дихальний об’єм від 20 мл.', 'Великий екран: 15 дюймів.']),
    demo('comp-a', 'comp', 'Компресор медичний, зразок А', 120000, ['60 л/хв', '3,5 бар', '50 дБ', 'Ні', 'Так', '35 кг', Y], ['Легко пересувати: Колеса з фіксацією.', 'Доступна ціна: Базова модель у категорії.', 'Помірний шум: 50 дБ.']),
    demo('comp-b', 'comp', 'Компресор медичний, зразок Б', 215000, ['90 л/хв', '4 бар', '45 дБ', 'Так', 'Так', '48 кг', Y], ['Сухе повітря: Вбудований осушувач.', 'Вища подача: 90 л/хв.', 'Тихіша робота: 45 дБ.']),
    demo('xray-a', 'xray', 'Рентген апарат, зразок А', 1450000, ['35 × 43 см', '40 кВт', '5 секунд', 'Стоячи, лежачи', 'Ні', '12 м²', Y], ['Невеликий кабінет: Достатньо 12 м².', 'Повноформатний детектор: 35 × 43 см.', 'Стоячи та лежачи: Дві основні позиції.']),
    demo('xray-b', 'xray', 'Рентген апарат, зразок Б', 2100000, ['43 × 43 см', '65 кВт', '3 секунди', 'Стоячи, лежачи, сидячи', 'Так', '16 м²', '24 місяці'], ['Автопозиціювання: Штатив сам займає положення.', 'Швидкий знімок: Зображення за 3 секунди.', 'Довша гарантія: 24 місяці.']),
    demo('us-a', 'us', 'Апарат УЗД портативний, зразок А', 380000, ['15 дюймів', '2', 'B, M, кольоровий доплер', '6 кг', Y], ['Портативний: Вага 6 кг, робота біля ліжка пацієнта.', 'Кольоровий доплер: Уже в базовій комплектації.', 'Два порти: Датчики не треба перемикати вручну.']),
    demo('us-b', 'us', 'Апарат УЗД стаціонарний, зразок Б', 920000, ['21 дюйм', '4', 'B, M, доплер, 3D/4D', '65 кг', '24 місяці'], ['Великий монітор: 21 дюйм.', 'Чотири порти: Для кабінету з різними дослідженнями.', '3D/4D: Об’ємне зображення.']),
    demo('endo-a', 'endo', 'Відеоколоноскоп, зразок А', 0, ['12,8 мм', '1330 мм', '140°', 'Відеопроцесор, зразок', Y], ['Широкий огляд: 140 градусів.', 'Гнучка трубка: Вигин у чотирьох напрямках.', 'Сумісність: Працює з відеопроцесором тієї ж серії.']),
    demo('endo-b', 'endo', 'Відеобронхоскоп, зразок Б', 0, ['5,9 мм', '600 мм', '120°', 'Відеопроцесор, зразок', Y], ['Тонка трубка: 5,9 мм.', 'Легкий: Зручно тримати під час тривалої процедури.', 'Сумісність: Працює з відеопроцесором тієї ж серії.']),
    demo('cardio-a', 'cardio', 'Електрокардіограф, зразок А', 36000, ['3', '5 дюймів', 'Вбудований принтер', '3 години', Y], ['Для виїзду: Компактний і працює від акумулятора.', 'Друк одразу: Вбудований принтер.', 'Просте меню: Запис однією кнопкою.']),
    demo('cardio-b', 'cardio', 'Електрокардіограф, зразок Б', 74000, ['12', '10 дюймів', 'Вбудований принтер, PDF', '5 годин', Y], ['12 каналів: Повний запис за один раз.', 'Великий екран: Криві видно до друку.', 'PDF: Запис можна зберегти у файл.']),
    demo('beds-a', 'beds', 'Ліжко функціональне механічне, зразок А', 28000, ['3', 'Механічне', '200 кг', '205 × 95 см', Y], ['Три секції: Зручне положення для пацієнта.', 'Без електрики: Керування ручками.', 'Колеса з фіксацією: Ліжко легко перемістити.']),
    demo('beds-b', 'beds', 'Ліжко функціональне електричне, зразок Б', 69000, ['4', 'Електричне, пульт', '250 кг', '215 × 100 см', '24 місяці'], ['Керування з пульта: Пацієнт змінює положення сам.', 'Чотири секції: Точніше налаштування.', 'Навантаження 250 кг: Посилена рама.'])
  ];
};
const SAMPLE = '[[Приклад тексту. Справжню статтю перенесуть із чинного сайту]]';
const seedPages = () => {
  const p = (id, name, menu, blocks, o = {}) => ({ id, name, menu, blocks, live: true, hist: [], pub: clone(blocks), ...o });
  const art = (id, title, date, img, lead, parts) => p(id, title, '', [B('arthead', { title, date, img }), B('text', { title: '', text: lead + '\n\n' + SAMPLE }), ...parts.map(([title, text]) => B('text', { title, text })), B('cta', { text: 'Потрібна допомога з вибором для вашого закладу?', btn: 'Залишити запит', link: 'Запит' })], { kind: 'article' });
  const auto = note => B('auto', { note });
  return [
    p('home', 'Головна', '', [
      B('hero', { title: 'Обладнання для лікарень і клінік', text: 'Прямі поставки від виробників, налаштування техніки та навчання вашого персоналу.', btn: 'Перейти в каталог', link: 'Каталог', note: 'На фото: цифровий рентген Vision U', img: 'img/visionu.jpg' }),
      B('cats', { title: 'Оберіть напрям' }),
      B('products', { title: 'Новинки', ids: ['cm100', 'q7', 'ms37', 'sh200'] }),
      B('form', { title: 'Не знаєте, яка модель підійде?', text: 'Опишіть завдання, і наш фахівець допоможе підібрати обладнання для вашого закладу.' }),
      B('benefits', { title: 'Що ви отримуєте разом з обладнанням', items: [{ t: 'Безкоштовна доставка', d: 'Організуємо доставку в будь-який регіон України.' }, { t: 'Гарантія 12 місяців', d: 'А після неї діагностика, ремонт і післягарантійне обслуговування.' }, { t: 'Налаштування і навчання', d: 'Фахівець налаштує техніку та навчить персонал закладу.' }, { t: 'Лізинг та оплата частинами', d: 'Купуйте обладнання в лізинг або частинами.' }, { t: 'Сертифікати відповідності', d: 'Обладнання сертифіковане згідно з чинними в Україні вимогами.' }, { t: 'Знижки для дилерів', d: 'Окремі умови при оптових закупівлях.' }] }),
      B('brands', { title: 'Постачаємо медичне обладнання напряму', text: 'Працюємо з державними та приватними лікарнями, медичними пунктами підприємств. Допомагаємо укомплектувати заклад усім потрібним для діагностики, терапії, реанімації та реабілітації.', items: [{ t: 'Biolight' }, { t: 'Ecotron' }, { t: 'Visaris' }, { t: 'MDK Med' }, { t: 'Mia Med' }] }),
      B('news', { title: 'Як обрати обладнання', count: 3 })]),
    p('catalog', 'Каталог', '', [B('phead', { title: 'Каталог обладнання', text: 'Оберіть напрям або знайдіть модель через пошук. До трьох моделей однієї категорії можна порівняти поруч.' }), auto('Фільтри та список обладнання')], { sys: 'Список обладнання оновлюється сам' }),
    p('compare', 'Порівняння', '', [B('phead', { title: 'Порівняння обладнання', text: 'Відмінності підсвічено. Порівняння можна зберегти у PDF і показати колегам.' }), auto('Таблиця порівняння')], { sys: 'Таблиця заповнюється сама' }),
    p('cart', 'Кошик', '', [B('phead', { title: 'Кошик', text: 'Менеджер зателефонує, щоб підтвердити замовлення, доставку та спосіб оплати.' }), auto('Товари в кошику та форма замовлення')], { sys: 'Товари додає клієнт' }),
    p('request', 'Запит', '', [B('phead', { title: 'Залишити запит', text: 'Залиште контакти, і фахівець підготує ціну або підбере модель для вашого закладу.' }), auto('Форма запиту')], { sys: 'Сюди веде кнопка «Запитати ціну»' }),
    p('delivery', 'Доставка та оплата', 'top', [
      B('phead', { title: 'Доставка та оплата', text: 'Доставляємо безкоштовно в будь-який регіон України.' }),
      B('steps', { title: 'Від замовлення до запуску', items: [{ t: 'Ви обираєте', d: 'Додаєте товар у кошик або надсилаєте запит ціни.' }, { t: 'Ми телефонуємо', d: 'Менеджер уточнює комплектацію, адресу та спосіб оплати.' }, { t: 'Доставляємо', d: 'Привозимо обладнання у ваш заклад. [[Строк доставки]]' }, { t: 'Налаштовуємо', d: 'Фахівець запускає техніку та навчає персонал.' }] }),
      B('cards', { title: 'Способи оплати', items: [{ t: 'Безготівковий розрахунок', d: 'Оплата за рахунком для лікарень, клінік і підприємств. [[Реквізити та умови]]' }, { t: 'Лізинг', d: 'Обладнання працює у вашому закладі, поки ви його виплачуєте. [[Партнери та умови лізингу]]' }, { t: 'Оплата частинами', d: 'Розподіліть вартість на кілька платежів. [[Кількість платежів]]' }] }),
      B('faq', { title: 'Часті запитання', items: [{ t: 'Скільки коштує доставка?', d: 'Доставка безкоштовна в будь-який регіон України.' }, { t: 'Хто налаштує обладнання?', d: 'Наш спеціаліст налаштує техніку та навчить персонал закладу для повноцінної роботи.' }, { t: 'Яка гарантія?', d: 'Гарантійні зобов’язання діють 12 місяців. Після цього доступне післягарантійне обслуговування.' }, { t: 'Чи можна повернути товар?', d: 'Умови описано на сторінці «Політика повернення» внизу сайту.' }] }),
      B('cta', { text: 'Потрібен рахунок або комерційна пропозиція?', btn: 'Залишити запит', link: 'Запит' })]),
    p('about', 'Про компанію', 'top', [
      B('phead', { title: 'Про компанію', text: 'Магазин медичного обладнання з прямими поставками від виробників.' }),
      B('imgtext', { title: 'Комплектуємо заклади всім необхідним', text: 'Завдяки великому асортименту медобладнання наші клієнти зможуть вирішити всі питання з комплектації своїх установ всім необхідним для виконання точної діагностики, терапії, реанімації та реабілітації.\n\nПри виниклій потребі ми допоможемо підібрати оптимальний варіант купівлі товару для застосування в приймальному покої, на стаціонарі, в клініці.', img: 'img/b3.jpg' }),
      B('text', { title: 'Що ми пропонуємо', text: 'Маємо прямі поставки від таких відомих виробників, як Visaris, Mia Med, MDK Med з Турції, Сербії, Китаю.\n\n- ретельний підхід до концепції оснащення вашого закладу з індивідуальним вибором найбільш підходящої моделі;\n- все наявне в каталозі обладнання сертифіковане в повній відповідності до діючих в Україні стандартів та вимог;\n- професійні консультації фахівців з великим досвідом та профільною освітою в сфері охорони здоров’я;\n- за вашим бажанням організуємо доставку в будь-який регіон.' }),
      B('benefits', { title: 'Переваги співпраці з Licarno', items: [{ t: 'Лояльні ціни', d: 'Прямі поставки від виробників без посередників та їхніх накруток.' }, { t: 'Гарантована якість', d: 'Сертифікати відповідності для безперешкодного застосування на території України.' }, { t: 'Кваліфікована допомога', d: 'Професійні консультації під час вибору потрібного устаткування.' }] }),
      B('brands', { title: 'Наші виробники', text: 'Ведемо перемовини з багатьма іншими всесвітньо відомими марками.', items: [{ t: 'Biolight' }, { t: 'Ecotron' }, { t: 'Visaris' }, { t: 'MDK Med' }, { t: 'Mia Med' }] }),
      B('cta', { text: 'Головний критерій нашої діяльності – уважне ставлення та професійне обслуговування клієнтів при купівлі оптом або в роздріб.', btn: 'Перейти в каталог', link: 'Каталог' })]),
    p('partners', 'Співпраця', 'top', [
      B('phead', { title: 'Співпраця', text: 'Окремі умови для дилерів, медичних закладів і виробників.' }),
      B('cards', { title: 'З ким ми працюємо', items: [{ t: 'Дилери', d: 'Можливість значних знижок при оптових закупівлях. [[Розмір знижок]]' }, { t: 'Лікарні та клініки', d: 'Комплексне оснащення відділень державних і приватних закладів, а також медичних пунктів підприємств.' }, { t: 'Виробники', d: 'Представимо вашу техніку на ринку України. [[Умови для виробників]]' }] }),
      B('steps', { title: 'Як почати', items: [{ t: 'Напишіть нам', d: 'Розкажіть про компанію та обладнання, яке вас цікавить.' }, { t: 'Обговоримо умови', d: 'Менеджер зателефонує та підготує пропозицію.' }, { t: 'Почнемо працювати', d: 'Підпишемо договір і погодимо перше постачання.' }] }),
      B('form', { title: 'Станьте партнером Licarno', text: 'Залиште контакти та коротко опишіть, що вас цікавить.' })]),
    p('blog', 'Блог', 'top', [B('phead', { title: 'Блог', text: 'Поради, які допоможуть обрати обладнання для вашого закладу.' }), B('news', { title: '', count: 0 })]),
    p('contacts', 'Контакти', 'top', [B('phead', { title: 'Контакти', text: 'Зателефонуйте, напишіть або залиште заявку на сайті.' }), B('contact', { title: '' }), B('form', { title: 'Напишіть нам', text: 'Фахівець зателефонує та відповість на запитання.' })]),
    p('returns', 'Політика повернення', 'foot', [B('phead', { title: 'Політика повернення', text: '[[Текст має надати або погодити юрист компанії]]' }), ...[['Коли можна повернути товар', '[[Умови та строки повернення]]'], ['Як оформити повернення', 'Зателефонуйте у відділ продажу або напишіть на пошту та вкажіть номер замовлення.\n\n[[Перелік документів]]'], ['Повернення коштів', '[[Спосіб і строк повернення коштів]]'], ['Гарантійні випадки', 'Гарантійні зобов’язання діють 12 місяців. Щодо діагностики та ремонту зверніться до сервісної служби.\n\n[[Винятки з гарантії]]']].map(([title, text]) => B('text', { title, text }))]),
    p('privacy', 'Політика конфіденційності', 'foot', [B('phead', { title: 'Політика конфіденційності', text: '[[Текст має надати або погодити юрист компанії]]' }), ...[['Які дані ми збираємо', 'Ім’я, номер телефону та текст звернення, які ви залишаєте у формах на сайті.\n\n[[Інші дані, наприклад файли cookie]]'], ['Навіщо вони потрібні', 'Щоб відповісти на ваш запит, підтвердити замовлення або відкрити доступ до каталогу.'], ['Скільки ми їх зберігаємо', '[[Строк зберігання]]'], ['Ваші права', '[[Як змінити або видалити свої дані]]']].map(([title, text]) => B('text', { title, text }))]),
    p('header', 'Логотип, телефони та пошта', '', [B('contacts', { img: 'img/logo.png', sales: '+38 (044) 350 50 11, +38 (067) 158 85 85, +38 (075) 112 61 80', service: '+38 (044) 350 78 01', smail: 'sales@licarno.com.ua', email: 'info@licarno.com.ua', addr: '[[Адреса офісу]]', hours: '[[Графік роботи]]' })], { sys: 'Показуються на кожній сторінці' }),
    art('article-light', 'Вибір світильника для операційної для амбулаторії', '16.02.2023', 'img/b1.jpg', 'Світильник має давати рівне світло без тіней і не заважати роботі хірурга.', [['На що звернути увагу', '- освітленість і можливість її змінювати;\n- передавання кольору тканин;\n- розмір світлового поля;\n- тінь від рук і голови хірурга;\n- кріплення: стеля, стіна або мобільна стійка.'], ['Що підготувати перед замовленням', 'Запишіть висоту стелі, площу кімнати та види втручань. Ці дані допоможуть фахівцю звузити вибір до кількох моделей.']]),
    art('article-table', 'Як вибрати операційний стіл для амбулаторії', '13.02.2023', 'img/b2.jpg', 'Стіл обирають під види операцій, які проводить заклад, а не навпаки.', [['Основні запитання', '- які положення пацієнта потрібні;\n- яке навантаження має витримувати стіл;\n- механічне чи електричне керування;\n- чи потрібна сумісність із рентгеном;\n- які приставки знадобляться.'], ['Догляд і сервіс', 'Уточніть, як обробляти покриття, як часто потрібне обслуговування та хто його виконує.']]),
    art('article-anaesthesia', 'Вибір наркозно-дихального апарату', '10.02.2023', 'img/b3.jpg', 'Апарат має відповідати віку пацієнтів, тривалості втручань і газопостачанню закладу.', [['Що порівняти', '- режими вентиляції;\n- вікові групи пацієнтів;\n- моніторинг газів;\n- кількість випарників;\n- робота від акумулятора.'], ['Навчання персоналу', 'Заплануйте навчання ще до запуску. Наш спеціаліст налаштує техніку та покаже, як з нею працювати.']])
  ];
};
const seedFiles = () => [['Рентген Vision U', 'visionu'], ['Монітор Q7', 'q7'], ['Компресор CM100', 'cm100'], ['Насос MS37', 'ms37'], ['Апарат SH200', 'sh200'], ['Операційна', 'b1'], ['Операційний стіл', 'b2'], ['Наркозний апарат', 'b3']].map(([n, f]) => ({ id: f, n, kind: 'img', src: `img/${f}.jpg` }));
const seedBot = () => ({ v: 2, on: true, name: 'Помічник Licarno', hello: 'Вітаю! Я ШІ-помічник Licarno. Підберу обладнання під вашу спеціальність і завдання, порівняю характеристики або знайду документацію. Для якого відділення шукаєте?',
  asks: 'Операційна: що потрібно для анестезії?\nРеанімація: порівняйте монітори пацієнта\nПортативний УЗД для огляду біля ліжка\nЯкий апарат ШВЛ підійде для транспортування?', notes: '' });
const fresh = () => ({ v: 3, bot: seedBot(), cats: seedCats(), products: seedProducts(), pages: seedPages(), draft: null, log: [], files: seedFiles(), me: 'boss', queue: [],
  staff: [{ id: 'boss', name: 'Керівник (приклад)', pub: true, boss: true }, { id: 'mgr', name: 'Менеджер (приклад)', pub: true }, { id: 'asst', name: 'Помічник (приклад)', pub: false }],
  reqs: [{ id: 'r1', client: 'Лікарня (приклад)', phone: '+380 00 000 00 01', file: 'Сервісна документація, Q7', mode: 'approve', st: 'wait', at: Date.now() - 5400000 }],
  leads: [{ id: 'l1', kind: 'price', client: 'Приватна клініка (приклад)', phone: '+380 00 000 00 02', text: 'Цікавить: Портативний апарат ШВЛ SH200', st: 'new', at: Date.now() - 16200000 }] });

/* ---------- storage ---------- */
const KEY = 'licarno-site-v3';
let S; try { S = JSON.parse(localStorage.getItem(KEY)); } catch {}
if (S?.v !== 3) S = fresh();
S.bot ||= seedBot(); // copies saved before the assistant existed
if (!S.bot.v) { // first texts of the assistant: replace them, but keep what staff wrote themselves
  const n = seedBot(); if (S.bot.hello.startsWith('Вітаю! Я ШІ-помічник. Допоможу обрати')) S.bot.hello = n.hello; if (S.bot.asks.startsWith('Який монітор підійде для реанімації?')) S.bot.asks = n.asks; S.bot.v = 2; }
let full = false, onFull = () => {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { if (!full) { full = true; onFull(); } } };
const UPLOADS = {}; // PDF files that staff added in this visit; the browser store is too small for them

/* ---------- lookups ---------- */
const catOf = n => S.cats.find(c => c.n === n), subs = c => S.cats.filter(x => x.parent === c.id), mains = () => S.cats.filter(c => !c.parent);
const topCat = c => c?.parent ? S.cats.find(x => x.id === c.parent) || c : c;
const live = () => S.products.filter(p => p.status === 'live'), prod = id => S.products.find(p => p.id === id);
const inCat = c => live().filter(d => d.cat === c.n || subs(c).some(x => x.n === d.cat));
const pageById = id => S.pages.find(p => p.id === id), articles = () => S.pages.filter(p => p.kind === 'article' && p.live);
const conf = () => (window.EDIT_HEADER || pageById('header').pub)[0], logo = () => conf().img || 'img/logo.png';
const priced = d => !d.ask && /\d/.test(d.price), num = d => +String(d.price).replace(/\D/g, '');
const fmt = n => String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0') + '\u00a0₴', money = d => priced(d) ? fmt(num(d)) : 'Ціна за запитом';
const linkTo = n => n === 'Каталог' ? 'catalog' : S.pages.find(p => p.name === n)?.id || 'catalog';
const tel = n => `<a href="tel:${esc(n.replace(/[^\d+]/g, ''))}">${esc(n)}</a>`;

/* ---------- drawing ---------- */
const rich = s => esc(s).replace(/\[\[(.*?)\]\]/g, '<span class="ph">$1</span>');
const para = s => String(s ?? '').split(/\n{2,}/).filter(x => x.trim()).map(p => { const l = p.split('\n'); return l.every(x => /^\s*-\s/.test(x)) ? `<ul>${l.map(x => `<li>${rich(x.replace(/^\s*-\s*/, ''))}</li>`).join('')}</ul>` : `<p>${l.map(rich).join('<br>')}</p>`; }).join('');
const svgI = (d, s = 24) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const catIcon = c => `<svg viewBox="0 0 40 40" width="40" height="40" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${CAT_ICON[c.id] || 'M6 12l14-7 14 7v16l-14 7-14-7zM6 12l14 7 14-7M20 19v16'}"/></svg>`;
/* E: a text that staff edit in place; IM: a picture that staff replace in place */
const E = (b, p, ed, tag = 'span', cls = '') => ed ? `<${tag} class="${cls}" data-e="${b.id}|${p}" contenteditable="plaintext-only" role="textbox" tabindex="0" aria-label="Змінити текст">${esc(get(b, p))}</${tag}>` : get(b, p) ? `<${tag} class="${cls}">${rich(get(b, p))}</${tag}>` : '';
const T2 = (b, ed) => E(b, 'title', ed, 'h2');
const TX = (b, p, ed) => ed ? E(b, p, ed, 'div', 'raw') : para(get(b, p));
const IM = (b, p, ed) => { const s = get(b, p), i = s ? `<img src="${esc(s)}" alt="">` : '<div class="nopic">Фото скоро буде</div>'; return ed ? `<button type="button" data-im="${b.id}|${p}" aria-label="Замінити фото">${i}</button>` : i; };
const btn = (b, ed) => ed ? E(b, 'btn', ed, 'span', 'btn main') : `<a class="btn main" href="#${linkTo(b.link)}">${esc(b.btn)}</a>`;
const pic = d => `<div class="pic">${d.photos[0] ? `<img src="${esc(d.photos[0].src)}" alt="${esc(d.name)}">` : '<div class="nopic">Фото скоро буде</div>'}</div>`;
/* What a visitor has chosen; site.js fills it in, the admin preview keeps it empty */
let VIS = { cart: {}, cmp: [], F: {} };
const order = (d, cls = 'main') => !priced(d) ? `<button class="btn ${cls}" data-ask="${d.id}" aria-label="Запитати ціну: ${esc(d.name)}">Запитати ціну</button>`
  : VIS.cart[d.id] ? `<a class="btn on" href="#cart" data-in="${d.id}">У кошику ✓</a>` : `<button class="btn ${cls}" data-buy="${d.id}" aria-label="Додати в кошик: ${esc(d.name)}">Додати в кошик</button>`;
const cmpBtn = d => { const on = VIS.cmp.includes(d.id); return `<button class="txt" data-cmp="${d.id}" aria-pressed="${on}" aria-label="Порівняти: ${esc(d.name)}">${on ? 'У порівнянні ✓' : 'Порівняти'}</button>`; };
const card = d => `<article class="card"><a class="pl" href="#item-${d.id}" tabindex="-1" aria-hidden="true">${pic(d)}</a><small>${esc(d.cat)}</small><h3><a href="#item-${d.id}">${esc(d.name)}</a></h3><p class="price">${money(d)}</p>${order(d)}<div class="foot"><a class="txt" href="#item-${d.id}" aria-label="Детальніше: ${esc(d.name)}">Детальніше</a>${cmpBtn(d)}</div></article>`;
const leadForm = (o = {}) => { const F = VIS.F; return `<form class="lead" data-lead="${esc(o.kind || 'question')}"><div class="pair"><label>Ім’я або заклад<input name="name" id="lf-name" required autocomplete="name" value="${esc(F.name)}"></label><label>Телефон<input name="phone" id="lf-phone" type="tel" required autocomplete="tel" value="${esc(F.phone)}"></label></div>
  ${o.short ? '' : `<label>Що вас цікавить<textarea name="text" id="lf-text" rows="3">${esc(F.text)}</textarea></label>`}<label class="chk"><input name="ok" id="lf-ok" type="checkbox" required ${F.ok ? 'checked' : ''}><span>Я згоден/на з <a href="#privacy">умовами оформлення</a> онлайн-заявки</span></label><button class="btn dark">${o.btn || 'Надіслати заявку'}</button></form>`; };
const newsCard = p => { const h = p.pub.find(b => b.type === 'arthead') || {}; return `<a class="nw" href="#${p.id}"><img src="${esc(h.img || 'img/b1.jpg')}" alt=""><span>${esc(h.date)}</span><h3>${rich(h.title)}</h3><b>Читати далі</b></a>`; };
const ITEMS = (b, ed, f) => b.items.map((x, i) => f(x, i, `items.${i}.`)).join('');
const R = {
  hero: (b, e) => `<div class="himg">${IM(b, 'img', e)}</div><div class="wrap"><div class="htxt">${E(b, 'title', e, 'h1')}${E(b, 'text', e, 'p')}<div class="acts">${btn(b, e)}${e ? '' : '<a class="btn line" href="#request">Підібрати обладнання</a>'}</div>${E(b, 'note', e, 'small')}</div></div>`,
  phead: (b, e) => `<svg class="pipe" viewBox="0 0 520 300" aria-hidden="true"><path d="M150 -40V110a90 90 0 0 0 90 90H560" fill="none" stroke="currentColor" stroke-width="62"/></svg><div class="wrap">${E(b, 'title', e, 'h1')}${E(b, 'text', e, 'p')}</div>`,
  arthead: (b, e) => `<div class="wrap"><div>${e ? '' : '<a class="txt" href="#blog">Усі статті</a>'}${E(b, 'title', e, 'h1')}${E(b, 'date', e, 'p')}</div>${IM(b, 'img', e)}</div>`,
  auto: b => `<div class="wrap"><div class="autobox"><b>${esc(b.note)}</b><p>Цей розділ заповнюється сам.</p></div></div>`,
  cats: (b, e) => `<div class="wrap">${T2(b, e)}<div class="tiles">${mains().map(c => `<a href="#cat-${c.id}">${catIcon(c)}<b>${esc(c.n)}</b><span>${esc(c.sub)}</span></a>`).join('')}</div></div>`,
  products: (b, e) => `<div class="wrap"><div class="hd">${T2(b, e)}<a class="txt" href="#catalog">Усе обладнання</a></div><div class="grid g4">${b.ids.map(prod).filter(d => d?.status === 'live').map(card).join('') || '<p>Оберіть товари для цього розділу.</p>'}</div></div>`,
  form: (b, e) => `<div class="wrap split"><div>${T2(b, e)}${E(b, 'text', e, 'p')}<p>Або зателефонуйте у відділ продажу</p><div class="tels">${conf().sales.split(',').map(x => tel(x.trim())).join('')}</div></div><div class="fcard">${VIS.sent && !e ? `<div role="status"><h3>Дякуємо за заявку</h3><p>Наш фахівець зв’яжеться з вами.</p>${protoNote()}<button class="btn line" data-again>Нова заявка</button></div>` : leadForm()}</div></div>`,
  benefits: (b, e) => `<div class="wrap">${T2(b, e)}<div class="bens">${ITEMS(b, e, (x, i, k) => `<div>${E(b, k + 't', e, 'h3')}${E(b, k + 'd', e, 'p')}</div>`)}</div></div>`,
  brands: (b, e) => `<div class="wrap split"><div>${T2(b, e)}${E(b, 'text', e, 'p')}</div><div class="names">${ITEMS(b, e, (x, i, k) => E(b, k + 't', e, 'span'))}</div></div>`,
  news: (b, e) => `<div class="wrap">${T2(b, e)}<div class="grid">${articles().slice(0, +b.count || 99).map(newsCard).join('')}</div></div>`,
  text: (b, e) => `<div class="wrap prose">${T2(b, e)}${TX(b, 'text', e)}</div>`,
  imgtext: (b, e) => `<div class="wrap split mid"><div>${T2(b, e)}${TX(b, 'text', e)}</div><div>${IM(b, 'img', e)}</div></div>`,
  cards: (b, e) => `<div class="wrap">${T2(b, e)}<div class="grid kds">${ITEMS(b, e, (x, i, k) => `<div>${E(b, k + 't', e, 'h3')}${E(b, k + 'd', e, 'p')}</div>`)}</div></div>`,
  steps: (b, e) => `<div class="wrap">${T2(b, e)}<ol class="flow">${ITEMS(b, e, (x, i, k) => `<li><i>${i + 1}</i>${E(b, k + 't', e, 'h3')}${E(b, k + 'd', e, 'p')}</li>`)}</ol></div>`,
  faq: (b, e) => `<div class="wrap prose">${T2(b, e)}${ITEMS(b, e, (x, i, k) => `<details ${e || !i ? 'open' : ''}><summary>${E(b, k + 't', e, 'span')}</summary>${E(b, k + 'd', e, 'p')}</details>`)}</div>`,
  cta: (b, e) => `<div class="wrap">${E(b, 'text', e, 'h2')}${btn(b, e)}</div>`,
  contact: (b, e) => { const c = conf(); return `<div class="wrap">${T2(b, e)}<div class="ccs"><div><h3>Відділ продажу</h3>${c.sales.split(',').map(x => tel(x.trim())).join('')}<a href="mailto:${esc(c.smail)}">${esc(c.smail)}</a></div><div><h3>Сервісна служба</h3>${tel(c.service)}<p>Консультації, діагностика, ремонт і післягарантійне обслуговування</p><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></div><div><h3>Офіс</h3><p>${rich(c.addr)}</p><p>${rich(c.hours)}</p></div></div></div>`; },
  contacts: (b, e) => `<div class="wrap prose"><h2>Логотип і контакти на кожній сторінці</h2><div class="lg">${IM(b, 'img', e)}</div>${[['sales', 'Відділ продажу'], ['service', 'Сервісна служба'], ['smail', 'Пошта відділу продажу'], ['email', 'Загальна пошта'], ['addr', 'Адреса'], ['hours', 'Графік роботи']].map(([k, t]) => `<p>${t}: ${E(b, k, e)}</p>`).join('')}</div>`
};
const protoNote = () => '<p><span class="ph">Прототип: заявка з’явилася лише в адмін-панелі цього браузера</span></p>';
const menu = w => S.pages.filter(p => p.menu === w && p.live && !p.sys && p.kind !== 'article');
const hdr = (cur = '') => { const c = conf(), n = Object.values(VIS.cart).reduce((a, x) => a + x, 0), a = p => `<a href="#${p.id}" ${cur === p.id ? 'aria-current="page"' : ''}>${esc(p.name)}</a>`;
  return `<div class="top"><div class="wrap"><span>Відділ продажу ${tel(c.sales.split(',')[0].trim())}</span><span>Сервісна служба ${tel(c.service)}</span><a class="mail" href="mailto:${esc(c.smail)}">${esc(c.smail)}</a></div></div>
  <header><div class="wrap nav"><a class="logo" href="#home" aria-label="Licarno, на головну"><img src="${esc(logo())}" alt="Licarno"></a>
  <button class="btn dark" data-menu aria-expanded="${!!VIS.menu}">${svgI('M3 6h18M3 12h18M3 18h12', 20)}Каталог</button>
  <form class="search" role="search"><input id="q" type="search" aria-label="Пошук обладнання" placeholder="Назва, модель або тип" autocomplete="off" value="${esc(VIS.q)}"><div class="sug" hidden></div></form>
  <nav aria-label="Основне меню">${menu('top').map(a).join('')}</nav>
  <a class="ico" href="#compare" aria-label="Порівняння, моделей: ${VIS.cmp.length}" title="Порівняння">${svgI('M7 20V9M12 20V4M17 20v-7')}${VIS.cmp.length ? `<i>${VIS.cmp.length}</i>` : ''}</a>
  <a class="ico" href="#cart" aria-label="Кошик, товарів: ${n}" title="Кошик">${svgI('M2 4h3l3 11h10l3-8H6M9 19.500a1 1 0 1 0 .1 0M17 19.500a1 1 0 1 0 .1 0')}${n ? `<i>${n}</i>` : ''}</a></div>
  ${VIS.menu ? `<div class="mega"><div class="wrap"><div class="mg">${mains().map(c => `<div><a class="mc" href="#cat-${c.id}">${catIcon(c)}<b>${esc(c.n)}</b></a>${subs(c).map(s => `<a href="#cat-${s.id}">${esc(s.n)}</a>`).join('') || `<p>${esc(c.sub)}</p>`}</div>`).join('')}</div><div class="mnav">${menu('top').map(a).join('')}</div></div></div>` : ''}</header>`; };
const ftr = () => { const c = conf(); return `<footer><div class="wrap"><div><img src="${esc(logo())}" alt="Licarno"><p>Магазин медичного обладнання</p></div><div><h2>Покупцям</h2><a href="#catalog">Каталог</a>${[...menu('top'), ...menu('foot')].map(p => `<a href="#${p.id}">${esc(p.name)}</a>`).join('')}</div><div><h2>Каталог</h2>${mains().map(x => `<a href="#cat-${x.id}">${esc(x.n)}</a>`).join('')}</div><div><h2>Відділ продажу</h2>${c.sales.split(',').map(x => tel(x.trim())).join('')}<a href="mailto:${esc(c.smail)}">${esc(c.smail)}</a><h2>Сервісна служба</h2>${tel(c.service)}<a href="mailto:${esc(c.email)}">${esc(c.email)}</a></div></div></footer>`; };
const sections = (blocks, ed, sel, auto) => blocks.filter(b => !b.hidden).map(b => b.type === 'auto' && auto ? `<section class="s-live">${auto()}</section>` : `<section class="s-${b.type} ${ed && b.id === sel ? 'on' : ''}" data-b="${b.id}">${R[b.type](b, ed)}</section>`).join('');

/* Product page. o.doc draws a file row (site.js knows what this visitor has unlocked). */
const feat = f => { const i = f.indexOf(': '); return i > 0 ? [f.slice(0, i), f.slice(i + 2)] : [f, '']; };
const ACC = { open: 'Вільний доступ', form: 'Одразу після заявки', approve: 'Після перевірки заявки' };
const docRow = (d, f) => `<div class="doc"><div><h3>${esc(f.title || f.n)}</h3><p>${esc(f.type)}, ${esc(f.size)}</p><p class="acc">${ACC[f.access]}</p></div><button class="btn ${f.access === 'open' ? 'main' : 'line'}">${f.access === 'open' ? 'Завантажити' : 'Надіслати заявку'}</button></div>`;
const devPage = (d, o = {}) => { const c = catOf(d.cat), t = topCat(c), fs = d.feats.filter(x => x.trim()), sp = d.specs.filter(x => x.k), sim = c ? inCat(c).filter(x => x.id !== d.id).slice(0, 2) : [], ph = d.photos[o.photo || 0] || d.photos[0], g = d.docs.find(x => x.access === 'open');
  return `<div class="wrap"><p class="crumb"><a href="#catalog">Каталог</a>${t ? ` / <a href="#cat-${t.id}">${esc(t.n)}</a>` : ''}${c && c !== t ? ` / <a href="#cat-${c.id}">${esc(c.n)}</a>` : ''}</p>
  <div class="dev"><div><div class="big">${ph ? `<img src="${esc(ph.src)}" alt="${esc(d.name)}">` : '<div class="nopic">Тут буде головне фото</div>'}</div>${d.photos.length > 1 ? `<div class="thumbs">${d.photos.map((p, i) => `<button data-photo="${i}" aria-label="Фото ${i + 1}" aria-pressed="${i === (o.photo || 0)}"><img src="${esc(p.src)}" alt=""></button>`).join('')}</div>` : ''}</div>
  <div class="info">${d.maker ? `<small>${esc(d.maker)}</small>` : ''}<h1>${esc(d.name || 'Назва обладнання')}</h1><p>${rich(d.desc || 'Короткий опис')}</p><p class="price">${money(d)}</p><div class="acts">${order(d)}${g ? `<button class="btn line" data-dl="${esc(g.id)}" data-id="${d.id}">Завантажити каталог (PDF)</button>` : ''}</div>${cmpBtn(d)}<ul class="mini"><li>Безкоштовна доставка</li><li>Гарантія 12 місяців</li><li>Налаштування та навчання персоналу</li></ul></div></div></div>
  ${fs.length ? `<section class="s-feats"><div class="wrap"><h2>Головні переваги</h2><div class="bens">${fs.map(feat).map(([a, b]) => `<div><h3>${rich(a)}</h3><p>${rich(b)}</p></div>`).join('')}</div></div></section>` : ''}
  <div class="wrap two"><section><h2>Характеристики</h2><dl>${sp.map(x => `<div><dt>${esc(x.k)}</dt><dd>${x.v ? rich(x.v) : '<span class="ph">Уточнити</span>'}</dd></div>`).join('') || '<p>Характеристики скоро з’являться.</p>'}</dl></section><section><h2>Каталоги та документи</h2>${d.docs.map(f => (o.doc || docRow)(d, f)).join('') || '<p>Файли скоро з’являться.</p>'}</section></div>
  ${sim.length ? `<section class="s-sim"><div class="wrap"><div class="hd"><h2>Порівняйте зі схожими</h2><button class="btn main" data-all="${d.id}">Порівняти ${sim.length + 1} моделі</button></div><div class="grid g2">${sim.map(card).join('')}</div></div></section>` : ''}`; };
