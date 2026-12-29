import { existsSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { localReady, localPort } from "../../mobile/api/local-db.mjs";

const windows = process.platform === "win32";

function binaries(pgBin, install) {
  const bin = (dir) =>
    Object.fromEntries(
      ["initdb", "postgres", "pg_ctl"].map((name) => [
        name,
        join(dir, name + (windows ? ".exe" : "")),
      ]),
    );
  if (pgBin && pgBin !== "bundled") return bin(resolve(pgBin));
  const detected = spawnSync("pg_config", ["--bindir"], {
    encoding: "utf8",
  }).stdout?.trim();
  const candidates = [
    "/Library/PostgreSQL/18/bin",
    "/opt/homebrew/opt/postgresql@18/bin",
    "/usr/local/opt/postgresql@18/bin",
    "/usr/lib/postgresql/18/bin",
    detected,
  ];
  for (const dir of pgBin === "bundled" ? [] : candidates.filter(Boolean)) {
    const tools = bin(dir);
    if (!existsSync(tools.initdb)) continue;
    const version = spawnSync(tools.postgres, ["--version"], {
      encoding: "utf8",
    }).stdout;
    if (version?.includes("PostgreSQL) 18.")) return tools;
  }
  const platform =
    (windows ? "windows" : process.platform) + "-" + process.arch;
  const dir = resolve("../tools/postgres");
  install(dir);
  const tools = bin(
    join(dir, "node_modules/@embedded-postgres", platform, "native/bin"),
  );
  if (!existsSync(tools.postgres))
    throw Error("Установите PostgreSQL 18 и укажите PG_BIN в mobile/.env");
  return tools;
}

export async function startDatabase({ pgBin, install, run, start, waitFor }) {
  const cluster = resolve(".data/db");
  const versionFile = join(cluster, "PG_VERSION");
  if (existsSync(versionFile) && (await localReady())) return;
  const { initdb, postgres, pg_ctl } = binaries(pgBin, install);
  if (!existsSync(versionFile)) {
    const args = [
      "-D",
      cluster,
      "-U",
      "temp",
      "--encoding=UTF8",
      "--locale=C",
      "--auth-host=scram-sha-256",
    ];
    if (windows) {
      const file = ".data/pg.pass";
      if (!existsSync(file))
        writeFileSync(file, randomBytes(32).toString("hex"), {
          mode: 0o600,
          flag: "wx",
        });
      args.push("--auth-local=scram-sha-256", "--pwfile=" + file);
    } else args.push("--auth-local=trust");
    run(initdb, args);
  }
  const opts = windows
    ? ["-h", "127.0.0.1"]
    : ["-h", "", "-k", resolve(".data"), "-c", "unix_socket_permissions=0700"];
  start(postgres, ["-D", cluster, ...opts, "-p", String(localPort)], {
    stop: (child) => {
      if (!windows) return child.kill("SIGINT");
      const stopped = spawnSync(
        pg_ctl,
        ["stop", "-D", cluster, "-m", "fast", "-w", "-t", "10"],
        { stdio: "ignore" },
      );
      if (stopped.status !== 0) child.kill();
    },
  });
  await waitFor("PostgreSQL", localReady);
}
