// Retry the whole model fallback chain from the primary model on every turn.
type Ctx = { model?: unknown };
type Pi = {
  on: (event: string, handler: (...args: unknown[]) => void | Promise<void>) => void;
  getThinkingLevel: () => unknown;
  setThinkingLevel: (level: unknown) => void;
  setModel: (model: unknown) => Promise<void>;
};

export default function (piUnknown: unknown) {
  const pi = piUnknown as Pi;
  let primaryModel: unknown = null;
  let primaryLevel: unknown = undefined;
  let onFallback = false;

  const capturePrimary = (ctx: unknown) => {
    const c = ctx as Ctx | null;
    if (c?.model) primaryModel = c.model;
    try { primaryLevel = pi.getThinkingLevel(); } catch {}
  };

  pi.on("session_start", async (_event: unknown, ctx: unknown) => {
    capturePrimary(ctx);
    onFallback = false;
  });

  pi.on("model_change", async (_event: unknown, ctx: unknown) => {
    capturePrimary(ctx);
    onFallback = false;
  });

  pi.on("retry_fallback_applied", () => {
    onFallback = true;
  });

  pi.on("turn_start", async () => {
    if (!onFallback || !primaryModel) return;
    try { await pi.setModel(primaryModel); } catch {}
    try {
      if (primaryLevel !== undefined) pi.setThinkingLevel(primaryLevel);
    } catch {}
    onFallback = false;
  });
}
