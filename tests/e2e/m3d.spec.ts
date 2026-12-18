import { test, expect, type APIRequestContext } from '@playwright/test';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { open } from './helpers';

// Sound flow (narration file, this PC's voice, music, ducking, original level) against the isolated server.
test.describe.configure({ mode: 'serial' });
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop-1440', 'real render flow runs once'));

const MEDIA = path.resolve('test-results', 'e2e-env', 'media');
const ORIGIN = { origin: 'http://127.0.0.1:5183' };
let projectId = '';

async function waitJob(request: APIRequestContext, id: string) {
   for (let i = 0; i < 300; i++) {
      const j = await (await request.get(`/api/jobs/${id}`)).json();
      if (['succeeded', 'failed', 'canceled'].includes(j.status)) return j;
      await new Promise((r) => setTimeout(r, 200));
   }
   throw new Error('job timeout');
}

test('setup: sound sources in the library and a saved one-clip edit', async ({ request }) => {
   const files = [path.join(MEDIA, 'edit', 'neon-alley.mp4'), path.join(MEDIA, 'audio', 'narration-en.wav'), path.join(MEDIA, 'audio', 'music-tone.mp3')];
   const imp = await request.post('/api/assets/import', { headers: ORIGIN, data: { paths: files } });
   expect((await waitJob(request, (await imp.json()).jobId)).status).toBe('succeeded');
   const asset = ((await (await request.get('/api/assets')).json()).assets as { id: string; name: string }[]).find((a) => a.name === 'neon-alley.mp4')!;
   projectId = (await (await request.post('/api/projects', { headers: ORIGIN, data: { title: `e2e 소리 ${Date.now()}`, mode: 'raw' } })).json()).id;
   expect((await request.post(`/api/projects/${projectId}/edits`, { headers: ORIGIN, data: { clips: [{ id: 'c1', assetId: asset.id, inSec: 0, outSec: 4 }] } })).status()).toBe(201);
});

test('add narration and music, make an AI voice on this PC, mute the original, save v2 and render', async ({ page }) => {
   await open(page, `/projects/${projectId}/edit`);
   const panel = page.getByRole('region', { name: '소리' });
   await expect(panel).toBeVisible();
   await expect(panel.getByLabel('내레이션이 나올 때 음악 줄이기')).toBeDisabled();

   await panel.getByRole('button', { name: '음악 넣기' }).click();
   const pick = page.getByRole('dialog', { name: '배경음악 넣기' });
   await expect(pick.getByRole('button', { name: 'narration-en.wav 넣기' })).toBeVisible();
   await expect(pick.getByRole('button', { name: 'neon-alley.mp4 넣기' })).toHaveCount(0); // a video without sound is not offered
   await pick.getByRole('button', { name: 'music-tone.mp3 넣기' }).click();
   const music = panel.getByRole('list', { name: '배경음악 목록' });
   await expect(music).toContainText('music-tone.mp3');
   await expect(music).toContainText('권리 메모 없음');
   await expect(music.getByLabel('원본 끝')).toHaveValue('4'); // trimmed to the 4 s edit
   await expect(music.getByLabel('볼륨(dB)')).toHaveValue('-6');

   await panel.getByRole('button', { name: '오디오 파일 넣기' }).click();
   await page.getByRole('dialog', { name: '내레이션 넣기' }).getByRole('button', { name: 'narration-en.wav 넣기' }).click();
   const voice = panel.getByRole('list', { name: '내레이션 목록' });
   await expect(voice.getByRole('listitem')).toHaveCount(1);
   await expect(panel.getByLabel('내레이션이 나올 때 음악 줄이기')).toBeChecked();

   // a narration starting after the end blocks saving
   await voice.getByLabel('편집 위치(초)').fill('5');
   await voice.getByLabel('편집 위치(초)').blur();
   await expect(panel.getByText(/내레이션 01: 시작이 편집 길이\(4\.00초\) 뒤입니다/)).toBeVisible();
   await expect(page.getByRole('button', { name: '버전 저장' })).toBeDisabled();
   await voice.getByLabel('편집 위치(초)').fill('0.5');
   await voice.getByLabel('편집 위치(초)').blur();
   await voice.getByLabel('원본 끝').fill('3');
   await voice.getByLabel('원본 끝').blur();

   // AI voice dialog: this PC's voices (free) and the outside-service hand-off
   await panel.getByRole('button', { name: 'AI 음성 만들기' }).click();
   const dlg = page.getByRole('dialog', { name: 'AI 음성 만들기' });
   await expect(dlg.getByRole('region', { name: '외부 음성 서비스' })).toContainText('ElevenLabs');
   const local = dlg.getByRole('region', { name: '이 PC 음성' });
   await expect(local.getByText('설치된 음성을 읽는 중…')).toBeHidden({ timeout: 30000 });
   const canSynthesize = await local.getByRole('button', { name: '음성 만들기' }).isVisible();
   if (canSynthesize) {
      await dlg.getByLabel(/읽을 내용/).fill('막차가 떠난다.');
      await local.getByRole('button', { name: '음성 만들기' }).click();
      await expect(dlg).toBeHidden();
      await expect(voice.getByRole('listitem')).toHaveCount(2, { timeout: 60000 }); // added to the narration track when ready
      await expect(voice).toContainText('.wav');
   } else {
      await dlg.getByRole('button', { name: '닫기' }).first().click();
   }

   await panel.getByLabel('클립 원래 소리').click();
   await page.getByRole('option', { name: '끄기' }).click();

   const results = await new AxeBuilder({ page }).include('main').analyze();
   expect(results.violations.map((v) => v.id)).toEqual([]);

   // the synthesized narration may run past the 4 s edit; keep only valid tracks
   if (canSynthesize) {
      const second = voice.getByRole('listitem').nth(1);
      await second.getByLabel('편집 위치(초)').fill('2');
      await second.getByLabel('편집 위치(초)').blur();
   }
   await page.getByRole('button', { name: '버전 저장' }).click();
   await expect(page.getByText('저장됨', { exact: true })).toBeVisible();
   await page.getByRole('combobox', { name: '화면 비율 · 해상도' }).click();
   await page.getByRole('option', { name: '16:9 · 720p' }).click();
   await page.getByRole('button', { name: 'v2 렌더' }).click();
   await expect(page.getByRole('list', { name: '렌더 결과' }).getByRole('listitem')).toHaveCount(1, { timeout: 90000 });

   // reload keeps the sound settings of v2
   await page.reload();
   await expect(page.getByRole('list', { name: '배경음악 목록' })).toContainText('music-tone.mp3');
   await expect(page.getByLabel('클립 원래 소리')).toContainText('끄기');
});
