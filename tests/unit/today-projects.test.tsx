import { screen, fireEvent, within } from '@testing-library/react';
import { renderScreen } from './render-screen';
import { TodayPage } from '@/features/today/TodayPage';
import { ProjectsPage } from '@/features/projects/ProjectsPage';
import { PROJECTS } from '@/features/fixtures';

describe('Today', () => {
   it('offers one primary create path that really navigates, and an honest pending raw-footage path', () => {
      renderScreen(<TodayPage />);
      expect(screen.getByRole('link', { name: '아이디어에서 시작' })).toHaveAttribute('href', '/radar');
      expect(screen.getByRole('button', { name: /촬영본에서 시작/ })).toHaveAttribute('aria-disabled', 'true');
   });

   it('resume card links into the most recent project stage', () => {
      renderScreen(<TodayPage />);
      expect(screen.getByRole('link', { name: /이어서 작업/ })).toHaveAttribute('href', '/projects/rain-city/storyboard');
   });

   it('shows no fabricated jobs or costs', async () => {
      renderScreen(<TodayPage />);
      const jobs = screen.getByRole('region', { name: '작업' });
      expect(await within(jobs).findByText('아직 실행된 작업이 없습니다')).toBeInTheDocument();
      const cost = screen.getByRole('region', { name: '비용 · 시간' });
      expect(within(cost).getByText('기록 없음')).toBeInTheDocument();
      expect(cost.textContent).not.toMatch(/[₩$]|\d+\s?(원|USD|%)/);
   });
});

describe('Projects', () => {
   it('lists every demo project with a link into its current stage', () => {
      renderScreen(<ProjectsPage />);
      for (const p of PROJECTS) expect(screen.getByRole('link', { name: new RegExp(p.title) })).toHaveAttribute('href', `/projects/${p.id}/${p.stage}`);
   });

   it('search narrows the list and an unmatched search shows the empty state', () => {
      renderScreen(<ProjectsPage />);
      fireEvent.change(screen.getByRole('textbox', { name: '프로젝트 검색' }), { target: { value: 'sky' } });
      expect(screen.getAllByRole('link', { name: /sky|Sky/ })).toHaveLength(1);
      fireEvent.change(screen.getByRole('textbox', { name: '프로젝트 검색' }), { target: { value: '없는제목' } });
      expect(screen.getByRole('heading', { name: '조건에 맞는 프로젝트가 없습니다' })).toBeInTheDocument();
   });
});
