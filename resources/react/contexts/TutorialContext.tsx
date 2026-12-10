import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { driver, type DriveStep, type Driver } from 'driver.js';
import { useAuth } from './AuthContext';
import { useLanguage } from './LanguageContext';
import {
    SHELL_NAVIGATION_TOUR,
    findTutorialById,
    getVisibleTutorials,
    isModalTutorialId,
    pickText,
    resolveTutorialForPath,
    type FeatureTutorial,
} from '../lib/tutorials';

export type DrawerTab = 'current' | 'all';

interface TutorialContextValue {
    isOpen: boolean;
    activeTab: DrawerTab;
    setActiveTab: (tab: DrawerTab) => void;
    openDrawer: (tab?: DrawerTab, tutorialId?: string) => void;
    closeDrawer: () => void;
    visibleTutorials: FeatureTutorial[];
    currentTutorial: FeatureTutorial | null;
    isModalContext: boolean;
    completedIds: string[];
    isTourRunning: boolean;
    startTour: (tutorialId?: string) => void;
    startShellTour: () => void;
    showWelcomePrompt: boolean;
    dismissWelcomePrompt: () => void;
}

const TutorialContext = createContext<TutorialContextValue | null>(null);

function completedStorageKey(userId: number | string) {
    return `settlers-tutorials-completed-v1-${userId}`;
}

function welcomeStorageKey(userId: number | string) {
    return `settlers-tutorial-welcome-seen-v1-${userId}`;
}

function readCompleted(userId?: number): string[] {
    if (!userId) return [];
    try {
        const raw = localStorage.getItem(completedStorageKey(userId));
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
    } catch {
        return [];
    }
}

function isWelcomeSeen(userId?: number): boolean {
    if (!userId) return true;
    try {
        return localStorage.getItem(welcomeStorageKey(userId)) === '1';
    } catch {
        return true;
    }
}

function isElementVisible(el: Element | null): el is HTMLElement {
    if (!el || !(el instanceof HTMLElement)) return false;
    const rect = el.getBoundingClientRect();
    const style = window.getComputedStyle(el);
    return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
}

export function TutorialProvider({ children }: { children: ReactNode }) {
    const { user } = useAuth();
    const { language, t } = useLanguage();
    const location = useLocation();
    const navigate = useNavigate();

    const [isOpen, setIsOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<DrawerTab>('current');
    const [focusedTutorialId, setFocusedTutorialId] = useState<string | null>(null);
    const [completedIds, setCompletedIds] = useState<string[]>(() => readCompleted(user?.id));
    const [isTourRunning, setIsTourRunning] = useState(false);
    const [welcomeReady, setWelcomeReady] = useState(false);
    const [welcomeDismissed, setWelcomeDismissed] = useState<boolean>(() => isWelcomeSeen(user?.id));

    const driverRef = useRef<Driver | null>(null);
    const pendingTimerRef = useRef<number | null>(null);
    const navigatingForTourRef = useRef(false);

    // Sync persisted state whenever logged-in user changes
    useEffect(() => {
        setCompletedIds(readCompleted(user?.id));
        setWelcomeDismissed(isWelcomeSeen(user?.id));
    }, [user?.id]);

    // Gentle delay before showing the one-time welcome prompt on first login
    useEffect(() => {
        if (!user?.id || welcomeDismissed) {
            setWelcomeReady(false);
            return;
        }
        const timer = window.setTimeout(() => setWelcomeReady(true), 1200);
        return () => window.clearTimeout(timer);
    }, [user?.id, welcomeDismissed]);

    const visibleTutorials = useMemo(() => getVisibleTutorials(user), [user]);
    const routeTutorial = useMemo(
        () => resolveTutorialForPath(location.pathname, visibleTutorials),
        [location.pathname, visibleTutorials],
    );
    const currentTutorial = useMemo(() => {
        if (focusedTutorialId) {
            return findTutorialById(focusedTutorialId) ?? routeTutorial;
        }
        return routeTutorial;
    }, [focusedTutorialId, routeTutorial]);
    const isModalContext = Boolean(focusedTutorialId && isModalTutorialId(focusedTutorialId));

    const markWelcomeSeen = useCallback(() => {
        setWelcomeDismissed(true);
        setWelcomeReady(false);
        if (!user?.id) return;
        try {
            localStorage.setItem(welcomeStorageKey(user.id), '1');
        } catch {
            // ignore storage errors
        }
    }, [user?.id]);

    const markCompleted = useCallback((tutorialId: string) => {
        setCompletedIds(prev => {
            if (prev.includes(tutorialId)) return prev;
            const next = [...prev, tutorialId];
            if (user?.id) {
                try {
                    localStorage.setItem(completedStorageKey(user.id), JSON.stringify(next));
                } catch {
                    // ignore storage errors
                }
            }
            return next;
        });
    }, [user?.id]);

    const destroyActiveTour = useCallback(() => {
        if (pendingTimerRef.current !== null) {
            window.clearTimeout(pendingTimerRef.current);
            pendingTimerRef.current = null;
        }
        if (driverRef.current) {
            try {
                driverRef.current.destroy();
            } catch {
                // ignore destroy errors
            }
            driverRef.current = null;
        }
        setIsTourRunning(false);
    }, []);

    // Clean up tour if user navigates away manually
    useEffect(() => {
        setFocusedTutorialId(null);
        if (navigatingForTourRef.current) {
            navigatingForTourRef.current = false;
            return;
        }
        destroyActiveTour();
    }, [location.pathname, destroyActiveTour]);

    useEffect(() => {
        return () => destroyActiveTour();
    }, [destroyActiveTour]);

    const openDrawer = useCallback((tab: DrawerTab = 'current', tutorialId?: string) => {
        markWelcomeSeen();
        setFocusedTutorialId(tutorialId ?? null);
        setActiveTab(tab);
        setIsOpen(true);
    }, [markWelcomeSeen]);

    const closeDrawer = useCallback(() => {
        setIsOpen(false);
        setFocusedTutorialId(null);
    }, []);

    const runTourSteps = useCallback((tutorial: FeatureTutorial) => {
        destroyActiveTour();

        const rawSteps = tutorial.tourSteps ?? [];
        const resolvedSteps: DriveStep[] = [];

        for (const step of rawSteps) {
            if (!step.element) {
                resolvedSteps.push({
                    popover: {
                        title: pickText(step.title, language),
                        description: pickText(step.description, language),
                    },
                });
                continue;
            }
            const el = document.querySelector(step.element);
            if (isElementVisible(el)) {
                resolvedSteps.push({
                    element: el,
                    popover: {
                        title: pickText(step.title, language),
                        description: pickText(step.description, language),
                        side: step.side ?? 'bottom',
                        align: 'start',
                    },
                });
            }
        }

        // Graceful fallback if no specific target matched on the current screen
        if (resolvedSteps.length === 0) {
            resolvedSteps.push({
                popover: {
                    title: pickText(tutorial.title, language),
                    description: pickText(tutorial.summary, language),
                },
            });
            tutorial.steps.slice(0, 4).forEach((s, idx) => {
                resolvedSteps.push({
                    popover: {
                        title: `${pickText(tutorial.title, language)} (${idx + 1}/${Math.min(4, tutorial.steps.length)})`,
                        description: pickText(s, language),
                    },
                });
            });
        }

        let completedNaturally = false;
        const totalSteps = resolvedSteps.length;

        const instance = driver({
            showProgress: true,
            animate: true,
            allowClose: true,
            overlayClickBehavior: 'close',
            stagePadding: 8,
            stageRadius: 12,
            popoverClass: 'settlers-tour-popover',
            nextBtnText: t('Next'),
            prevBtnText: t('Previous'),
            doneBtnText: t('Done'),
            progressText: '{{current}} / {{total}}',
            steps: resolvedSteps,
            onNextClick: (_el, _step, { state }) => {
                if ((state.activeIndex ?? 0) >= totalSteps - 1) {
                    completedNaturally = true;
                }
                instance.moveNext();
            },
            onDestroyed: () => {
                if (completedNaturally || totalSteps === 1) {
                    markCompleted(tutorial.id);
                }
                driverRef.current = null;
                setIsTourRunning(false);
            },
        });

        driverRef.current = instance;
        setIsTourRunning(true);
        instance.drive();
    }, [destroyActiveTour, language, markCompleted, t]);

    const scheduleTourWhenReady = useCallback((tutorial: FeatureTutorial) => {
        const selectors = (tutorial.tourSteps ?? [])
            .map(s => s.element)
            .filter((s): s is string => Boolean(s));

        const startedAt = Date.now();
        const maxWaitMs = 2400;

        const check = () => {
            const hasVisibleTarget = selectors.length === 0 || selectors.some(sel => isElementVisible(document.querySelector(sel)));
            if (hasVisibleTarget || Date.now() - startedAt >= maxWaitMs) {
                pendingTimerRef.current = null;
                runTourSteps(tutorial);
                return;
            }
            pendingTimerRef.current = window.setTimeout(check, 120);
        };

        pendingTimerRef.current = window.setTimeout(check, 180);
    }, [runTourSteps]);

    const startTour = useCallback((tutorialId?: string) => {
        markWelcomeSeen();
        setIsOpen(false);

        const target = tutorialId
            ? (findTutorialById(tutorialId) ?? currentTutorial)
            : currentTutorial;

        if (!target) return;

        const normalizedCurrent = location.pathname.replace(/\/+$/, '') || '/dashboard';
        const isModalTarget = isModalTutorialId(target.id);
        const needsNavigation = target.id !== SHELL_NAVIGATION_TOUR.id && !isModalTarget && normalizedCurrent !== target.route;

        if (needsNavigation) {
            navigatingForTourRef.current = true;
            navigate(target.route);
            scheduleTourWhenReady(target);
        } else {
            scheduleTourWhenReady(target);
        }
    }, [currentTutorial, location.pathname, markWelcomeSeen, navigate, scheduleTourWhenReady]);

    const startShellTour = useCallback(() => {
        startTour(SHELL_NAVIGATION_TOUR.id);
    }, [startTour]);

    const showWelcomePrompt = Boolean(
        user?.id &&
        welcomeReady &&
        !welcomeDismissed &&
        !isOpen &&
        !isTourRunning &&
        completedIds.length === 0,
    );

    const value = useMemo<TutorialContextValue>(() => ({
        isOpen,
        activeTab,
        setActiveTab,
        openDrawer,
        closeDrawer,
        visibleTutorials,
        currentTutorial,
        isModalContext,
        completedIds,
        isTourRunning,
        startTour,
        startShellTour,
        showWelcomePrompt,
        dismissWelcomePrompt: markWelcomeSeen,
    }), [
        isOpen,
        activeTab,
        openDrawer,
        closeDrawer,
        visibleTutorials,
        currentTutorial,
        isModalContext,
        completedIds,
        isTourRunning,
        startTour,
        startShellTour,
        showWelcomePrompt,
        markWelcomeSeen,
    ]);

    return (
        <TutorialContext.Provider value={value}>
            {children}
        </TutorialContext.Provider>
    );
}

export function useTutorial() {
    const context = useContext(TutorialContext);
    if (!context) throw new Error('useTutorial must be used within TutorialProvider');
    return context;
}

export function useOptionalTutorial() {
    return useContext(TutorialContext);
}
