// The few Cloudflare types this Worker uses, written out so the project needs no extra package.
export interface D1Result<T> {
  results: T[];
  meta: { changes: number };
}
export interface D1Statement {
  bind(...values: (string | number | null)[]): D1Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<D1Result<T>>;
  run(): Promise<D1Result<unknown>>;
}
export interface D1Database {
  prepare(sql: string): D1Statement;
  batch(statements: D1Statement[]): Promise<D1Result<unknown>[]>;
}

export interface Env {
  DB: D1Database;
  ORIGINS: string; // web pages allowed to call, comma-separated
  SERPAPI_KEY?: string; // secret
  PASSCODE?: string; // secret
}
