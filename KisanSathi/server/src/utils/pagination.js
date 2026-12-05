// Shared `?page=&limit=` list handling — every paginated endpoint parses the
// query the same way and returns `{ items, total, page, limit }`.

export function parsePagination(query = {}, { defaultLimit = 20 } = {}) {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? defaultLimit);
  return { page, limit, skip: (page - 1) * limit };
}

// `refine` receives the mongoose query so callers can add populate/select/lean.
export async function paginate(Model, filter, { page, limit, skip, sort = { createdAt: -1 }, refine } = {}) {
  let query = Model.find(filter).sort(sort).skip(skip).limit(limit);
  if (refine) query = refine(query);
  const [items, total] = await Promise.all([query, Model.countDocuments(filter)]);
  return { items, total, page, limit };
}
