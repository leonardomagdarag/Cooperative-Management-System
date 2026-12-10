import type { ReactNode } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useOptionalTutorial } from '../../contexts/TutorialContext';

interface ModalHeaderProps {
    title: ReactNode;
    subtitle?: ReactNode;
    onClose: () => void;
    gradientClassName?: string;
    tutorialId?: string;
    hideHelp?: boolean;
    children?: ReactNode;
}

export default function ModalHeader({
    title,
    subtitle,
    onClose,
    gradientClassName = 'from-emerald-600 to-cyan-600',
    tutorialId,
    hideHelp = false,
    children,
}: ModalHeaderProps) {
    const { t } = useLanguage();
    const tutorial = useOptionalTutorial();

    return (
        <div className={`bg-linear-to-r ${gradientClassName} px-6 py-5 text-white shrink-0`}>
            <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="text-lg font-bold">{title}</h2>
                    {subtitle && <p className="text-sm text-white/80">{subtitle}</p>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                    {tutorial && !hideHelp && (
                        <button
                            type="button"
                            onClick={e => {
                                e.stopPropagation();
                                tutorial.openDrawer('current', tutorialId);
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-white/80 hover:bg-white/20 hover:text-white transition-colors cursor-pointer"
                            aria-label={t('Quick Guide & Tutorials')}
                            title={t('Quick Guide & Tutorials')}
                        >
                            <i className="fas fa-question-circle text-sm" aria-hidden="true" />
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-white/75 hover:bg-white/20 hover:text-white transition-colors cursor-pointer"
                        aria-label="Close dialog"
                    >
                        <i className="fas fa-times" aria-hidden="true" />
                    </button>
                </div>
            </div>
            {children}
        </div>
    );
}