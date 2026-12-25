import { test, expect } from '@playwright/test';
import { open } from './helpers';

// Real persistence flow against the isolated server. One project only (shared server/workspace).
test.describe.configure({ mode: 'serial' });
// Playwright requires an object pattern for the fixtures argument even when none are used.
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop-1440', 'real persistence flow runs once'));

const TITLE = `e2e 버스 창문 빗방울 ${Date.now()}`;

test('idea → project → brief → script approval → shots, all persisted across reload', async ({ page }) => {
   // idea
   await open(page, '/radar');
   await page.getByRole('button', { name: '새 아이디어' }).first().click();
   await page.getByRole('textbox', { name: '아이디어 제목' }).fill(TITLE);
   await page.getByRole('textbox', { name: '왜 흥미로운가' }).fill('창문에 맺힌 빛 번짐');
   await page.getByRole('button', { name: '추가', exact: true }).click();
   const inspector = page.locator('[data-slot="inspector"]');
   await expect(inspector.getByRole('heading', { name: TITLE })).toBeVisible();

   // promote
   await inspector.getByRole('button', { name: '프로젝트로 전환' }).click();
   await expect(page).toHaveURL(/\/projects\/[0-9a-f-]+\/brief$/);
   const projectUrl = page.url().replace(/\/brief$/, '');

   // brief
   await page.getByLabel('무드').fill('고요함, 따뜻한 마무리');
   await page.getByRole('button', { name: '저장', exact: true }).click();
   await expect(page.getByRole('button', { name: '저장됨' })).toBeVisible();

   // script v1 → approve → v2 keeps v1 approved
   await page.getByRole('tab', { name: '스크립트' }).click();
   await page.getByRole('textbox', { name: '스크립트 내용' }).fill('v1: 창문에 비가 맺힌다.');
   await page.getByRole('button', { name: '새 버전으로 저장' }).click();
   await page.getByRole('button', { name: '이 버전 승인' }).click();
   await expect(page.getByText('승인된 버전', { exact: true })).toBeVisible();
   await page.getByRole('textbox', { name: '스크립트 내용' }).fill('v2: 창문에 비가 맺히고 불빛이 번진다.');
   await page.getByRole('button', { name: '새 버전으로 저장' }).click();
   await expect(page.getByRole('combobox', { name: '스크립트 버전' })).toContainText('v2');
   await page.getByRole('combobox', { name: '스크립트 버전' }).click();
   await expect(page.getByRole('option', { name: 'v1 · 승인됨' })).toBeVisible();
   await page.keyboard.press('Escape');

   // shots + reorder
   await page.getByRole('tab', { name: '스토리보드' }).click();
   for (const t of ['창문 클로즈업', '거리 불빛', '버스 실내']) {
      await page.getByRole('textbox', { name: '새 샷 제목' }).fill(t);
      await page.getByRole('button', { name: '샷 추가' }).click();
      await expect(page.locator('[data-slot="shot-card"]').filter({ hasText: t })).toBeVisible();
   }
   await page.getByRole('button', { name: 'Shot 01 아래로 이동' }).click();
   await expect(page.locator('[data-slot="shot-card"]').first()).toContainText('거리 불빛');

   // reload: everything persisted
   await page.goto(`${projectUrl}/storyboard`);
   await expect(page.locator('[data-slot="shot-card"]').first()).toContainText('거리 불빛');
   await expect(page.getByText('3샷 · 총 9초')).toBeVisible();
   await page.goto(`${projectUrl}/brief`);
   await expect(page.getByLabel('무드')).toHaveValue('고요함, 따뜻한 마무리');
   await page.goto('/radar?view=ideas');
   await expect(page.getByRole('button', { name: new RegExp(TITLE) })).toContainText('프로젝트 진행 중');
});
