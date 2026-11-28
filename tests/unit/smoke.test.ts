import { describe, it, expect } from 'vitest';
import { routes } from '@/app/router';

describe('router', () => {
   it('exposes gallery and six primary routes', () => {
      const paths = routes.flatMap((r) => (r.children ?? []).map((c) => c.path).concat(r.path));
      for (const p of ['/today', '/radar', '/projects', '/library', '/jobs', '/settings', '/gallery/*']) {
         expect(paths).toContain(p);
      }
   });
});
