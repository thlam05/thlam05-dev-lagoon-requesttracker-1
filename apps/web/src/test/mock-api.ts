import { vi } from "vitest";

type Reply = { status?: number; body?: unknown };
type Handler = Reply | ((init: RequestInit | undefined) => Reply);

/** Replaces fetch with a table of "METHOD /path" answers; unknown routes answer 404. */
export function mockApi(routes: Record<string, Handler>) {
  const calls: { key: string; init: RequestInit | undefined }[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${String(input)}`;
    calls.push({ key, init });
    const handler = routes[key];
    const reply = typeof handler === "function" ? handler(init) : (handler ?? { status: 404, body: { error: "Not found" } });
    const status = reply.status ?? 200;
    const noBody = status === 204 || reply.body === undefined;
    return new Response(noBody ? null : JSON.stringify(reply.body), { status });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock };
}

export const officer = {
  id: 1,
  name: "Olivia Officer",
  email: "officer@example.com",
  role: "officer",
  mustChangePassword: false,
  csrfToken: "csrf-1",
};

export const administrator = { ...officer, id: 2, name: "Adam Administrator", email: "administrator@example.com", role: "administrator" };
