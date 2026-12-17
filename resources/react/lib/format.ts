/**
 * Shared display formatters. Keep these pure and dependency-free so both the
 * settings pages and the dashboard overviews can reuse them.
 */

export function formatBytes(bytes: number | null | undefined): string {
    if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) return '—';
    if (bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
    return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function formatDate(iso: string | null | undefined): string {
    if (!iso) return '—';
    return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatPeso(amount: number | string | null | undefined): string {
    const value = Number(amount);
    if (!Number.isFinite(value)) return '₱0.00';
    return `₱${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Current calendar date formatted as YYYY-MM-DD in Asia/Manila time for HTML date inputs. */
export function todayDateInput(): string {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(new Date());
}

/** Normalize legacy `<br>` tags stored in editable plain-text fields into line breaks. */
export function formatMultilineText(value: string): string {
    return value.replace(/\s*<br\s*\/?>\s*/gi, '\n');
}
