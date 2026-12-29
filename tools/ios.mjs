import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

function query(cmd, ...args) {
  const result = spawnSync(cmd, args, { encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : "";
}

// Newer Xcode installations can use Device Hub, which Expo CLI doesn't always detect.
export function simulator(run) {
  const developer = query("xcode-select", "-p");
  if (!developer) return;
  const hub = resolve(developer, "../Applications/DeviceHub.app");
  const list = query(
    "xcrun",
    "simctl",
    "list",
    "devices",
    "available",
    "--json",
  );
  if (!list) return;
  const phones = Object.values(JSON.parse(list).devices)
    .flat()
    .filter((d) => d.name.startsWith("iPhone"));
  const device = phones.find((d) => d.state === "Booted") ?? phones[0];
  if (!device) return;
  if (device.state !== "Booted" && !existsSync(hub)) return;
  if (device.state !== "Booted")
    run("xcrun", ["simctl", "bootstatus", device.udid, "-b"]);
  if (
    !query(
      "xcrun",
      "simctl",
      "get_app_container",
      device.udid,
      "host.exp.Exponent",
      "app",
    )
  ) {
    if (existsSync(hub))
      throw Error(
        "Установите Expo Go для SDK 55 в симулятор или запустите npm start для браузера.",
      );
    return;
  }
  return (port) => {
    run("xcrun", ["simctl", "openurl", device.udid, `exp://127.0.0.1:${port}`]);
    spawnSync("open", existsSync(hub) ? [hub] : ["-a", "Simulator"]);
  };
}
