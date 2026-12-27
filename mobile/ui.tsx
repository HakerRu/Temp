import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { label, shift } from "./cycle";
export const green = "#BBFA30",
  purple = "#DFABFF",
  dim = "#ADADB6",
  bg = "#0C0C0F";
export const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  center: { alignItems: "center", gap: 8 },
  card: { backgroundColor: "#1C1C20", borderRadius: 22, padding: 18, gap: 12 },
  input: {
    backgroundColor: "#29292F",
    color: "white",
    padding: 14,
    fontSize: 17,
    borderRadius: 14,
    minHeight: 50,
  },
});
export function T({
  children,
  size = 16,
  color = "white",
  bold = false,
}: {
  children: React.ReactNode;
  size?: number;
  color?: string;
  bold?: boolean;
}) {
  return (
    <Text
      style={{
        fontSize: size,
        color,
        fontWeight: bold ? "700" : "400",
        letterSpacing: size >= 20 ? -0.6 : 0,
      }}
    >
      {children}
    </Text>
  );
}
export function Button({
  title,
  on,
  tone = "primary",
}: {
  title: string;
  on: () => void;
  tone?: "primary" | "quiet" | "purple" | "red";
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={on}
      style={({ pressed }) => ({
        opacity: pressed ? 0.6 : 1,
        backgroundColor:
          tone === "primary"
            ? green
            : tone === "quiet"
              ? "#27272D"
              : "transparent",
        borderWidth: tone === "purple" ? 1.5 : 0,
        borderColor: purple,
        minHeight: 52,
        justifyContent: "center",
        alignItems: "center",
        borderRadius: 17,
        paddingHorizontal: 8,
      })}
    >
      <T
        bold
        size={17}
        color={
          tone === "primary"
            ? bg
            : tone === "purple"
              ? purple
              : tone === "red"
                ? "#FF9494"
                : "white"
        }
      >
        {title}
      </T>
    </Pressable>
  );
}
export function Icon({
  name,
  on,
  title,
  color = "white",
}: {
  name: React.ComponentProps<typeof Ionicons>["name"];
  on: () => void;
  title: string;
  color?: string;
}) {
  return (
    <Pressable
      accessibilityLabel={title}
      accessibilityRole="button"
      onPress={on}
      style={{
        width: 44,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={name} size={25} color={color} />
    </Pressable>
  );
}
export function Ring({
  day,
  active,
  duration,
  today,
}: {
  day: number;
  active: boolean;
  duration?: number;
  today?: string;
}) {
  return (
    <View
      style={{
        width: 212,
        height: 212,
        alignSelf: "center",
        justifyContent: "center",
        alignItems: "center",
        gap: 5,
      }}
    >
      {Array.from({ length: 32 }, (_, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            height: 208,
            width: 5,
            transform: [{ rotate: i * 11.25 + "deg" }],
          }}
        >
          <View
            style={{
              backgroundColor:
                duration && i < Math.max(1, Math.round((32 * day) / duration))
                  ? purple
                  : "#393940",
              width: 5,
              height: 17,
              borderRadius: 4,
            }}
          />
        </View>
      ))}
      <T size={day ? 31 : 24} bold>
        {day ? "День " + day : "Мой цикл"}
      </T>
      <T color={day ? purple : dim} size={15}>
        {active ? "Менструация" : day ? today : "Нет записей"}
      </T>
    </View>
  );
}
export function Calendar({
  value,
  today,
  min,
  on,
}: {
  value: string;
  today: string;
  min?: string;
  on: (v: string) => void;
}) {
  const [month, set] = React.useState(value.slice(0, 7) + "-01");
  const offset = (new Date(month).getUTCDay() + 6) % 7;
  const next = shift(month, 32).slice(0, 7) + "-01";
  return (
    <View style={s.card}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Icon
          title="Назад на месяц"
          name="chevron-back"
          on={() => set(shift(month, -1).slice(0, 7) + "-01")}
        />
        <T bold>{label(month).slice(2)}</T>
        <Icon
          title="Вперёд на месяц"
          name="chevron-forward"
          on={() => next <= today && set(next)}
        />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {"Пн Вт Ср Чт Пт Сб Вс".split(" ").map((x) => (
          <View key={x} style={{ width: "14.28%", alignItems: "center" }}>
            <T color={dim} size={13}>
              {x}
            </T>
          </View>
        ))}
        {Array.from({ length: 42 }, (_, i) => {
          const d = shift(month, i - offset),
            inside = d >= month && d < next;
          return (
            <Pressable
              key={i}
              disabled={!inside || d > today || (!!min && d < min)}
              accessibilityLabel={inside ? label(d) : undefined}
              onPress={() => on(d)}
              style={{
                width: "14.28%",
                height: 42,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 20,
                backgroundColor: d === value ? purple : "transparent",
              }}
            >
              <T
                color={
                  d === value
                    ? bg
                    : d > today || (min && d < min)
                      ? "#62626B"
                      : d === today
                        ? green
                        : "white"
                }
              >
                {inside ? Number(d.slice(-2)) : ""}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
