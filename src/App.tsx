import { useState } from 'react';
import { Menu, Bot } from 'lucide-react';
import { NavTab } from './types';
import { useAppStore } from './hooks/useAppStore';
import { Sidebar } from './components/Sidebar';
import { TopicDetailDrawer } from './components/TopicDetailDrawer';
import { AiCoachDrawer } from './components/AiCoachDrawer';
import { DashboardPage } from './pages/DashboardPage';
import { TopicPoolPage } from './pages/TopicPoolPage';
import { WeeklyPlannerPage } from './pages/WeeklyPlannerPage';
import { JournalAnalyticsPage } from './pages/JournalAnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  const store = useAppStore();
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [aiCoachOpen, setAiCoachOpen] = useState(false);

  const selectedTopic = selectedTopicId
    ? store.curriculum.topics.find((t) => t.id === selectedTopicId) ?? null
    : null;
  const selectedSubject = selectedTopic
    ? store.curriculum.subjects.find((s) => s.id === selectedTopic.subjectId) ?? null
    : null;
  const selectedProgress = selectedTopic
    ? store.getTopicProgress(selectedTopic.id)
    : null;

  const activeTimerTopic = store.userState.timer.topicId
    ? store.curriculum.topics.find((t) => t.id === store.userState.timer.topicId)
    : null;

  return (
    <div className="flex min-h-screen bg-[#eceaeb] text-[#1b1818] dark:bg-[#0b0b0b] dark:text-[#ededed]">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        theme={store.userState.settings.theme}
        onToggleTheme={() =>
          store.updateSettings({
            theme: store.userState.settings.theme === 'dark' ? 'light' : 'dark',
          })
        }
        onOpenAiCoach={() => setAiCoachOpen(true)}
        activeTimerTitle={activeTimerTopic?.title ?? null}
        activeTimerSeconds={store.getElapsedTimerSeconds()}
        isTimerRunning={store.userState.timer.isRunning}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <header className="flex items-center justify-between border-b border-[#e6e6e6] bg-[#fafafa] px-4 py-3 lg:hidden dark:border-[#232323] dark:bg-[#111111]">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="rounded-lg p-1.5 text-[#434343] hover:bg-[#efefef] dark:text-[#9a9a9a] dark:hover:bg-[#1e1e1e]"
            aria-label="Menüyü aç"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-bold tracking-tight">2027 ALES + MEB-AGS</span>
          <button
            onClick={() => setAiCoachOpen(true)}
            className="inline-flex items-center gap-1 rounded-[8px] bg-[#1a1a1a] px-2.5 py-1 text-xs font-semibold text-white dark:bg-[#00e0a0] dark:text-[#0b0b0b]"
          >
            <Bot className="h-3.5 w-3.5" /> Koç
          </button>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          {activeTab === 'dashboard' && (
            <DashboardPage
              curriculum={store.curriculum}
              progressMap={store.userState.progress}
              weeklyPlans={store.userState.weeklyPlans}
              settings={store.userState.settings}
              timer={store.userState.timer}
              elapsedSeconds={store.getElapsedTimerSeconds()}
              onUpdateSettings={store.updateSettings}
              onStartTimer={store.startTimer}
              onPauseTimer={store.pauseTimer}
              onResumeTimer={store.resumeTimer}
              onFinishTimer={store.finishTimer}
              onDiscardTimer={store.discardTimer}
              onToggleReview={store.toggleTopicReview}
              onUpdateReviewDate={store.updateReviewDueDate}
              onSelectTopic={(t) => setSelectedTopicId(t.id)}
            />
          )}

          {activeTab === 'curriculum' && (
            <TopicPoolPage
              curriculum={store.curriculum}
              progressMap={store.userState.progress}
              settings={store.userState.settings}
              onSelectTopic={(t) => setSelectedTopicId(t.id)}
              onUpdateTopicStatus={store.updateTopicStatus}
              onUpdateSettings={store.updateSettings}
              onAddSubject={store.addSubject}
              onUpdateSubject={store.updateSubject}
              onDeleteSubject={store.deleteSubject}
              onAddTopic={store.addTopic}
              onUpdateTopic={store.updateTopic}
              onMoveTopic={store.moveTopic}
              onDeleteTopic={store.deleteTopic}
            />
          )}

          {activeTab === 'planner' && (
            <WeeklyPlannerPage
              curriculum={store.curriculum}
              progressMap={store.userState.progress}
              weeklyPlans={store.userState.weeklyPlans}
              weeklyDayConfigs={store.userState.weeklyDayConfigs}
              settings={store.userState.settings}
              onAddPlanItem={store.addWeeklyPlanItem}
              onUpdatePlanItem={store.updateWeeklyPlanItem}
              onDeletePlanItem={store.deleteWeeklyPlanItem}
              onSetDayConfig={store.setWeeklyDayConfig}
              onApiError={(msg) => store.updateSettings({ lastApiError: msg })}
            />
          )}

          {activeTab === 'journal' && (
            <JournalAnalyticsPage
              curriculum={store.curriculum}
              progressMap={store.userState.progress}
              logs={store.userState.logs}
              settings={store.userState.settings}
              onAddLog={store.addStudyLog}
              onUpdateLog={store.updateStudyLog}
              onDeleteLog={store.deleteStudyLog}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsPage
              curriculum={store.curriculum}
              userState={store.userState}
              onUpdateSettings={store.updateSettings}
              onRestoreBackup={store.restoreBackup}
              onResetCurriculum={store.resetCurriculumToDefault}
              onClearUserData={store.clearAllUserData}
            />
          )}
        </main>
      </div>

      <TopicDetailDrawer
        topic={selectedTopic}
        subject={selectedSubject}
        progress={selectedProgress}
        settings={store.userState.settings}
        isTimerActiveHere={store.userState.timer.topicId === selectedTopic?.id}
        onClose={() => setSelectedTopicId(null)}
        onUpdateStatus={store.updateTopicStatus}
        onToggleReview={store.toggleTopicReview}
        onUpdateReviewDate={store.updateReviewDueDate}
        onToggleSubtopic={store.toggleSubtopic}
        onUpdateNote={store.updateTopicNote}
        onUpdateAiContent={store.updateTopicAiContent}
        onStartTimer={(topicId) => {
          store.startTimer(topicId);
          setActiveTab('dashboard');
        }}
        onApiError={(msg) => store.updateSettings({ lastApiError: msg })}
      />

      <AiCoachDrawer
        open={aiCoachOpen}
        onClose={() => setAiCoachOpen(false)}
        curriculum={store.curriculum}
        progressMap={store.userState.progress}
        logs={store.userState.logs}
        weeklyPlans={store.userState.weeklyPlans}
        settings={store.userState.settings}
        onApiError={(msg) => store.updateSettings({ lastApiError: msg })}
      />
    </div>
  );
}

export default App;
