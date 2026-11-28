import { NavLink } from 'react-router';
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

/** Circle pattern (sidebar.tsx, MIT) with else/ui tokens; nav from src/app/nav.ts. */
export function AppSidebar() {
   const { state } = useSidebar();
   const collapsed = state === 'collapsed';
   const { theme, toggle } = useTheme();
   const showGallery = import.meta.env.DEV || import.meta.env.VITE_SHOW_GALLERY === '1';

   return (
      <Sidebar collapsible="icon">
         <SidebarHeader className="h-(--header-row) justify-center px-3 group-data-[collapsible=icon]:px-2">
            <BrandLogo href="/today" size={collapsed ? 'sm' : 'md'} variant="signature" />
         </SidebarHeader>
         <SidebarContent>
            <SidebarGroup>
               <SidebarGroupContent>
                  <SidebarMenu>
                     {NAV_ITEMS.map((item) => (
                        <SidebarMenuItem key={item.to}>
                           <NavLink to={item.to} end={false}>
                              {({ isActive }) => (
                                 <SidebarMenuButton asChild isActive={isActive} tooltip={item.label}>
                                    <span>
                                       <item.icon aria-hidden />
                                       <span data-nav-label className="truncate" title={item.label}>
                                          {item.label}
                                       </span>
                                    </span>
                                 </SidebarMenuButton>
                              )}
                           </NavLink>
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
                     <NavLink to="/gallery">
                        {({ isActive }) => (
                           <SidebarMenuButton asChild isActive={isActive} tooltip="갤러리">
                              <span>
                                 <SwatchBook aria-hidden />
                                 <span data-nav-label className="truncate" title="갤러리">
                                    갤러리
                                 </span>
                              </span>
                           </SidebarMenuButton>
                        )}
                     </NavLink>
                  </SidebarMenuItem>
               )}
               <SidebarMenuItem>
                  <SidebarMenuButton
                     onClick={toggle}
                     tooltip={theme === 'dark' ? '라이트 테마로' : '다크 테마로'}
                     aria-label={theme === 'dark' ? '라이트 테마로 전환' : '다크 테마로 전환'}
                  >
                     {theme === 'dark' ? <Sun aria-hidden /> : <Moon aria-hidden />}
                     <span data-nav-label className="truncate">
                        {theme === 'dark' ? '라이트 테마' : '다크 테마'}
                     </span>
                  </SidebarMenuButton>
               </SidebarMenuItem>
            </SidebarMenu>
         </SidebarFooter>
      </Sidebar>
   );
}
