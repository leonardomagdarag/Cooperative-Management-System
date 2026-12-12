import { api } from './client';

export interface TicketSummary {
    id: number;
    ticket_number: string;
    subject: string;
    category: string;
    priority: 'low' | 'medium' | 'high' | 'urgent';
    status: 'open' | 'in_progress' | 'resolved' | 'closed';
    user_id: number;
    requester_name: string;
    requester_email: string;
    requester_role: string;
    assigned_to: number | null;
    assignee_name: string | null;
    last_reply_at: string | null;
    first_response_at: string | null;
    auto_closed: boolean;
    closed_reason: string | null;
    reopened_count: number;
    requester_rating: number | null;
    requester_helpful: boolean | null;
    created_at: string;
    created_at_human: string;
    latest_message_snippet: string | null;
}

export interface TicketAttachmentItem {
    id: number;
    file_name: string;
    file_size: number;
    mime_type: string;
    url: string;
}

export interface TicketMessageItem {
    id: number;
    user_id: number;
    author_name: string;
    author_role: string;
    is_staff: boolean;
    message: string;
    is_internal_note: boolean;
    created_at: string;
    created_at_human: string;
    attachments: TicketAttachmentItem[];
}

export interface TicketDetail extends TicketSummary {
    resolved_at: string | null;
    closed_at: string | null;
    requester_feedback: string | null;
    rated_at: string | null;
    messages: TicketMessageItem[];
}

export interface TicketAnalyticsSummary {
    total_tickets: number;
    open_tickets: number;
    in_progress_tickets: number;
    resolved_tickets: number;
    closed_tickets: number;
    unassigned_active_tickets: number;
    awaiting_first_response_tickets: number;
    auto_closed_tickets: number;
    auto_closed_rate: number;
    reopened_tickets: number;
    reopen_rate: number;
    avg_first_response_minutes: number | null;
    avg_resolution_minutes: number | null;
    rated_count: number;
    avg_rating: number | null;
    helpful_rate: number | null;
}

export interface OfficerTicketPerformance {
    officer_id: number;
    name: string;
    email: string;
    role: string;
    assigned_total: number;
    active_assigned: number;
    resolved_count: number;
    manual_closed_count: number;
    auto_closed_count: number;
    responded_count: number;
    unanswered_assigned_count: number;
    public_replies_sent: number;
    reopened_count: number;
    response_rate: number | null;
    resolution_rate: number | null;
    avg_first_response_minutes: number | null;
    avg_resolution_minutes: number | null;
    rated_count: number;
    avg_rating: number | null;
    helpful_rate: number | null;
}

export interface TicketPriorityBreakdown {
    priority: 'urgent' | 'high' | 'medium' | 'low';
    total: number;
    active: number;
    avg_first_response_minutes: number | null;
    avg_resolution_minutes: number | null;
}

export interface TicketAnalyticsResponse {
    data: {
        summary: TicketAnalyticsSummary;
        officers: OfficerTicketPerformance[];
        by_priority: TicketPriorityBreakdown[];
    };
}

export interface TicketAutoCloseSettings {
    enabled: boolean;
    hours: number;
}

export interface TicketCounts {
    total: number;
    open: number;
    in_progress: number;
    resolved: number;
    closed: number;
    active_total: number;
}

export interface TicketListResponse {
    data: TicketSummary[];
    pagination: {
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
    };
    counts: TicketCounts;
    meta: {
        is_support: boolean;
        scope: string;
    };
}

export interface SupportOfficer {
    id: number;
    name: string;
    email: string;
    role: string;
}

export interface FaqItem {
    q: string;
    a: string;
    tags: string[];
}

export interface FaqCategory {
    id: string;
    label: string;
    icon: string;
    description: string;
    faqs: FaqItem[];
}

export interface HelpContent {
    header_description: string;
    callout_title: string;
    callout_description: string;
}

export interface FaqPayload {
    data: FaqCategory[];
    content: HelpContent;
}

export interface TicketQueryParams {
    scope?: 'all' | 'mine';
    status_group?: 'active' | 'closed';
    status?: string;
    priority?: string;
    category?: string;
    search?: string;
    page?: number;
    per_page?: number;
    from?: string;
    to?: string;
    sort?: string;
    direction?: string;
}

export async function getTickets(params: TicketQueryParams = {}): Promise<TicketListResponse> {
    const res = await api.get('/api/tickets', { params });
    return res.data;
}

export async function getTicket(id: number): Promise<{
    data: TicketDetail;
    meta: {
        can_reply: boolean;
        can_update_status: boolean;
        can_assign: boolean;
        can_submit_feedback: boolean;
    };
}> {
    const res = await api.get(`/api/tickets/${id}`);
    return res.data;
}

export async function getTicketAnalytics(params: {
    from?: string;
    to?: string;
    priority?: string;
    category?: string;
} = {}): Promise<TicketAnalyticsResponse> {
    const res = await api.get('/api/tickets/analytics', { params });
    return res.data;
}

export async function getTicketAutoCloseSettings(): Promise<{ data: TicketAutoCloseSettings }> {
    const res = await api.get('/api/tickets/auto-close-settings');
    return res.data;
}

export async function updateTicketAutoCloseSettings(payload: TicketAutoCloseSettings): Promise<{ message: string; data: TicketAutoCloseSettings }> {
    const res = await api.put('/api/tickets/auto-close-settings', payload);
    return res.data;
}

export async function submitTicketFeedback(
    id: number,
    payload: { rating: number; helpful: boolean; feedback?: string },
): Promise<{ message: string; data: TicketDetail }> {
    const res = await api.post(`/api/tickets/${id}/feedback`, payload);
    return res.data;
}

export async function createTicket(formData: FormData): Promise<{ message: string; data: TicketDetail }> {
    const res = await api.post('/api/tickets', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
}

export async function replyTicket(id: number, formData: FormData): Promise<{ message: string; data: TicketMessageItem; ticket_status: string }> {
    const res = await api.post(`/api/tickets/${id}/messages`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
}

export async function updateTicketStatus(id: number, status: 'open' | 'in_progress' | 'resolved' | 'closed'): Promise<{ message: string; data: any }> {
    const res = await api.patch(`/api/tickets/${id}/status`, { status });
    return res.data;
}

export async function assignTicket(id: number, assigned_to: number | null): Promise<{ message: string; data: any }> {
    const res = await api.patch(`/api/tickets/${id}/assign`, { assigned_to });
    return res.data;
}

export async function getSupportOfficers(): Promise<SupportOfficer[]> {
    const res = await api.get('/api/tickets/support-officers');
    return res.data.data;
}

export async function getFaqs(): Promise<FaqPayload> {
    const res = await api.get('/api/faqs');
    return res.data;
}

export async function updateFaqs(categories: FaqCategory[], content: HelpContent): Promise<{ message: string }> {
    const res = await api.put('/api/faqs', { categories, content });
    return res.data;
}
