// @vitest-environment node
import { beforeAll, describe, it, expect } from 'vitest';
import { ESLint } from 'eslint';

const eslint = new ESLint({ cwd: process.cwd() });

async function ruleErrors(code: string, filePath = 'src/features/demo/Demo.tsx') {
   const [res] = await eslint.lintText(code, { filePath });
   return res.messages.filter((m) => m.ruleId === 'else-ui/no-raw-visual-values');
}

describe('else-ui/no-raw-visual-values', () => {
   // The first lint loads the whole config (plugins, TypeScript parser): pay that once, outside the per-test timeout.
   beforeAll(() => eslint.lintText('export {};', { filePath: 'src/features/demo/Warmup.tsx' }), 120_000);

   it('flags arbitrary hex background class', async () => {
      expect(await ruleErrors(`export const A = () => <div className="bg-[#121214]" />;`)).toHaveLength(1);
   });
   it('flags arbitrary font size class', async () => {
      expect(await ruleErrors(`export const A = () => <div className="text-[13px]" />;`)).toHaveLength(1);
   });
   it('flags arbitrary radius and shadow inside cn()', async () => {
      const code = `import { cn } from '@/lib/cn'; export const A = () => <div className={cn('rounded-[7px]', true && 'shadow-[0_0_4px_red]')} />;`;
      expect(await ruleErrors(code)).toHaveLength(2);
   });
   it('flags raw Tailwind palette colors', async () => {
      expect(await ruleErrors(`export const A = () => <div className="bg-violet-500 text-white" />;`)).toHaveLength(2);
   });
   it('flags raw color in inline style', async () => {
      expect(await ruleErrors(`export const A = () => <div style={{ color: '#fff' }} />;`)).toHaveLength(1);
   });
   it('flags non-token identifier in inline style color props', async () => {
      expect(await ruleErrors(`const c = 'red'; export const A = () => <div style={{ backgroundColor: c, fontSize: 13 }} />;`)).toHaveLength(2);
   });
   it('allows token utilities, geometry arbitrary values, and var() references', async () => {
      const code = `export const A = () => <div className="bg-surface text-text-muted rounded-card aspect-[16/9] w-[900px] grid-cols-[180px_1fr] bg-[var(--surface)]" style={{ background: 'var(--accent-primary)', fontWeight: 600 }} />;`;
      expect(await ruleErrors(code)).toHaveLength(0);
   });
   it('allows hex text in non-style strings such as labels', async () => {
      expect(await ruleErrors(`export const A = () => <span title="Periwinkle #A8B4FF">x</span>;`)).toHaveLength(0);
   });
   it('does not apply to vendored primitives or design tokens', async () => {
      expect(await ruleErrors(`export const A = () => <div className="bg-[#fff] text-white" />;`, 'src/ui/x.tsx')).toHaveLength(0);
      expect(await ruleErrors(`export const t = { a: '#fff' };`, 'src/design/x.ts')).toHaveLength(0);
   });
});
