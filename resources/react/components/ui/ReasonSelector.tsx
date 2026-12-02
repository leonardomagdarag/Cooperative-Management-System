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
    otherLabel?: string;
    otherPlaceholder?: string;
    maxLength?: number;
    minLength?: number;
    rows?: number;
    accent?: ReasonAccent;
    showCharCount?: boolean;
}

const SEPARATOR = '; ';

const accentStyles: Record<ReasonAccent, {
    checkedRow: string;
    checkbox: string;
    focusRing: string;
}> = {
    orange: {
        checkedRow: 'border-orange-500 bg-orange-50/70 text-gray-900',
        checkbox: 'text-orange-600 focus:ring-orange-500',
        focusRing: 'focus:border-orange-500 focus:ring-orange-500',
    },
    red: {
        checkedRow: 'border-red-500 bg-red-50/70 text-gray-900',
        checkbox: 'text-red-600 focus:ring-red-500',
        focusRing: 'focus:border-red-500 focus:ring-red-200',
    },
    purple: {
        checkedRow: 'border-purple-500 bg-purple-50/70 text-gray-900',
        checkbox: 'text-purple-600 focus:ring-purple-500',
        focusRing: 'focus:border-purple-500 focus:ring-purple-500',
    },
    emerald: {
        checkedRow: 'border-emerald-500 bg-emerald-50/70 text-slate-900',
        checkbox: 'text-emerald-600 focus:ring-emerald-500',
        focusRing: 'focus:border-emerald-500 focus:ring-emerald-200',
    },
    brand: {
        checkedRow: 'border-brand-500 bg-brand-50/70 text-slate-900',
        checkbox: 'text-brand-600 focus:ring-brand-500',
        focusRing: 'focus:border-brand-500 focus:ring-brand-500',
    },
};

function parseReason(value: string, options: readonly string[]) {
    const trimmed = value.trim();
    if (!trimmed) {
        return { selected: [] as string[], otherChecked: false, otherText: '' };
    }

    const optionSet = new Set(options);
    const selected: string[] = [];
    const customParts: string[] = [];

    for (const part of trimmed.split(SEPARATOR)) {
        const clean = part.trim();
        if (!clean) continue;
        if (optionSet.has(clean) && !selected.includes(clean)) {
            selected.push(clean);
        } else {
            customParts.push(clean);
        }
    }

    const otherText = customParts.join(SEPARATOR);
    return {
        selected,
        otherChecked: otherText.length > 0,
        otherText,
    };
}

function formatReason(selected: string[], otherChecked: boolean, otherText: string, maxLength: number): string {
    const parts = [...selected];
    const cleanOther = otherText.trim();
    if (otherChecked && cleanOther) {
        parts.push(cleanOther);
    }
    const joined = parts.join(SEPARATOR);
    return joined.length > maxLength ? joined.slice(0, maxLength) : joined;
}

/**
 * Checkbox group for typical reasons with a conditional "Other" textbox.
 * Serializes selected reasons and custom text into a single string for API compatibility.
 */
export default function ReasonSelector({
    label,
    required = false,
    options,
    value,
    onChange,
    onOtherIncompleteChange,
    error,
    otherLabel = 'Other',
    otherPlaceholder = 'Please specify...',
    maxLength = 500,
    minLength,
    rows = 3,
    accent = 'emerald',
    showCharCount = false,
}: ReasonSelectorProps) {
    const labelId = useId();
    const otherInputRef = useRef<HTMLTextAreaElement | null>(null);
    const lastEmittedRef = useRef<string>(value);

    const initial = parseReason(value, options);
    const [selected, setSelected] = useState<string[]>(initial.selected);
    const [otherChecked, setOtherChecked] = useState<boolean>(initial.otherChecked);
    const [otherText, setOtherText] = useState<string>(initial.otherText);

    const styles = accentStyles[accent];

    // Sync when parent resets or replaces `value` externally (e.g., modal reset or row switch).
    useEffect(() => {
        if (value === lastEmittedRef.current) return;
        const parsed = parseReason(value, options);
        setSelected(parsed.selected);
        setOtherChecked(parsed.otherChecked);
        setOtherText(parsed.otherText);
        lastEmittedRef.current = value;
    }, [value, options]);

    useEffect(() => {
        onOtherIncompleteChange?.(otherChecked && !otherText.trim());
    }, [otherChecked, otherText, onOtherIncompleteChange]);

    const emit = (nextSelected: string[], nextOtherChecked: boolean, nextOtherText: string) => {
        const formatted = formatReason(nextSelected, nextOtherChecked, nextOtherText, maxLength);
        lastEmittedRef.current = formatted;
        onChange(formatted);
    };

    const toggleOption = (option: string) => {
        const nextSelected = selected.includes(option)
            ? selected.filter(item => item !== option)
            : [...selected, option];
        setSelected(nextSelected);
        emit(nextSelected, otherChecked, otherText);
    };

    const toggleOther = () => {
        const nextChecked = !otherChecked;
        const nextText = nextChecked ? otherText : '';
        setOtherChecked(nextChecked);
        setOtherText(nextText);
        emit(selected, nextChecked, nextText);
        if (nextChecked) {
            requestAnimationFrame(() => otherInputRef.current?.focus());
        }
    };

    const prefixLength = selected.length > 0 ? selected.join(SEPARATOR).length + SEPARATOR.length : 0;
    const availableOtherLength = Math.max(0, maxLength - prefixLength);

    const handleOtherChange = (nextRaw: string) => {
        const capped = nextRaw.slice(0, availableOtherLength);
        setOtherText(capped);
        emit(selected, true, capped);
    };

    return (
        <div>
            <span id={labelId} className="block text-sm font-medium text-gray-700 mb-2">
                {label} {required && <span className="text-red-500">*</span>}
            </span>

            <div role="group" aria-labelledby={labelId} className="space-y-2">
                {options.map(option => {
                    const checked = selected.includes(option);
                    return (
                        <label
                            key={option}
                            className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-sm cursor-pointer transition-colors ${
                                checked ? styles.checkedRow : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50'
                            }`}
                        >
                            <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleOption(option)}
                                className={`mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 ${styles.checkbox}`}
                            />
                            <span className="leading-snug">{option}</span>
                        </label>
                    );
                })}

                <label
                    className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-sm cursor-pointer transition-colors ${
                        otherChecked ? styles.checkedRow : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                >
                    <input
                        type="checkbox"
                        checked={otherChecked}
                        onChange={toggleOther}
                        className={`mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 ${styles.checkbox}`}
                    />
                    <span className="leading-snug">{otherLabel}</span>
                </label>
            </div>

            {otherChecked && (
                <div className="mt-2.5">
                    <textarea
                        ref={otherInputRef}
                        rows={rows}
                        value={otherText}
                        onChange={e => handleOtherChange(e.target.value)}
                        maxLength={availableOtherLength}
                        placeholder={otherPlaceholder}
                        className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:outline-none focus:ring-2 ${
                            error
                                ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                                : `border-gray-300 ${styles.focusRing}`
                        }`}
                    />
                    {(showCharCount || (minLength !== undefined && selected.length === 0)) && (
                        <div className="mt-1 flex items-center justify-between text-xs text-gray-500">
                            <span>
                                {minLength !== undefined && selected.length === 0 && otherText.trim().length < minLength
                                    ? `Minimum ${minLength} characters required.`
                                    : ''}
                            </span>
                            {showCharCount && (
                                <span className={value.length >= maxLength ? 'text-red-600' : 'text-gray-400'}>
                                    {value.length}/{maxLength}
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
