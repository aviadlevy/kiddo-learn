/** The Pages Functions route table, shared by the tests and the self-hosted server. */
import type { Context } from "./family";
import * as family from "../functions/api/family/index";
import * as children from "../functions/api/family/children/index";
import * as child from "../functions/api/family/children/[id]";
import * as active from "../functions/api/family/active";
import * as progress from "../functions/api/family/progress";
import * as mockTest from "../functions/api/family/mock-test";
import * as activity from "../functions/api/family/activity";
import * as codes from "../functions/api/family/codes";
import * as lists from "../functions/api/family/lists/index";
import * as list from "../functions/api/family/lists/[id]";
import * as words from "../functions/api/family/words";
import * as progressMove from "../functions/api/family/progress/move";

type Handler = (ctx: Context) => Promise<Response>;
/** Pages Functions file routing: a `[id]` file matches one path segment. */
const routes: [RegExp, Record<string, Handler | undefined>][] = [
  [/^\/api\/family$/, { GET: family.onRequestGet, POST: family.onRequestPost }],
  [/^\/api\/family\/children$/, { POST: children.onRequestPost }],
  [/^\/api\/family\/children\/(?<id>[^/]+)$/, { PUT: child.onRequestPut, DELETE: child.onRequestDelete }],
  [/^\/api\/family\/active$/, { PUT: active.onRequestPut }],
  [/^\/api\/family\/progress$/, { PUT: progress.onRequestPut }],
  [/^\/api\/family\/mock-test$/, { PUT: mockTest.onRequestPut }],
  [/^\/api\/family\/activity$/, { PUT: activity.onRequestPut }],
  [/^\/api\/family\/codes$/, { POST: codes.onRequestPost }],
  [/^\/api\/family\/lists$/, { POST: lists.onRequestPost }],
  [/^\/api\/family\/words$/, { PUT: words.onRequestPut }],
  [/^\/api\/family\/progress\/move$/, { PUT: progressMove.onRequestPut }],
  [/^\/api\/family\/lists\/(?<id>[^/]+)$/, { PUT: list.onRequestPut, DELETE: list.onRequestDelete }],
];

/** The Pages Functions handler for `method` and `path`, as Cloudflare would route the request, or null. */
export function findRoute(method: string, path: string): { handler: Handler; params: Record<string, string> } | null {
  for (const [pattern, handlers] of routes) {
    const match = pattern.exec(path);
    if (!match) continue;
    const handler = handlers[method];
    return handler ? { handler, params: { ...match.groups } } : null;
  }
  return null;
}
