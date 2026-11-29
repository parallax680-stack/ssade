import React from 'react';
import {
  LayoutDashboard,
  Layers,
  CalendarDays,
  NotebookPen,
  Settings,
  Sun,
  Moon,
  Timer,
  Bot,
  X,
} from 'lucide-react';
import { NavTab, ThemeMode } from '../types';
import { formatStopwatch } from '../utils/dateUtils';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenAiCoach: () => void;
  activeTimerTitle: string | null;
  activeTimerSeconds: number;
  isTimerRunning: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Genel Bakış', icon: LayoutDashboard },
  { id: 'curriculum', label: 'Müfredat & Konular', icon: Layers },
  { id: 'planner', label: 'Haftalık Plan', icon: CalendarDays },
  { id: 'journal', label: 'Günlük & Analiz', icon: NotebookPen },
  { id: 'settings', label: 'Ayarlar (API)', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  theme,
  onToggleTheme,
  onOpenAiCoach,
  activeTimerTitle,
  activeTimerSeconds,
  isTimerRunning,
  mobileOpen,
  onCloseMobile,
}) => {
  const content = (
    <div className="flex h-full flex-col justify-between border-r border-[#e6e6e6] bg-[#fafafa] px-3 py-5 dark:border-[#232323] dark:bg-[#111111]">
      <div>
        <div className="mb-6 flex items-center justify-between px-2">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#00e0a0]" />
              <span className="font-mono-tech text-[10px] font-medium uppercase tracking-widest text-[#767676] dark:text-[#8f8f8f]">
                2027 Kokpit
              </span>
            </div>
            <h1 className="mt-0.5 text-base font-bold tracking-tight text-[#1b1818] dark:text-[#ededed]">
              ALES + MEB-AGS
            </h1>
          </div>
          <button
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-[#767676] hover:bg-[#efefef] lg:hidden dark:hover:bg-[#1e1e1e]"
            aria-label="Menüyü kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left text-[13px] font-medium transition-colors ${
                  active
                    ? 'bg-[#00e0a0]/20 text-[#1b1818] font-semibold dark:bg-[#00e0a0]/15 dark:text-[#00e0a0]'
                    : 'text-[#434343] hover:bg-[#efefef] hover:text-[#1b1818] dark:text-[#9a9a9a] dark:hover:bg-[#1e1e1e] dark:hover:text-[#ededed]'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#008a63] dark:text-[#00e0a0]' : ''}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2.5 pt-4">
        <button
          onClick={() => {
            onOpenAiCoach();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#1a1a1a] px-3 py-2.5 text-[13px] font-semibold text-white transition hover:bg-black dark:bg-[#00e0a0] dark:text-[#0b0b0b] dark:hover:bg-[#00c98f]"
        >
          <Bot className="h-4 w-4" />
          <span>AI Çalışma Koçu</span>
        </button>

        {activeTimerTitle && (
          <button
            onClick={() => {
              onSelectTab('dashboard');
              onCloseMobile();
            }}
            className="w-full rounded-[10px] border border-[#232323] bg-[#0b0b0b] p-3 text-left text-[#ededed] transition hover:border-[#00e0a0]/60"
          >
            <div className="flex items-center justify-between text-[11px] font-medium text-[#00e0a0]">
              <span className="font-mono-tech flex items-center gap-1.5 uppercase tracking-wider">
                <Timer className={`h-3.5 w-3.5 ${isTimerRunning ? 'animate-pulse' : ''}`} />
                {isTimerRunning ? 'Odak Aktif' : 'Duraklatıldı'}
              </span>
              <span className="font-mono-tech tabular-nums font-semibold">
                {formatStopwatch(activeTimerSeconds)}
              </span>
            </div>
            <p className="mt-1 truncate text-xs text-[#9a9a9a]">{activeTimerTitle}</p>
          </button>
        )}

        <button
          onClick={onToggleTheme}
          className="flex w-full items-center justify-between rounded-[10px] border border-[#e6e6e6] bg-white px-3 py-2 text-xs font-medium text-[#1b1818] transition hover:bg-[#efefef] dark:border-[#232323] dark:bg-[#151515] dark:text-[#ededed] dark:hover:bg-[#1e1e1e]"
        >
          <span className="flex items-center gap-2">
            {theme === 'dark' ? (
              <Moon className="h-3.5 w-3.5 text-[#00e0a0]" />
            ) : (
              <Sun className="h-3.5 w-3.5 text-[#008a63]" />
            )}
            {theme === 'dark' ? 'Obsidian Koyu' : 'Warm Stone Açık'}
          </span>
          <span className="font-mono-tech text-[10px] uppercase text-[#767676]">Değiştir</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-60 shrink-0 lg:block">{content}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={onCloseMobile} />
          <div className="relative z-10 w-72 max-w-[85vw]">{content}</div>
        </div>
      )}
    </>
  );
};
