export function check(ok, message = "Проверьте данные", status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
const date = (s) =>
  typeof s === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  !s.startsWith("0000") &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;
export async function action(db, login, p) {
  const query = async (sql, ...args) => (await db.query(sql, args)).rows;
  const one = async (...args) => (await query(...args))[0];
  const actor = await one("select * from members where login=$1", login);
  check(actor && ["athlete", "coach"].includes(actor.kind), "Нет доступа", 403);
  const coach = actor.kind === "coach";
  const client = coach
    ? await one(
        "select * from members where coach=$1 and login='anna'",
        actor.id,
      )
    : actor;
  check(client, "Нет доступа", 403);
  const id = client.id;
  const workout = await one(
    "select id,title,exercises,due::text,current_date::text today from workouts where athlete=$1 and due=current_date and phase='planned' for update",
    id,
  );
  const op = p.op;
  if (
    ["setup", "preferences", "save", "delete", "wipe", "toggle"].includes(op)
  ) {
    check(!coach, "Нет доступа", 403);
    const state = await one(
      "select * from tracking where athlete=$1 for update",
      id,
    );
    check(
      p.revision === state.revision,
      "Данные изменились. Откройте экран заново.",
      409,
    );
    check(state.enabled || ["setup", "toggle", "wipe"].includes(op));
    const setup = op === "setup";
    if (setup || op === "preferences") {
      check(
        Number.isInteger(p.cycleDays) && p.cycleDays >= 2 && p.cycleDays <= 365,
        "Укажите длину цикла в днях от начала до начала",
      );
      check(typeof p.remind === "boolean");
      if (setup) {
        const previous = await one(
          "select id from periods where athlete=$1 order by start desc limit 1",
          id,
        );
        check(
          previous
            ? state.enabled && state.cycle_days === null && previous.id === p.id
            : !p.id,
          "Проверьте последнюю запись",
          409,
        );
        check(
          p.finish === null ||
            (date(p.finish) &&
              date(p.start) &&
              (Date.parse(p.finish) - Date.parse(p.start)) / 86400000 + 1 <
                p.cycleDays),
          "Проверьте даты и длину полного цикла",
        );
      }
    }
    if (op === "toggle")
      await query(
        "update tracking set enabled=not enabled where athlete=$1",
        id,
      );
    if (op === "wipe") {
      await query("delete from periods where athlete=$1", id);
      await query(
        "update tracking set cycle_days=null,remind=true,enabled=false where athlete=$1",
        id,
      );
    }
    if (op === "delete")
      check(
        await one(
          "delete from periods where athlete=$1 and id::text=$2 returning id",
          id,
          p.id,
        ),
      );
    if (op === "save" || setup) {
      const { start, finish } = p;
      const today = (await one("select current_date::text today")).today;
      check(
        date(start) &&
          start <= (finish ?? today) &&
          (finish === null || (date(finish) && finish <= today)),
        "Проверьте даты. Будущие дни отмечать нельзя.",
      );
      check(
        !(await one(
          "select id from periods where athlete=$1 and id::text<>$2 and daterange(start,finish,'[]') && daterange($3::date,$4::date,'[]')",
          id,
          p.id ?? "",
          start,
          finish,
        )),
        "Даты пересекаются с другой записью",
      );
      if (p.id)
        check(
          await one(
            "update periods set start=$3,finish=$4 where athlete=$1 and id::text=$2 returning id",
            id,
            p.id,
            start,
            finish,
          ),
        );
      else
        await query(
          "insert into periods(athlete,start,finish) values($1,$2,$3)",
          id,
          start,
          finish,
        );
    }
    if (setup || op === "preferences")
      await query(
        "update tracking set enabled=true,cycle_days=$2,remind=$3 where athlete=$1",
        id,
        p.cycleDays,
        p.remind,
      );
    await query("update tracking set revision=revision+1 where athlete=$1", id);
  } else if (op === "request" || op === "message") {
    check(typeof p.body === "string" && p.body.trim() && p.body.length <= 500);
    if (op === "request") {
      check(
        !coach && workout && p.workout === workout.id,
        "Занятие недоступно",
        403,
      );
      check(
        await one(
          "insert into adjustments(workout,body) values($1,$2) on conflict do nothing returning workout",
          workout.id,
          p.body.trim(),
        ),
        "Запрос уже отправлен",
        409,
      );
    } else
      await query(
        "insert into messages(athlete,author,body) values($1,$2,$3)",
        id,
        actor.id,
        p.body.trim(),
      );
  } else if (op === "plan") {
    check(
      coach && workout && p.workout === workout.id,
      "Занятие недоступно",
      403,
    );
    check(
      Array.isArray(p.items) && p.items.length === workout.exercises.length,
    );
    const updated = workout.exercises.map((x, i) => {
      const { kg, sets, reps } = p.items[i] ?? {};
      check(
        Number.isFinite(kg) &&
          kg >= 0 &&
          kg <= 500 &&
          Number.isInteger(sets) &&
          sets >= 1 &&
          sets <= 8 &&
          Number.isInteger(reps) &&
          reps >= 1 &&
          reps <= 100,
        "Проверьте вес, подходы и повторы",
      );
      return { ...x, kg, sets, min: reps, max: reps };
    });
    check(
      await one(
        "update adjustments set resolved=true where workout=$1 and not resolved returning workout",
        workout.id,
      ),
      "Запрос уже обработан",
      409,
    );
    await query(
      "update workouts set exercises=$2 where id=$1",
      workout.id,
      JSON.stringify(updated),
    );
    workout.exercises = updated;
  } else check(op === "read");
  const result = {
    workout,
    request: workout
      ? await one(
          "select body,resolved from adjustments where workout=$1",
          workout.id,
        )
      : null,
    messages: await query(
      "select body,author=$2 mine from messages where athlete=$1 order by at",
      id,
      actor.id,
    ),
  };
  if (coach)
    result.previous = await one(
      "select due::text, jsonb_array_length(exercises) total,jsonb_array_length(results) done from workouts where athlete=$1 and phase='done' and jsonb_typeof(results)='array' and jsonb_array_length(exercises)>0 order by due desc limit 1",
      id,
    );
  if (!coach) {
    result.tracking = await one(
      'select enabled,revision,cycle_days as "cycleDays",remind,exists(select 1 from periods where athlete=$1) as "hasPeriods",current_date::text today from tracking where athlete=$1',
      id,
    );
    result.periods = result.tracking.enabled
      ? await query(
          "select id,start::text,finish::text from periods where athlete=$1 order by start desc",
          id,
        )
      : [];
  }
  return result;
}
