import React, { useState } from "react";
import { Keyboard, Pressable, Switch, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Calendar, Button, T, s, green, dim } from "./ui";
import { days, label, Tracking, Period } from "./cycle";

export function CycleSetup({
  tracking,
  previous,
  save,
  notice,
}: {
  tracking: Tracking;
  previous?: Period;
  save: (body: object) => void;
  notice: string;
}) {
  const initial = !tracking.hasPeriods || tracking.cycleDays === null;
  const [length, setLength] = useState(tracking.cycleDays?.toString() ?? "");
  const [start, setStart] = useState(previous?.start ?? "");
  const [finish, setFinish] = useState<string | null>(
    previous ? previous.finish : "",
  );
  const [field, setField] = useState<"start" | "finish" | null>(null);
  const [remind, setRemind] = useState(tracking.remind);
  const [error, setError] = useState("");
  const submit = () => {
    Keyboard.dismiss();
    const cycleDays = Number(length);
    if (!/^\d{1,3}$/.test(length) || cycleDays < 2 || cycleDays > 365)
      return setError("Укажите число дней от начала до начала.");
    if (initial) {
      if (!start || finish === "")
        return setError("Выберите обе даты или отметьте «Ещё идут».");
      if (finish && (finish < start || days(finish, start) + 1 >= cycleDays))
        return setError("Проверьте даты и длину полного цикла.");
    }
    setError("");
    save({
      cycleDays,
      remind,
      ...(initial ? { id: previous?.id, start, finish } : {}),
    });
  };
  const dateRow = (key: "start" | "finish") => {
    const value = key === "start" ? start : finish;
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          Keyboard.dismiss();
          setField(field === key ? null : key);
        }}
        style={[s.row, { minHeight: 50 }]}
      >
        <View style={{ flex: 1 }}>
          <T>{key === "start" ? "Начало" : "Последний день"}</T>
        </View>
        <T size={15} color={field === key ? green : dim}>
          {value ? label(value) : value === null ? "Ещё идут" : "Выбрать"}
        </T>
        <Ionicons
          name={field === key ? "chevron-up" : "chevron-down"}
          color={dim}
          size={16}
        />
      </Pressable>
    );
  };
  return (
    <>
      <View style={{ gap: 8, paddingVertical: 8 }}>
        <T size={22} bold>
          Сколько дней обычно длится цикл?
        </T>
        <T color={dim} size={15}>
          От начала одних месячных до начала следующих
        </T>
        <View style={[s.row, { marginTop: 8 }]}>
          <TextInput
            accessibilityLabel="Длина цикла в днях"
            keyboardType="number-pad"
            placeholder="Например, 28"
            placeholderTextColor={dim}
            style={[s.input, { flex: 1 }]}
            value={length}
            maxLength={3}
            onChangeText={(v) => {
              setLength(v);
              setError("");
            }}
          />
          <T color={dim}>дней</T>
        </View>
      </View>
      {initial && (
        <>
          <T bold size={18}>
            Последние месячные
          </T>
          <View
            style={{
              borderTopWidth: 1,
              borderBottomWidth: 1,
              borderColor: "#29292F",
            }}
          >
            {dateRow("start")}
            {dateRow("finish")}
          </View>
          {field && (
            <>
              <Calendar
                key={field}
                today={tracking.today}
                value={
                  (field === "start" ? start : finish) ||
                  start ||
                  tracking.today
                }
                min={field === "finish" ? start : undefined}
                on={(d) => {
                  setError("");
                  if (field === "start") {
                    setStart(d);
                    if (finish && finish < d) setFinish("");
                    setField(
                      finish === null || (finish && finish >= d)
                        ? null
                        : "finish",
                    );
                  } else {
                    setFinish(d);
                    setField(null);
                  }
                }}
              />
              {field === "finish" && (
                <Button
                  title="Ещё идут"
                  tone="quiet"
                  on={() => {
                    setFinish(null);
                    setField(null);
                    setError("");
                  }}
                />
              )}
            </>
          )}
        </>
      )}
      <View style={[s.row, { paddingVertical: 6 }]}>
        <View style={{ flex: 1, gap: 5 }}>
          <T bold>Напомнить за день</T>
          <T color={dim} size={14}>
            Накануне в 09:00
          </T>
        </View>
        <Switch
          accessibilityLabel="Напомнить за день"
          value={remind}
          onValueChange={setRemind}
          trackColor={{ true: green, false: "#45454B" }}
        />
      </View>
      {remind && !!notice && (
        <T color={dim} size={14}>
          {notice}
        </T>
      )}
      {!!error && <T color="#FF9999">{error}</T>}
      <Button
        title={
          initial && !previous ? "Начать отслеживание" : "Сохранить настройки"
        }
        on={submit}
      />
      <View style={[s.row, { justifyContent: "center" }]}>
        <Ionicons name="lock-closed-outline" color={dim} size={14} />
        <T size={13} color={dim}>
          Даты видны только вам
        </T>
      </View>
    </>
  );
}
