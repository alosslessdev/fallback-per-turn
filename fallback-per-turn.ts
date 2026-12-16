// Retry the whole model fallback chain from the primary model on every turn.
type ModelsFacade = {
  current?: () => unknown;
  resolve?: (spec: string) => unknown;
};
type Ctx = { model?: unknown; models?: ModelsFacade };
type Pi = {
  on: (event: string, handler: (...args: unknown[]) => void | Promise<void>) => void;
  getThinkingLevel: () => unknown;
  setThinkingLevel: (level: unknown) => void;
  setModel: (model: unknown) => Promise<boolean>;
};
type FallbackEvent = { from?: string; to?: string; role?: string; reason?: string };

function splitSelector(selector: string): { model: string; level?: string } {
  const idx = selector.lastIndexOf(":");
  if (idx <= 0) return { model: selector };
  const suffix = selector.slice(idx + 1);
  const levels = ["off", "minimal", "low", "medium", "high", "xhigh", "max", "auto", "persistent"];
  if (!levels.includes(suffix)) return { model: selector };
  return { model: selector.slice(0, idx), level: suffix };
}

export default function (piUnknown: unknown) {
  const pi = piUnknown as Pi;
  let primaryModel: unknown = null;
  let primaryLevel: unknown = undefined;
  let onFallback = false;

  const captureFromCtx = (ctx: unknown) => {
    const c = ctx as Ctx | null;
    const live = c?.models?.current?.();
    if (live) primaryModel = live;
    else if (c?.model) primaryModel = c.model;
    try {
      const level = pi.getThinkingLevel();
      if (level !== undefined) primaryLevel = level;
    } catch {}
  };

  pi.on("session_start", async (_event: unknown, ctx: unknown) => {
    captureFromCtx(ctx);
    onFallback = false;
  });

  pi.on("retry_fallback_applied", (event: unknown, ctx: unknown) => {
    // Keep the first hop's source: later hops in the same turn report an
    // intermediate fallback as `from`, not the original primary.
    if (onFallback) return;
    onFallback = true;
    const e = event as FallbackEvent | null;
    if (e?.from) {
      const { model, level } = splitSelector(e.from);
      const c = ctx as Ctx | null;
      const resolved = c?.models?.resolve?.(model);
      if (resolved) primaryModel = resolved;
      if (level !== undefined) primaryLevel = level;
    }
  });

  pi.on("turn_start", async () => {
    if (!onFallback || !primaryModel) return;
    try {
      const switched = await pi.setModel(primaryModel);
      if (switched !== false && primaryLevel !== undefined) {
        pi.setThinkingLevel(primaryLevel);
      }
      if (switched !== false) onFallback = false;
    } catch {}
  });
}
