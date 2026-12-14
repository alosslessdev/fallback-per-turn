# fallback-per-turn

omp extension: restores the primary model at the start of each turn so the
whole configured fallback chain is re-evaluated every turn instead of staying
on a fallback for the rest of the session.

Install: copy `fallback-per-turn.ts` into `~/.omp/agent/extensions/`.
