import { screen, fireEvent, within } from '@testing-library/react';
import { renderScreen } from './render-screen';
import { fakeApi, EMPTY_API } from './fake-api';
import { project } from './api-fixtures';
import { TodayPage } from '@/features/today/TodayPage';
import { ProjectsPage } from '@/features/projects/ProjectsPage';

const PROJECTS = [project(1, { title: '비 오는 도시', stage: 'storyboard', nextStep: 'Shot 04 확인' }), project(2, { title: 'Why the sky is blue', mode: 'idea', stage: 'production' })];

describe('Today', () => {
   it('offers idea and raw-footage starts that both work', async () => {
      renderScreen(<TodayPage />);
      expect(screen.getByRole('link', { name: '아이디어에서 시작' })).toHaveAttribute('href', '/radar');
      fireEvent.click(screen.getByRole('button', { name: '촬영본에서 시작' }));
      expect(await screen.findByRole('dialog', { name: '새 프로젝트' })).toBeInTheDocument();
   });

   it('resume card links into the most recent project stage', async () => {
      fakeApi({ ...EMPTY_API, 'GET /api/projects': { projects: PROJECTS } });
      renderScreen(<TodayPage />);
      expect(await screen.findByRole('link', { name: /이어서 작업/ })).toHaveAttribute('href', `/projects/${PROJECTS[0].id}/storyboard`);
   });

   it('shows honest empty states and no fabricated costs', async () => {
      renderScreen(<TodayPage />);
      expect(await screen.findByRole('heading', { name: '아직 프로젝트가 없습니다' })).toBeInTheDocument();
      const jobs = screen.getByRole('region', { name: '작업' });
      expect(await within(jobs).findByText('아직 실행된 작업이 없습니다')).toBeInTheDocument();
      const cost = screen.getByRole('region', { name: '비용 · 시간' });
      expect(within(cost).getByText('기록 없음')).toBeInTheDocument();
      expect(cost.textContent).not.toMatch(/[₩$]|\d+\s?(원|USD|%)/);
   });
});

describe('Projects', () => {
   it('lists projects with links into their current stage', async () => {
      fakeApi({ ...EMPTY_API, 'GET /api/projects': { projects: PROJECTS } });
      renderScreen(<ProjectsPage />);
      expect(await screen.findByRole('link', { name: /비 오는 도시/ })).toHaveAttribute('href', `/projects/${PROJECTS[0].id}/storyboard`);
      expect(screen.getByRole('link', { name: /Why the sky is blue/ })).toHaveAttribute('href', `/projects/${PROJECTS[1].id}/production`);
   });

   it('an unmatched search shows the empty state', async () => {
      fakeApi({ ...EMPTY_API, 'GET /api/projects': { projects: PROJECTS } });
      renderScreen(<ProjectsPage />);
      await screen.findByRole('link', { name: /비 오는 도시/ });
      fireEvent.change(screen.getByRole('textbox', { name: '프로젝트 검색' }), { target: { value: '없는제목' } });
      expect(screen.getByRole('heading', { name: '조건에 맞는 프로젝트가 없습니다' })).toBeInTheDocument();
   });
});
