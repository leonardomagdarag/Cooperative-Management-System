import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useLanguage } from '../contexts/LanguageContext';
import { useTutorial } from '../contexts/TutorialContext';
import { pickText, SHELL_NAVIGATION_TOUR, type FeatureTutorial, type TutorialGroup } from '../lib/tutorials';

const GROUP_ORDER: TutorialGroup[] = [
    'Getting Started',
    'People & Governance',
    'Financial Services',
    'Communication',
    'Reports & Logs',
    'Account',
    'System Settings',
];

export default function TutorialDrawer() {
    const { language, t } = useLanguage();
    const navigate = useNavigate();
    const {
        isOpen,
        activeTab,
        setActiveTab,
        closeDrawer,
        visibleTutorials,
        currentTutorial,
        isModalContext,
        completedIds,
        startTour,
        startShellTour,
        showWelcomePrompt,
        dismissWelcomePrompt,
    } = useTutorial();

    const [searchQuery, setSearchQuery] = useState('');
    const [expandedId, setExpandedId] = useState<string | null>(null);

    // Close drawer on Escape before underlying modals receive the event
    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopImmediatePropagation();
                e.preventDefault();
                closeDrawer();
            }
        };
        document.addEventListener('keydown', onKeyDown, true);
        return () => document.removeEventListener('keydown', onKeyDown, true);
    }, [isOpen, closeDrawer]);

    const filteredGroups = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const matches = visibleTutorials.filter(item => {
            if (!q) return true;
            return (
                item.title.en.toLowerCase().includes(q) ||
                item.title.tl.toLowerCase().includes(q) ||
                item.summary.en.toLowerCase().includes(q) ||
                item.summary.tl.toLowerCase().includes(q) ||
                item.steps.some(s => s.en.toLowerCase().includes(q) || s.tl.toLowerCase().includes(q))
            );
        });

        const grouped: Array<{ group: TutorialGroup; items: FeatureTutorial[] }> = [];
        for (const group of GROUP_ORDER) {
            const items = matches.filter(m => m.group === group);
            if (items.length > 0) grouped.push({ group, items });
        }
        return grouped;
    }, [visibleTutorials, searchQuery]);

    const completedVisibleCount = useMemo(
        () => visibleTutorials.filter(item => completedIds.includes(item.id)).length,
        [visibleTutorials, completedIds],
    );

    const openHelpAndSupport = () => {
        closeDrawer();
        navigate('/dashboard/settings?tab=help-support', { state: { tab: 'help-support' } });
    };

    const currentCompleted = currentTutorial ? completedIds.includes(currentTutorial.id) : false;

    return (
        <>
            {/* Subtle, non-blocking one-time welcome prompt */}
            {showWelcomePrompt && (
                <aside
                    role="region"
                    aria-label={t('Quick Guide')}
                    className="fixed bottom-5 right-5 z-40 w-[min(22rem,calc(100vw-2.5rem))] rounded-2xl border border-emerald-200 bg-white p-4 shadow-xl ring-1 ring-slate-900/5"
                >
                    <div className="flex items-start gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                            <i className="fas fa-compass text-base" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-semibold text-slate-900">{t('New here?')}</p>
                                <button
                                    type="button"
                                    onClick={dismissWelcomePrompt}
                                    className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                                    aria-label={t('Close')}
                                >
                                    <i className="fas fa-times text-xs" aria-hidden="true" />
                                </button>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-slate-600">
                                {t('Take a 30-second tour of the workspace or open Quick Guide anytime using the ? icon.')}
                            </p>
                            <div className="mt-3 flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={startShellTour}
                                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 cursor-pointer"
                                >
                                    <i className="fas fa-play mr-1.5 text-[10px]" aria-hidden="true" />
                                    {t('Take quick tour')}
                                </button>
                                <button
                                    type="button"
                                    onClick={dismissWelcomePrompt}
                                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                                >
                                    {t('No thanks')}
                                </button>
                            </div>
                        </div>
                    </div>
                </aside>
            )}

            {/* Slide-over Quick Guide Drawer (z-[80] layers cleanly above modals) */}
            {isOpen && (
                <div
                    className="fixed inset-0 z-[80] flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
                    onMouseDown={closeDrawer}
                    role="presentation"
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="quick-guide-drawer-title"
                        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
                        onMouseDown={e => e.stopPropagation()}
                    >
                        {/* Drawer Header */}
                        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-linear-to-r from-emerald-600 to-cyan-600 px-5 py-4 text-white">
                            <div className="flex items-center gap-3 min-w-0">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
                                    <i className="fas fa-book-open text-sm" aria-hidden="true" />
                                </span>
                                <div className="min-w-0">
                                    <h2 id="quick-guide-drawer-title" className="text-base font-bold leading-tight truncate">
                                        {t('Quick Guide & Tutorials')}
                                    </h2>
                                    <p className="text-xs text-emerald-50/90">
                                        {completedVisibleCount}/{visibleTutorials.length} {t('guides completed')}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={closeDrawer}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/80 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
                                aria-label={t('Close guide')}
                            >
                                <i className="fas fa-times text-sm" aria-hidden="true" />
                            </button>
                        </div>

                        {/* Tab Switcher */}
                        <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 px-4 pt-2">
                            <button
                                type="button"
                                onClick={() => setActiveTab('current')}
                                className={`flex items-center justify-center gap-2 border-b-2 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                                    activeTab === 'current'
                                        ? 'border-emerald-600 text-emerald-700'
                                        : 'border-transparent text-slate-500 hover:text-slate-700'
                                }`}
                            >
                                <i className="fas fa-location-dot text-xs" aria-hidden="true" />
                                <span>{t('This Page')}</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('all')}
                                className={`flex items-center justify-center gap-2 border-b-2 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                                    activeTab === 'all'
                                        ? 'border-emerald-600 text-emerald-700'
                                        : 'border-transparent text-slate-500 hover:text-slate-700'
                                }`}
                            >
                                <i className="fas fa-layer-group text-xs" aria-hidden="true" />
                                <span>{t('All Features')}</span>
                                <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[11px] font-bold text-slate-700">
                                    {visibleTutorials.length}
                                </span>
                            </button>
                        </div>

                        {/* Body */}
                        <div className="flex-1 overflow-y-auto p-5">
                            {activeTab === 'current' && currentTutorial && (
                                <div className="space-y-5">
                                    {/* Current Page Card */}
                                    <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs">
                                                    <i className={`${currentTutorial.icon} text-sm`} aria-hidden="true" />
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                                                        {t(currentTutorial.group)}
                                                    </p>
                                                    <h3 className="text-base font-bold text-slate-900 truncate">
                                                        {pickText(currentTutorial.title, language)}
                                                    </h3>
                                                </div>
                                            </div>
                                            {currentCompleted && (
                                                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                                                    <i className="fas fa-check text-[10px]" aria-hidden="true" />
                                                    {t('Completed')}
                                                </span>
                                            )}
                                        </div>

                                        <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
                                            {pickText(currentTutorial.summary, language)}
                                        </p>

                                        <div className="mt-4 flex flex-wrap gap-2">
                                            <button
                                                type="button"
                                                onClick={() => startTour(currentTutorial.id)}
                                                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 cursor-pointer"
                                            >
                                                <i className="fas fa-play text-[10px]" aria-hidden="true" />
                                                <span>{currentCompleted ? t('Replay Tour') : t('Start Interactive Tour')}</span>
                                            </button>
                                            {!isModalContext && (
                                                <button
                                                    type="button"
                                                    onClick={startShellTour}
                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
                                                >
                                                    <i className="fas fa-compass text-xs text-emerald-600" aria-hidden="true" />
                                                    <span>{t('Workspace Navigation Tour')}</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Numbered Steps */}
                                    <div>
                                        <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                                            {t('Step-by-Step Guide')}
                                        </h4>
                                        <ol className="space-y-2.5">
                                            {currentTutorial.steps.map((step, index) => (
                                                <li key={index} className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-white p-3">
                                                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">
                                                        {index + 1}
                                                    </span>
                                                    <p className="text-sm leading-relaxed text-slate-700">
                                                        {pickText(step, language)}
                                                    </p>
                                                </li>
                                            ))}
                                        </ol>
                                    </div>

                                    {/* Tips / Important Rules */}
                                    {currentTutorial.tips && currentTutorial.tips.length > 0 && (
                                        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
                                            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800">
                                                <i className="fas fa-lightbulb" aria-hidden="true" />
                                                {t('Good to Know')}
                                            </p>
                                            <ul className="mt-2 space-y-1.5">
                                                {currentTutorial.tips.map((tip, idx) => (
                                                    <li key={idx} className="text-xs leading-relaxed text-amber-950">
                                                        • {pickText(tip, language)}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}

                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('all')}
                                        className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/40 hover:text-emerald-800 transition-colors cursor-pointer"
                                    >
                                        <span>{t('Browse all tutorials')} ({visibleTutorials.length})</span>
                                        <i className="fas fa-arrow-right text-[11px]" aria-hidden="true" />
                                    </button>
                                </div>
                            )}

                            {activeTab === 'all' && (
                                <div className="space-y-4">
                                    {/* Search Input */}
                                    <div className="relative">
                                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                                            <i className="fas fa-search text-xs" aria-hidden="true" />
                                        </span>
                                        <input
                                            type="text"
                                            value={searchQuery}
                                            onChange={e => setSearchQuery(e.target.value)}
                                            placeholder={t('Search guides and features...')}
                                            className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                                        />
                                        {searchQuery && (
                                            <button
                                                type="button"
                                                onClick={() => setSearchQuery('')}
                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                                aria-label={t('Close')}
                                            >
                                                <i className="fas fa-times text-xs" aria-hidden="true" />
                                            </button>
                                        )}
                                    </div>

                                    {/* Workspace Navigation Shortcut */}
                                    {!searchQuery.trim() && (
                                        <button
                                            type="button"
                                            onClick={startShellTour}
                                            className="flex w-full items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-left transition-colors hover:bg-emerald-50 cursor-pointer"
                                        >
                                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                                                <i className={`${SHELL_NAVIGATION_TOUR.icon} text-xs`} aria-hidden="true" />
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <p className="text-sm font-semibold text-emerald-950">
                                                    {pickText(SHELL_NAVIGATION_TOUR.title, language)}
                                                </p>
                                                <p className="text-xs text-emerald-800/80 truncate">
                                                    {pickText(SHELL_NAVIGATION_TOUR.summary, language)}
                                                </p>
                                            </div>
                                            <span className="shrink-0 text-xs font-semibold text-emerald-700">
                                                <i className="fas fa-play" aria-hidden="true" />
                                            </span>
                                        </button>
                                    )}

                                    {filteredGroups.length === 0 && (
                                        <p className="py-8 text-center text-sm text-slate-500">
                                            {t('No matching guides found.')}
                                        </p>
                                    )}

                                    {filteredGroups.map(({ group, items }) => (
                                        <div key={group} className="space-y-2">
                                            <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                                {t(group)}
                                            </p>
                                            <div className="space-y-2">
                                                {items.map(item => {
                                                    const isExpanded = expandedId === item.id;
                                                    const isDone = completedIds.includes(item.id);
                                                    const isCurrent = currentTutorial?.id === item.id;

                                                    return (
                                                        <div
                                                            key={item.id}
                                                            className={`rounded-xl border transition-colors ${
                                                                isCurrent
                                                                    ? 'border-emerald-300 bg-emerald-50/30'
                                                                    : 'border-slate-200 bg-white'
                                                            }`}
                                                        >
                                                            <button
                                                                type="button"
                                                                onClick={() => setExpandedId(isExpanded ? null : item.id)}
                                                                aria-expanded={isExpanded}
                                                                className="flex w-full items-center gap-3 p-3 text-left cursor-pointer"
                                                            >
                                                                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs ${
                                                                    isCurrent ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                                                                }`}>
                                                                    <i className={item.icon} aria-hidden="true" />
                                                                </span>
                                                                <div className="min-w-0 flex-1">
                                                                    <div className="flex items-center gap-1.5">
                                                                        <p className="text-sm font-semibold text-slate-900 truncate">
                                                                            {pickText(item.title, language)}
                                                                        </p>
                                                                        {isDone && (
                                                                            <i className="fas fa-check-circle text-xs text-emerald-600 shrink-0" title={t('Completed')} aria-hidden="true" />
                                                                        )}
                                                                    </div>
                                                                    <p className="text-xs text-slate-500 line-clamp-1">
                                                                        {pickText(item.summary, language)}
                                                                    </p>
                                                                </div>
                                                                <i
                                                                    className={`fas fa-chevron-down text-xs text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                                                                    aria-hidden="true"
                                                                />
                                                            </button>

                                                            {isExpanded && (
                                                                <div className="border-t border-slate-100 px-3.5 pb-3.5 pt-2.5 space-y-3">
                                                                    <p className="text-xs leading-relaxed text-slate-600">
                                                                        {pickText(item.summary, language)}
                                                                    </p>
                                                                    <ol className="space-y-1.5">
                                                                        {item.steps.map((step, idx) => (
                                                                            <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed text-slate-700">
                                                                                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-800">
                                                                                    {idx + 1}
                                                                                </span>
                                                                                <span>{pickText(step, language)}</span>
                                                                            </li>
                                                                        ))}
                                                                    </ol>
                                                                    <div className="flex flex-wrap gap-2 pt-1">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => startTour(item.id)}
                                                                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                                                                        >
                                                                            <i className="fas fa-play text-[10px]" aria-hidden="true" />
                                                                            <span>{isCurrent ? t('Start Interactive Tour') : t('Open & Start Tour')}</span>
                                                                        </button>
                                                                        {!isCurrent && (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => {
                                                                                    closeDrawer();
                                                                                    navigate(item.route);
                                                                                }}
                                                                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                                                                            >
                                                                                <span>{t('Open Page')}</span>
                                                                                <i className="fas fa-arrow-up-right-from-square text-[10px]" aria-hidden="true" />
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Drawer Footer */}
                        <div className="border-t border-slate-200 bg-slate-50 px-5 py-3.5">
                            <button
                                type="button"
                                onClick={openHelpAndSupport}
                                className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:border-emerald-300 hover:text-emerald-700 cursor-pointer"
                            >
                                <span className="flex items-center gap-2">
                                    <i className="fas fa-life-ring text-emerald-600" aria-hidden="true" />
                                    {t('FAQs & Support Tickets')}
                                </span>
                                <i className="fas fa-chevron-right text-[10px] text-slate-400" aria-hidden="true" />
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </>
    );
}
