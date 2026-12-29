import { Platform } from "react-native";

// Only the API address belongs in the client. Keep database settings on the Mac.
const host = Platform.OS === "android" ? "10.0.2.2" : "127.0.0.1";
export const mobileEndpoint =
  process.env.EXPO_PUBLIC_MOBILE_API || `http://${host}:4378/mobile`;
