import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createInterface } from "node:readline";

const python = ".data/translate-venv/bin/python";
const pending = new Map();
let processId = 0,
  worker;
function start() {
  // No application credentials or network access required by the models.
  const child = spawn(python, ["-I", "api/translate.py"], {
    env: { PATH: process.env.PATH, LANG: "en_US.UTF-8" },
    stdio: ["pipe", "pipe", "inherit"],
  });
  const stop = () => {
    if (worker !== child) return;
    worker = undefined;
    child.kill();
    for (const settle of pending.values()) settle(null);
  };
  child.on("error", stop);
  child.on("exit", stop);
  child.stdin.on("error", stop);
  createInterface({ input: child.stdout }).on("line", (line) => {
    try {
      const { id, labels } = JSON.parse(line);
      pending.get(id)?.(labels);
    } catch {
      stop();
    }
  });
  return child;
}

export function translate(direction, texts) {
  if (!texts.length) return [];
  if (
    !existsSync(python) ||
    !existsSync(
      ".data/translate-models/translate-" + direction + "-1_9/model/model.bin",
    ) ||
    pending.size >= 24
  )
    return null;
  worker ??= start();
  const id = ++processId;
  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      pending.get(id)?.(null);
      worker?.kill();
    }, 5500);
    pending.set(id, (labels) => {
      pending.delete(id);
      clearTimeout(timeout);
      resolve(labels);
    });
    worker.stdin.write(JSON.stringify({ direction, texts, id }) + "\n");
  });
}
