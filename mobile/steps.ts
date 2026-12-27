import Constants, { ExecutionEnvironment } from "expo-constants";
import { Platform } from "react-native";
import { Pedometer } from "expo-sensors";
const expoGo =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
export const source =
  Platform.OS === "ios"
    ? expoGo
      ? "Шагомер iPhone"
      : "Apple Здоровье"
    : Platform.OS === "android" && !expoGo
      ? "Health Connect"
      : null;

// Only read the current day's aggregate. The user confirms before uploading.
export async function readSteps() {
  const endDate = new Date(),
    startDate = new Date(endDate);
  startDate.setHours(0, 0, 0, 0);
  let count: number | undefined;
  if (!expoGo && Platform.OS === "ios") {
    const hk = await import("@kingstinct/react-native-healthkit");
    const id = "HKQuantityTypeIdentifierStepCount";
    if (await hk.isHealthDataAvailable()) {
      await hk.requestAuthorization({ toRead: [id] });
      const result = await hk.queryStatisticsForQuantity(
        id,
        ["cumulativeSum"],
        { filter: { date: { startDate, endDate } } },
      );
      count = result.sumQuantity?.quantity;
    }
  } else if (!expoGo && Platform.OS === "android") {
    const hc = await import("react-native-health-connect");
    if (await hc.initialize()) {
      const access = await hc.requestPermission([
        { accessType: "read", recordType: "Steps" },
      ]);
      if (
        access.some((x) => x.recordType === "Steps" && x.accessType === "read")
      ) {
        const result = await hc.aggregateRecord({
          recordType: "Steps",
          timeRangeFilter: {
            operator: "between",
            startTime: startDate.toISOString(),
            endTime: endDate.toISOString(),
          },
        });
        count = result.COUNT_TOTAL;
      }
    }
  } else if (
    Platform.OS === "ios" &&
    (await Pedometer.isAvailableAsync()) &&
    (await Pedometer.requestPermissionsAsync()).granted
  ) {
    count = (await Pedometer.getStepCountAsync(startDate, endDate)).steps;
  }
  if (count === undefined || !Number.isFinite(count)) throw Error("Нет данных");
  return Math.round(count);
}
