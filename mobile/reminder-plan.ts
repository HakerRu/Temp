type Notifications = typeof import("expo-notifications");
export const identifier = "temp-personal-reminder";
const channelId = "personal";
export async function scheduleReminder(
  api: Notifications,
  android: boolean,
  enabled: boolean,
  prompt: boolean,
  date: Date | null,
) {
  // This job belongs to one local demo profile. Never clear unrelated alerts.
  await api.cancelScheduledNotificationAsync(identifier);
  if (!enabled) return "";
  if (android)
    await api.setNotificationChannelAsync(channelId, {
      name: "Личные напоминания",
      importance: api.AndroidImportance.DEFAULT,
    });
  let permission = await api.getPermissionsAsync();
  if (!permission.granted && prompt && permission.canAskAgain)
    permission = await api.requestPermissionsAsync();
  if (!permission.granted)
    return "Разрешите уведомления в настройках телефона.";
  if (!date) return "";
  await api.scheduleNotificationAsync({
    identifier,
    content: {
      title: "ТЕМП",
      body: "Завтра ожидается начало. Можно обсудить нагрузку с тренером.",
      sound: "default",
    },
    trigger: { type: api.SchedulableTriggerInputTypes.DATE, date, channelId },
  });
  return "";
}
