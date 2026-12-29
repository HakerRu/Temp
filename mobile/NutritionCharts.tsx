import React, { useState } from "react";
import { View, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { s, T, green, dim, purple } from "./ui";
import { label } from "./cycle";
export type Stat = { day: string; m: number[] };
export const num = (n: number) => Math.round(n).toLocaleString("ru-RU");
export const blue = "#8BD6FF",
  colors = [green, purple, "#FFC189", "#99E7F5"],
  tags = ["Ккал", "Белки", "Жиры", "Углеводы", "Вода, мл", "Шаги"];
export const sum = (list: { m: number[] }[]) =>
  colors.map((_, i) => list.reduce((v, x) => v + x.m[i], 0));

export function Meter({ value, color }: { value: number; color: string }) {
  return (
    <View style={{ height: 7, backgroundColor: "#404049", borderRadius: 8 }}>
      <View
        style={{
          width: `${Math.min(100, 100 * value)}%`,
          backgroundColor: color,
          height: 7,
          borderRadius: 8,
        }}
      />
    </View>
  );
}
// Two clipped semicircles keep the gauge independent of native SVG modules.
function Arc({ fraction }: { fraction: number }) {
  const [size, measure] = useState(0);
  const radius = size / 2;
  const border = Math.round(size * 0.075);
  const base = {
    width: size,
    height: size,
    borderRadius: radius,
    borderWidth: border,
    position: "absolute" as const,
  };
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", width: "100%", height: "100%" }}
      onLayout={(e) => measure(e.nativeEvent.layout.width)}
    >
      {size > 0 && (
        <>
          <View style={[base, { borderColor: "#393940" }]} />
          {[0, 1].map((i) => {
            const percent = Math.max(0, Math.min(0.5, fraction - 0.5 * i));
            if (!percent) return null;
            return (
              <View
                key={i}
                style={{
                  position: "absolute",
                  left: i ? 0 : radius,
                  height: size,
                  width: radius,
                  overflow: "hidden",
                }}
              >
                <View
                  style={[
                    base,
                    {
                      left: i ? 0 : -radius,
                      borderColor: "transparent",
                      borderTopColor: green,
                      borderLeftColor: green,
                      transform: [
                        { rotate: i * 180 - 45 + 360 * percent + "deg" },
                      ],
                    },
                  ]}
                />
              </View>
            );
          })}
          {fraction > 0 &&
            [0, fraction].map((angle) => (
              <View
                key={angle}
                style={{
                  position: "absolute",
                  height: border,
                  width: border,
                  borderRadius: border,
                  backgroundColor: green,
                  left:
                    (radius - border / 2) * (1 + Math.sin(2 * Math.PI * angle)),
                  top:
                    (radius - border / 2) * (1 - Math.cos(2 * Math.PI * angle)),
                }}
              />
            ))}
        </>
      )}
    </View>
  );
}
export function Totals({ m, g }: { m: number[]; g: number[] }) {
  const left = g[0] - m[0];
  return (
    <>
      <View style={s.row}>
        <View
          style={{
            width: "41%",
            aspectRatio: 1,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Arc fraction={Math.min(1, m[0] / g[0])} />
          <Ionicons name="flame-outline" color={green} size={22} />
          <T bold size={25}>
            {num(m[0])}
          </T>
          <T color={dim} size={11}>
            из {num(g[0])} ккал
          </T>
        </View>
        <View style={{ flex: 1, gap: 12 }}>
          {[1, 2, 3].map((i) => (
            <View key={i} style={{ gap: 6 }}>
              <View style={between}>
                <T bold size={13}>
                  {tags[i]}
                </T>
                <T color={dim} size={12}>
                  {num(m[i])} / {g[i]} г
                </T>
              </View>
              <Meter color={colors[i]} value={m[i] / g[i]} />
            </View>
          ))}
        </View>
      </View>
      <View
        style={[
          between,
          { borderTopWidth: 1, borderColor: "#37373C", paddingTop: 10 },
        ]}
      >
        <T>{left >= 0 ? "Осталось" : "Сверх цели"}</T>
        <T bold size={19} color={left >= 0 ? green : colors[2]}>
          {num(Math.abs(left))} ккал
        </T>
      </View>
    </>
  );
}
export const between = {
  flexDirection: "row",
  justifyContent: "space-between",
  alignItems: "center",
} as const;

export function WaterCard({
  water,
  goal,
  summary,
  readOnly,
  edit,
  add,
}: {
  water: number;
  goal: number;
  summary: boolean;
  readOnly: boolean;
  edit: () => void;
  add: () => void;
}) {
  const button = !readOnly && (
    <Pressable
      onPress={add}
      style={{
        padding: summary ? 9 : 11,
        backgroundColor: "#233746",
        borderRadius: 18,
      }}
    >
      <T bold size={summary ? 14 : 16} color={blue}>
        + 250 мл
      </T>
    </Pressable>
  );
  return (
    <View
      style={[
        s.card,
        summary ? { flex: 1, padding: 14 } : [s.row, { paddingVertical: 12 }],
      ]}
    >
      <View style={s.row}>
        <Ionicons name="water-outline" color={blue} size={summary ? 21 : 23} />
        {summary && <T bold>Вода</T>}
      </View>
      <Pressable
        disabled={readOnly}
        onPress={edit}
        style={summary ? { gap: 10 } : { flex: 1, gap: 6 }}
      >
        <T bold size={16}>
          {!summary && "Вода · "}
          {water / 1000} / {goal / 1000} л
        </T>
        <Meter value={water / goal} color={blue} />
      </Pressable>
      {summary && !readOnly ? (
        <View style={between}>
          <Pressable accessibilityLabel="Изменить воду" onPress={edit}>
            <T size={20} color={blue}>
              ±
            </T>
          </Pressable>
          {button}
        </View>
      ) : (
        button
      )}
    </View>
  );
}

export function History({
  rows,
  g,
  day,
  incomplete,
  onSelect,
}: {
  rows: Stat[];
  g: number[];
  day: string;
  incomplete: boolean;
  onSelect: (day: string) => void;
}) {
  const [chart, metric] = useState(0);
  const history: Record<string, number[]> = {};
  for (const row of rows)
    history[row.day] = sum([row, { m: history[row.day] ?? [0, 0, 0, 0] }]);
  const dates = Object.keys(history).sort(),
    avg = sum(dates.map((d) => ({ m: history[d] }))).map(
      (n) => n / Math.max(1, dates.length),
    );
  return (
    <>
      {incomplete && <T color={colors[2]}>Данные за месяц неполные</T>}
      <T color={dim}>За выбранный месяц · дней с записями {dates.length}</T>
      {dates.length > 0 && (
        <>
          <T bold>
            В среднем {num(avg[0])} ккал · Б {num(avg[1])} Ж {num(avg[2])} У{" "}
            {num(avg[3])}
          </T>
          <View style={s.card}>
            <View style={between}>
              {tags.slice(0, 4).map((tag, i) => (
                <Pressable onPress={() => metric(i)} key={tag}>
                  <T color={chart === i ? colors[i] : dim} bold size={14}>
                    {tag}
                  </T>
                </Pressable>
              ))}
            </View>
            <View
              style={{
                height: 112,
                flexDirection: "row",
                alignItems: "flex-end",
                gap: 3,
              }}
            >
              {Array.from(
                {
                  length: new Date(
                    Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0),
                  ).getUTCDate(),
                },
                (_, i) => {
                  const d = day.slice(0, 8) + String(i + 1).padStart(2, "0");
                  const max = Math.max(
                    g[chart],
                    ...dates.map((x) => history[x][chart]),
                  );
                  return (
                    <View
                      key={d}
                      style={{
                        flex: 1,
                        borderRadius: 4,
                        height: history[d]
                          ? Math.max(3, (110 * history[d][chart]) / max)
                          : 2,
                        backgroundColor: history[d] ? colors[chart] : "#48484D",
                      }}
                    />
                  );
                },
              )}
            </View>
            <View style={between}>
              <T color={dim} size={12}>
                1
              </T>
              <T color={dim} size={12}>
                {new Date(day).toLocaleDateString("ru-RU", {
                  timeZone: "UTC",
                  month: "long",
                  year: "numeric",
                })}
              </T>
              <T color={dim} size={12}>
                {new Date(
                  Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0),
                ).getUTCDate()}
              </T>
            </View>
            <Meter value={avg[chart] / g[chart]} color={colors[chart]} />
            <T>
              Среднее · {num(avg[chart])} из {num(g[chart])}{" "}
              {chart ? "г" : "ккал"} ({num((100 * avg[chart]) / g[chart])}%)
            </T>
          </View>
          {dates.map((d) => (
            <Pressable key={d} style={s.card} onPress={() => onSelect(d)}>
              <View style={between}>
                <T>{label(d)}</T>
                <T bold>{num(history[d][0])} ккал</T>
              </View>
              <Meter color={green} value={history[d][0] / g[0]} />
              <T color={dim}>
                Б {num(history[d][1])} Ж {num(history[d][2])} У{" "}
                {num(history[d][3])}
              </T>
            </Pressable>
          ))}
        </>
      )}
    </>
  );
}
