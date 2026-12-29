import { check, validDate } from "./validation.mjs";
import { changeDiary, readDiary } from "./diary.mjs";
import { localKey, profileSecrets } from "./profile-secrets.mjs";

const secrets = profileSecrets(localKey(".data/profile.key"));
const coachOps = new Set(["overview", "goals", "sync", "month"]);
const writes = new Set([
  "goals",
  "share",
  "water",
  "steps",
  "portion",
  "save",
  "template",
  "remove",
  "favorite",
  "copy",
  "unlink",
]);
const remoteWrites = new Set(["star", "write", "erase", "copyRemote"]);

async function access(db, login, { op, day }, lock = false) {
  const {
    rows: [user],
  } = await db.query(
    `select a.id, c.login=$1 coach, current_date::text today,
            n.shared, n.pending, n.linked, n.access_version
       from members a join members c on c.id=a.coach
       join nutrition n on n.athlete=a.id
      where a.login='anna' and a.kind='athlete' and c.kind='coach'
        and $1 in(a.login,c.login)${lock ? " for update of n" : ""}`,
    [login],
  );
  check(user, "Нет доступа", 403);
  check(
    !user.coach || (user.shared && coachOps.has(op)),
    "Клиентка не открыла доступ к питанию",
    403,
  );
  check(
    validDate(day) && day <= user.today,
    "Выберите дату не позднее сегодняшней",
  );
  return user;
}

async function link(db, fs, p, user) {
  const { id, pending, linked, access_version } = user;
  check(!linked, "Профиль уже подключён", 409);
  const begin = p.op === "begin";
  const token = await fs.grant(
    p,
    begin ? null : secrets.open(id + ":pending", pending),
  );
  const field = begin ? "pending" : "linked";
  // A concurrent disconnect or another grant must win over a stale response.
  const result = await db.query(
    `update nutrition set ${begin ? "pending=$2" : "linked=$2,pending=null"},
        access_version=access_version+1
      where athlete=$1 and access_version=$3 and linked is null`,
    [id, secrets.seal(id + ":" + field, token), access_version],
  );
  check(result.rowCount, "Начните привязку заново", 409);
  if (begin)
    return {
      url:
        "https://authentication.fatsecret.com/oauth/authorize?oauth_token=" +
        encodeURIComponent(token.key),
    };
}

async function validatePortion(p, fs) {
  check(
    typeof p.food === "string" &&
      /^\d+$/.test(p.food) &&
      Number.isFinite(p.qty) &&
      p.qty > 0 &&
      p.qty <= 10000 &&
      Number.isInteger(p.meal) &&
      p.meal >= 0 &&
      p.meal <= 3,
    "Проверьте порцию",
  );
  const parts = await fs.products.portions(p.food);
  check(
    parts.some((x) => x.serving === p.serving),
    "Порция недоступна",
  );
}

// Only local mutations hold the diary lock. Provider calls never borrow a pooled connection.
export async function nutrition(db, login, p, fs, write) {
  const user = await access(db, login, p);
  const { op, day } = p;
  async function checkConsent() {
    const current = await access(db, login, p);
    check(
      current.id === user.id && current.access_version === user.access_version,
      "Доступ изменился. Обновите дневник.",
      403,
    );
  }

  if (op === "begin" || op === "finish") {
    const grant = await link(db, fs, p, user);
    if (grant) return grant;
  } else if (writes.has(op)) {
    if (op === "portion") await validatePortion(p, fs);
    await write(async (connection) => {
      const current = await access(connection, login, p, true);
      check(current.id === user.id, "Нет доступа", 403);
      await changeDiary(connection, user.id, p);
    });
  } else if (op !== "overview") {
    const response = await fs.run(
      p,
      secrets.open(user.id + ":linked", user.linked),
    );
    if (user.coach || user.linked) await checkConsent();
    return remoteWrites.has(op) ? { ok: true } : response;
  }

  const diary = await readDiary(db, user, day);
  const incomplete = await fs.products.resolve([
    diary.items,
    diary.month,
    diary.library,
  ]);
  if (user.coach) {
    await checkConsent();
    diary.accessVersion = user.access_version;
  }
  return { ...diary, ...fs.status, incomplete };
}
