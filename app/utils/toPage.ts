export interface Page<T> {
  items: T[];
  hasNext: boolean;
}

export const toPage = async <T>(
  request: Promise<{ _data?: T[]; headers: Headers }>,
): Promise<Page<T>> => {
  const res = await request;
  return {
    items: res._data ?? [],
    hasNext: res.headers.get("x-has-more") === "true",
  };
};
