import { mobileEndpoint } from "./endpoint";
import React, { useEffect, useState, useRef } from "react";
import { registerRootComponent } from "expo";
import {
  View,
  Pressable,
  TextInput,
  ScrollView,
  StatusBar,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  Button,
  Calendar,
  T,
  Icon,
  Ring,
  s,
  green,
  purple,
  dim,
  bg,
} from "./ui";
import {
  Period,
  days,
  label,
  forecast,
  Tracking,
  shortDate,
  shift,
} from "./cycle";
import { CycleSetup } from "./cycle-setup";
import { useReminder } from "./reminder";
type Item = { name: string; kg: number; sets: number; max: number };
type Data = {
  tracking?: Tracking;
  periods?: Period[];
  workout?: { due: string; id: string; title: string; exercises: Item[] };
  request?: { resolved: boolean; body: string };
  previous?: { due: string; total: number; done: number };
  messages: { body: string; mine: boolean }[];
};
const titles = {
  cycle: "Мой цикл",
  setup: "Настройка цикла",
  coach: "Карточка клиента",
  settings: "Настройки",
  history: "История цикла",
  edit: "Даты менструации",
  request: "Запрос тренеру",
  plan: "План тренировки",
  chat: "Сообщения",
  wipe: "Удалить историю?",
  delete: "Удалить запись?",
  schedule: "Расписание",
  profile: "Профиль",
};
type Page = keyof typeof titles;
function Screen({
  coach,
  token,
  expired,
}: {
  coach: boolean;
  token: string;
  expired: () => void;
}) {
  const home = coach ? "coach" : "cycle";
  const [page, set] = useState<Page>(home),
    [data, load] = useState<Data>(),
    [err, error] = useState(""),
    [busy, wait] = useState(false);
  const [draft, change] = useState<Period>({ start: "", finish: null }),
    [field, select] = useState<"start" | "finish">("start");
  const [text, write] = useState(""),
    [items, edit] = useState<{ kg: string; sets: string; reps: string }[]>([]);
  const pending = useRef(false),
    revision = useRef(0);
  function go(p: Page) {
    set(p);
    error("");
    write(p === "request" ? "Хочу сегодня полегче" : "");
  }
  async function call(op = "read", body = {}, to: Page = home) {
    if (pending.current && op === "read") return;
    if (pending.current) {
      error("Обновляем данные. Повторите через секунду.");
      return;
    }
    pending.current = true;
    if (op !== "read") wait(true);
    const timer = new AbortController(),
      timeout = setTimeout(() => timer.abort(), 8000);
    try {
      const response = await fetch(mobileEndpoint, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          op,
          revision: revision.current,
          workout: data?.workout?.id,
          ...body,
        }),
        signal: timer.signal,
      });
      const out = await response.json();
      if (response.status === 401) {
        expired();
        return;
      }
      if (!response.ok) {
        error(out.error);
        return;
      }
      if (op === "setup" || op === "preferences" || op === "toggle")
        ask.current = !!out.tracking?.enabled && out.tracking.remind;
      load(out);
      if (op !== "read") error("");
      else error((e) => (e.startsWith("Нет связи") ? "" : e));
      if (op !== "read") go(to);
    } catch {
      error("Нет связи с сервером. Проверьте соединение и повторите.");
    } finally {
      clearTimeout(timeout);
      wait(false);
      pending.current = false;
    }
  }
  useEffect(() => {
    call();
    const tick = setInterval(() => call(), 5000);
    return () => clearInterval(tick);
  }, [page]);
  const ask = useRef(false);
  const next = data?.tracking?.enabled
    ? forecast(data.periods ?? [], data.tracking.today, data.tracking.cycleDays)
    : null;
  const notice = useReminder(
    coach,
    data?.tracking?.revision,
    !!data?.tracking?.enabled && data.tracking.remind,
    next,
    ask,
    () => go("cycle"),
  );
  if (!data)
    return (
      <View style={[s.center, { marginTop: 100 }]}>
        {err ? (
          <>
            <T>{err}</T>
            <Button title="Повторить" on={() => call()} />
          </>
        ) : (
          <ActivityIndicator color={green} />
        )}
      </View>
    );
  const { tracking, workout: w, request: r, periods: list = [] } = data;
  const today = tracking?.today ?? "",
    last = list[0],
    active = last && last.finish === null,
    soon = !!next && next === shift(today, 1);
  function configure() {
    revision.current = tracking!.revision;
    go("setup");
  }
  function toggle() {
    if (!tracking!.enabled && !tracking!.hasPeriods) return configure();
    revision.current = tracking!.revision;
    call("toggle");
  }
  function suggest(strength: boolean) {
    go("chat");
    write(
      strength
        ? "Хочу силовую тренировку. Давай подберём упражнения?"
        : "Давай снизим нагрузку на ближайшей тренировке?",
    );
  }
  function dates(p: Period, key: "start" | "finish" = "start") {
    revision.current = tracking!.revision;
    change(p);
    select(key);
    go("edit");
  }
  function plan() {
    edit(
      w!.exercises.map((x) => ({
        kg: String(x.kg),
        sets: String(x.sets),
        reps: String(x.max),
      })),
    );
    go("plan");
  }
  const session = w ? (
    <Pressable
      accessibilityRole="button"
      onPress={plan}
      style={[s.card, s.row]}
    >
      <Ionicons name="barbell-outline" size={32} color="white" />
      <View style={{ flex: 1, gap: 3 }}>
        <T color={dim} size={14}>
          Сегодня в 18:00 · Онлайн
        </T>
        <T bold size={20}>
          {w.title}
        </T>
      </View>
      <Ionicons name="chevron-forward" size={20} color={dim} />
    </Pressable>
  ) : (
    <T>Сегодня день отдыха</T>
  );
  const request =
    w &&
    (r ? (
      <View style={s.card}>
        <View style={s.row}>
          <Ionicons
            name={
              r.resolved
                ? "checkmark-circle-outline"
                : "chatbox-ellipses-outline"
            }
            color={r.resolved ? green : "#FFBD67"}
            size={24}
          />
          <T size={19} bold>
            {r.resolved
              ? "План обновлён"
              : coach
                ? "Запрос от Анны"
                : "Запрос отправлен"}
          </T>
        </View>
        <T color={dim}>{r.body}</T>
        {coach && !r.resolved && <Button title="Изменить план" on={plan} />}
        {r.resolved && <Button title="Посмотреть план" on={plan} />}
      </View>
    ) : (
      !coach && (
        <Button title="Попросить снизить нагрузку" on={() => go("request")} />
      )
    ));
  const profile = (
    <View style={[s.row, { paddingVertical: 12 }]}>
      <View
        style={{
          backgroundColor: "#342840",
          borderRadius: 36,
          width: 64,
          height: 64,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <T color={purple} size={23} bold>
          АС
        </T>
      </View>
      <View>
        <T bold size={23}>
          Анна Смирнова
        </T>
        <T color={dim}>Гибрид</T>
      </View>
    </View>
  );
  const previous: Page =
    page === "edit" && draft.id && !active
      ? "history"
      : page === "delete"
        ? "edit"
        : page === "wipe"
          ? "settings"
          : page === home
            ? "profile"
            : home;
  const mutable = coach && r && !r.resolved;
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View
        style={[
          s.row,
          {
            justifyContent: "space-between",
            paddingHorizontal: 10,
            paddingVertical: 5,
          },
        ]}
      >
        <Icon title="Назад" name="chevron-back" on={() => go(previous)} />
        <T bold size={21}>
          {titles[page]}
        </T>
        <Icon
          name={page === "cycle" ? "settings-outline" : "chatbubble-outline"}
          title={page === "cycle" ? "Настройки" : "Чат"}
          on={() => go(page === "cycle" ? "settings" : "chat")}
        />
      </View>
      {err && (
        <View style={{ padding: 12 }}>
          <T color="#FF9999">{err}</T>
        </View>
      )}
      <ScrollView
        key={page}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 6,
          paddingBottom: 24,
          gap: 14,
        }}
        pointerEvents={busy ? "none" : "auto"}
      >
        {page === "setup" && tracking && (
          <CycleSetup
            tracking={tracking}
            previous={last}
            notice={notice}
            save={(body) =>
              call("start" in body ? "setup" : "preferences", body)
            }
          />
        )}
        {page === "cycle" && tracking && (
          <>
            {!tracking.enabled ? (
              <>
                <Ring day={0} active={false} />
                <Button
                  title={
                    tracking.hasPeriods
                      ? "Возобновить отслеживание"
                      : "Настроить цикл"
                  }
                  on={toggle}
                />
              </>
            ) : !last ? (
              <Button title="Настроить цикл" on={configure} />
            ) : (
              <>
                <Ring
                  day={days(today, last.start) + 1}
                  active={!!active}
                  today={shortDate(today)}
                  duration={next ? days(next, last.start) : undefined}
                />
                <View style={s.center}>
                  <T color={soon ? green : dim} size={16}>
                    {soon
                      ? "Завтра могут начаться месячные"
                      : next
                        ? "Следующие месячные ≈ " + shortDate(next)
                        : "Последнее начало · " + shortDate(last.start)}
                  </T>
                  {!tracking.cycleDays && (
                    <Pressable onPress={configure} style={{ padding: 8 }}>
                      <T color={green}>Указать длину цикла</T>
                    </Pressable>
                  )}
                </View>
                <Button
                  tone="quiet"
                  title={active ? "Месячные закончились" : "Начались месячные"}
                  on={() =>
                    active
                      ? dates({ ...last, finish: today }, "finish")
                      : dates({ start: today, finish: null })
                  }
                />
                {session}
                {w ? (
                  request
                ) : (
                  <Button
                    title="Попросить снизить нагрузку"
                    on={() => suggest(false)}
                  />
                )}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => suggest(true)}
                  style={[s.row, { minHeight: 46, justifyContent: "center" }]}
                >
                  <Ionicons name="barbell-outline" size={21} color={dim} />
                  <T>Предложить силовую</T>
                </Pressable>
                <Pressable
                  style={[
                    s.row,
                    {
                      borderTopWidth: 1,
                      borderColor: "#29292F",
                      paddingVertical: 16,
                      justifyContent: "space-between",
                    },
                  ]}
                  onPress={() => go("history")}
                >
                  <T bold>История цикла</T>
                  <Ionicons name="chevron-forward" size={19} color={dim} />
                </Pressable>
              </>
            )}
            <View style={[s.row, { justifyContent: "center" }]}>
              <Ionicons name="lock-closed-outline" color={dim} size={15} />
              <T color={dim} size={13}>
                Даты видны только вам
              </T>
            </View>
            {!!notice &&
              tracking.enabled &&
              tracking.remind &&
              Platform.OS !== "web" && (
                <Pressable onPress={configure}>
                  <T color={dim} size={14}>
                    {notice}
                  </T>
                </Pressable>
              )}
          </>
        )}
        {page === "coach" && (
          <>
            {profile}
            {session}
            {request}
            <Button title="Написать Анне" tone="quiet" on={() => go("chat")} />
            <View style={s.card}>
              <T bold size={19}>
                Прошлая тренировка
              </T>
              {data.previous ? (
                <>
                  <T color={dim}>
                    {label(data.previous.due)} · Выполнено {data.previous.done}{" "}
                    из {data.previous.total}
                  </T>
                  <View style={{ backgroundColor: "#404046", borderRadius: 5 }}>
                    <View
                      style={{
                        height: 6,
                        borderRadius: 5,
                        backgroundColor: green,
                        width: `${(100 * data.previous.done) / data.previous.total}%`,
                      }}
                    />
                  </View>
                </>
              ) : (
                <T color={dim}>Пока нет завершённых занятий</T>
              )}
            </View>
          </>
        )}
        {page === "schedule" && (
          <>
            {session}
            {request}
          </>
        )}
        {page === "profile" && (
          <>
            {!coach ? (
              profile
            ) : (
              <T bold size={24}>
                Алексей Орлов
              </T>
            )}
            <Button title={titles[home]} on={() => go(home)} />
            <Button title="Сообщения" tone="quiet" on={() => go("chat")} />
          </>
        )}
        {page === "settings" && (
          <>
            {tracking?.enabled && (
              <Pressable style={[s.card, s.row]} onPress={configure}>
                <View style={{ flex: 1, gap: 6 }}>
                  <T bold>Длина цикла и напоминания</T>
                  <T color={dim}>
                    {tracking.cycleDays
                      ? tracking.cycleDays + " дн."
                      : "Указать длину"}{" "}
                    · {tracking.remind ? "Накануне в 09:00" : "Без напоминаний"}
                  </T>
                  {!!notice && tracking.remind && (
                    <T color={dim} size={14}>
                      {notice}
                    </T>
                  )}
                </View>
                <Ionicons name="chevron-forward" size={19} color={dim} />
              </Pressable>
            )}
            <Button
              tone="quiet"
              title={
                tracking?.enabled
                  ? "Отключить отслеживание"
                  : "Включить отслеживание"
              }
              on={toggle}
            />
            <Button
              tone="red"
              title="Удалить всю историю"
              on={() => {
                revision.current = tracking!.revision;
                go("wipe");
              }}
            />
          </>
        )}
        {page === "history" && (
          <>
            <Button
              title="Добавить запись"
              tone="purple"
              on={() => dates({ start: today, finish: today })}
            />
            {list.map((p, i) => (
              <Pressable key={p.id} style={s.card} onPress={() => dates(p)}>
                <T bold>
                  {label(p.start)} — {p.finish ? label(p.finish) : "сейчас"}
                </T>
                <T color={purple}>
                  {days(p.finish ?? today, p.start) + 1} дн.{" "}
                  {i > 0
                    ? " · Цикл " + days(list[i - 1].start, p.start) + " дн."
                    : ""}
                </T>
              </Pressable>
            ))}
          </>
        )}
        {page === "edit" && (
          <>
            {(["start", "finish"] as const).map((k) => (
              <Button
                key={k}
                tone={field === k ? "purple" : "quiet"}
                title={
                  (k === "start" ? "Начало" : "Последний день") +
                  " · " +
                  (draft[k] ? label(draft[k]!) : "ещё идут")
                }
                on={() => select(k)}
              />
            ))}
            <Calendar
              key={field}
              today={today}
              value={draft[field] ?? today}
              on={(d) => change({ ...draft, [field]: d })}
            />
            {field === "finish" && (
              <Button
                title="Ещё идут"
                tone="quiet"
                on={() => change({ ...draft, finish: null })}
              />
            )}
            <Button title="Сохранить" on={() => call("save", draft)} />
            {draft.id && (
              <Button
                tone="red"
                title="Удалить запись"
                on={() => go("delete")}
              />
            )}
          </>
        )}
        {(page === "wipe" || page === "delete") && (
          <>
            <T>Восстановить данные после удаления нельзя.</T>
            <Button
              tone="red"
              title="Подтвердить удаление"
              on={() => call(page, { id: draft.id })}
            />
            <Button tone="quiet" title="Отмена" on={() => go(previous)} />
          </>
        )}
        {page === "plan" && w && (
          <>
            <T bold size={24}>
              {w.title}
            </T>
            {w.exercises.map((x, i) => (
              <View key={i} style={s.card}>
                <T bold size={18}>
                  {x.name}
                </T>
                {mutable ? (
                  <View style={s.row}>
                    {(["sets", "reps", "kg"] as const).map((k, j) => (
                      <View key={k} style={{ flex: 1, gap: 6 }}>
                        <T size={13} color={dim}>
                          {["Подходы", "Повторы", "Вес, кг"][j]}
                        </T>
                        <TextInput
                          style={s.input}
                          keyboardType="decimal-pad"
                          value={items[i]?.[k]}
                          onChangeText={(v) =>
                            edit(
                              items.map((a, b) =>
                                i === b ? { ...a, [k]: v } : a,
                              ),
                            )
                          }
                        />
                      </View>
                    ))}
                  </View>
                ) : (
                  <T color={green}>
                    {x.sets} × {x.max} · {x.kg} кг
                  </T>
                )}
              </View>
            ))}
            {mutable && (
              <Button
                title="Сохранить и отправить"
                on={() =>
                  call("plan", {
                    items: items.map((x) => ({
                      sets: +x.sets,
                      reps: +x.reps,
                      kg: x.kg.trim() ? Number(x.kg.replace(",", ".")) : null,
                    })),
                  })
                }
              />
            )}
          </>
        )}
        {(page === "request" || page === "chat") && (
          <>
            <T bold size={20}>
              {coach ? "Анна Смирнова" : "Алексей Орлов · тренер"}
            </T>
            {page === "request" ? (
              <>
                <T>{w?.title} · 18:00</T>
                <T color={dim}>
                  Тренер увидит только текст запроса и выбранное занятие.
                </T>
              </>
            ) : (
              data.messages.map((m, i) => (
                <View
                  key={i}
                  style={[
                    s.card,
                    {
                      alignSelf: m.mine ? "flex-end" : "flex-start",
                      backgroundColor: m.mine ? "#314024" : "#242429",
                    },
                  ]}
                >
                  <T>{m.body}</T>
                </View>
              ))
            )}
            <TextInput
              multiline
              placeholder="Сообщение"
              placeholderTextColor={dim}
              style={[s.input, { minHeight: 90 }]}
              value={text}
              onChangeText={write}
              maxLength={500}
            />
            <Button
              title={page === "request" ? "Отправить запрос" : "Отправить"}
              on={() =>
                call(
                  page === "request" ? "request" : "message",
                  { body: text },
                  page === "request" ? home : "chat",
                )
              }
            />
          </>
        )}
      </ScrollView>
      <View
        style={[
          s.row,
          {
            justifyContent: "space-around",
            backgroundColor: "#141417",
            paddingVertical: 9,
          },
        ]}
      >
        {(["schedule", home, "chat", "profile"] as const).map((p, i) => {
          const c = p === page ? green : dim;
          return (
            <Pressable
              key={p}
              onPress={() => go(p)}
              style={{ alignItems: "center", gap: 4, flex: 1 }}
            >
              <Ionicons
                name={
                  i === 0
                    ? "calendar-outline"
                    : i === 1
                      ? coach
                        ? "people-outline"
                        : "moon-outline"
                      : i === 2
                        ? "chatbubbles-outline"
                        : "person-outline"
                }
                size={23}
                color={c}
              />
              <T size={11} color={c}>
                {i === 1 ? (coach ? "Клиент" : "Мой цикл") : titles[p]}
              </T>
            </Pressable>
          );
        })}
      </View>
    </KeyboardAvoidingView>
  );
}
function Demo({ coach }: { coach: boolean }) {
  const [token, grant] = useState("");
  const [code, typeCode] = useState("");
  const [message, setMessage] = useState("");
  const [busy, wait] = useState(true);
  const [needsCode, requireCode] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    const control = new AbortController();
    const timeout = setTimeout(() => control.abort(), 8000);
    async function connect() {
      wait(true);
      try {
        const response = await fetch(mobileEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            op: "demo",
            role: coach ? "coach" : "anna",
            code,
          }),
          signal: control.signal,
        });
        const result = await response.json();
        if (!active) return;
        if (response.ok && result.token) {
          grant(result.token);
          typeCode("");
          setMessage("");
        } else {
          requireCode(response.status === 401 || response.status === 429);
          setMessage(result.error || "Проверьте версию сервера");
        }
      } catch {
        if (active) setMessage("Нет связи с сервером");
      } finally {
        clearTimeout(timeout);
        if (active) wait(false);
      }
    }
    connect();
    return () => {
      active = false;
      clearTimeout(timeout);
      control.abort();
    };
  }, [attempt, coach]);
  if (token)
    return (
      <Screen
        coach={coach}
        token={token}
        expired={() => {
          grant("");
          retry((n) => n + 1);
        }}
      />
    );
  return (
    <View style={{ padding: 24, gap: 16, marginTop: 48 }}>
      {busy ? (
        <ActivityIndicator color={green} />
      ) : (
        <>
          <T size={24} bold>
            {coach ? "Тренер" : "Клиентка"}
          </T>
          <T color={dim}>{message}</T>
          {needsCode && (
            <TextInput
              accessibilityLabel="Код доступа"
              secureTextEntry
              keyboardType="number-pad"
              value={code}
              onChangeText={typeCode}
              maxLength={8}
              style={s.input}
            />
          )}
          <Button
            title={needsCode ? "Войти" : "Повторить"}
            on={() => retry((n) => n + 1)}
          />
        </>
      )}
    </View>
  );
}
function App() {
  const [coach, role] = useState(false);
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ backgroundColor: bg, flex: 1 }}>
        <StatusBar barStyle="light-content" />
        <View
          style={{ flex: 1, width: "100%", maxWidth: 500, alignSelf: "center" }}
        >
          <View
            style={[
              s.row,
              { justifyContent: "space-between", paddingHorizontal: 20 },
            ]}
          >
            <T size={15} bold color={green}>
              ТЕМП
            </T>
            <Pressable
              onPress={() => role(!coach)}
              style={{ paddingVertical: 10 }}
            >
              <T size={13} color={dim}>
                Демо · {coach ? "Стать клиенткой" : "Стать тренером"} ⇄
              </T>
            </Pressable>
          </View>
          <Demo key={String(coach)} coach={coach} />
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
registerRootComponent(App);
