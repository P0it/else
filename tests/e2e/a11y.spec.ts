import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open } from './helpers';

const PAGES = ['/today?theme=dark', '/today?theme=light', '/gallery?theme=dark', '/gallery?theme=light'];

for (const path of PAGES) {
   test(`axe: no serious/critical violations on ${path}`, async ({ page }) => {
      await open(page, path);
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const blocking = results.violations
         .filter((v) => v.impact === 'serious' || v.impact === 'critical')
         .map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.slice(0, 5).map((n) => n.target.join(' ') + ' :: ' + (n.failureSummary ?? '').split('\n')[1]) }));
      expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
   });
}
