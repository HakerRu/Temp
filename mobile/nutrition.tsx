import { ProductRow, SearchTools, ProductDetail, decimal } from "./food-picker";
import {
  History,
  Totals,
  Meter,
  tags,
  colors,
  between,
  blue,
  num,
  sum,
  type Stat,
} from "./NutritionCharts";
import Constants, { ExecutionEnvironment } from "expo-constants";
import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Pressable,
  TextInput,
  ScrollView,
  Modal,
  Platform,
  KeyboardAvoidingView,
  Keyboard,
  Linking,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { source, readSteps } from "./steps";
import { T, s, Icon, Button, bg, dim, green, purple, Calendar } from "./ui";
import { label, shift } from "./cycle";
const meals = ["Завтрак", "Обед", "Ужин", "Перекус"];
const icons = [
  "sunny-outline",
  "partly-sunny-outline",
  "moon-outline",
  "nutrition-outline",
] as const;

const amount = (v: string) => (v.trim() ? Number(v.replace(",", ".")) : NaN);
export type Food = {
  brand?: string;
  originalName?: string;
  preview?: number[];
  basis?: string;
  id?: string;
  name: string;
  m: number[];
  meal: number;
  grams: number;
  remote?: boolean;
  food?: string;
  qty?: number;
  info?: string;
  serving?: string;
  day?: string;
  uses?: number;
  favorite?: boolean;
};

type Model = {
  items: Food[];
  library: Food[];
  templates: Food[];
  goals: number[];
  water: number;
  steps: number;
  connected: boolean;
  catalog: boolean;
  incomplete: boolean;
  oauth: boolean;
  shared: boolean;
  month: Stat[];
};
const blank = (): Food => ({ name: "", m: [0, 0, 0, 0], meal: 0, grams: 100 });
const categories = [
  "Мои",
  "Недавние",
  "Частые",
  "Избранное",
  "Блюда",
  "FatSecret",
];
export function Nutrition({
  today,
  coach,
  summary,
  open,
}: {
  today: string;
  coach: boolean;
  summary: boolean;
  open: () => void;
}) {
  const [lastSync, setSync] = useState("");
  const [day, date] = useState(today),
    [model, load] = useState<Model>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [panel, show] = useState(""),
    [remote, sync] = useState<Food[]>([]),
    [stats, month] = useState<Stat[]>([]),
    [warn, warning] = useState(""),
    [expanded, expand] = useState(0);

  const [food, pick] = useState<Food>(blank),
    [fields, update] = useState<string[]>([]),
    [term, search] = useState(""),
    [category, choose] = useState(0),
    [found, results] = useState<Food[]>([]),
    [portion, serve] = useState<Food[]>([]),
    [code, verify] = useState(""),
    [pending, authorize] = useState(false);
  const lock = useRef(false);
  const fromSearch = useRef(false);
  const searchVersion = useRef(0);
  async function request(op: string, body: object = {}, d = day) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 16000);
    try {
      const response = await fetch(
        "http://" +
          (Platform.OS === "android" ? "10.0.2.2" : "127.0.0.1") +
          ":4377/mobile",
        {
          method: "POST",
          headers: {
            Authorization:
              "Bearer " +
              (coach
                ? process.env.EXPO_PUBLIC_COACH
                : process.env.EXPO_PUBLIC_ANNA),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ ...body, op, day: d, section: "nutrition" }),
          signal: controller.signal,
        },
      );
      const out = await response.json();
      if (!response.ok) {
        if (response.status === 403) {
          load(undefined);
          sync([]);
          month([]);
          show("");
        }
        throw new Error(out.error);
      }
      return out;
    } finally {
      clearTimeout(timeout);
    }
  }
  async function run(f: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    fail("");
    try {
      await f();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Повторите попытку");
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  async function refresh(d: string, op = "overview", body: object = {}) {
    const next: Model = await request(op, body, d);
    load(next);
    date(d);
    show("");
    sync([]);
    month([]);
    warning("");
    setSync("");
    if (next.connected) {
      try {
        sync(await request("sync", {}, d));
        setSync(
          new Date().toLocaleTimeString("ru-RU", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        );
      } catch {
        warning("Нет данных FatSecret. Показаны записи ТЕМПа.");
      }
    }
  }
  useEffect(() => {
    run(() => refresh(today));
  }, []);
  useEffect(() => {
    if (!coach) return;
    let active = true;
    const tick = setInterval(() => {
      if (!lock.current)
        request("overview")
          .then((next) => {
            if (!active || lock.current) return;
            load(next);
            fail("");
            if (!next.connected) {
              sync([]);
              month([]);
            }
          })
          .catch((e) => {
            if (!active) return;
            fail(e.message);
            sync([]);
            month([]);
            load(undefined);
            show("");
          });
    }, 8000);
    return () => {
      active = false;
      clearInterval(tick);
    };
  }, [coach, day]);
  const save = (op: string, body: object = {}) =>
    run(async () => {
      if (op === "unlink") {
        verify("");
        authorize(false);
      }
      if (["save", "portion", "write"].includes(op)) expand(food.meal);
      if (["write", "copyRemote", "erase", "star"].includes(op)) {
        await request(op, body);
        await refresh(day);
      } else if (
        ["water", "steps", "goals", "share", "favorite", "template"].includes(
          op,
        )
      ) {
        load(await request(op, body));
        show("");
      } else await refresh(day, op, body);
    });
  function change(i: number, v: string) {
    update((a) => a.map((x, j) => (j === i ? v : x)));
  }
  function input(i: number, title: string, text = false) {
    return (
      <View key={i} style={{ gap: 5, flexGrow: 1 }}>
        <T size={13} color={dim}>
          {title}
        </T>
        <TextInput
          accessibilityLabel={title}
          style={s.input}
          value={fields[i] ?? ""}
          onChangeText={(v) => change(i, v)}
          keyboardType={text ? "default" : "decimal-pad"}
          selectTextOnFocus={!text}
          maxLength={text ? 100 : 8}
        />
      </View>
    );
  }
  const message = error ? <T color="#FF9999">{error}</T> : null;
  if (!model)
    return (
      <View style={s.card}>
        <T bold size={21}>
          Питание
        </T>
        {busy ? (
          <ActivityIndicator color={green} />
        ) : (
          <>
            {message}
            <Button
              title="Обновить"
              on={() => run(() => refresh(day))}
              tone="quiet"
            />
          </>
        )}
      </View>
    );
  const a = model,
    g = a.goals,
    list = [...a.items, ...remote],
    m = sum(list);
  function edit(x: Food, mode = "Запись") {
    fromSearch.current = panel === "Добавить еду";
    pick(x);
    serve([]);
    update([
      x.name,
      String(x.qty ?? x.grams),
      ...x.m.map((v) => String(+v.toFixed(2))),
    ]);
    show(mode);
  }
  function add(i: number) {
    pick({ ...blank(), meal: i });
    search("");
    results([]);
    choose(a.catalog || a.connected ? 5 : 0);
    fail("");
    show("Добавить еду");
  }
  function changeTerm(text: string) {
    searchVersion.current++;
    search(text);
    if (category === 5) results([]);
    fail("");
  }
  function submit(text = term) {
    if (category !== 5 || lock.current) return;
    const version = ++searchVersion.current;
    Keyboard.dismiss();
    run(async () => {
      if (!text.trim()) throw Error("Введите название");
      const data = await request("search", { term: text.trim() });
      if (searchVersion.current !== version) return;
      results(data);
      if (!data.length) fail("Ничего не найдено. Попробуйте другое название.");
    });
  }
  function tab(i: number) {
    if (lock.current) return;
    fail("");
    choose(i);
    results([]);
    search("");
    if (a.connected && i >= 1 && i <= 3)
      run(async () =>
        results(await request(["", "recent", "frequent", "favorites"][i])),
      );
  }
  const options = (
    category === 4
      ? a.templates
      : category === 5
        ? []
        : a.library.filter((x) => category !== 3 || x.favorite)
  )
    .filter((x) => x.name.toLowerCase().includes(term.trim().toLowerCase()))
    .sort((x, y) =>
      category === 2
        ? (y.uses ?? 0) - (x.uses ?? 0)
        : String(y.day).localeCompare(String(x.day)),
    );
  const values = fields.map(amount);
  const canGoBack =
    fromSearch.current && (panel === "Запись" || panel === "Моё блюдо");
  const isProduct = !!(food.food || food.remote);
  const water = !summary ? (
    <View style={[s.card, s.row, { paddingVertical: 12 }]}>
      <Ionicons name="water-outline" size={23} color={blue} />
      <Pressable
        disabled={coach}
        onPress={() => {
          update(["250"]);
          show("Вода");
        }}
        style={{ flex: 1, gap: 6 }}
      >
        <T bold>
          Вода · {a.water / 1000} / {g[4] / 1000} л
        </T>
        <Meter value={a.water / g[4]} color={blue} />
      </Pressable>
      {!coach && (
        <Pressable
          onPress={() => save("water", { amount: 250 })}
          style={{ padding: 11, backgroundColor: "#233746", borderRadius: 18 }}
        >
          <T color={blue} bold>
            + 250 мл
          </T>
        </Pressable>
      )}
    </View>
  ) : (
    <View style={[s.card, { flex: 1, padding: 14 }]}>
      <View style={s.row}>
        <Ionicons name="water-outline" color={blue} size={21} />
        <T bold>Вода</T>
      </View>
      <Pressable
        onPress={() => {
          update(["250"]);
          show("Вода");
        }}
        disabled={coach}
        style={{ gap: 10 }}
      >
        <T size={16} bold>
          {a.water / 1000} / {g[4] / 1000} л
        </T>
        <Meter value={a.water / g[4]} color={blue} />
      </Pressable>
      {!coach && (
        <View style={between}>
          <Pressable
            accessibilityLabel="Изменить воду"
            onPress={() => {
              update(["250"]);
              show("Вода");
            }}
          >
            <T size={20} color={blue}>
              ±
            </T>
          </Pressable>
          <Pressable
            style={{ padding: 9, backgroundColor: "#233746", borderRadius: 15 }}
            onPress={() => save("water", { amount: 250 })}
          >
            <T color={blue} bold size={14}>
              + 250 мл
            </T>
          </Pressable>
        </View>
      )}
    </View>
  );
  const link = () => {
    fail("");
    show("FatSecret");
  };
  const goals = () => {
    update(g.map(String));
    show("Цели на день");
  };
  const confirm = (name: string) => show(name);
  return (
    <>
      {!summary && (
        <View style={between}>
          <T bold size={25}>
            Питание
          </T>
          {coach ? (
            <T color={dim}>Анна Смирнова</T>
          ) : (
            <Pressable
              style={[
                s.row,
                {
                  backgroundColor: "#202025",
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  gap: 6,
                  borderRadius: 22,
                },
              ]}
              onPress={link}
            >
              <Ionicons
                name={a.connected ? "sync" : "link"}
                size={18}
                color={a.connected ? green : dim}
              />
              <T size={13} color={a.connected ? green : dim}>
                {a.connected ? "FatSecret" : "Подключить FatSecret"}
              </T>
            </Pressable>
          )}
        </View>
      )}
      {!summary && (
        <View style={between}>
          <Icon
            title="Предыдущий день"
            name="chevron-back"
            on={() => run(() => refresh(shift(day, -1)))}
          />
          <Pressable onPress={() => show("Дата")}>
            <T bold size={17}>
              {day === today ? "Сегодня · " : ""}
              {day.slice(0, 4) === today.slice(0, 4)
                ? label(day).split(day.slice(0, 4))[0].trim()
                : label(day)}
            </T>
          </Pressable>
          <Icon
            name="chevron-forward"
            title="Следующий день"
            color={day === today ? "#46464A" : "white"}
            on={() => day < today && run(() => refresh(shift(day, 1)))}
          />
        </View>
      )}
      {!panel && message}
      {busy && <ActivityIndicator color={green} />}
      <View style={[s.card, !summary && { paddingVertical: 12 }]}>
        {summary && (
          <View style={between}>
            <Pressable onPress={open}>
              <T bold size={19}>
                Питание ›
              </T>
            </Pressable>
            {coach ? (
              <T color={dim} size={14}>
                Анна Смирнова
              </T>
            ) : (
              <Pressable
                onPress={link}
                style={[s.row, { gap: 5, paddingVertical: 6 }]}
              >
                <Ionicons
                  name={a.connected ? "sync" : "link"}
                  size={16}
                  color={a.connected ? green : dim}
                />
                <T size={13} color={a.connected ? green : dim}>
                  {a.connected
                    ? "FatSecret"
                    : summary
                      ? "Подключить"
                      : "Подключить FatSecret"}
                </T>
              </Pressable>
            )}
          </View>
        )}
        <Pressable style={{ gap: 10 }} onPress={summary ? open : goals}>
          <Totals m={m} g={g} />
        </Pressable>
        {a.incomplete && (
          <T color={colors[2]} size={13}>
            Часть продуктов FatSecret недоступна. Итоги неполные.
          </T>
        )}
        {!!warn && (
          <T color={colors[2]} size={13}>
            {warn}
          </T>
        )}
      </View>
      {a.connected && lastSync !== "" && (
        <Pressable onPress={() => Linking.openURL("https://www.fatsecret.com")}>
          <T color={dim} size={12}>
            Powered by FatSecret · Обновлено в {lastSync}
          </T>
        </Pressable>
      )}
      {summary ? (
        <View style={[s.row, { alignItems: "stretch" }]}>
          {water}
          <Pressable
            style={[s.card, { flex: 1, padding: 14 }]}
            onPress={() => {
              update([String(a.steps)]);
              show("Шаги");
            }}
          >
            <View style={s.row}>
              <Ionicons name="footsteps-outline" color={green} size={21} />
              <T bold>Шаги</T>
            </View>
            <T bold>
              {num(a.steps)} / {num(g[5])}
            </T>
            <Meter value={a.steps / g[5]} color={green} />
            <T size={14} color={dim}>
              Обновить ›
            </T>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={between}>
            <T bold size={21}>
              Дневник
            </T>
            <Pressable
              onPress={() => {
                show("История");
                month([]);
                if (a.connected) run(async () => month(await request("month")));
              }}
            >
              <T color={dim}>История ↗</T>
            </Pressable>
          </View>
          <View style={[s.card, { gap: 0, paddingVertical: 3 }]}>
            {meals.map((name, i) => {
              const part = list.filter((x) => x.meal === i);
              return (
                <View
                  key={name}
                  style={{ borderTopWidth: i ? 1 : 0, borderColor: "#333339" }}
                >
                  <View style={between}>
                    <Pressable
                      style={[s.row, { flex: 1, paddingVertical: 7 }]}
                      onPress={() => expand(expanded === i ? -1 : i)}
                    >
                      <Ionicons name={icons[i]} color={green} size={23} />
                      <View>
                        <T bold size={17}>
                          {name} {expanded === i ? "⌄" : "›"}
                        </T>
                        <T color={dim} size={13}>
                          {num(sum(part)[0])} ккал
                        </T>
                      </View>
                    </Pressable>
                    {!coach && (
                      <Icon
                        name="add-circle"
                        title={"Добавить · " + name}
                        color={green}
                        on={() => add(i)}
                      />
                    )}
                  </View>
                  {expanded === i &&
                    !coach &&
                    part.length > 1 &&
                    part.every((x) => !x.remote && !x.food) && (
                      <Pressable
                        style={{ paddingVertical: 12 }}
                        onPress={() =>
                          edit(
                            {
                              name,
                              meal: i,
                              m: sum(part),
                              grams: part.reduce((v, row) => v + row.grams, 0),
                            },
                            "Моё блюдо",
                          )
                        }
                      >
                        <T color={green}>Сохранить весь приём как блюдо</T>
                      </Pressable>
                    )}
                  {expanded === i &&
                    part.map((x) => (
                      <Pressable
                        key={String(x.remote) + x.id}
                        style={[between, { paddingVertical: 12, gap: 10 }]}
                        onPress={() => edit(x)}
                      >
                        <View style={{ flex: 1 }}>
                          <T>{x.name}</T>
                          <T size={12} color={dim}>
                            {x.remote || x.food
                              ? decimal(x.qty ?? 1) +
                                " порц. · " +
                                (x.info || "FatSecret")
                              : x.grams + " г"}{" "}
                            · Б {decimal(x.m[1])} Ж {decimal(x.m[2])} У{" "}
                            {decimal(x.m[3])}
                          </T>
                        </View>
                        <T>{num(x.m[0])} ккал</T>
                      </Pressable>
                    ))}
                </View>
              );
            })}
          </View>
          {!coach && (
            <Button
              title="＋ Добавить еду"
              on={() => add(Math.max(0, expanded))}
            />
          )}
          {water}
          <Button
            title={coach ? "Назначить цели" : "Изменить цели"}
            tone="quiet"
            on={goals}
          />
          {!coach && (
            <>
              <Button
                title="Скопировать вчерашний рацион"
                tone="quiet"
                on={() => confirm("Копирование")}
              />
              <Button
                title={
                  a.shared
                    ? "Доступ тренера · открыт"
                    : "Доступ тренера · закрыт"
                }
                tone="quiet"
                on={() => show("Доступ тренера")}
              />
            </>
          )}
          {a.connected && (
            <Button
              title="Обновить FatSecret"
              tone="quiet"
              on={() => run(() => refresh(day))}
            />
          )}
        </>
      )}
      <Modal
        visible={!!panel}
        animationType="slide"
        onRequestClose={() => show("")}
        presentationStyle="pageSheet"
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={{ flex: 1 }}
          >
            <View
              style={[
                between,
                {
                  padding: 12,
                  paddingRight:
                    Constants.executionEnvironment ===
                      ExecutionEnvironment.StoreClient && Platform.OS === "ios"
                      ? 44
                      : 12,
                },
              ]}
            >
              {canGoBack && (
                <Icon
                  title="К результатам"
                  name="chevron-back"
                  on={() => {
                    fail("");
                    show("Добавить еду");
                  }}
                />
              )}
              <View style={{ flex: 1, paddingLeft: canGoBack ? 0 : 6, gap: 3 }}>
                <T bold size={22}>
                  {panel === "Запись" && isProduct ? "Порция" : panel}
                </T>
                {panel === "Добавить еду" && (
                  <T size={14} color={dim}>
                    {meals[food.meal]}
                  </T>
                )}
              </View>
              <Icon
                name="close-circle"
                color={dim}
                title="Закрыть"
                on={() => {
                  searchVersion.current++;
                  show("");
                  fail("");
                }}
              />
            </View>
            {busy && <ActivityIndicator color={green} />}
            {message && (
              <View style={{ paddingHorizontal: 18 }}>{message}</View>
            )}
            <ScrollView
              key={panel}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                gap: 14,
                padding: 18,
                paddingTop: panel === "Добавить еду" ? 6 : 18,
                paddingBottom: 50,
              }}
            >
              {panel === "Дата" && (
                <Calendar
                  value={day}
                  today={today}
                  on={(d) => run(() => refresh(d))}
                />
              )}
              {panel === "Цели на день" && (
                <>
                  {tags.map((x, i) => input(i, x))}
                  <Button
                    title="Сохранить цели"
                    on={() => save("goals", { goals: values })}
                  />
                </>
              )}
              {panel === "Доступ тренера" && (
                <>
                  <T>
                    Алексей Орлов сможет видеть рацион, КБЖУ, воду, шаги и
                    историю, включая подключённый дневник FatSecret, и менять
                    цели. Доступ можно отозвать в любой момент.
                  </T>
                  <Button
                    title={a.shared ? "Закрыть доступ" : "Разрешить доступ"}
                    on={() => save("share", { enabled: !a.shared })}
                  />
                </>
              )}
              {panel === "Вода" && (
                <>
                  {input(0, "Количество, мл")}
                  <Button
                    title="Добавить"
                    on={() => save("water", { amount: Math.abs(values[0]) })}
                  />
                  <Button
                    tone="quiet"
                    title="Вычесть"
                    on={() => save("water", { amount: -Math.abs(values[0]) })}
                  />
                </>
              )}
              {panel === "Шаги" && (
                <>
                  {input(0, "Шагов за сегодня")}
                  <Button
                    title="Сохранить"
                    on={() => save("steps", { amount: values[0] })}
                  />
                  {source && (
                    <Button
                      tone="quiet"
                      title={"Получить · " + source}
                      on={() =>
                        run(async () => {
                          try {
                            update([String(await readSteps())]);
                          } catch {
                            throw Error(
                              "Нет доступа к шагам. Можно ввести значение вручную.",
                            );
                          }
                        })
                      }
                    />
                  )}
                  <T color={dim} size={14}>
                    Сохранится итог за день. Повторный ввод заменит предыдущее
                    значение.
                  </T>
                </>
              )}
              {panel === "Копирование" && (
                <>
                  <T>
                    Добавить записи за {label(shift(day, -1))} в {label(day)}?
                  </T>
                  <Button
                    title="Скопировать из ТЕМПа"
                    on={() => save("copy")}
                  />
                  {a.connected && !remote.length && !warn && (
                    <Button
                      title="Скопировать в FatSecret"
                      tone="quiet"
                      on={() => save("copyRemote")}
                    />
                  )}
                </>
              )}
              {panel === "История" && (
                <History
                  rows={[...a.month, ...stats]}
                  day={day}
                  g={g}
                  incomplete={a.incomplete || !!error}
                  onSelect={(d) => run(() => refresh(d))}
                />
              )}
              {panel === "FatSecret" && (
                <>
                  <T>
                    Каталог ·{" "}
                    {a.catalog || a.connected
                      ? "доступ настроен"
                      : "нужны Client ID и Secret"}
                  </T>
                  <T>
                    Дневник ·{" "}
                    {a.connected
                      ? "подключён"
                      : a.oauth
                        ? "можно подключить"
                        : "нужны Consumer Key и Shared Secret"}
                  </T>
                  <T color={dim}>
                    Записи из каталога при подключённом аккаунте меняют дневник
                    FatSecret. Ручные записи остаются в ТЕМПе. Не вводите один
                    приём пищи дважды.
                  </T>
                  {a.shared && (
                    <T color={colors[2]}>
                      Доступ тренера открыт и распространяется на подключённый
                      дневник.
                    </T>
                  )}
                  {a.connected ? (
                    <>
                      <Button
                        title="Синхронизировать"
                        on={() => run(() => refresh(day))}
                      />
                      <Button
                        tone="red"
                        title="Отключить FatSecret"
                        on={() => save("unlink")}
                      />
                    </>
                  ) : a.oauth ? (
                    <>
                      <Button
                        title="Открыть FatSecret"
                        on={() =>
                          run(async () => {
                            const { url } = await request("begin");
                            authorize(true);
                            await Linking.openURL(url);
                          })
                        }
                      />
                      {pending && (
                        <>
                          <TextInput
                            style={s.input}
                            placeholderTextColor={dim}
                            placeholder="Код подтверждения"
                            value={code}
                            onChangeText={verify}
                          />
                          <Button
                            title="Подключить"
                            on={() => save("finish", { code })}
                          />
                        </>
                      )}
                    </>
                  ) : (
                    <T color={dim}>
                      Ключи задаются на сервере в mobile/.env. Дневник ТЕМПа
                      работает и без них.
                    </T>
                  )}
                </>
              )}
              {panel === "Добавить еду" && (
                <>
                  <SearchTools
                    categories={categories}
                    category={category}
                    tab={tab}
                    term={term}
                    change={changeTerm}
                    submit={() => submit()}
                    busy={busy}
                    manual={() => edit({ ...blank(), meal: food.meal })}
                  />
                  {category === 5 &&
                    (a.connected || a.catalog) &&
                    !term &&
                    !busy && (
                      <>
                        <T color={dim} size={14}>
                          Быстрый поиск
                        </T>
                        <View
                          style={{
                            flexDirection: "row",
                            flexWrap: "wrap",
                            gap: 9,
                          }}
                        >
                          {[
                            "Банан",
                            "Яйцо",
                            "Творог",
                            "Гречка",
                            "Куриная грудка",
                            "Яблоко",
                          ].map((name) => (
                            <Pressable
                              accessibilityRole="button"
                              key={name}
                              onPress={() => {
                                changeTerm(name);
                                submit(name);
                              }}
                              style={{
                                backgroundColor: "#202025",
                                paddingHorizontal: 15,
                                paddingVertical: 13,
                                borderRadius: 18,
                              }}
                            >
                              <T size={15}>{name}</T>
                            </Pressable>
                          ))}
                        </View>
                      </>
                    )}
                  {category === 5 && !a.catalog && !a.connected && (
                    <Button
                      title="Настроить FatSecret"
                      tone="quiet"
                      on={link}
                    />
                  )}
                  {category === 4 && (
                    <Button
                      title="Создать блюдо"
                      tone="quiet"
                      on={() =>
                        edit({ ...blank(), meal: food.meal }, "Моё блюдо")
                      }
                    />
                  )}
                  {options.length + found.length === 0 && category !== 5 && (
                    <T color={dim}>Здесь пока нет продуктов</T>
                  )}
                  <View>
                    {options.map((x) => (
                      <ProductRow
                        key={x.id}
                        item={x}
                        open={() =>
                          edit({ ...x, id: undefined, meal: food.meal })
                        }
                        action={
                          <Icon
                            name={
                              category === 4
                                ? "create-outline"
                                : x.favorite
                                  ? "star"
                                  : "star-outline"
                            }
                            title="Настроить"
                            color={green}
                            on={() =>
                              category === 4
                                ? edit(x, "Моё блюдо")
                                : save("favorite", { id: x.id })
                            }
                          />
                        }
                      />
                    ))}
                    {found
                      .filter(
                        (x) =>
                          category === 5 ||
                          x.name.toLowerCase().includes(term.toLowerCase()),
                      )
                      .map((x, i) => (
                        <ProductRow
                          key={x.food}
                          item={x}
                          first={i === 0 && category === 5}
                          open={() =>
                            run(async () => {
                              const arr: Food[] = await request("food", {
                                food: x.food,
                              });
                              if (!arr.length) throw Error("Нет порций");
                              const selected =
                                arr.find(
                                  (p) =>
                                    p.name === x.basis ||
                                    (p.grams &&
                                      decimal(p.grams) + " г" === x.basis),
                                ) ?? arr[0];
                              edit({
                                ...x,
                                remote: a.connected,
                                meal: food.meal,
                                qty: 1,
                                serving: selected.serving,
                                m: selected.m,
                              });
                              serve(arr);
                            })
                          }
                          action={
                            a.connected && (
                              <Icon
                                name={category === 3 ? "star" : "star-outline"}
                                title="Избранное"
                                on={() =>
                                  save("star", {
                                    food: x.food,
                                    remove: category === 3,
                                  })
                                }
                              />
                            )
                          }
                        />
                      ))}
                  </View>
                </>
              )}
              {(panel === "Запись" || panel === "Моё блюдо") && (
                <>
                  <View style={[between, { flexWrap: "wrap" }]}>
                    {meals.map((name, i) => (
                      <Pressable
                        disabled={coach}
                        key={i}
                        style={{ paddingVertical: 12 }}
                        onPress={() => pick({ ...food, meal: i })}
                      >
                        <T color={food.meal === i ? green : dim} bold size={14}>
                          {name}
                        </T>
                      </Pressable>
                    ))}
                  </View>
                  {isProduct && (
                    <ProductDetail
                      food={food}
                      portions={portion}
                      pick={(x) =>
                        pick({ ...food, serving: x.serving, m: x.m })
                      }
                      value={fields[1]}
                      change={(v) => change(1, v)}
                      coach={coach}
                    />
                  )}
                  {coach ? (
                    isProduct ? null : (
                      <>
                        <T bold>{food.name}</T>
                        <T>
                          {food.remote || food.food
                            ? food.qty + " порц."
                            : food.grams + " г"}
                        </T>
                        {food.m.map((v, i) => (
                          <T key={i}>
                            {tags[i]} · {num(v)}
                          </T>
                        ))}
                      </>
                    )
                  ) : (
                    <>
                      {(!isProduct || (food.remote && food.id)) &&
                        input(0, "Название", true)}
                      {isProduct ? (
                        <>
                          {food.remote ? (
                            <Button
                              title="Сохранить в FatSecret"
                              on={() =>
                                save("write", {
                                  ...food,
                                  name:
                                    fields[0] === food.name
                                      ? food.originalName || fields[0]
                                      : fields[0],
                                  qty: values[1],
                                })
                              }
                            />
                          ) : (
                            <>
                              <T color={dim} size={14}>
                                Эта порция сохранится только в ТЕМПе.
                              </T>
                              <Button
                                title="Сохранить в ТЕМП"
                                on={() =>
                                  save("portion", {
                                    food: food.food,
                                    serving: food.serving,
                                    meal: food.meal,
                                    id: food.id,
                                    qty: values[1],
                                  })
                                }
                              />
                              {food.id && (
                                <Button
                                  tone="quiet"
                                  title={
                                    food.favorite
                                      ? "Убрать из избранного"
                                      : "В избранное"
                                  }
                                  on={() => save("favorite", { id: food.id })}
                                />
                              )}
                            </>
                          )}
                        </>
                      ) : (
                        <>
                          {input(1, "Вес порции, г")}
                          {food.name !== "" &&
                            values[1] > 0 &&
                            values[1] !== food.grams && (
                              <Button
                                title="Пересчитать КБЖУ по весу"
                                tone="quiet"
                                on={() =>
                                  update([
                                    ...fields.slice(0, 2),
                                    ...food.m.map((v) =>
                                      String(
                                        +((v * values[1]) / food.grams).toFixed(
                                          2,
                                        ),
                                      ),
                                    ),
                                  ])
                                }
                              />
                            )}
                          <T color={dim}>КБЖУ за всю порцию</T>
                          {tags.slice(0, 4).map((tag, i) => input(i + 2, tag))}
                          <Button
                            title="Сохранить"
                            on={() =>
                              save(panel === "Запись" ? "save" : "template", {
                                id: food.id,
                                meal: food.meal,
                                name: fields[0],
                                grams: values[1],
                                m: values.slice(2),
                              })
                            }
                          />
                          {panel === "Запись" && (
                            <Button
                              title="В блюда без записи в дневник"
                              tone="quiet"
                              on={() =>
                                save("template", {
                                  meal: food.meal,
                                  name: fields[0],
                                  grams: values[1],
                                  m: values.slice(2),
                                })
                              }
                            />
                          )}
                          {food.id && panel === "Запись" && (
                            <Button
                              title={
                                food.favorite
                                  ? "Убрать из избранного"
                                  : "В избранное"
                              }
                              tone="quiet"
                              on={() => save("favorite", { id: food.id })}
                            />
                          )}
                        </>
                      )}
                      {food.id && (
                        <Button
                          tone="red"
                          title="Удалить"
                          on={() => confirm("Удалить запись?")}
                        />
                      )}
                    </>
                  )}
                </>
              )}
              {panel === "Удалить запись?" && (
                <>
                  <T>
                    {food.name} · {food.remote ? "FatSecret" : "ТЕМП"}
                  </T>
                  <Button
                    title="Подтвердить удаление"
                    tone="red"
                    on={() =>
                      save(food.remote ? "erase" : "remove", { id: food.id })
                    }
                  />
                </>
              )}
              {(a.connected || category === 5) && (
                <Pressable
                  onPress={() => Linking.openURL("https://www.fatsecret.com/")}
                >
                  <T size={13} color={dim}>
                    Powered by FatSecret
                  </T>
                </Pressable>
              )}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
