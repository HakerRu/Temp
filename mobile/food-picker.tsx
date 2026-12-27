import React, { useState } from "react";
import {
  View,
  Pressable,
  TextInput,
  StyleSheet,
  Text,
  Keyboard,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { T, green, dim, bg, Icon, s } from "./ui";
import { num, colors, tags } from "./NutritionCharts";
import type { Food } from "./nutrition";

const glyphs: [RegExp, string][] = [
  [/маффин|кекс/i, "🧁"],
  [/хлеб|тост/i, "🍞"],
  [/банан/i, "🍌"],
  [/яблок/i, "🍎"],
  [/авокад/i, "🥑"],
  [/груш/i, "🍐"],
  [/клубник/i, "🍓"],
  [/апельсин/i, "🍊"],
  [/арбуз/i, "🍉"],
  [/виноград/i, "🍇"],
  [/яйц|омлет/i, "🥚"],
  [/кури|грудк|индей/i, "🍗"],
  [/говяд|стейк|мясо/i, "🥩"],
  [/рыб|лосос|тунец/i, "🐟"],
  [/кревет/i, "🍤"],
  [/молок|творог|йогурт/i, "🥛"],
  [/сыр/i, "🧀"],
  [/рис/i, "🍚"],
  [/греч|овся|каша/i, "🥣"],
  [/шоколад/i, "🍫"],
  [/кофе/i, "☕"],
  [/чай/i, "🍵"],
  [/орех|арахис/i, "🥜"],
  [/пицц/i, "🍕"],
  [/бургер/i, "🍔"],
  [/помидор|томат/i, "🍅"],
  [/огурец/i, "🥒"],
  [/карто/i, "🥔"],
  [/салат/i, "🥗"],
  [/макарон|паст[аы]|спагетти/i, "🍝"],
];
export const decimal = (n: number) =>
  n.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
function FoodArt({ name, large = false }: { name: string; large?: boolean }) {
  const glyph = glyphs.find(([r]) => r.test(name))?.[1];
  const size = large ? 68 : 52;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: "#ffffff0c",
        alignItems: "center",
        justifyContent: "center",
      }}
      accessibilityElementsHidden
    >
      {glyph ? (
        <Text style={{ fontSize: large ? 40 : 32 }}>{glyph}</Text>
      ) : (
        <Ionicons name="restaurant-outline" size={size / 2} color={green} />
      )}
    </View>
  );
}
function Macros({ values }: { values: number[] }) {
  return (
    <View style={css.macros}>
      {[1, 2, 3].map((i) => (
        <View key={i} style={css.pair}>
          <T color={colors[i]} size={13} bold>
            {tags[i][0]}
          </T>
          <T size={13} color="#E4E4EA">
            {decimal(values[i])}
          </T>
        </View>
      ))}
    </View>
  );
}

export function ProductRow({
  item,
  open,
  action,
  first = false,
}: {
  item: Food;
  open: () => void;
  action?: React.ReactNode;
  first?: boolean;
}) {
  const macros = item.preview ?? item.m;
  const { width, fontScale } = useWindowDimensions();
  const showArt = first && width / fontScale >= 360 && item.name.length <= 24;
  const meta = item.id
    ? (item.food
        ? decimal(item.qty ?? 1) + " порц."
        : decimal(item.grams) + " г") +
      " · " +
      num(item.m[0]) +
      " ккал"
    : [
        item.brand,
        item.basis &&
          (/^\d+(?:,\d+)? (г|мл)$/.test(item.basis) ? "на " : "") + item.basis,
      ]
        .filter(Boolean)
        .join(" · ") || item.info;
  return (
    <View style={[css.row, first && css.first]}>
      <Pressable
        onPress={open}
        accessibilityRole="button"
        style={({ pressed }) => [css.product, { opacity: pressed ? 0.65 : 1 }]}
      >
        {showArt && <FoodArt name={item.name} />}
        <View style={{ flex: 1, gap: 5 }}>
          <T bold size={first && item.name.length < 24 ? 19 : 16}>
            {item.name}
          </T>
          {!!meta && (
            <T size={13} color={dim}>
              {meta}
            </T>
          )}
          {macros && <Macros values={macros} />}
        </View>
        {macros && !item.id && (
          <View style={{ alignItems: "flex-end", gap: 1 }}>
            <T bold size={20} color={first ? green : "white"}>
              {decimal(macros[0])}
            </T>
            <T size={12} color={dim}>
              ккал
            </T>
          </View>
        )}
        {!action && (
          <View style={[css.arrow, first && { backgroundColor: green }]}>
            <Ionicons name="add" size={21} color={first ? bg : green} />
          </View>
        )}
      </Pressable>
      {action}
    </View>
  );
}

export function SearchTools({
  category,
  categories,
  tab,
  term,
  change,
  submit,
  manual,
  busy,
}: {
  category: number;
  categories: string[];
  tab: (i: number) => void;
  term: string;
  change: (s: string) => void;
  submit: () => void;
  manual: () => void;
  busy: boolean;
}) {
  const catalog = category === 5;
  const [more, setMore] = useState(false);
  const primary = [5, 1, 3],
    secondary = [0, 2, 4];
  return (
    <>
      <View style={css.search}>
        <TextInput
          style={css.query}
          value={term}
          placeholderTextColor={dim}
          accessibilityLabel="Поиск продуктов"
          placeholder={catalog ? "Продукт в FatSecret" : "Поиск по названию"}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          onSubmitEditing={submit}
          onChangeText={change}
        />
        {!!term && (
          <Icon
            name="close-circle"
            color={dim}
            title="Очистить"
            on={() => change("")}
          />
        )}
        {catalog && (
          <Pressable
            disabled={busy}
            onPress={submit}
            accessibilityRole="button"
            accessibilityLabel="Найти"
            style={css.go}
          >
            <Ionicons name="search" size={23} color={bg} />
          </Pressable>
        )}
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
        }}
      >
        {primary.map((i) => (
          <Pressable
            key={i}
            style={[css.tab, category === i && { borderColor: green }]}
            onPress={() => {
              setMore(false);
              tab(i);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: category === i }}
          >
            <T
              color={category === i ? green : dim}
              size={14}
              bold={category === i}
            >
              {categories[i]}
            </T>
          </Pressable>
        ))}
        <Pressable
          onPress={() => {
            if (secondary.includes(category)) {
              tab(5);
              setMore(false);
            } else setMore(!more);
          }}
          style={[
            css.tab,
            { alignItems: "center", minWidth: 44 },
            secondary.includes(category) && { borderColor: green },
          ]}
          accessibilityLabel="Другие разделы"
          accessibilityRole="button"
          accessibilityState={{ expanded: more }}
        >
          <Ionicons
            name="ellipsis-horizontal"
            size={20}
            color={more || secondary.includes(category) ? green : dim}
          />
        </Pressable>
      </View>
      {(more || secondary.includes(category)) && (
        <View style={{ flexDirection: "row", gap: 8 }}>
          {secondary.map((i) => (
            <Pressable
              key={i}
              style={{
                flex: 1,
                borderRadius: 14,
                backgroundColor: category === i ? "#26311D" : "#202025",
                paddingVertical: 12,
                alignItems: "center",
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: category === i }}
              onPress={() => tab(i)}
            >
              <T size={14} color={category === i ? green : "white"}>
                {categories[i]}
              </T>
            </Pressable>
          ))}
        </View>
      )}
      <Pressable onPress={manual} accessibilityRole="button" style={css.manual}>
        <Ionicons name="create-outline" size={19} color={green} />
        <T size={15} color={green}>
          Ввести КБЖУ вручную
        </T>
      </Pressable>
    </>
  );
}
export function ProductDetail({
  food,
  portions,
  pick,
  value,
  change,
  coach,
}: {
  food: Food;
  portions: Food[];
  pick: (x: Food) => void;
  value: string;
  change: (v: string) => void;
  coach: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  const chosen = portions.find((p) => p.serving === food.serving);
  const qty = Number(value?.replace(",", ".")) || 0;
  const total = food.m.map((v) => (v * Math.max(0, qty)) / (food.qty || 1));
  const split =
    width / fontScale < 350 || total.some((v) => decimal(v).length > 6);
  const portionLabel = (p: Food) =>
    p.name +
    (p.grams && !/\d\s*г(?:\s|$|\))/u.test(p.name)
      ? " · " + decimal(p.grams) + " г"
      : "");
  return (
    <>
      <View style={css.hero}>
        <View style={s.row}>
          <FoodArt name={food.name} large={width / fontScale >= 360} />
          <View style={{ gap: 5, flex: 1 }}>
            <T size={food.name.length > 26 ? 19 : 23} bold>
              {food.name}
            </T>
            <T color={dim} size={14}>
              {food.brand || "FatSecret"}
            </T>
          </View>
        </View>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            flexWrap: "wrap",
            rowGap: 14,
            columnGap: 4,
          }}
        >
          {total.map((v, i) => (
            <View
              key={i}
              style={{ gap: 5, minWidth: split ? "46%" : undefined }}
            >
              <T size={13} color={colors[i]}>
                {tags[i]}
              </T>
              <T size={19} bold>
                {decimal(v)}
              </T>
            </View>
          ))}
        </View>
      </View>
      {chosen ? (
        <View style={{ gap: 8 }}>
          <T size={14} color={dim}>
            Размер порции
          </T>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            style={css.picker}
            onPress={() => {
              Keyboard.dismiss();
              setExpanded(!expanded);
            }}
          >
            <View style={{ flex: 1 }}>
              <T bold>{portionLabel(chosen)}</T>
            </View>
            <Ionicons
              name={expanded ? "chevron-up" : "chevron-down"}
              color={green}
              size={20}
            />
          </Pressable>
          {expanded && (
            <View style={css.menu}>
              {portions.map((p) => (
                <Pressable
                  key={p.serving}
                  style={css.option}
                  accessibilityRole="button"
                  onPress={() => {
                    pick(p);
                    setExpanded(false);
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <T color={chosen === p ? green : "white"}>
                      {portionLabel(p)}
                    </T>
                  </View>
                  {chosen === p && (
                    <Ionicons name="checkmark" size={21} color={green} />
                  )}
                </Pressable>
              ))}
            </View>
          )}
        </View>
      ) : (
        <T color={dim}>
          {food.info || "Порция"} · {decimal(qty)} порц.
        </T>
      )}
      {!coach && (
        <View style={{ gap: 9 }}>
          <T size={14} color={dim}>
            Количество порций
          </T>
          <View style={css.stepper}>
            <Icon
              name="remove"
              title="Уменьшить"
              on={() => change(String(Math.max(0.5, qty - 0.5)))}
            />
            <TextInput
              style={css.number}
              accessibilityLabel="Количество порций"
              keyboardType="decimal-pad"
              maxLength={8}
              value={value}
              onChangeText={change}
              selectTextOnFocus
            />
            <Icon
              name="add"
              title="Увеличить"
              on={() => change(String(qty + 0.5))}
            />
          </View>
        </View>
      )}
    </>
  );
}
const css = StyleSheet.create({
  search: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 18,
    backgroundColor: "#202025",
    padding: 5,
  },
  query: {
    minWidth: 0,
    flex: 1,
    fontSize: 17,
    color: "white",
    paddingHorizontal: 12,
    minHeight: 44,
  },
  go: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: green,
    borderRadius: 14,
  },
  tab: {
    paddingVertical: 11,
    borderBottomWidth: 2,
    borderColor: "transparent",
  },
  manual: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 42 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomColor: "#2C2C31",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  first: {
    borderRadius: 21,
    paddingHorizontal: 13,
    backgroundColor: "#1D2219",
    borderColor: "#303A24",
    borderWidth: 1,
    marginBottom: 5,
  },
  product: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 16,
  },
  arrow: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#252A21",
    alignItems: "center",
    justifyContent: "center",
  },
  macros: { flexDirection: "row", gap: 10, flexWrap: "wrap", paddingTop: 3 },
  pair: { flexDirection: "row", alignItems: "center", gap: 4 },
  hero: { backgroundColor: "#1C1C20", borderRadius: 24, gap: 24, padding: 19 },
  picker: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    padding: 17,
    borderRadius: 16,
    backgroundColor: "#222227",
  },
  menu: { backgroundColor: "#19191E", paddingHorizontal: 15, borderRadius: 17 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: "#313135",
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    backgroundColor: "#222227",
    padding: 6,
  },
  number: {
    minWidth: 0,
    flex: 1,
    fontWeight: "600",
    color: "white",
    textAlign: "center",
    fontSize: 21,
    minHeight: 44,
  },
});
