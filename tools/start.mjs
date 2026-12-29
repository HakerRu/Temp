import { simulator } from "./ios.mjs";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { config } from "../mobile/api/config.mjs";
import { startDatabase } from "./postgres/index.mjs";

const mobile = fileURLToPath(new URL("../mobile/", import.meta.url));
process.chdir(mobile);
const has = (flag) => process.argv.includes("--" + flag);
const node = process.execPath;
const services = new Map();

function run(cmd, args, options = {}) {
  const result = spawnSync(cmd, args, { stdio: "inherit", ...options });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw Error("Команда завершилась с ошибкой: " + (args[0] || cmd));
}
function install(dir) {
  const hash = createHash("sha256")
    .update(readFileSync(join(dir, "package-lock.json")))
    .update(process.platform + process.arch + process.versions.modules)
    .digest("hex");
  const marker = join(dir, "node_modules", ".temp-lock");
  if (existsSync(marker) && readFileSync(marker, "utf8") === hash) return;
  console.log("ТЕМП · Устанавливаю зависимости в " + dir);
  run(node, [process.env.npm_execpath, "ci", "--no-fund", "--no-audit"], {
    cwd: dir,
  });
  writeFileSync(marker, hash);
}

let stopping = false;
async function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const [child, close] of [...services].reverse()) close(child);
  const closed = [...services.keys()].map(
    (child) => new Promise((resolve) => child.once("close", resolve)),
  );
  await Promise.race([Promise.all(closed), sleep(12000)]);
  process.exit(code);
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
function start(cmd, args, { env = process.env, stop: close } = {}) {
  const child = spawn(cmd, args, { stdio: "inherit", env });
  child.on("error", (err) => {
    console.error(err.message);
    stop(1);
  });
  child.on("exit", (code) => {
    services.delete(child);
    stop(code ?? 1);
  });
  services.set(child, close ?? (() => child.kill("SIGTERM")));
}
async function waitFor(name, probe) {
  for (let n = 0; n < 150; n++) {
    if (await probe().catch(() => false)) return;
    await sleep(200);
  }
  throw Error("Не удалось запустить " + name);
}

async function main() {
  if (Number(process.versions.node.split(".")[0]) < 24)
    throw Error("Нужен Node.js 24 или новее.");
  mkdirSync(".data", { recursive: true, mode: 0o700 });
  if (process.platform !== "win32") chmodSync(".data", 0o700);
  if (!existsSync(".env"))
    writeFileSync(".env", readFileSync(".env.example"), {
      mode: 0o600,
      flag: "wx",
    });
  install(mobile);
  const { pgBin, apiPort, metroPort } = config();
  const testing = has("test");
  if (has("phone") && has("check"))
    return run("bash", ["api/phone.sh", "--check"]);
  if (!testing && !has("db") && !has("phone") && apiPort === metroPort)
    throw Error("TEMP_PORT и TEMP_METRO_PORT должны отличаться");
  if (testing || has("db") || !existsSync(".data/database.json"))
    await startDatabase({ pgBin, install, run, start, waitFor });
  if (has("db")) return;
  if (has("phone")) {
    start("bash", ["api/phone.sh"], {
      env: { ...process.env, TEMP_PORT: String(apiPort) },
    });
    return;
  }

  const port = testing ? Number(process.env.TEMP_TEST_PORT || 8091) : metroPort;
  const env = {
    ...process.env,
    TEMP_METRO_PORT: String(port),
    EXPO_NO_DOTENV: "1",
    EXPO_NO_TELEMETRY: "1",
    NODE_OPTIONS: "--dns-result-order=ipv4first",
    EXPO_PUBLIC_MOBILE_API: `http://${has("android") ? "10.0.2.2" : "127.0.0.1"}:${apiPort}/mobile`,
  };
  const args = [
    "node_modules/expo/bin/cli",
    "start",
    "--localhost",
    "--port",
    String(port),
    "--go",
  ];
  const metroReady = () =>
    waitFor(
      "Metro",
      async () =>
        (
          await fetch(`http://127.0.0.1:${port}/status`, {
            signal: AbortSignal.timeout(1000),
          })
        ).ok,
    );
  if (testing) {
    env.CI = "1";
    env.EXPO_OFFLINE = "1";
    if (has("photos")) env.CYCLE_PREVIEW = "1";
    run(node, ["node_modules/typescript/bin/tsc", "--noEmit"], { env });
    run(node, ["--test", "--test-concurrency=1", "api/*.test.mjs"], { env });
    run(
      node,
      [
        "node_modules/playwright-core/cli.js",
        "install",
        "chromium",
        "--only-shell",
      ],
      { env },
    );
    start(node, [...args, "--no-dev", "--minify"], { env });
    await metroReady();
    run(node, ["tests/app-ui.mjs"], { env });
    return stop(0);
  }
  start(node, ["api/server.mjs"], {
    env: { ...process.env, TEMP_BIND: "127.0.0.1" },
  });
  await waitFor(
    "API",
    async () =>
      (
        await fetch(`http://127.0.0.1:${apiPort}/mobile`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: '{"op":"read"}',
          signal: AbortSignal.timeout(1000),
        })
      ).status === 401,
  );
  console.log(`ТЕМП · http://localhost:${port} · для остановки нажмите Ctrl+C`);
  const showPhone = has("ios") ? simulator(run) : undefined;
  if (has("ios") && !showPhone) args.push("--ios");
  else if (has("android")) args.push("--android");
  else if (!showPhone && process.stdout.isTTY) args.push("--web");
  start(node, args, { env });
  if (showPhone) {
    await metroReady();
    showPhone(port);
  }
}

main().catch((error) => {
  console.error(error.message);
  stop(1);
});
