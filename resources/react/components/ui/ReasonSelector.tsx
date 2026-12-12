import { useEffect, useId, useRef, useState } from 'react';

export type ReasonAccent = 'orange' | 'red' | 'purple' | 'emerald' | 'brand';

interface ReasonSelectorProps {
    label: string;
    required?: boolean;
    options: readonly string[];
    value: string;
    onChange: (value: string) => void;
    onOtherIncompleteChange?: (incomplete: boolean) => void;
    error?: string;
    placeholder?: string;
    otherLabel?: string;
    otherPlaceholder?: string;
    maxLength?: number;
    minLength?: number;
    rows?: number;
    accent?: ReasonAccent;
    showCharCount?: boolean;
}

const OTHER_VALUE = '__other__';

const accentStyles: Record<ReasonAccent, {
    focusRing: string;
}> = {
    orange: {
        focusRing: 'focus:border-orange-500 focus:ring-orange-500',
    },
    red: {
        focusRing: 'focus:border-red-500 focus:ring-red-200',
    },
    purple: {
        focusRing: 'focus:border-purple-500 focus:ring-purple-500',
    },
    emerald: {
        focusRing: 'focus:border-emerald-500 focus:ring-emerald-200',
    },
    brand: {
        focusRing: 'focus:border-brand-500 focus:ring-brand-500',
    },
};

function parseReason(value: string, options: readonly string[]): { selectedOption: string; otherText: string } {
    const trimmed = value.trim();
    if (!trimmed) {
        return { selectedOption: '', otherText: '' };
    }
    if (options.includes(trimmed)) {
        return { selectedOption: trimmed, otherText: '' };
    }
    return { selectedOption: OTHER_VALUE, otherText: trimmed };
}

/**
 * Combobox selector for typical reasons with a conditional "Other" textbox.
 * Serializes the selected reason or custom text into a single string for API compatibility.
 */
export default function ReasonSelector({
    label,
    required = false,
    options,
    value,
    onChange,
    onOtherIncompleteChange,
    error,
    placeholder = 'Select a reason...',
    otherLabel = 'Other',
    otherPlaceholder = 'Please specify...',
    maxLength = 500,
    minLength,
    rows = 3,
    accent = 'emerald',
    showCharCount = false,
}: ReasonSelectorProps) {
    const selectId = useId();
    const otherInputRef = useRef<HTMLTextAreaElement | null>(null);
    const lastEmittedRef = useRef<string>(value);

    const initial = parseReason(value, options);
    const [selectedOption, setSelectedOption] = useState<string>(initial.selectedOption);
    const [otherText, setOtherText] = useState<string>(initial.otherText);

    const isOther = selectedOption === OTHER_VALUE;
    const styles = accentStyles[accent];

    // Sync when parent resets or replaces `value` externally (e.g., modal reset or row switch).
    useEffect(() => {
        if (value === lastEmittedRef.current) return;
        const parsed = parseReason(value, options);
        setSelectedOption(parsed.selectedOption);
        setOtherText(parsed.otherText);
        lastEmittedRef.current = value;
    }, [value, options]);

    useEffect(() => {
        onOtherIncompleteChange?.(isOther && !otherText.trim());
    }, [isOther, otherText, onOtherIncompleteChange]);

    const emit = (nextValue: string) => {
        const capped = nextValue.length > maxLength ? nextValue.slice(0, maxLength) : nextValue;
        lastEmittedRef.current = capped;
        onChange(capped);
    };

    const handleSelectChange = (nextSelection: string) => {
        setSelectedOption(nextSelection);

        if (nextSelection === OTHER_VALUE) {
            emit(otherText.trim());
            requestAnimationFrame(() => otherInputRef.current?.focus());
            return;
        }

        setOtherText('');
        emit(nextSelection);
    };

    const handleOtherChange = (nextRaw: string) => {
        const capped = nextRaw.slice(0, maxLength);
        setOtherText(capped);
        emit(capped.trim());
    };

    return (
        <div>
            <label htmlFor={selectId} className="block text-sm font-medium text-gray-700 mb-2">
                {label} {required && <span className="text-red-500">*</span>}
            </label>

            <select
                id={selectId}
                value={selectedOption}
                onChange={e => handleSelectChange(e.target.value)}
                className={`w-full rounded-lg border bg-white px-3 py-2.5 text-sm text-gray-900 shadow-sm focus:outline-none focus:ring-2 ${
                    error
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                        : `border-gray-300 ${styles.focusRing}`
                }`}
            >
                <option value="">{placeholder}</option>
                {options.map(option => (
                    <option key={option} value={option}>
                        {option}
                    </option>
                ))}
                <option value={OTHER_VALUE}>{otherLabel}</option>
            </select>

            {isOther && (
                <div className="mt-2.5">
                    <textarea
                        ref={otherInputRef}
                        rows={rows}
                        value={otherText}
                        onChange={e => handleOtherChange(e.target.value)}
                        maxLength={maxLength}
                        placeholder={otherPlaceholder}
                        className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:outline-none focus:ring-2 ${
                            error
                                ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                                : `border-gray-300 ${styles.focusRing}`
                        }`}
                    />
                    {(showCharCount || minLength !== undefined) && (
                        <div className="mt-1 flex items-center justify-between text-xs text-gray-500">
                            <span>
                                {minLength !== undefined && otherText.trim().length < minLength
                                    ? `Minimum ${minLength} characters required.`
                                    : ''}
                            </span>
                            {showCharCount && (
                                <span className={otherText.length >= maxLength ? 'text-red-600' : 'text-gray-400'}>
                                    {otherText.length}/{maxLength}
                                </span>
                            )}
                        </div>
                    )}
                </div>
            )}

            {error && <p className="mt-1.5 text-xs text-red-500">{error}</p>}
        </div>
    );
}
