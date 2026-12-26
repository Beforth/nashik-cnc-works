'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import {
  Building2,
  Contact,
  ExternalLink,
  Factory,
  ImageIcon,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Star,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import AdminOverview from '@/src/components/AdminOverview';
import AdminEnquiries from '@/src/components/AdminEnquiries';
import AdminFeedback from '@/src/components/AdminFeedback';
import { AdminDetails, AdminHomePhotos } from '@/src/components/AdminHomeContent';
import { AdminGallery, AdminIndustries, AdminMachines, AdminServices } from '@/src/components/AdminContent';
import { AdminDialogProvider } from '@/src/components/admin/AdminDialogProvider';
import InstallApp from '@/src/components/admin/InstallApp';
import { Drawer, useReloadOnReturn } from '@/src/components/admin/ui';
import { adminFetch } from '@/src/lib/admin-api';
import { adminHref, goToAdmin } from '@/src/lib/admin-nav';
import { cn } from '@/src/lib/utils';
import { COMPANY } from '@/src/constants';

type Section = { id: string; label: string; icon: LucideIcon };

/** Names match the public website's menu. Ids are the `?tab=` values, kept stable for bookmarks. */
const NAV: { title?: string; items: Section[] }[] = [
  { items: [{ id: 'home', label: 'Overview', icon: LayoutDashboard }] },
  {
    title: 'Customers',
    items: [
      { id: 'enquiry', label: 'Enquiries', icon: MessageSquare },
      { id: 'feedback', label: 'Feedback', icon: Star },
    ],
  },
  {
    title: 'Website',
    items: [
      { id: 'gallery', label: 'Gallery', icon: ImageIcon },
      { id: 'expertise', label: 'Services', icon: Wrench },
      { id: 'infrastructure', label: 'Machines', icon: Factory },
      { id: 'industries', label: 'Industries', icon: Building2 },
      { id: 'photos', label: 'Home page photos', icon: Images },
      { id: 'details', label: 'Contact details', icon: Contact },
    ],
  },
];

const SECTIONS = NAV.flatMap((g) => g.items);
const PHONE_BAR = ['home', 'enquiry', 'gallery', 'feedback'];

function CountBadge({ count, className }: { count: number | null; className?: string }) {
  if (!count) return null;
  return (
    <span
      className={cn(
        'flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-700 px-1.5 text-xs font-bold tabular-nums text-white',
        className,
      )}
    >
      {count > 99 ? '99+' : count}
      <span className="sr-only"> new</span>
    </span>
  );
}

function NavLink({
  section,
  active,
  className,
  onNavigate,
  children,
}: {
  section: Section;
  active: boolean;
  className: string;
  onNavigate?: () => void;
  children: React.ReactNode;
}) {
  return (
    <a
      href={adminHref(section.id)}
      aria-current={active ? 'page' : undefined}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return; // let the browser open a new tab
        e.preventDefault();
        goToAdmin(section.id);
        window.scrollTo(0, 0);
        onNavigate?.();
      }}
      className={cn(
        'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-machine-orange',
        className,
      )}
    >
      {children}
    </a>
  );
}

const rowClass =
  'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-sm font-semibold text-navy hover:bg-bg-cloud lg:min-h-10';

function SideMenu({
  active,
  newCount,
  onNavigate,
}: {
  active: string;
  newCount: number | null;
  onNavigate?: () => void;
}) {
  async function logout() {
    await fetch('/api/admin/logout', { method: 'POST', credentials: 'include' });
    window.location.replace('/admin/login');
  }
  return (
    <div className="flex flex-1 flex-col">
      <nav aria-label="Admin sections" className="space-y-5">
        {NAV.map((group, i) => (
          <div key={group.title ?? i}>
            {group.title ? <p className="mb-1 px-3 text-xs font-bold text-muted-grey">{group.title}</p> : null}
            <ul className="space-y-0.5">
              {group.items.map((s) => {
                const isActive = s.id === active;
                return (
                  <li key={s.id}>
                    <NavLink
                      section={s}
                      active={isActive}
                      onNavigate={onNavigate}
                      className={cn(rowClass, isActive && 'bg-orange-light font-bold hover:bg-orange-light')}
                    >
                      <s.icon className={cn('h-4.5 w-4.5 shrink-0', isActive ? 'text-machine-orange' : 'text-muted-grey')} aria-hidden />
                      {s.label}
                      {s.id === 'enquiry' ? <CountBadge count={newCount} className="ml-auto" /> : null}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="mt-6 space-y-0.5 border-t border-border-grey pt-3 lg:mt-auto">
        <a href="/" target="_blank" rel="noopener noreferrer" className={rowClass}>
          <ExternalLink className="h-4.5 w-4.5 text-muted-grey" aria-hidden />
          View website
        </a>
        <InstallApp className={rowClass} />
        <button type="button" onClick={() => void logout()} className={rowClass}>
          <LogOut className="h-4.5 w-4.5 text-muted-grey" aria-hidden />
          Log out
        </button>
      </div>
    </div>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <Image src="/logo.png" alt="" width={120} height={40} className="h-7 w-auto shrink-0 object-contain" />
      <p className="text-sm font-extrabold leading-tight text-navy">{COMPANY.siteFullName}</p>
    </div>
  );
}

export default function AdminShell() {
  const tab = useSearchParams().get('tab');
  const active = SECTIONS.some((s) => s.id === tab) ? tab! : 'home';
  const [menuOpen, setMenuOpen] = useState(false);
  const [newCount, setNewCount] = useState<number | null>(null);

  /** Sections stay mounted after the first visit, so switching back is instant and keeps unsaved text. */
  const [visited, setVisited] = useState<ReadonlySet<string>>(() => new Set([active]));
  if (!visited.has(active)) setVisited(new Set(visited).add(active));

  /** Goes up when enquiries changed, so the badge and the Overview page load again. */
  const [version, setVersion] = useState(0);
  const enquiriesChanged = useCallback(() => setVersion((v) => v + 1), []);
  useReloadOnReturn(enquiriesChanged);

  useEffect(() => {
    adminFetch<{ total: number }>('/api/admin/enquiries?status=NEW&pageSize=1')
      .then((r) => setNewCount(r.total))
      .catch(() => {}); // only a badge; each page reports its own loading errors
  }, [version]);

  const pages: Record<string, React.ReactNode> = {
    home: <AdminOverview newCount={newCount} version={version} onRefresh={enquiriesChanged} />,
    enquiry: <AdminEnquiries active={active === 'enquiry'} onChange={enquiriesChanged} />,
    feedback: <AdminFeedback />,
    gallery: <AdminGallery />,
    expertise: <AdminServices />,
    infrastructure: <AdminMachines />,
    industries: <AdminIndustries />,
    photos: <AdminHomePhotos />,
    details: <AdminDetails />,
  };

  return (
    <AdminDialogProvider>
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col gap-6 overflow-y-auto border-r border-border-grey bg-white px-3 py-5 lg:flex">
        <div className="px-3">
          <Brand />
        </div>
        <SideMenu active={active} newCount={newCount} />
      </aside>

      <main tabIndex={-1} className="px-4 pb-24 outline-none lg:ml-60 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-6xl">
          {SECTIONS.filter((s) => visited.has(s.id)).map((s) => (
            <div key={s.id} hidden={s.id !== active}>
              {pages[s.id]}
            </div>
          ))}
        </div>
      </main>

      <nav
        aria-label="Main sections"
        // Hidden while the keyboard needs the room, and while the reply bar of an enquiry takes its place.
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border-grey bg-white pb-[env(safe-area-inset-bottom)] lg:hidden typing:hidden [body:has([data-reply-bar])_&]:hidden"
      >
        {PHONE_BAR.map((id) => {
          const s = SECTIONS.find((x) => x.id === id)!;
          const isActive = id === active;
          return (
            <NavLink
              key={id}
              section={s}
              active={isActive}
              className={cn(
                'relative flex h-16 flex-col items-center justify-center gap-1 text-xs tracking-tighter',
                isActive ? 'font-extrabold text-navy' : 'font-semibold text-muted-grey',
              )}
            >
              <s.icon className={cn('h-5 w-5', isActive && 'text-machine-orange')} aria-hidden />
              {s.label}
              {id === 'enquiry' ? <CountBadge count={newCount} className="absolute left-1/2 top-1.5 ml-1.5" /> : null}
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-haspopup="dialog"
          className={cn(
            'flex h-16 flex-col items-center justify-center gap-1 text-xs tracking-tighter focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-machine-orange',
            PHONE_BAR.includes(active) ? 'font-semibold text-muted-grey' : 'font-extrabold text-navy',
          )}
        >
          <Menu className={cn('h-5 w-5', !PHONE_BAR.includes(active) && 'text-machine-orange')} aria-hidden />
          More
        </button>
      </nav>

      {menuOpen ? (
        <Drawer title="Menu" onClose={() => setMenuOpen(false)}>
          <div className="mb-5 px-3">
            <Brand />
          </div>
          <SideMenu active={active} newCount={newCount} onNavigate={() => setMenuOpen(false)} />
        </Drawer>
      ) : null}
    </AdminDialogProvider>
  );
}
