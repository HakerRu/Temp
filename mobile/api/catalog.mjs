// Service-scoped cache of public product details, never of profile responses.
// Limit simultaneous calls when users reopen a long history.
export function catalog(lookup) {
  const products = new Map();
  const ttl = 30 * 60 * 1000;
  async function portions(food) {
    const now = Date.now();
    for (const [key, value] of products)
      if (value.until <= now) products.delete(key);
    if (!products.has(food)) {
      const result = lookup(food).catch((e) => {
        if (products.get(food)?.result === result) products.delete(food);
        throw e;
      });
      products.set(food, { result, until: now + ttl });
      if (products.size > 500) products.delete(products.keys().next().value);
    }
    return products.get(food).result;
  }
  async function resolve(groups) {
    const byId = new Map();
    for (const items of groups) {
      for (const item of items) {
        if (!item.food) continue;
        if (!byId.has(item.food)) byId.set(item.food, []);
        byId.get(item.food).push(item);
      }
    }
    let missing = false;
    const queue = byId.entries();
    const deadline = Date.now() + 4500;
    async function worker() {
      for (const [id, entries] of queue) {
        const parts =
          Date.now() < deadline ? await portions(id).catch(() => []) : [];
        for (const row of entries) {
          const p = parts.find((x) => x.serving === row.serving);
          row.name = p?.product || "FatSecret №" + id;
          row.info = p?.name;
          row.m = p ? p.m.map((n) => n * row.qty) : [0, 0, 0, 0];
          if (!p) missing = true;
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(4, byId.size) }, worker));
    return missing;
  }
  return { portions, resolve };
}
