import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { join } from "node:path";
const base = fileURLToPath(new URL(".", import.meta.url));
const require = createRequire(join(base, "../../mobile/package.json"));
const { chromium } = require("playwright-core");
const folder = join(base, "gallery");
const exportsFolder = join(base, "../../artifacts/temp-cycle");
mkdirSync(exportsFolder, { recursive: true });
mkdirSync(join(folder, "screens"), { recursive: true });
const icons = join(
  base,
  "../../mobile/node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons",
);
const font = read(join(icons, "Fonts/Ionicons.ttf")).toString("base64");
const glyphs = JSON.parse(read(join(icons, "glyphmaps/Ionicons.json")));
const icon = (name, c = "") => {
  if (!glyphs[name]) throw Error(name);
  return '<i class="' + c + '">&#' + glyphs[name] + ";</i>";
};
const h = (x) => "<h2>" + x + "</h2>",
  sub = (x) => "<h3>" + x + "</h3>",
  p = (x) => "<p>" + x + "</p>",
  small = (x) => "<small>" + x + "</small>";
const tag = (s, c = "l") => '<span class="tag ' + c + '">' + s + "</span>",
  ey = (s, c = "v") => '<div class="eyebrow ' + c + '">' + s + "</div>";
const center = (x) => '<div class="c">' + x + "</div>",
  gap = '<div class="space"></div>';
const button = (s, c = "") => '<div class="button ' + c + '">' + s + "</div>";
const stat = (x, u = "") =>
  '<div class="stat">' + x + " <span>" + u + "</span></div>";
const between = (a, b) => '<div class="between">' + a + b + "</div>";
const panel = (s, c = "") => '<div class="panel ' + c + '">' + s + "</div>";
const note = (s, i = "lock-closed-outline") =>
  '<div class="note">' + icon(i) + s + "</div>";
const arrow = icon("chevron-forward");
const item = (i, t, d = "", end = arrow) =>
  '<div class="item">' +
  (i ? icon(i) : "") +
  '<div class="flex"><b>' +
  t +
  "</b>" +
  (d ? small(d) : "") +
  "</div>" +
  end +
  "</div>";
const toggle = (t, d, on = false) =>
  item("", t, d, '<div class="switch ' + (on ? "on" : "") + '"></div>');
const chip = (t) =>
  '<div class="chips">' +
  t
    .split("|")
    .map(
      (x) =>
        '<div class="chip ' +
        (x[0] === "*" ? "active" : "") +
        '">' +
        x.replace(/^\*/, "") +
        "</div>",
    )
    .join("") +
  "</div>";
const profile = (name = "Анна Смирнова", detail = "Персонально · Онлайн") =>
  '<div class="row"><div class="avatar">' +
  name
    .split(" ")
    .map((n) => n[0])
    .join("") +
  "</div><div>" +
  sub(name) +
  small(detail) +
  "</div></div>";
const coachProfile = profile("Алексей Орлов", "Ваш тренер");
const lift = (title = "Ноги и ягодицы", time = "Сегодня в 18:00 · Онлайн") =>
  item("barbell-outline", title, time);
const bubble = (s, mine = false) =>
  '<div class="bubble ' + (mine ? "mine" : "") + '">' + s + "</div>";
const bar = (n, c = "var(--violet)") =>
  '<div class="bar"><div style="width:' +
  n +
  "%;background:" +
  c +
  '"></div></div>';
const legend =
  '<div class="legend"><div class="dot"></div>Менструация<div class="dot dash"></div>Ориентир</div>';
function calendar(month = 6, marked = [14, 15], future = [], today = 15) {
  const offset = (new Date(Date.UTC(2026, month - 1, 1)).getUTCDay() + 6) % 7;
  const last = new Date(Date.UTC(2026, month, 0)).getUTCDate();
  return panel(
    between(
      icon("chevron-back"),
      sub(["", "", "", "", "", "Май", "Июнь", "Июль"][month] + " 2026") +
        icon("chevron-forward"),
    ) +
      '<div class="grid">' +
      "Пн Вт Ср Чт Пт Сб Вс".split(" ").map(small).join("") +
      "<span></span>".repeat(offset) +
      Array.from(
        { length: last },
        (_, i) =>
          '<span class="' +
          [
            marked.includes(i + 1) ? "done" : "",
            future.includes(i + 1) ? "expected" : "",
            today === i + 1 ? "today" : "",
          ].join(" ") +
          '">' +
          (i + 1) +
          "</span>",
      ).join("") +
      "</div>",
  );
}
function dial(n, title, desc, size = 235) {
  let ticks = "";
  for (let i = 0; i < 28; i++)
    ticks +=
      '<line x1="120" y1="8" x2="120" y2="23" stroke-width="5.6" stroke-linecap="round" transform="rotate(' +
      (i * 360) / 28 +
      ' 120 120)" stroke="' +
      (i < n ? "#dfaeff" : "#393740") +
      '"/>';
  return (
    '<div class="dial" style="width:' +
    size +
    "px;height:" +
    size +
    'px"><svg viewBox="0 0 240 240">' +
    ticks +
    '</svg><div class="c">' +
    stat(title) +
    small(desc) +
    "</div></div>"
  );
}
function orbit() {
  return (
    '<svg width="350" height="225" viewBox="0 0 350 225">' +
    '<defs><linearGradient id="t"><stop stop-color="#68467c"/><stop offset=".42" stop-color="#e6bdff"/><stop offset=".8" stop-color="#8f56ad"/><stop offset="1" stop-color="#c5a6fd"/></linearGradient></defs>' +
    Array.from(
      { length: 28 },
      (_, i) =>
        '<ellipse cx="175" cy="112" rx="131" ry="57" transform="rotate(' +
        (i * 2 - 29) +
        ' 175 112)" stroke="url(#t)" stroke-opacity="' +
        (0.38 + (0.55 * i) / 28) +
        '" stroke-width="1.5" fill="none"/>',
    ).join("") +
    '<circle cx="266" cy="59" r="10" stroke="#1b1921" stroke-width="4" fill="#bbfa30"/></svg>'
  );
}
const tabs = (coach, sel) =>
  "<footer>" +
  (coach
    ? [
        "calendar-outline|Расписание",
        "people-outline|Клиент",
        "chatbubbles-outline|Сообщения",
        "person-outline|Профиль",
      ]
    : [
        "calendar-outline|Расписание",
        "moon-outline|Мой цикл",
        "chatbubbles-outline|Сообщения",
        "person-outline|Профиль",
      ]
  )
    .map(
      (s, i) =>
        '<div class="' +
        (sel === i ? "l" : "") +
        '">' +
        icon(s.split("|")[0]) +
        s.split("|")[1] +
        "</div>",
    )
    .join("") +
  "</footer>";
const groups = [];
let list, trainer;
function group(title, coach = false) {
  trainer = coach;
  list = [];
  groups.push({ title, coach, list });
}
function screen(label, title, body, tab = -1, right = "ellipsis-horizontal") {
  list.push({
    label,
    html:
      '<div class="screen"><div class="status">9:41<div>' +
      icon("cellular") +
      icon("wifi") +
      icon("battery-full") +
      "</div></div><header>" +
      icon("chevron-back") +
      title +
      icon(right) +
      '</header><div class="body ' +
      (tab < 0 ? "plain" : tab === 1 ? "compact" : "") +
      '">' +
      body +
      "</div>" +
      (tab >= 0 ? tabs(trainer, tab) : "") +
      '<div class="home"></div></div>',
  });
}
group("Первый запуск");
screen(
  "Знакомство",
  "Мой цикл",
  orbit() +
    ey("Личный дневник") +
    h("Ваш цикл.<br>В вашем ритме.") +
    p(
      "Отмечайте начало и конец месячных. Если захочется полегче, можно написать тренеру прямо отсюда.",
    ) +
    panel(
      item(
        "lock-closed-outline",
        "Только для вас",
        "Даты и заметки останутся в дневнике.",
        "",
      ) +
        item(
          "calendar-clear-outline",
          "Без ежедневных опросов",
          "Отмечайте только то, что важно.",
          "",
        ),
    ) +
    gap +
    button("Настроить дневник") +
    center(small("Может быть, позже")),
);
screen(
  "Длина цикла и даты",
  "Настройка цикла",
  h("Сколько дней обычно длится цикл?") +
    p("От начала одних месячных до начала следующих") +
    panel(between(stat("28"), small("дней"))) +
    sub("Последние месячные") +
    item("calendar-clear-outline", "Начало", "14 июня 2026") +
    item("calendar-outline", "Последний день", "18 июня 2026") +
    toggle("Напомнить за день", "Накануне в 09:00", true) +
    gap +
    button("Начать отслеживание") +
    note("Даты видны только вам"),
);
screen(
  "Первая запись",
  "Мой цикл",
  dial(6, "День 6", "19 июня", 191) +
    center(p("Следующие месячные ≈ 12 июля")) +
    button("Начались месячные", "quiet") +
    panel(lift()) +
    button("Попросить снизить нагрузку") +
    center(sub("Предложить силовую")) +
    item("time-outline", "История цикла") +
    gap +
    note("Даты видны только вам"),
  1,
  "settings-outline",
);

group("Две основные отметки");
screen(
  "Начало менструации",
  "Мой цикл",
  ey("Воскресенье, 14 июня") +
    h("Начались месячные?") +
    p("Выберите дату начала. Это будет первый день нового цикла.") +
    calendar(6, [14], [], 14) +
    panel(
      item(
        "water-outline",
        "14 июня",
        "Сегодня",
        icon("checkmark-circle", "v"),
      ),
    ) +
    gap +
    button("Отметить начало") +
    note("Дату можно изменить в истории", "time-outline"),
);
screen(
  "Главная во время менструации",
  "Мой цикл",
  dial(2, "День 2", "Менструация", 191) +
    center(p("Следующие месячные ≈ 12 июля")) +
    button("Месячные закончились", "lilac") +
    panel(lift() + button("Попросить снизить нагрузку")) +
    between(sub("Самочувствие"), tag("Отметить", "v")) +
    panel(
      item("calendar-outline", "Календарь и история") +
        item("stats-chart-outline", "Мои наблюдения"),
    ) +
    gap +
    note("Даты видны только вам"),
  1,
  "settings-outline",
);
screen(
  "Окончание менструации",
  "Последний день",
  h("Когда закончились<br>месячные?") +
    calendar(6, [14, 15, 16, 17, 18], [], 18) +
    panel(between(sub("14–18 июня"), tag("5 дней", "v")) + small("Июнь 2026")) +
    gap +
    button("Сохранить") +
    button("Ещё идут", "quiet"),
);

group("Календарь и история");
screen(
  "Календарь на месяц",
  "Календарь",
  calendar(6, [14, 15, 16, 17, 18], [], 28) +
    legend +
    panel(
      ey("Воскресенье, 28 июня") +
        sub("15-й день цикла") +
        p("Месячные длились 5 дней, с 14 по 18 июня.") +
        item("create-outline", "Изменить даты"),
    ) +
    button("Добавить запись", "quiet") +
    gap +
    note("Выберите день, чтобы открыть запись", "hand-left-outline"),
  1,
  "time-outline",
);
screen(
  "Предыдущие циклы",
  "История",
  between(sub("За последние месяцы"), tag("2026", "v")) +
    panel(
      ey("Текущий цикл") +
        stat("15", "дней") +
        p("Начало 14 июня · Месячные 5 дней"),
    ) +
    panel(
      item(
        "",
        "17 мая — 13 июня",
        "Менструация 17–21 мая · 5 дней",
        tag("28 дней", "v"),
      ) +
        item(
          "",
          "19 апреля — 16 мая",
          "Менструация 19–23 апреля · 5 дней",
          tag("28 дней", "v"),
        ) +
        item(
          "",
          "21 марта — 18 апреля",
          "Менструация 21–26 марта · 6 дней",
          tag("29 дней", "v"),
        ) +
        item(
          "",
          "22 февраля — 20 марта",
          "Менструация 22–26 февраля · 5 дней",
          tag("27 дней", "v"),
        ),
    ) +
    p(
      "Нажмите на запись, чтобы исправить даты или исключить неполный интервал.",
    ) +
    gap +
    button("Добавить запись"),
  1,
);
screen(
  "Исправление и пропуски",
  "Изменить запись",
  ey("Июнь 2026") +
    h("14–18 июня") +
    panel(
      item("calendar-outline", "Первый день", "14 июня 2026") +
        item("calendar-outline", "Последний день", "18 июня 2026") +
        between(small("Длительность менструации"), tag("5 дней", "v")),
    ) +
    panel(
      toggle(
        "Пропустила отметку",
        "Между прошлой датой начала и этой были ещё месячные.",
      ) + p("При пропуске не будем использовать этот интервал для прогноза."),
    ) +
    gap +
    button("Сохранить изменения") +
    button("Удалить запись", "delete"),
);

group("Прогноз цикла");
screen(
  "Середина цикла",
  "Мой цикл",
  dial(15, "День 15", "28 июня", 191) +
    center(p("Следующие месячные ≈ 12 июля")) +
    button("Начались месячные", "quiet") +
    panel(lift()) +
    button("Попросить снизить нагрузку") +
    center(sub("Предложить силовую")) +
    item("time-outline", "История цикла") +
    gap +
    note("Даты видны только вам"),
  1,
  "settings-outline",
);
screen(
  "Накануне",
  "Мой цикл",
  dial(28, "День 28", "11 июля", 191) +
    center('<b class="l">Завтра могут начаться месячные</b>') +
    button("Начались месячные", "quiet") +
    panel(lift()) +
    button("Попросить снизить нагрузку") +
    center(sub("Предложить силовую")) +
    item("time-outline", "История цикла") +
    gap +
    note("Даты видны только вам"),
  1,
  "settings-outline",
);
screen(
  "Когда дата неизвестна",
  "Мой цикл",
  dial(0, "День 32", "15 июля", 191) +
    center(p("Последнее начало · 14 июня")) +
    button("Начались месячные", "quiet") +
    panel(lift()) +
    button("Попросить снизить нагрузку") +
    center(sub("Предложить силовую")) +
    item("time-outline", "История цикла") +
    gap +
    note("Даты видны только вам"),
  1,
  "settings-outline",
);
group("Личные наблюдения");
screen(
  "Необязательная запись",
  "Самочувствие",
  ey("15 июня · День 2") +
    h("Что хочется отметить?") +
    p("Выберите только то, что заметили сегодня. Все поля можно пропустить.") +
    sub("Ощущения") +
    chip("Спазмы|*Усталость|Вздутие|Болит голова|Боль в спине|Всё хорошо") +
    sub("На тренировке") +
    chip("Легче обычного|Как всегда|*Тяжелее") +
    panel(
      sub("Личная заметка") +
        p("Мало спала. Хочу сегодня немного снизить вес в приседаниях.") +
        small("Видно только вам"),
    ) +
    gap +
    button("Сохранить отметку") +
    note("Запись не отправится тренеру"),
);
const history = [27, 29, 28, 28]
  .map(
    (n, i) =>
      '<div class="row">' +
      small(["22 фев", "21 мар", "19 апр", "17 мая"][i]) +
      bar((n / 34) * 100) +
      "<b>" +
      n +
      "</b></div>",
  )
  .join("");
screen(
  "Длина и разброс",
  "Мои наблюдения",
  ey("Февраль — июнь 2026") +
    panel(
      between(stat("28", "дней"), tag("27–29 дней", "v")) +
        p("Медианная длина цикла") +
        history +
        small("4 завершённых интервала"),
    ) +
    panel(
      between(sub("Менструация"), tag("5–6 дней", "v")) +
        p("Обычно 5 дней. Последняя запись — с 14 по 18 июня."),
    ) +
    panel(
      item("barbell-outline", "Тренировки и цикл") +
        item("moon-outline", "Сон, вес и питание"),
    ) +
    gap +
    note("Наблюдения доступны только вам"),
  1,
);
screen(
  "Нагрузка, сон и питание",
  "Мои данные",
  ey("Личное сравнение") +
    h("Дни менструации") +
    p(
      "Пример за четыре завершённых цикла. Сравнение только по заполненным дням.",
    ) +
    panel(
      sub("Тренировки по плану") +
        between(small("Во время месячных"), "<b>3 из 5</b>") +
        bar(60) +
        between(small("В остальные дни"), "<b>18 из 22</b>") +
        bar(82, "var(--accent)"),
    ) +
    panel(
      between(sub("Средние значения"), small("В эти дни / другие")) +
        between("Сон", "<b>6 ч 40 м / 7 ч 10 м</b>") +
        between("Вес", "<b>64,3 / 64,0 кг</b>") +
        between("Питание", "<b>2 160 / 2 210 ккал</b>"),
    ) +
    p(
      "По этим записям нельзя определить причину различий. План остаётся прежним.",
    ) +
    gap +
    button("Посмотреть тренировки", "quiet"),
);

group("Связь с тренером");
const message = "Хочу сегодня полегче. Давай снизим вес и уберём один подход?";
const change = () =>
  panel(
    item(
      "barbell-outline",
      "Приседания",
      "Было 3 × 10 · 40 кг",
      tag("2 × 10 · 35 кг"),
    ) +
      item(
        "barbell-outline",
        "Ягодичный мост",
        "Без изменений",
        tag("4 × 12 · 60 кг", "muted"),
      ) +
      item(
        "barbell-outline",
        "Выпады",
        "Без изменений",
        tag("3 × 10 · 12 кг", "muted"),
      ),
  );
screen(
  "Предпросмотр сообщения",
  "Изменить нагрузку",
  coachProfile +
    panel(lift()) +
    sub("Что увидит тренер") +
    panel(
      p(message) +
        between(small("Можно изменить текст"), icon("create-outline", "l")),
    ) +
    panel(
      item(
        "lock-closed-outline",
        "Личные данные скрыты",
        "В сообщении нет дат, симптомов и ссылки на дневник.",
        "",
      ),
    ) +
    gap +
    button("Отправить Алексею") +
    button("Оставить план", "quiet"),
);
screen(
  "Пока тренер отвечает",
  "Занятие",
  ey("Понедельник, 15 июня", "l") +
    h("Ноги и ягодицы") +
    p("18:00 · Онлайн · Алексей Орлов") +
    panel(
      between(sub("Запрос отправлен"), icon("time-outline", "l")) +
        p(message) +
        small("До ответа действует исходный план."),
      "lime",
    ) +
    sub("Текущий план") +
    panel(
      item("", "Приседания", "3 × 10 · 40 кг") +
        item("", "Ягодичный мост", "4 × 12 · 60 кг") +
        item("", "Выпады", "3 × 10 · 12 кг"),
    ) +
    gap +
    button("Написать тренеру", "quiet"),
  0,
);
screen(
  "Ответ и изменение плана",
  "Занятие",
  ey("Сегодня в 18:00", "l") +
    h("Тренировка обновлена") +
    panel(
      coachProfile +
        p(
          "Снизил вес в приседаниях и убрал один подход. Остальное оставил как было.",
        ),
      "lime",
    ) +
    change() +
    p(
      "Изменения действуют только сегодня. Следующая тренировка остаётся по плану.",
    ) +
    gap +
    button("Открыть тренировку"),
  0,
);

group("Приватность и управление");
screen(
  "Настройки доступа",
  "Настройки цикла",
  panel(
    toggle("Дневник цикла", "Записи и прогноз", true) +
      toggle("Показывать на главной", "Даты могут видеть люди рядом"),
  ) +
    panel(
      item(
        "lock-closed-outline",
        "Доступ тренера",
        "Только ваши сообщения",
        "",
      ) + p("Даты, симптомы и личные наблюдения не входят в карточку клиента."),
    ) +
    panel(
      item("notifications-outline", "Напоминания", "Тихий режим") +
        item("heart-outline", "Источники данных") +
        item("document-text-outline", "Выгрузить записи"),
    ) +
    gap +
    button("Удалить историю цикла", "delete"),
);
screen(
  "Напоминание на телефоне",
  "Напоминания",
  toggle("Напомнить за день", "Накануне в 09:00", true) +
    gap +
    small("Предпросмотр") +
    panel(
      between('<b class="l">ТЕМП</b>', small("09:00")) +
        p("Завтра ожидается начало. Можно обсудить нагрузку с тренером."),
    ) +
    gap +
    button("Сохранить настройки"),
);
screen(
  "Отключение и удаление",
  "Личные данные",
  ey("Управление историей") +
    h("Удалить историю цикла?") +
    p(
      "Пропадут все даты, отметки самочувствия, заметки и прогнозы. Восстановить их в приложении не получится.",
    ) +
    panel(
      item(
        "chatbubble-ellipses-outline",
        "Что останется",
        "Отправленные сообщения, тренировки и питание.",
        "",
      ) +
        item(
          "eye-off-outline",
          "Можно просто скрыть",
          "Отключите трекер, чтобы сохранить историю без напоминаний.",
          "",
        ),
    ) +
    panel(
      between(sub("Подтверждение"), icon("square-outline")) +
        small("Я понимаю, какие записи удалятся."),
    ) +
    gap +
    button("Отменить", "quiet") +
    button("Удалить без восстановления", "delete"),
);

group("Дополнительные возможности");
screen(
  "Разрешения и импорт",
  "Источники данных",
  h("Выберите, что читать") +
    p(
      "Доступ к каждому показателю можно отозвать. Вести цикл можно и вручную.",
    ) +
    panel(
      item(
        "heart-outline",
        "Apple Здоровье",
        "На Android — Health Connect",
        tag("iOS", "v"),
      ) +
        toggle("Сон", "Продолжительность сна", true) +
        toggle("Вес", "Последнее измерение") +
        toggle("Шаги", "Сумма за день", true),
    ) +
    panel(
      item(
        "calendar-outline",
        "Даты цикла",
        "Только ручные отметки в ТЕМПе",
        "",
      ),
    ) +
    gap +
    button("Запросить разрешения") +
    note("Тренер не получает доступ к источнику"),
);
screen(
  "Ассистент и справка",
  "Саныч",
  ey("Помощник ТЕМПа", "l") +
    bubble("Как посчитали мой цикл?", true) +
    bubble(
      "Длина цикла — число дней от начала одних месячных до начала следующих. Для прогноза ТЕМП смотрит на ваши предыдущие отметки.",
    ) +
    panel(
      item("calendar-outline", "Как устроен прогноз") +
        item("book-outline", "Цикл и тренировки") +
        item("lock-closed-outline", "Кто видит мои данные"),
    ) +
    small(
      "Помощник объясняет функции приложения. Даты и заметки не передаются в чат.",
    ) +
    gap +
    panel(between(p("Спросить о ТЕМПе"), icon("arrow-up-circle", "l"))),
  1,
  "sparkles-outline",
);
screen(
  "Отчёт для себя или врача",
  "Выгрузка",
  h("Что включить в PDF?") +
    p(
      "Перед отправкой вы сможете проверить документ и самостоятельно выбрать получателя.",
    ) +
    panel(
      item("calendar-outline", "Период", "Февраль — июнь 2026") +
        toggle("Даты и длительность", "5 записей", true) +
        toggle("Самочувствие", "Выбранные симптомы") +
        toggle("Личные заметки", "Свободный текст") +
        toggle("Тренировки", "План и результат"),
    ) +
    panel(
      item(
        "document-text-outline",
        "Мой цикл · 2026",
        "PDF · 1 страница",
        icon("eye-outline", "v"),
      ),
    ) +
    gap +
    button("Предпросмотр") +
    note("Документ не отправится автоматически"),
);

group("Рабочий день тренера", true);
screen(
  "Расписание",
  "Сегодня",
  ey("Понедельник, 15 июня", "l") +
    h("Три занятия") +
    chip("Все|Онлайн|Гибрид") +
    panel(
      between(small("10:00 · Гибрид"), tag("Проведено", "muted")) +
        sub("Мария · Спина и плечи"),
    ) +
    panel(
      between(small("18:00 · Онлайн"), tag("Есть запрос")) +
        profile("Анна Смирнова", "Ноги и ягодицы") +
        item("chatbubble-outline", "Изменить нагрузку", "Получено в 16:40"),
      "lime",
    ) +
    panel(
      between(small("19:30 · Онлайн"), tag("По плану", "muted")) +
        sub("Илья · Всё тело"),
    ) +
    gap +
    button("Записать клиента", "quiet"),
  0,
  "calendar-outline",
);
screen(
  "Карточка клиентки",
  "Карточка клиента",
  profile() +
    panel(
      lift() +
        between(sub("Запрос от Анны"), icon("chatbubble-outline", "l")) +
        p(message) +
        button("Изменить план") +
        button("Написать Анне", "quiet"),
      "lime",
    ) +
    sub("Последнее занятие") +
    panel(
      between("12 июня · Верх тела", tag("6 из 6")) + bar(100, "var(--accent)"),
    ) +
    panel(item("reader-outline", "Заметки тренера")),
  1,
);
screen(
  "Детали запроса",
  "Запрос Анны",
  profile("Анна Смирнова", "Сегодня в 16:40") +
    bubble(message) +
    panel(lift() + small("Меняется только занятие 15 июня.")) +
    sub("Как поступим?") +
    panel(
      item(
        "options-outline",
        "Изменить упражнения",
        "Подходы, повторения или вес",
      ) +
        item(
          "calendar-outline",
          "Предложить перенос",
          "Согласовать время с Анной",
        ) +
        item("chatbubbles-outline", "Уточнить в чате", "Написать клиентке"),
    ) +
    gap +
    button("Открыть план"),
);
group("Корректировка одной тренировки", true);
const control = (key, v) =>
  between(
    p(key),
    '<div class="row">' +
      icon("remove-circle-outline", "muted") +
      '<b style="min-width:55px;text-align:center">' +
      v +
      "</b>" +
      icon("add-circle-outline", "l") +
      "</div>",
  );
screen(
  "Редактирование",
  "План на сегодня",
  ey("Анна · 15 июня · 18:00", "l") +
    h("Ноги и ягодицы") +
    panel(
      between(sub("Приседания"), tag("Изменено")) +
        small("Исходный план · 3 × 10 · 40 кг") +
        control("Подходы", 2) +
        control("Повторения", 10) +
        control("Вес", "35 кг"),
      "lime",
    ) +
    panel(
      item("", "Ягодичный мост", "4 × 12 · 60 кг") +
        item("", "Выпады", "3 × 10 · 12 кг"),
    ) +
    gap +
    note("Остальные занятия не изменятся", "information-circle-outline") +
    button("Проверить изменения"),
);
screen(
  "Перед сохранением",
  "Проверка",
  profile("Анна Смирнова", "15 июня · 18:00 · Онлайн") +
    change() +
    sub("Комментарий для Анны") +
    panel(
      p(
        "Снизил вес в приседаниях и убрал один подход. Остальное оставил как было.",
      ) + between(small("Вместе с планом"), icon("create-outline", "l")),
    ) +
    gap +
    button("Сохранить и отправить") +
    button("Вернуться к плану", "quiet"),
);
screen(
  "Ответ и завершение",
  "Анна Смирнова",
  center(small("Сегодня · 16:40")) +
    bubble(message) +
    panel(
      between(sub("План обновлён"), icon("checkmark-circle", "l")) +
        p("Ноги и ягодицы · 18:00") +
        item("barbell-outline", "Приседания", "2 × 10 · 35 кг"),
      "lime",
    ) +
    bubble(
      "Снизил вес в приседаниях и убрал один подход. Остальное оставил как было.",
      true,
    ) +
    center(small("16:46 · Доставлено")) +
    gap +
    panel(between(p("Сообщение"), icon("arrow-up-circle", "l"))),
  2,
  "call-outline",
);
const css = read(join(base, "screens.css"), "utf8");
const pad = (n) => String(n).padStart(2, "0");
const boards = groups
  .map(
    ({ title, coach, list }, n) =>
      '<section class="sheet ' +
      (coach ? "coach" : "") +
      '"><nav><div>' +
      ey(
        "ТЕМП &nbsp; / &nbsp; " +
          (coach ? "Тренер" : "Клиентка") +
          " &nbsp; · &nbsp; " +
          pad(n + 1) +
          " / 10",
        coach ? "l" : "v",
      ) +
      "<h1>" +
      title +
      '</h1></div><div class="logo l">ТЕМП</div></nav><div class="phones">' +
      list
        .map(
          ({ label, html }, i) =>
            "<div>" +
            html +
            '<div class="cap"><span class="' +
            (coach ? "l" : "v") +
            '">' +
            pad(n * 3 + i + 1) +
            "</span>" +
            label +
            "</div></div>",
        )
        .join("") +
      "</div></section>",
  )
  .join("");
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1380, height: 1080 },
    deviceScaleFactor: 1.5,
  });
  await page.setContent(
    '<!doctype html><html lang="ru"><meta charset="utf-8"><title>ТЕМП · Мой цикл</title><style>@font-face{font-family:Icons;src:url(data:font/ttf;base64,' +
      font +
      ")}" +
      css +
      "</style><body>" +
      boards +
      "</body></html>",
  );
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() =>
    Array.from(document.querySelectorAll(".body"))
      .map((b, i) => [i + 1, b.scrollHeight - b.clientHeight])
      .filter((x) => x[1] > 1),
  );
  if (overflow.length)
    throw Error("Проверьте высоту экранов " + JSON.stringify(overflow));
  await page.pdf({
    path: join(folder, "TEMP-Cycle.pdf"),
    preferCSSPageSize: true,
    printBackground: true,
  });
  for (let i = 0; i < groups.length; i++) {
    const section = page.locator(".sheet").nth(i);
    await section.screenshot({
      path: join(folder, "board-" + pad(i + 1) + ".png"),
    });
    for (let k = 0; k < 3; k++)
      await section
        .locator(".screen")
        .nth(k)
        .screenshot({
          path: join(folder, "screens", pad(i * 3 + k + 1) + ".png"),
        });
  }
  const cover = await browser.newPage({
    viewport: { width: 1380, height: 696 },
    deviceScaleFactor: 1.5,
  });
  const preview = (name) =>
    "data:image/png;base64," +
    read(join(base, "app", name + ".png")).toString("base64");
  await cover.setContent(`<!doctype html><html lang="ru"><meta charset="utf-8"><style>
    *{box-sizing:border-box}
    body{margin:0;display:flex;align-items:center;justify-content:space-between;padding:0 74px;height:696px;color:#fafafc;background:radial-gradient(ellipse at 68% 80%,#37274480,transparent 58%),radial-gradient(ellipse at 100% 0%,#26331b,transparent 52%),#111114;font-family:-apple-system,BlinkMacSystemFont,Arial,sans-serif}
    section{width:505px;align-self:stretch;display:flex;flex-direction:column;justify-content:space-between;padding:65px 0}
    b{font-style:italic;letter-spacing:-1.6px;font-size:36px;font-weight:950;color:#bbfa30}
    h1{font-size:92px;line-height:1;letter-spacing:-5px;margin:0 0 25px}
    p{color:#c3c0ca;font-size:27px;line-height:1.38;margin:0;letter-spacing:-.7px}
    small{display:flex;align-items:center;gap:15px;letter-spacing:2px;color:#dbb5fa;font-size:15px;font-weight:650}
    small:before{content:"";height:2px;width:36px;background:currentColor}
    figure{margin:0;display:grid;justify-items:center;gap:20px}
    img{height:540px;border-radius:32px;outline:6px solid #060607;box-shadow:0 0 0 7px #47434e,0 30px 70px #0005}
    figcaption{font-size:17px;font-weight:500;letter-spacing:.1px;color:#dbc1ef}
    figure:last-child figcaption{color:#c4ef68}
    </style>
    <section><b>ТЕМП</b><div><h1>Мой цикл</h1><p>Личный календарь и связь<br>с тренером в день занятия</p></div><small>МОБИЛЬНОЕ ПРИЛОЖЕНИЕ</small></section>
    <figure><img src="${preview("cycle")}"><figcaption>Клиентка</figcaption></figure>
    <figure><img src="${preview("coach")}"><figcaption>Тренер</figcaption></figure></html>`);
  await cover.screenshot({ path: join(base, "concept.png") });
} finally {
  await browser.close();
}
const titles = groups.flatMap((g) => g.list.map(({ label }) => label));
const gallery =
  `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ТЕМП · Мой цикл</title>
<style>body{margin:0 auto;background:#0e0e12;color:white;font:16px -apple-system,Arial,sans-serif;max-width:1260px;padding:24px}header{position:sticky;z-index:3;top:0;padding:16px 0;display:flex;align-items:center;gap:12px;background:#0e0e12f8;flex-wrap:wrap}strong{font-size:23px;margin-right:auto;letter-spacing:-.7px}b{color:#bbfa30}button{border:0;font:inherit;color:white;border-radius:26px;padding:10px 15px;background:#28282f;cursor:pointer}button.active{background:#bbfa30;color:#111}h2{font-size:24px;margin-top:46px}small{color:#c4c4d2}main{display:grid;grid-template-columns:repeat(3,1fr);gap:35px}figure{margin:0;cursor:zoom-in}img{width:100%;border-radius:11%;border:1px solid #303036}figcaption{text-align:center;margin-top:14px}dialog{border:none;background:none;max-width:96vw;color:white;padding:0;text-align:center}dialog::backdrop{background:#050509ed}dialog img{width:auto;height:80vh;max-width:90vw;object-fit:contain;display:block;margin:auto}dialog div{display:flex;align-items:center;justify-content:center;gap:12px;margin:10px auto}a{color:#bbfa30}@media(max-width:780px){main{grid-template-columns:1fr}header strong{width:100%}header{gap:5px}body{padding:12px}button{font-size:14px}}</style>
<header><strong><b>ТЕМП</b> / Мой цикл</strong><button class="active">Все</button><button>Клиентка</button><button>Тренер</button></header>
<small>30 макетов · Вымышленные данные · Выберите экран для увеличения. Листайте стрелками.</small>` +
  groups
    .map(
      (g, n) =>
        '<section data-role="' +
        (g.coach ? 2 : 1) +
        '"><h2>' +
        pad(n + 1) +
        " &nbsp; " +
        g.title +
        "</h2><main>" +
        g.list
          .map(
            (x, i) =>
              '<figure tabindex="0"><img alt="' +
              x.label +
              '" src="screens/' +
              pad(3 * n + i + 1) +
              '.png"><figcaption>' +
              x.label +
              "</figcaption></figure>",
          )
          .join("") +
        "</main></section>",
    )
    .join("") +
  `
<dialog><img/><div><button aria-label="Назад">←</button><span></span><button aria-label="Вперёд">→</button><button aria-label="Закрыть">×</button></div></dialog>
<script>
const frames=[...document.querySelectorAll("figure")],d=document.querySelector('dialog'),btns=[...document.querySelectorAll("header button")];let at=0
btns.forEach((b,i)=>b.onclick=()=>{btns.forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('section').forEach(s=>s.hidden=!!i&&Number(s.dataset.role)!==i);scrollTo(0,0)})
function show(n){at=(n+frames.length)%frames.length;let src=frames[at].querySelector('img');d.querySelector('img').src=src.src;d.querySelector("span").textContent=src.alt;if(!d.open)d.showModal()}
frames.forEach((f,i)=>{f.onclick=()=>show(i);f.onkeydown=e=>{if(e.key==='Enter')show(i)}})
function step(k){let n=at;do{n=(n+k+frames.length)%frames.length}while(frames[n].closest("section").hidden);show(n)}
d.querySelectorAll("button").forEach((b,i)=>b.onclick=()=>i===2?d.close():step(i?1:-1));d.onkeydown=e=>{if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1)}
</script></html>`;
write(join(folder, "index.html"), gallery);
write(
  join(exportsFolder, "TEMP-Cycle.html"),
  gallery.replace(
    /src="(screens\/\d+\.png)"/g,
    (_, src) =>
      'src="data:image/png;base64,' +
      read(join(folder, src)).toString("base64") +
      '"',
  ),
);
console.log(titles.length + " screens");
