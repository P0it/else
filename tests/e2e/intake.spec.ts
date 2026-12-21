import { test, expect } from '@playwright/test';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { open } from './helpers';

// Footage-first start (owner feedback 2026-12-22): a "촬영본 → 편집" project opens in the edit stage, and a file
// from the computer can be uploaded straight into the clip list (copied into workspace/uploads, then imported).
test.describe.configure({ mode: 'serial' });
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop-1440', 'real upload flow runs once'));

const EDIT = path.resolve('test-results', 'e2e-env', 'media', 'edit');

test('a footage project opens in edit, and an uploaded video becomes the first clip', async ({ page }) => {
   await open(page, '/projects');
   await page.getByRole('button', { name: '새 프로젝트' }).first().click();
   const dialog = page.getByRole('dialog', { name: '새 프로젝트' });
   await dialog.getByLabel('프로젝트 제목').fill(`e2e 촬영본 ${Date.now()}`);
   await dialog.getByLabel('시작 방식').click();
   await page.getByRole('option', { name: '촬영본 → 편집' }).click();
   await expect(dialog.getByText('바로 편집 단계에서 시작합니다')).toBeVisible();
   await dialog.getByRole('button', { name: '만들기' }).click();

   await expect(page).toHaveURL(/\/projects\/[^/]+\/edit$/);
   await expect(page.getByRole('heading', { name: '클립이 없습니다' })).toBeVisible();
   await page.getByRole('button', { name: '클립 추가' }).last().click();
   const source = page.getByRole('dialog', { name: '클립 추가' });
   await expect(source.getByRole('button', { name: '파일 올리기' })).toBeVisible();
   expect((await new AxeBuilder({ page }).include('[role="dialog"]').analyze()).violations).toEqual([]);

   await source.getByTestId('upload-input').setInputFiles(path.join(EDIT, 'talk-pause.mp4'));
   await expect(source).toBeHidden({ timeout: 30000 });
   await expect(page.getByRole('heading', { name: '클립 1개' })).toBeVisible();
   await expect(page.getByRole('list', { name: '클립 순서' })).toContainText('talk-pause.mp4');
});

test('library: upload from the computer next to "폴더에서 가져오기"', async ({ page }) => {
   await open(page, '/library');
   await expect(page.getByRole('button', { name: '폴더에서 가져오기' }).first()).toBeVisible();
   await page.getByTestId('upload-input').first().setInputFiles(path.join(EDIT, 'neon-alley.mp4'));
   await expect(page.getByText('라이브러리에 1개를 넣었습니다')).toBeVisible({ timeout: 30000 });
   await expect(page.getByText('neon-alley.mp4').first()).toBeVisible();
});
