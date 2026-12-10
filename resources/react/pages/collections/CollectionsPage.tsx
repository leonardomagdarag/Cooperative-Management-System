import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import ModalTabs from '../../components/ui/ModalTabs';
import MyRouteTab from './MyRouteTab';
import ApprovalsQueueTab from './ApprovalsQueueTab';
import RunHistoryTab from './RunHistoryTab';
import PageHeader from '../../components/ui/PageHeader';

export default function CollectionsPage() {
    const { user } = useAuth();
    const perms = user?.permissions || [];

    const isOfficer = perms.includes('collections.create');
    const isApprover = perms.includes('collections.approve') || perms.includes('collections.review') || perms.includes('oversight.approve');
    const canViewAll = perms.includes('collections.view-all');
    const canViewOwn = perms.includes('collections.view-own');

    const tabs: { key: string; id: string; label: string }[] = [];

    if (isOfficer) {
        tabs.push({ key: 'my-route', id: 'my-route', label: 'My Route' });
    }

    if (isApprover) {
        tabs.push({ key: 'approvals', id: 'approvals', label: 'Approvals Queue' });
    }

    if (isOfficer || canViewOwn || canViewAll) {
        tabs.push({ key: 'history', id: 'history', label: 'Run History' });
    }

    const [activeTab, setActiveTab] = useState(tabs[0]?.id || '');

    useEffect(() => {
        if (tabs.length > 0 && !tabs.some(t => t.id === activeTab)) {
            setActiveTab(tabs[0].id);
        }
    }, [tabs.map(t => t.id).join(','), activeTab]);

    if (tabs.length === 0) {
        return <div className="p-6">You do not have permission to view this page.</div>;
    }

    return (
        <div className="p-6 max-w-6xl mx-auto">
            <PageHeader className="mb-6" title="Field Collections" description="Manage collection routes, review submissions, and track completed runs." icon="fas fa-route" />

            <div data-tour="collections-tabs">
                <ModalTabs
                    tabs={tabs}
                    activeTab={activeTab}
                    onChange={setActiveTab}
                />
            </div>

            <div data-tour="collections-content" className="mt-6 bg-white rounded-xl shadow-sm border border-slate-200 min-h-[500px]">
                {activeTab === 'my-route' && <MyRouteTab />}
                {activeTab === 'approvals' && <ApprovalsQueueTab />}
                {activeTab === 'history' && <RunHistoryTab canViewAll={canViewAll} />}
            </div>
        </div>
    );
}
