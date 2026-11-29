import { useEffect, useState, useCallback } from 'react';
import {
  AppSettings,
  CurriculumData,
  CurriculumSubject,
  CurriculumTopic,
  ExamPool,
  FullBackupPayload,
  StudyLogEntry,
  TopicProgress,
  TopicReviews,
  TopicStatus,
  UserAppState,
  WeeklyPlanItem,
} from '../types';
import {
  createEmptyTopicProgress,
  loadCurriculum,
  loadUserState,
  saveCurriculum,
  saveUserState,
} from '../utils/storage';
import { addDaysISO, getTodayISO } from '../utils/dateUtils';
import { INITIAL_CURRICULUM } from '../data/curriculum';

export function useAppStore() {
  const [curriculum, setCurriculum] = useState<CurriculumData>(() => loadCurriculum());
  const [userState, setUserState] = useState<UserAppState>(() => loadUserState());
  const [tickNow, setTickNow] = useState<number>(() => Date.now());

  // Persist curriculum
  useEffect(() => {
    saveCurriculum(curriculum);
  }, [curriculum]);

  // Persist userState
  useEffect(() => {
    saveUserState(userState);
  }, [userState]);

  // Apply Dark/Light theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (userState.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [userState.settings.theme]);

  // Live stopwatch ticker
  useEffect(() => {
    if (!userState.timer.isRunning) return;
    const id = window.setInterval(() => {
      setTickNow(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [userState.timer.isRunning]);

  const getElapsedTimerSeconds = useCallback((): number => {
    const t = userState.timer;
    if (!t.topicId) return 0;
    if (t.isRunning && t.startedAt) {
      return t.accumulatedSeconds + Math.max(0, Math.floor((tickNow - t.startedAt) / 1000));
    }
    return t.accumulatedSeconds;
  }, [userState.timer, tickNow]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setUserState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
        geminiModels: {
          ...prev.settings.geminiModels,
          ...(patch.geminiModels ?? {}),
        },
      },
    }));
  }, []);

  const getTopicProgress = useCallback(
    (topicId: string): TopicProgress => {
      return userState.progress[topicId] ?? createEmptyTopicProgress(topicId);
    },
    [userState.progress]
  );

  const updateTopicStatus = useCallback((topicId: string, status: TopicStatus) => {
    const today = getTodayISO();
    setUserState((prev) => {
      const existing = prev.progress[topicId] ?? createEmptyTopicProgress(topicId);
      let completedAt = existing.completedAt;
      let reviews = { ...existing.reviews };

      if (status === 'completed_pending_review' || status === 'mastered') {
        if (!completedAt) {
          completedAt = today;
        }
        // Plan reviews if not already scheduled
        if (!reviews.r1.dueDate && !reviews.r1.completed) {
          reviews = {
            r1: { completed: false, dueDate: addDaysISO(completedAt, 3), completedAt: null },
            r2: { completed: false, dueDate: addDaysISO(completedAt, 7), completedAt: null },
            r3: { completed: false, dueDate: addDaysISO(completedAt, 30), completedAt: null },
          };
        }
      } else if (status === 'not_started') {
        completedAt = null;
      }

      return {
        ...prev,
        progress: {
          ...prev.progress,
          [topicId]: {
            ...existing,
            status,
            completedAt,
            reviews,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const toggleTopicReview = useCallback(
    (topicId: string, stageKey: keyof TopicReviews, completed?: boolean) => {
      const today = getTodayISO();
      setUserState((prev) => {
        const existing = prev.progress[topicId] ?? createEmptyTopicProgress(topicId);
        const currentStage = existing.reviews[stageKey];
        const nextCompleted = completed !== undefined ? completed : !currentStage.completed;

        const updatedReviews: TopicReviews = {
          ...existing.reviews,
          [stageKey]: {
            ...currentStage,
            completed: nextCompleted,
            completedAt: nextCompleted ? today : null,
            dueDate: currentStage.dueDate ?? today,
          },
        };

        // If all 3 reviews completed and topic was pending review, keep user informed or upgrade only if appropriate;
        // Let's keep status coherent: if all 3 completed -> mastered, else if was mastered -> completed_pending_review
        let nextStatus = existing.status;
        const allDone =
          updatedReviews.r1.completed &&
          updatedReviews.r2.completed &&
          updatedReviews.r3.completed;
        if (allDone && existing.status === 'completed_pending_review') {
          nextStatus = 'mastered';
        }

        return {
          ...prev,
          progress: {
            ...prev.progress,
            [topicId]: {
              ...existing,
              status: nextStatus,
              reviews: updatedReviews,
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    []
  );

  const updateReviewDueDate = useCallback(
    (topicId: string, stageKey: keyof TopicReviews, dueDate: string) => {
      setUserState((prev) => {
        const existing = prev.progress[topicId] ?? createEmptyTopicProgress(topicId);
        return {
          ...prev,
          progress: {
            ...prev.progress,
            [topicId]: {
              ...existing,
              reviews: {
                ...existing.reviews,
                [stageKey]: {
                  ...existing.reviews[stageKey],
                  dueDate,
                },
              },
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    []
  );

  const updateTopicNote = useCallback((topicId: string, note: string) => {
    setUserState((prev) => {
      const existing = prev.progress[topicId] ?? createEmptyTopicProgress(topicId);
      return {
        ...prev,
        progress: {
          ...prev.progress,
          [topicId]: {
            ...existing,
            note,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const updateTopicAiContent = useCallback(
    (topicId: string, field: 'aiSummary' | 'aiSimpleExplanation', content: string | null) => {
      setUserState((prev) => {
        const existing = prev.progress[topicId] ?? createEmptyTopicProgress(topicId);
        return {
          ...prev,
          progress: {
            ...prev.progress,
            [topicId]: {
              ...existing,
              [field]: content,
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    []
  );

  const toggleSubtopic = useCallback((topicId: string, subtopicId: string) => {
    setUserState((prev) => {
      const existing = prev.progress[topicId] ?? createEmptyTopicProgress(topicId);
      const current = existing.completedSubtopics ?? [];
      const exists = current.includes(subtopicId);
      const next = exists ? current.filter((id) => id !== subtopicId) : [...current, subtopicId];
      return {
        ...prev,
        progress: {
          ...prev.progress,
          [topicId]: {
            ...existing,
            completedSubtopics: next,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  // ================= KRONOMETRE =================
  const startTimer = useCallback((topicId: string) => {
    const now = Date.now();
    setTickNow(now);
    setUserState((prev) => {
      if (prev.timer.topicId && prev.timer.topicId !== topicId) {
        // Only one timer at a time; reset or switch only when user stops/finishes
        return prev;
      }
      return {
        ...prev,
        timer: {
          topicId,
          startedAt: now,
          accumulatedSeconds: prev.timer.topicId === topicId ? prev.timer.accumulatedSeconds : 0,
          isRunning: true,
        },
      };
    });
  }, []);

  const pauseTimer = useCallback(() => {
    const now = Date.now();
    setUserState((prev) => {
      if (!prev.timer.isRunning || !prev.timer.startedAt) return prev;
      const delta = Math.max(0, Math.floor((now - prev.timer.startedAt) / 1000));
      return {
        ...prev,
        timer: {
          ...prev.timer,
          startedAt: null,
          accumulatedSeconds: prev.timer.accumulatedSeconds + delta,
          isRunning: false,
        },
      };
    });
  }, []);

  const resumeTimer = useCallback(() => {
    const now = Date.now();
    setTickNow(now);
    setUserState((prev) => {
      if (!prev.timer.topicId || prev.timer.isRunning) return prev;
      return {
        ...prev,
        timer: {
          ...prev.timer,
          startedAt: now,
          isRunning: true,
        },
      };
    });
  }, []);

  const finishTimer = useCallback(
    (description = 'Odak sayacı oturumu', evaluation: StudyLogEntry['evaluation'] = 'Verimli') => {
      const now = Date.now();
      setUserState((prev) => {
        const t = prev.timer;
        if (!t.topicId) return prev;
        const extra =
          t.isRunning && t.startedAt ? Math.max(0, Math.floor((now - t.startedAt) / 1000)) : 0;
        const totalSec = t.accumulatedSeconds + extra;

        const topic = curriculum.topics.find((x) => x.id === t.topicId);
        const subject = curriculum.subjects.find((s) => s.id === topic?.subjectId);
        const exam: StudyLogEntry['exam'] =
          topic?.pool === 'ales' ? 'ALES' : topic?.pool === 'ags' ? 'AGS' : 'ORTAK';

        const existingProg = prev.progress[t.topicId] ?? createEmptyTopicProgress(t.topicId);
        const nextStatus: TopicStatus =
          existingProg.status === 'not_started' ? 'in_progress' : existingProg.status;

        const newLog: StudyLogEntry | null =
          totalSec >= 5
            ? {
                id: `log-${now}`,
                date: getTodayISO(),
                exam,
                subjectId: subject?.id ?? '',
                subjectName: subject?.name ?? 'Genel',
                topicId: t.topicId,
                topicTitle: topic?.title ?? 'Konu',
                durationSeconds: totalSec,
                description,
                evaluation,
                source: 'timer',
                createdAt: new Date().toISOString(),
              }
            : null;

        return {
          ...prev,
          progress: {
            ...prev.progress,
            [t.topicId]: {
              ...existingProg,
              status: nextStatus,
              totalStudySeconds: existingProg.totalStudySeconds + totalSec,
              updatedAt: new Date().toISOString(),
            },
          },
          logs: newLog ? [newLog, ...prev.logs] : prev.logs,
          timer: {
            topicId: null,
            startedAt: null,
            accumulatedSeconds: 0,
            isRunning: false,
          },
        };
      });
    },
    [curriculum]
  );

  const discardTimer = useCallback(() => {
    setUserState((prev) => ({
      ...prev,
      timer: {
        topicId: null,
        startedAt: null,
        accumulatedSeconds: 0,
        isRunning: false,
      },
    }));
  }, []);

  // ================= ÇALIŞMA GÜNLÜĞÜ =================
  const addStudyLog = useCallback((entry: Omit<StudyLogEntry, 'id' | 'createdAt'>) => {
    const newEntry: StudyLogEntry = {
      ...entry,
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setUserState((prev) => {
      const existingProg = prev.progress[entry.topicId] ?? createEmptyTopicProgress(entry.topicId);
      return {
        ...prev,
        logs: [newEntry, ...prev.logs],
        progress: {
          ...prev.progress,
          [entry.topicId]: {
            ...existingProg,
            totalStudySeconds: existingProg.totalStudySeconds + entry.durationSeconds,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const updateStudyLog = useCallback((id: string, patch: Partial<StudyLogEntry>) => {
    setUserState((prev) => ({
      ...prev,
      logs: prev.logs.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
  }, []);

  const deleteStudyLog = useCallback((id: string) => {
    setUserState((prev) => ({
      ...prev,
      logs: prev.logs.filter((l) => l.id !== id),
    }));
  }, []);

  // ================= HAFTALIK PLAN =================
  const addWeeklyPlanItem = useCallback(
    (item: Omit<WeeklyPlanItem, 'id' | 'createdAt'>) => {
      const created: WeeklyPlanItem = {
        ...item,
        id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      setUserState((prev) => ({
        ...prev,
        weeklyPlans: [...prev.weeklyPlans, created],
      }));
    },
    []
  );

  const updateWeeklyPlanItem = useCallback((id: string, patch: Partial<WeeklyPlanItem>) => {
    setUserState((prev) => {
      const target = prev.weeklyPlans.find((p) => p.id === id);
      const nextPlans = prev.weeklyPlans.map((p) => (p.id === id ? { ...p, ...patch } : p));

      // If marked completed, move topic from not_started -> in_progress (never auto-mastered)
      let nextProgress = prev.progress;
      if (target && patch.completed === true) {
        const existing = prev.progress[target.topicId] ?? createEmptyTopicProgress(target.topicId);
        if (existing.status === 'not_started') {
          nextProgress = {
            ...prev.progress,
            [target.topicId]: {
              ...existing,
              status: 'in_progress',
              updatedAt: new Date().toISOString(),
            },
          };
        }
      }

      return {
        ...prev,
        weeklyPlans: nextPlans,
        progress: nextProgress,
      };
    });
  }, []);

  const deleteWeeklyPlanItem = useCallback((id: string) => {
    setUserState((prev) => ({
      ...prev,
      weeklyPlans: prev.weeklyPlans.filter((p) => p.id !== id),
    }));
  }, []);

  const setWeeklyDayConfig = useCallback(
    (weekStart: string, dayIndex: number, targetMinutes: number, note: string) => {
      const key = `${weekStart}_${dayIndex}`;
      setUserState((prev) => ({
        ...prev,
        weeklyDayConfigs: {
          ...prev.weeklyDayConfigs,
          [key]: { weekStart, dayIndex, targetMinutes, note },
        },
      }));
    },
    []
  );

  // ================= MÜFREDAT YÖNETİMİ =================
  const addSubject = useCallback(
    (pool: ExamPool, name: string, weightPercent?: number, description?: string) => {
      const newSubj: CurriculumSubject = {
        id: `subj-custom-${Date.now()}`,
        pool,
        name,
        description,
        weightPercent,
        isOfficialScope: false,
        isCustom: true,
        order: curriculum.subjects.filter((s) => s.pool === pool).length + 1,
      };
      setCurriculum((prev) => ({
        ...prev,
        lastUpdated: getTodayISO(),
        subjects: [...prev.subjects, newSubj],
      }));
    },
    [curriculum.subjects]
  );

  const updateSubject = useCallback((subjectId: string, patch: Partial<CurriculumSubject>) => {
    setCurriculum((prev) => ({
      ...prev,
      lastUpdated: getTodayISO(),
      subjects: prev.subjects.map((s) => (s.id === subjectId ? { ...s, ...patch } : s)),
    }));
  }, []);

  const deleteSubject = useCallback((subjectId: string) => {
    setCurriculum((prev) => ({
      ...prev,
      lastUpdated: getTodayISO(),
      subjects: prev.subjects.filter((s) => s.id !== subjectId),
      topics: prev.topics.filter((t) => t.subjectId !== subjectId),
    }));
  }, []);

  const addTopic = useCallback(
    (pool: ExamPool, subjectId: string, title: string, subtopicTitles: string[] = []) => {
      const newTopic: CurriculumTopic = {
        id: `top-custom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        pool,
        subjectId,
        title,
        subtopics: subtopicTitles
          .map((t) => t.trim())
          .filter(Boolean)
          .map((t, idx) => ({ id: `st-${Date.now()}-${idx}`, title: t })),
        isOfficialScope: false,
        isCustom: true,
        order: curriculum.topics.filter((t) => t.subjectId === subjectId).length + 1,
      };
      setCurriculum((prev) => ({
        ...prev,
        lastUpdated: getTodayISO(),
        topics: [...prev.topics, newTopic],
      }));
    },
    [curriculum.topics]
  );

  const updateTopic = useCallback((topicId: string, patch: Partial<CurriculumTopic>) => {
    setCurriculum((prev) => ({
      ...prev,
      lastUpdated: getTodayISO(),
      topics: prev.topics.map((t) => (t.id === topicId ? { ...t, ...patch } : t)),
    }));
  }, []);

  const moveTopic = useCallback((topicId: string, targetPool: ExamPool, targetSubjectId: string) => {
    setCurriculum((prev) => ({
      ...prev,
      lastUpdated: getTodayISO(),
      topics: prev.topics.map((t) =>
        t.id === topicId ? { ...t, pool: targetPool, subjectId: targetSubjectId } : t
      ),
    }));
  }, []);

  const deleteTopic = useCallback((topicId: string) => {
    setCurriculum((prev) => ({
      ...prev,
      lastUpdated: getTodayISO(),
      topics: prev.topics.filter((t) => t.id !== topicId),
    }));
  }, []);

  const resetCurriculumToDefault = useCallback(() => {
    setCurriculum(INITIAL_CURRICULUM);
  }, []);

  // ================= YEDEKLEME =================
  const restoreBackup = useCallback((payload: FullBackupPayload) => {
    setCurriculum(payload.curriculum);
    setUserState(payload.userState);
  }, []);

  const clearAllUserData = useCallback(() => {
    setUserState((prev) => ({
      ...prev,
      progress: {},
      logs: [],
      weeklyPlans: [],
      weeklyDayConfigs: {},
      timer: { topicId: null, startedAt: null, accumulatedSeconds: 0, isRunning: false },
    }));
  }, []);

  return {
    curriculum,
    userState,
    getElapsedTimerSeconds,
    updateSettings,
    getTopicProgress,
    updateTopicStatus,
    toggleTopicReview,
    updateReviewDueDate,
    updateTopicNote,
    updateTopicAiContent,
    toggleSubtopic,
    startTimer,
    pauseTimer,
    resumeTimer,
    finishTimer,
    discardTimer,
    addStudyLog,
    updateStudyLog,
    deleteStudyLog,
    addWeeklyPlanItem,
    updateWeeklyPlanItem,
    deleteWeeklyPlanItem,
    setWeeklyDayConfig,
    addSubject,
    updateSubject,
    deleteSubject,
    addTopic,
    updateTopic,
    moveTopic,
    deleteTopic,
    resetCurriculumToDefault,
    restoreBackup,
    clearAllUserData,
  };
}
