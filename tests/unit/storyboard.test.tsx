import { screen, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderScreen } from './render-screen';
import { ProjectWorkspace } from '@/features/project/ProjectWorkspace';

const PATH = '/projects/:projectId/:stage';
const order = () => [...document.querySelectorAll('[data-slot="shot-card"]')].map((el) => el.getAttribute('data-shot-id'));

it('moving a shot down reorders the storyboard', () => {
   renderScreen(<ProjectWorkspace />, { path: PATH, at: '/projects/rain-city/storyboard' });
   expect(order().slice(0, 2)).toEqual(['rc-01', 'rc-02']);
   fireEvent.click(screen.getByRole('button', { name: 'Shot 01 아래로 이동' }));
   expect(order().slice(0, 2)).toEqual(['rc-02', 'rc-01']);
});

it('total duration is computed from the shots, not invented', () => {
   renderScreen(<ProjectWorkspace />, { path: PATH, at: '/projects/rain-city/storyboard' });
   expect(screen.getByText('6샷 · 총 38초')).toBeInTheDocument();
});

it('selecting a production candidate does not approve it; approval needs confirmation', async () => {
   const user = userEvent.setup();
   renderScreen(<ProjectWorkspace />, { path: PATH, at: '/projects/sky-blue/production' });
   const group = screen.getByRole('radiogroup', { name: 'Shot 02 후보' });
   const radios = within(group).getAllByRole('radio');
   await user.click(radios[1]);
   expect(radios[1]).toHaveAttribute('aria-checked', 'true');
   expect(within(group).queryByText('승인됨')).toBeNull();
   await user.click(screen.getByRole('button', { name: 'Shot 02 선택한 후보 승인' }));
   const confirm = screen.getByRole('alertdialog', { name: '이 후보를 승인할까요?' });
   await user.click(within(confirm).getByRole('button', { name: '승인' }));
   expect(within(screen.getByRole('radiogroup', { name: 'Shot 02 후보' })).getByText('승인됨')).toBeInTheDocument();
});

it('stage tabs switch the artifact view', async () => {
   const user = userEvent.setup();
   renderScreen(<ProjectWorkspace />, { path: PATH, at: '/projects/rain-city/storyboard' });
   await user.click(screen.getByRole('tab', { name: '브리프' }));
   expect(screen.getByRole('tab', { name: '브리프' })).toHaveAttribute('aria-selected', 'true');
   expect(screen.getByText('도시 산책 영상을 즐기는 글로벌 시청자')).toBeInTheDocument();
});

it('edit stage is honest about not being connected yet', () => {
   renderScreen(<ProjectWorkspace />, { path: PATH, at: '/projects/rain-city/edit' });
   expect(screen.getByRole('heading', { name: '편집은 M3에서 연결됩니다' })).toBeInTheDocument();
});

it('unknown project shows a not-found state', () => {
   renderScreen(<ProjectWorkspace />, { path: PATH, at: '/projects/nope/brief' });
   expect(screen.getByRole('heading', { name: '프로젝트를 찾을 수 없습니다' })).toBeInTheDocument();
});
