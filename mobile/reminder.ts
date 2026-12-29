import { useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import { reminderAt } from "./cycle";

import { identifier, scheduleReminder } from "./reminder-plan";
let queue: Promise<string> = Promise.resolve("");
async function sync(next: string | null, enabled: boolean, prompt: boolean) {
  if (Platform.OS === "web")
    return enabled ? "Напоминания доступны в приложении на телефоне." : "";
  const api = await import("expo-notifications");
  return scheduleReminder(
    api,
    Platform.OS === "android",
    enabled,
    prompt,
    reminderAt(next, new Date()),
  );
}

export function useReminder(
  coach: boolean,
  revision: number | undefined,
  enabled: boolean,
  next: string | null,
  ask: React.MutableRefObject<boolean>,
  open: () => void,
) {
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (coach || Platform.OS === "web") return;
    let active = true;
    let unsubscribe: (() => void) | undefined;
    import("expo-notifications")
      .then((api) => {
        if (!active) return;
        api.setNotificationHandler({
          handleNotification: async () => ({
            shouldPlaySound: true,
            shouldSetBadge: false,
            shouldShowBanner: true,
            shouldShowList: true,
          }),
        });
        const handle = (
          response: import("expo-notifications").NotificationResponse | null,
        ) => {
          if (response?.notification.request.identifier === identifier) {
            api.clearLastNotificationResponse();
            open();
          }
        };
        handle(api.getLastNotificationResponse());
        const subscription =
          api.addNotificationResponseReceivedListener(handle);
        unsubscribe = () => subscription.remove();
      })
      .catch(() => setNotice("Уведомления недоступны на этом устройстве."));
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [coach]);
  useEffect(() => {
    if (coach || revision === undefined) return;
    let current = true;
    const run = () => {
      const prompt = ask.current;
      ask.current = false;
      queue = queue
        .then(() => sync(next, enabled, prompt))
        .catch(
          () =>
            "Не удалось обновить напоминание. Проверьте уведомления телефона.",
        );
      queue.then((message) => {
        if (current) setNotice(message);
      });
    };
    run();
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") run();
    });
    return () => {
      current = false;
      listener.remove();
    };
  }, [coach, revision, enabled, next]);
  return notice;
}
