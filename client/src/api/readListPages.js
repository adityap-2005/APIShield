export async function readListPages(requestPage) {
  const limit = 200;
  const first = await requestPage({ page: 1, limit });
  if (!Array.isArray(first.data?.data) || Number(first.headers?.["x-page"]) !== 1) {
    return first;
  }

  const rows = [...first.data.data];
  let current = first;
  for (let page = 2; current.data.data.length === limit && page <= 10000; page += 1) {
    current = await requestPage({ page, limit });
    if (Number(current.headers?.["x-page"]) !== page || !Array.isArray(current.data?.data)) {
      throw new Error("The API returned an invalid list page.");
    }
    rows.push(...current.data.data);
  }

  return { ...first, data: { ...first.data, data: rows } };
}
