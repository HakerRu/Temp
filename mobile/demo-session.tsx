import React, { useEffect, useState } from "react";
import { View, ActivityIndicator, TextInput } from "react-native";
import { Button, T, s, green, dim } from "./ui";
import { post, type Session } from "./endpoint";

export function Demo({
  coach,
  children,
}: {
  coach: boolean;
  children: (session: Session) => React.ReactNode;
}) {
  const [token, grant] = useState("");
  const [code, typeCode] = useState("");
  const [message, setMessage] = useState("");
  const [busy, wait] = useState(true);
  const [needsCode, requireCode] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    const control = new AbortController();
    async function connect() {
      wait(true);
      try {
        const {
          ok,
          status,
          data: result,
        } = await post(
          {
            op: "demo",
            role: coach ? "coach" : "anna",
            code,
          },
          undefined,
          control,
        );
        if (!active) return;
        if (ok && result.token) {
          grant(result.token);
          typeCode("");
          setMessage("");
        } else {
          requireCode(status === 401 || status === 429);
          setMessage(result.error || "Проверьте версию сервера");
        }
      } catch {
        if (active) setMessage("Нет связи с сервером");
      } finally {
        if (active) wait(false);
      }
    }
    connect();
    return () => {
      active = false;
      control.abort();
    };
  }, [attempt, coach]);
  if (token)
    return children({
      token,
      expired: () => {
        grant("");
        retry((n) => n + 1);
      },
    });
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
