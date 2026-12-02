/** Typical preset reasons for workflows that require a reason or purpose. */

export const WITHDRAWAL_REASONS = [
    'Medical or emergency expenses',
    'Household or personal expenses',
    'Education or tuition fees',
    'Business capital or inventory',
    'Home repair or utilities',
    'Bills or debt payment',
    'Family event or travel',
] as const;

export const LOAN_APPLICATION_PURPOSES = [
    'Business capital or expansion',
    'Medical or emergency expenses',
    'Education or tuition fees',
    'Home improvement or repair',
    'Agricultural or livelihood support',
    'Debt consolidation or bills payment',
    'Household or personal needs',
] as const;

export const DECLINE_APPLICATION_REASONS = [
    'Incomplete or missing required documents',
    'Unverified or invalid identification',
    'Does not meet membership eligibility criteria',
    'Insufficient or unverified source of income',
    'Duplicate or existing membership record',
    'Unable to contact or verify applicant',
] as const;

export const LOAN_REJECTION_REASONS = [
    'Insufficient income or repayment capacity',
    'Incomplete or invalid supporting documents',
    'Insufficient savings or share capital balance',
    'Unresolved overdue or delinquent loan',
    'Co-maker requirement not satisfied',
    'Missed or failed loan interview',
    'Does not meet loan product eligibility',
] as const;

export const RECEIPT_REPLACEMENT_REASONS = [
    'Original receipt was lost by member',
    'Original receipt was damaged or illegible',
    'Member did not receive original receipt',
    'Clerical or printing error on original receipt',
    'Required for official or external verification',
] as const;

const DEPOSIT_OR_PAYMENT_REJECTION_REASONS = [
    'Unclear or invalid proof of payment',
    'Amount does not match proof of payment',
    'Duplicate transaction submission',
    'Unverified or unreceived funds',
    'Incorrect account or reference details',
] as const;

const WITHDRAWAL_REJECTION_REASONS = [
    'Insufficient available balance',
    'Exceeds withdrawal limit or policy',
    'Incomplete or invalid bank or account details',
    'Duplicate withdrawal request',
    'Unable to verify member authorization',
] as const;

const DEFAULT_TRANSACTION_REJECTION_REASONS = [
    'Incomplete or invalid supporting details',
    'Amount or account mismatch',
    'Duplicate transaction submission',
    'Unable to verify transaction details',
] as const;

export function transactionRejectionReasonsFor(transactionType?: string): readonly string[] {
    if (transactionType === 'withdrawal') return WITHDRAWAL_REJECTION_REASONS;
    if (transactionType === 'deposit' || transactionType === 'loan_payment') return DEPOSIT_OR_PAYMENT_REJECTION_REASONS;
    return DEFAULT_TRANSACTION_REJECTION_REASONS;
}
