import type { H3Event } from "h3";

export const paginate = <T>(event: H3Event, rows: T[], pageSize: number) => {
  setHeader(event, "X-Has-More", String(rows.length > pageSize));
  return rows.slice(0, pageSize);
};
