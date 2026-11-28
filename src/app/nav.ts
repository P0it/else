import { FolderKanban, Images, ListChecks, Radar, Settings, Sun, type LucideIcon } from 'lucide-react';

export type NavItem = { to: string; label: string; labelEn: string; icon: LucideIcon };

/** Sidebar IA — PRD §5: Today / Creative Radar / Projects / Library / Jobs / Settings. */
export const NAV_ITEMS: NavItem[] = [
   { to: '/today', label: '오늘', labelEn: 'Today', icon: Sun },
   { to: '/radar', label: '크리에이티브 레이더', labelEn: 'Creative Radar', icon: Radar },
   { to: '/projects', label: '프로젝트', labelEn: 'Projects', icon: FolderKanban },
   { to: '/library', label: '라이브러리', labelEn: 'Library', icon: Images },
   { to: '/jobs', label: '작업', labelEn: 'Jobs', icon: ListChecks },
   { to: '/settings', label: '설정', labelEn: 'Settings', icon: Settings },
];
