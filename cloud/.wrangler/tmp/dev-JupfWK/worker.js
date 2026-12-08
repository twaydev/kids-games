var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var ALLOW = /^https:\/\/(kids\.tway\.dev|[\w-]+\.vercel\.app)$|^http:\/\/localhost(:\d+)?$/;
var ISLAND_ID = /^kidstway-dinoisland-v\d{1,3}(-p-[A-HJ-NP-Z2-9]{6})?$/;
var PLAYER_ID = /^[A-Z0-9]{4}-[A-Z0-9]{4}$/;
var LIMIT = { island: 64e3, player: 8e3 };
var MIN_GAP_MS = 1e4;
var IslandStore = class {
  static {
    __name(this, "IslandStore");
  }
  constructor(ctx) {
    this.ctx = ctx;
    this.last = 0;
    this.cache = void 0;
  }
  async load() {
    if (this.cache === void 0) this.cache = await this.ctx.storage.get("snap") || null;
    return this.cache;
  }
  async fetch(req) {
    const kind = req.headers.get("x-kind") === "player" ? "player" : "island";
    if (req.method === "PUT") {
      const text = await req.text();
      if (text.length > LIMIT[kind]) return new Response("too big", { status: 413 });
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        return new Response("bad json", { status: 400 });
      }
      if (!data || typeof data !== "object" || data.v !== 1 || typeof data.t !== "number") return new Response("bad data", { status: 400 });
      const old = await this.load();
      let oldCh = null;
      if (old) {
        try {
          oldCh = JSON.parse(old).ch ?? null;
        } catch {
        }
      }
      const chapterChange = kind === "island" && (data.ch ?? null) !== oldCh;
      const now = Date.now();
      if (!chapterChange && now - this.last < MIN_GAP_MS) return new Response("slow down", { status: 429 });
      const strip = /* @__PURE__ */ __name((o) => {
        const c = { ...o };
        delete c.t;
        delete c.savedAt;
        return JSON.stringify(c);
      }, "strip");
      if (old) {
        try {
          if (strip(JSON.parse(old)) === strip(data)) {
            this.last = now;
            return new Response("same");
          }
        } catch {
        }
      }
      data.savedAt = now;
      const out = JSON.stringify(data);
      await this.ctx.storage.put("snap", out);
      this.cache = out;
      this.last = now;
      return new Response("ok");
    }
    const snap = await this.load();
    return new Response(snap || "null", { headers: { "content-type": "application/json", "cache-control": "no-store" } });
  }
};
var PEER_ID = /^[\w-]{1,80}$/;
var ROOM_CAP = 24;
var STALE_MS = 2e4;
var MSG_MAX = 32e3;
var IslandRelay = class {
  static {
    __name(this, "IslandRelay");
  }
  constructor(ctx) {
    this.ctx = ctx;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"op":"ping"}', '{"op":"pong"}'));
  }
  seen(ws) {
    const a = ws.deserializeAttachment() || {};
    const auto = this.ctx.getWebSocketAutoResponseTimestamp(ws);
    return Math.max(a.t || 0, auto ? auto.getTime() : 0);
  }
  async fetch(req) {
    const id = new URL(req.url).searchParams.get("id") || "";
    if (!PEER_ID.test(id)) return new Response("bad id", { status: 400 });
    const now = Date.now();
    let taken = false;
    for (const w of this.live(id)) {
      if (now - this.seen(w) < STALE_MS) taken = true;
      else {
        try {
          w.close(4e3, "stale");
        } catch {
        }
      }
    }
    const full = !taken && this.live().length >= ROOM_CAP;
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    if (taken || full) {
      server.accept();
      server.send(JSON.stringify({ op: taken ? "taken" : "roomfull" }));
      server.close(4001, taken ? "taken" : "full");
      return new Response(null, { status: 101, webSocket: client });
    }
    this.ctx.acceptWebSocket(server, [id]);
    server.serializeAttachment({ id, t: now });
    server.send(JSON.stringify({ op: "open", id }));
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, msg) {
    if (typeof msg !== "string" || msg.length > MSG_MAX) return;
    let o;
    try {
      o = JSON.parse(msg);
    } catch {
      return;
    }
    const a = ws.deserializeAttachment() || {};
    const now = Date.now();
    if (now - (a.t || 0) > 5e3) {
      a.t = now;
      ws.serializeAttachment(a);
    }
    if (!o || typeof o.to !== "string") return;
    const tgt = this.live(o.to)[0];
    if (!tgt) {
      if (o.op === "conn") ws.send(JSON.stringify({ op: "nopeer", cid: o.cid, id: o.to }));
      return;
    }
    o.from = a.id;
    delete o.to;
    try {
      tgt.send(JSON.stringify(o));
    } catch {
    }
  }
  // Socket đã đóng/lỗi vẫn có thể còn trong danh sách một lúc: luôn lọc theo cờ 'gone'.
  live(tag) {
    return this.ctx.getWebSockets(tag).filter((w) => !(w.deserializeAttachment() || {}).gone);
  }
  webSocketClose(ws, code) {
    this.gone(ws);
    try {
      ws.close(code === 1005 ? 1e3 : code, "bye");
    } catch {
    }
  }
  webSocketError(ws) {
    this.gone(ws);
    try {
      ws.close(1011, "error");
    } catch {
    }
  }
  gone(ws) {
    const a = ws.deserializeAttachment() || {};
    if (!a.id || a.gone) return;
    a.gone = 1;
    try {
      ws.serializeAttachment(a);
    } catch {
    }
    const out = JSON.stringify({ op: "gone", id: a.id });
    for (const w of this.live()) if (w !== ws) try {
      w.send(out);
    } catch {
    }
  }
};
var worker_default = {
  async fetch(req, env) {
    const origin = req.headers.get("origin") || "";
    const okOrigin = ALLOW.test(origin);
    const cors = {
      "Access-Control-Allow-Origin": okOrigin ? origin : "https://kids.tway.dev",
      "Access-Control-Allow-Methods": "GET,PUT,OPTIONS",
      "Access-Control-Allow-Headers": "content-type",
      "Vary": "Origin"
    };
    const reply = /* @__PURE__ */ __name((body, status) => new Response(body, { status, headers: cors }), "reply");
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    const ws = new URL(req.url).pathname.match(/^\/ws\/([\w-]{1,64})$/);
    if (ws) {
      if (req.headers.get("upgrade") !== "websocket") return reply("expected websocket", 426);
      if (!okOrigin) return reply("forbidden", 403);
      if (!ISLAND_ID.test(ws[1])) return reply("not found", 404);
      return env.RELAY.get(env.RELAY.idFromName(ws[1])).fetch(req);
    }
    const m = new URL(req.url).pathname.match(/^\/(island|player)\/([\w-]{1,64})$/);
    if (!m || !["GET", "PUT"].includes(req.method)) return reply("not found", 404);
    const kind = m[1];
    const id = kind === "player" ? decodeURIComponent(m[2]).toUpperCase() : m[2];
    if (!(kind === "island" ? ISLAND_ID : PLAYER_ID).test(id)) return reply("not found", 404);
    if (req.method === "PUT") {
      if (!okOrigin) return reply("forbidden", 403);
      const len = Number(req.headers.get("content-length") || 0);
      if (len > LIMIT[kind]) return reply("too big", 413);
    }
    const name = kind === "island" ? id : "player:" + id;
    const stub = env.ISLAND.get(env.ISLAND.idFromName(name));
    const h = new Headers(req.headers);
    h.set("x-kind", kind);
    const fwd = new Request(req, { headers: h });
    const res = await stub.fetch(fwd);
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(cors)) headers.set(k, v);
    return new Response(res.body, { status: res.status, headers });
  }
};

// ../../../../tmp/wr/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../../tmp/wr/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-Sf1qt1/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// ../../../../tmp/wr/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-Sf1qt1/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  IslandRelay,
  IslandStore,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=worker.js.map
