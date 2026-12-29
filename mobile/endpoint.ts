import { Platform } from "react-native";

// Only the API address belongs in the client. Keep database settings on the Mac.
const host = Platform.OS === "android" ? "10.0.2.2" : "127.0.0.1";
export const mobileEndpoint =
  process.env.EXPO_PUBLIC_MOBILE_API || `http://${host}:4377/mobile`;

export type Session = { token: string; expired: () => void };

export async function post(
  body: { op: string; [key: string]: unknown },
  session?: Session,
  controller = new AbortController(),
) {
  const timeout = setTimeout(
    () => controller.abort(),
    body.section === "nutrition" ? 16000 : 8000,
  );
  try {
    const response = await fetch(mobileEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(session && { Authorization: "Bearer " + session.token }),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (response.status === 401) session?.expired();
    return {
      ok: response.ok,
      status: response.status,
      data: await response.json(),
    };
  } finally {
    clearTimeout(timeout);
  }
}
