import { NavLink, useLocation } from 'react-router';
import { Moon, Sun, SwatchBook } from 'lucide-react';
import { BrandLogo } from '@/brand/BrandLogo';
import { NAV_ITEMS } from '@/app/nav';
import { useTheme } from '@/design/theme-provider';
import {
   Sidebar,
   SidebarContent,
   SidebarFooter,
   SidebarGroup,
   SidebarGroupContent,
   SidebarHeader,
   SidebarMenu,
   SidebarMenuButton,
   SidebarMenuItem,
   useSidebar,
} from '@/ui/sidebar';

/** Active nav item: theme accent text + icon (owner request 2026-11-28). Background stays surface-selected. */
const ACTIVE_ACCENT = 'data-[active=true]:text-accent-primary data-[active=true]:font-medium';

/** Circle pattern (sidebar.tsx, MIT) with else/ui tokens; nav from src/app/nav.ts. */
export function AppSidebar() {
   const { state } = useSidebar();
   const collapsed = state === 'collapsed';
   const { theme, toggle } = useTheme();
   const showGallery = import.meta.env.DEV || import.meta.env.VITE_SHOW_GALLERY === '1';
   const { pathname } = useLocation();
   const isActive = (to: string) => pathname === to || pathname.startsWith(to + '/');

   return (
      <Sidebar collapsible="icon" className="[&_[data-sidebar=sidebar]]:bg-surface-sidebar">
         <SidebarHeader className="h-(--header-row) justify-center px-3 group-data-[collapsible=icon]:px-2">
            <BrandLogo href="/today" size={collapsed ? 'sm' : 'md'} variant="signature" />
         </SidebarHeader>
         <SidebarContent>
            <SidebarGroup>
               <SidebarGroupContent>
                  <SidebarMenu>
                     {NAV_ITEMS.map((item) => (
                        <SidebarMenuItem key={item.to}>
                           {/* NavLink is the Slot target so the focusable <a> receives menu-button styles + focus ring */}
                           <SidebarMenuButton asChild isActive={isActive(item.to)} tooltip={item.label} className={ACTIVE_ACCENT}>
                              <NavLink to={item.to}>
                                 <item.icon aria-hidden />
                                 <span data-nav-label className="truncate" title={item.label}>
                                    {item.label}
                                 </span>
                              </NavLink>
                           </SidebarMenuButton>
                        </SidebarMenuItem>
                     ))}
                  </SidebarMenu>
               </SidebarGroupContent>
            </SidebarGroup>
         </SidebarContent>
         <SidebarFooter>
            <SidebarMenu>
               {showGallery && (
                  <SidebarMenuItem>
                     <SidebarMenuButton asChild isActive={isActive('/gallery')} tooltip="갤러리" className={ACTIVE_ACCENT}>
                        <NavLink to="/gallery">
                           <SwatchBook aria-hidden />
                           <span data-nav-label className="truncate" title="갤러리">
                              갤러리
                           </span>
                        </NavLink>
                     </SidebarMenuButton>
                  </SidebarMenuItem>
               )}
               <SidebarMenuItem>
                  <SidebarMenuButton
                     onClick={toggle}
                     tooltip={theme === 'dark' ? '라이트 테마로 전환' : '다크 테마로 전환'}
                  >
                     {theme === 'dark' ? <Sun aria-hidden /> : <Moon aria-hidden />}
                     <span data-nav-label className="truncate">
                        {theme === 'dark' ? '라이트 테마로 전환' : '다크 테마로 전환'}
                     </span>
                  </SidebarMenuButton>
               </SidebarMenuItem>
            </SidebarMenu>
         </SidebarFooter>
      </Sidebar>
   );
}
