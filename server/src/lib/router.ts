import { Router as expressRouter, type NextFunction, type Request, type RequestHandler, type Response } from 'express';

/**
 * Express 4 doesn't catch rejected promises from async handlers: the rejection
 * goes unhandled and Node kills the whole process (on Vercel, the instance and
 * every request running on it). This Router forwards those errors to `next`,
 * where the central error handler in app.ts answers with a safe 500.
 */
type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

const wrap = (h: unknown): unknown => {
  if (typeof h !== 'function' || h.length === 4) return h; // leave error handlers alone
  const fn = h as RequestHandler;
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const out = fn(req, res, next) as unknown;
      if (out && typeof (out as Promise<unknown>).catch === 'function') (out as Promise<unknown>).catch(next);
    } catch (e) {
      next(e);
    }
  };
};

export function Router() {
  const router = expressRouter();
  for (const m of ['get', 'post', 'put', 'patch', 'delete'] as Method[]) {
    const original = router[m].bind(router) as (...args: unknown[]) => unknown;
    (router as unknown as Record<Method, unknown>)[m] = (path: unknown, ...handlers: unknown[]) => original(path, ...handlers.flat().map(wrap));
  }
  return router;
}

/**
 * A string that is safe to use as a single Firestore document id: non-empty,
 * no `/` (which would address a different collection or sub-document), not
 * `.`/`..`, not the reserved `__x__` form, and of sane length.
 */
export function isDocId(v: unknown): v is string {
  return typeof v === 'string' && v.length > 0 && v.length <= 200 && !v.includes('/') && v !== '.' && v !== '..' && !/^__.*__$/.test(v);
}
