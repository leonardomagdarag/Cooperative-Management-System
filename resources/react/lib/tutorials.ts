import type { Language } from '../contexts/LanguageContext';

export interface BilingualText {
    en: string;
    tl: string;
}

export interface TourStepDef {
    /** CSS selector to highlight. Omit for a centered intro/outro popover. */
    element?: string;
    title: BilingualText;
    description: BilingualText;
    side?: 'top' | 'right' | 'bottom' | 'left';
}

export type TutorialGroup =
    | 'Getting Started'
    | 'People & Governance'
    | 'Financial Services'
    | 'Communication'
    | 'Reports & Logs'
    | 'Account'
    | 'System Settings';

export interface FeatureTutorial {
    id: string;
    route: string;
    group: TutorialGroup;
    icon: string;
    /** Visibility rules mirroring Sidebar.tsx + App.tsx */
    permission?: string;
    multiPermission?: string[];
    roles?: string[];
    title: BilingualText;
    summary: BilingualText;
    steps: BilingualText[];
    tips?: BilingualText[];
    tourSteps?: TourStepDef[];
}

export interface TutorialUser {
    id?: number;
    primary_role?: string | null;
    permissions?: string[];
}

export function pickText(text: BilingualText, language: Language): string {
    return language === 'tl' ? text.tl : text.en;
}

const ADMIN_NAV_PATHS = new Set([
    '/dashboard',
    '/dashboard/officers',
    '/dashboard/notifications',
    '/dashboard/tickets',
    '/dashboard/reports',
    '/dashboard/logs',
    '/dashboard/settings',
    '/dashboard/profile',
    '/dashboard/public-content',
    '/dashboard/loan-products',
    '/dashboard/role-permissions',
    '/dashboard/service-availability',
    '/dashboard/financial-accounts',
    '/dashboard/integrations',
    '/dashboard/backups',
]);

const CHAIRMAN_NAV_PATHS = new Set([
    '/dashboard',
    '/dashboard/approvals',
    '/dashboard/members',
    '/dashboard/officers',
    '/dashboard/branches',
    '/dashboard/services',
    '/dashboard/loans',
    '/dashboard/ledger',
    '/dashboard/expenses',
    '/dashboard/notifications',
    '/dashboard/tickets',
    '/dashboard/reports',
    '/dashboard/logs',
    '/dashboard/settings',
    '/dashboard/profile',
]);

export const SHELL_NAVIGATION_TOUR: FeatureTutorial = {
    id: 'workspace-navigation',
    route: '/dashboard',
    group: 'Getting Started',
    icon: 'fas fa-compass',
    title: {
        en: 'Workspace Navigation',
        tl: 'Gabay sa Navigation',
    },
    summary: {
        en: 'Learn how to move around the dashboard, search pages or members quickly, switch languages, and open guides anytime.',
        tl: 'Alamin kung paano gumalaw sa dashboard, maghanap agad ng page o member, magpalit ng wika, at magbukas ng guide kahit kailan.',
    },
    steps: [
        {
            en: 'Use the left sidebar to switch between sections available to your role.',
            tl: 'Gamitin ang kaliwang sidebar para lumipat sa mga seksyong available sa role mo.',
        },
        {
            en: 'Use the top search bar (or press Ctrl+K) to jump directly to pages or member records.',
            tl: 'Gamitin ang search bar sa itaas (o pindutin ang Ctrl+K) para pumunta agad sa mga page o member.',
        },
        {
            en: 'Check the bell icon for alerts on approvals, payments, and announcements.',
            tl: 'Tingnan ang bell icon para sa mga alert tungkol sa approvals, bayad, at announcements.',
        },
        {
            en: 'Click the ? icon anytime to open this Quick Guide for the page you are currently viewing.',
            tl: 'I-click ang ? icon kahit kailan para buksan ang Quick Guide para sa page na tinitingnan mo.',
        },
    ],
    tourSteps: [
        {
            element: '[data-tour="sidebar-nav"]',
            title: { en: 'Navigation Menu', tl: 'Menu ng Navigation' },
            description: {
                en: 'All sections available to your account appear here, grouped by area. Hover or click the menu toggle to expand.',
                tl: 'Nandito ang lahat ng seksyong available sa account mo, naka-grupo ayon sa gamit. I-click ang menu button para palawakin.',
            },
            side: 'right',
        },
        {
            element: '[data-tour="header-search"]',
            title: { en: 'Quick Search (Ctrl+K)', tl: 'Mabilis na Search (Ctrl+K)' },
            description: {
                en: 'Type any page name, member, or action here to jump straight to it without scrolling through menus.',
                tl: 'Mag-type ng pangalan ng page, member, o aksyon dito para makapunta agad nang hindi naghahanap sa menu.',
            },
            side: 'bottom',
        },
        {
            element: '[data-tour="header-notifications"]',
            title: { en: 'Notifications', tl: 'Mga Notification' },
            description: {
                en: 'Stay updated on transaction approvals, loan status changes, and cooperative announcements.',
                tl: 'Dito mo makikita ang updates sa mga transaction approval, loan status, at announcement ng kooperatiba.',
            },
            side: 'bottom',
        },
        {
            element: '[data-tour="header-language"]',
            title: { en: 'Language Switcher', tl: 'Palit ng Wika' },
            description: {
                en: 'Switch between English and Taglish/Filipino anytime — tutorials and guides update automatically too.',
                tl: 'Puwede kang magpalit sa English o Taglish kahit kailan — pati ang mga tutorial at guide ay sasabay.',
            },
            side: 'bottom',
        },
        {
            element: '[data-tour="header-help"]',
            title: { en: 'Quick Guide & Tutorials', tl: 'Quick Guide at mga Tutorial' },
            description: {
                en: 'Click this ? icon on any screen to read step-by-step instructions or replay an interactive tour.',
                tl: 'I-click ang ? icon na ito sa kahit anong screen para makita ang gabay o ulitin ang interactive tour.',
            },
            side: 'bottom',
        },
        {
            element: '[data-tour="header-profile"]',
            title: { en: 'Your Profile', tl: 'Iyong Profile' },
            description: {
                en: 'Open your profile details, beneficiaries, and account overview from here.',
                tl: 'Buksan dito ang detalye ng profile mo, mga beneficiary, at account overview.',
            },
            side: 'bottom',
        },
    ],
};

export const FEATURE_TUTORIALS: FeatureTutorial[] = [
    // ── Getting Started ──────────────────────────────────────────────
    {
        id: 'dashboard-overview',
        route: '/dashboard',
        group: 'Getting Started',
        icon: 'fas fa-tachometer-alt',
        title: { en: 'Dashboard Overview', tl: 'Dashboard Overview' },
        summary: {
            en: 'Your home screen summarizing balances, active loans, pending tasks, and recent announcements tailored to your role.',
            tl: 'Home screen mo na nagpapakita ng buod ng mga balanse, active loans, pending tasks, at mga bagong announcement ayon sa role mo.',
        },
        steps: [
            {
                en: 'Review the top summary cards for your key numbers (savings, share capital, active loans, or branch totals for officers).',
                tl: 'Tingnan ang mga summary card sa itaas para sa mahahalagang numero (savings, share capital, active loans, o totals ng branch para sa officers).',
            },
            {
                en: 'Check any pending items or active loan progress cards below the summary.',
                tl: 'Suriin ang mga pending item o progress ng active loans sa ibaba ng buod.',
            },
            {
                en: 'Read cooperative announcements or use the sidebar to jump into Services, Loans, or Reports.',
                tl: 'Basahin ang mga announcement ng kooperatiba o gamitin ang sidebar para pumunta sa Services, Loans, o Reports.',
            },
        ],
        tips: [
            {
                en: 'Member savings and share capital are cooperative ledger records, not a digital wallet for paying loans directly.',
                tl: 'Ang savings at share capital ay ledger record ng kooperatiba, hindi digital wallet na pambayad nang direkta sa loan.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="dashboard-hero"]',
                title: { en: 'Welcome Banner', tl: 'Welcome Banner' },
                description: {
                    en: 'Shows your name, role or Member ID, and today’s quick context.',
                    tl: 'Makikita rito ang pangalan mo, role o Member ID, at buod para sa araw na ito.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="member-balances"]',
                title: { en: 'Account Balances', tl: 'Mga Balanse ng Account' },
                description: {
                    en: 'View your recorded Savings, Share Capital, and total active Loan balance at a glance.',
                    tl: 'Makikita agad dito ang naka-record mong Savings, Share Capital, at kabuuang balanse ng active loan.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="member-loans-card"]',
                title: { en: 'Active Loans & Progress', tl: 'Mga Active Loan at Progress' },
                description: {
                    en: 'Track each loan’s remaining balance, maturity date, and payment progress.',
                    tl: 'Subaybayan dito ang natitirang balanse, deadline, at progress ng bayad sa bawat loan.',
                },
                side: 'top',
            },
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Role Overview', tl: 'Overview ng Role Mo' },
                description: {
                    en: 'Your dashboard adapts to your role with live metrics and shortcuts to your daily tasks.',
                    tl: 'Naka-ayos ang dashboard na ito ayon sa role mo na may live na numero at shortcut sa mga gawain mo.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="officer-stats"]',
                title: { en: 'Key Cooperative Metrics', tl: 'Mahahalagang Numero' },
                description: {
                    en: 'Monitor live totals for members, deposits, loans, pending approvals, or system health at a glance.',
                    tl: 'Makikita agad dito ang live na bilang ng members, deposito, loans, pending approvals, o status ng system.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="officer-charts"]',
                title: { en: 'Trends & Charts', tl: 'Mga Chart at Trend' },
                description: {
                    en: 'Track cooperative cash flow, loan activity, and branch performance over time.',
                    tl: 'Subaybayan dito ang galaw ng cash flow, loan activity, at performance ng kooperatiba.',
                },
                side: 'top',
            },
        ],
    },

    // ── People & Governance ──────────────────────────────────────────
    {
        id: 'members',
        route: '/dashboard/members',
        group: 'People & Governance',
        icon: 'fas fa-users',
        permission: 'members.view',
        title: { en: 'Members Directory', tl: 'Listahan ng mga Member' },
        summary: {
            en: 'Search member records, onboard new walk-in applicants, verify emails, and inspect member accounts.',
            tl: 'Maghanap ng record ng member, mag-register ng bagong walk-in applicant, mag-verify ng email, at tingnan ang account ng member.',
        },
        steps: [
            {
                en: 'Use the search box and branch/status filters to locate a member by name, email, or Member ID.',
                tl: 'Gamitin ang search box at filters (branch/status) para hanapin ang member gamit ang pangalan, email, o Member ID.',
            },
            {
                en: 'Click a member row to inspect their profile, savings, share capital, and loan history.',
                tl: 'I-click ang pangalan ng member para makita ang profile, savings, share capital, at loan history niya.',
            },
            {
                en: 'To register a new member at the office, click Add Member, enter their details, and verify their email so they receive their one-time password setup link.',
                tl: 'Para magdagdag ng bagong member sa opisina, i-click ang Add Member, ilagay ang detalye, at i-verify ang email para matanggap nila ang password setup link.',
            },
        ],
        tips: [
            {
                en: 'Officers never set a member’s password — the system emails a secure one-time setup link to the member.',
                tl: 'Hindi naglalagay ng password ang officer para sa member — ang system ang magpapadala ng one-time setup link sa email nila.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Members Management', tl: 'Pamamahala ng mga Member' },
                description: {
                    en: 'Register new members or manage existing accounts within your assigned branch scope.',
                    tl: 'Dito ka magdadagdag ng bagong member o mag-aasikaso ng mga account sa branch mo.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="members-toolbar"]',
                title: { en: 'Search & Filters', tl: 'Search at Filters' },
                description: {
                    en: 'Filter members by status, branch, or search by name and Member ID.',
                    tl: 'Salain ang mga member ayon sa status, branch, o hanapin gamit ang pangalan at Member ID.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="members-list"]',
                title: { en: 'Member Records', tl: 'Mga Record ng Member' },
                description: {
                    en: 'Select any member to view balances, edit permitted fields, or review account status.',
                    tl: 'Pumili ng member para makita ang balanse, mag-edit ng detalye, o tingnan ang status ng account.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'approvals',
        route: '/dashboard/approvals',
        group: 'People & Governance',
        icon: 'fas fa-clipboard-check',
        permission: 'oversight.approve',
        title: { en: 'Countersign Approvals', tl: 'Mga Countersign Approval' },
        summary: {
            en: 'Review and approve or reject high-security privileged requests submitted by administrators or officers.',
            tl: 'I-review at i-approve o i-reject ang mga high-security request na ipinasa ng admin o officer.',
        },
        steps: [
            {
                en: 'Check the Pending tab to see queued requests (role/permission changes, admin accounts, financial settings, backups, or workflow updates).',
                tl: 'Tingnan ang Pending tab para sa mga naghihintay na request (role/permission, admin account, financial settings, backup restore, at iba pa).',
            },
            {
                en: 'Open a request to inspect who requested it, the exact changes, and the reason.',
                tl: 'Buksan ang request para makita kung sino ang nagpasa, ang eksaktong pagbabago, at ang dahilan.',
            },
            {
                en: 'Verify with your OTP code to approve or provide a clear reason if rejecting.',
                tl: 'Mag-verify gamit ang OTP code para mag-approve, o maglagay ng malinaw na dahilan kung ire-reject.',
            },
        ],
        tips: [
            {
                en: 'No single user can both submit and approve a privileged change — dual-control countersigning protects critical settings.',
                tl: 'Walang iisang user na puwedeng magpasa at mag-approve ng sariling privileged request — dalawang tao ang nagbe-verify para sa seguridad.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Oversight & Countersign Queue', tl: 'Queue ng Oversight at Countersign' },
                description: {
                    en: 'High-impact system actions wait here until an authorized Chairman verifies and countersigns them with OTP.',
                    tl: 'Dito naghihintay ang mga sensitibong pagbabago sa system hanggang ma-verify at ma-approve ng Chairman gamit ang OTP.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="approvals-tabs"]',
                title: { en: 'Status Counters', tl: 'Bilang ng mga Request' },
                description: {
                    en: 'See how many requests are Awaiting Review vs Needs Checking (stuck/executing actions).',
                    tl: 'Makikita rito kung ilan ang Awaiting Review at ilan ang Needs Checking.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="approvals-queue"]',
                title: { en: 'Pending Requests Queue', tl: 'Listahan ng mga Request' },
                description: {
                    en: 'Review who requested each change, how many items changed, and click Review and Approve or Reject.',
                    tl: 'Tingnan kung sino ang nag-request, ilan ang pagbabago, at i-click ang Review and Approve o Reject.',
                },
                side: 'top',
            },
            {
                element: '[data-tour="approvals-decision"]',
                title: { en: 'Verify with OTP', tl: 'Mag-verify gamit ang OTP' },
                description: {
                    en: 'Inspect the exact diff, enter the 6-digit email verification code, and confirm your decision.',
                    tl: 'Suriin ang eksaktong pagbabago, ilagay ang 6-digit OTP mula sa email, at kumpirmahin ang desisyon.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'officers',
        route: '/dashboard/officers',
        group: 'People & Governance',
        icon: 'fas fa-user-tie',
        permission: 'officers.view',
        title: { en: 'Officers Management', tl: 'Pamamahala ng mga Officer' },
        summary: {
            en: 'Manage cooperative officers, role assignments, branch assignments, and per-officer permission overrides.',
            tl: 'Pamahalaan ang mga officer ng kooperatiba, role nila, branch assignment, at indibidwal na permission override.',
        },
        steps: [
            {
                en: 'Search or filter officers by role, branch, or active status.',
                tl: 'Maghanap o mag-filter ng officer ayon sa role, branch, o status.',
            },
            {
                en: 'Create or edit officer accounts and assign them to the appropriate branch and role preset.',
                tl: 'Gumawa o mag-edit ng officer account at italaga sila sa tamang branch at role.',
            },
            {
                en: 'If you have permission management access, configure individual allow/deny overrides when an officer needs specific access.',
                tl: 'Kung may access ka sa permissions, puwede kang magtakda ng hiwalay na allow/deny override para sa isang officer.',
            },
        ],
        tips: [
            {
                en: 'Admin account creation, deactivation, or restoration goes through Chairman countersign approval.',
                tl: 'Ang paggawa, pag-deactivate, o pag-restore ng admin account ay dadaan muna sa approval ng Chairman.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Officers Directory', tl: 'Listahan ng mga Officer' },
                description: {
                    en: 'View all cooperative officers, their roles, and branch assignments.',
                    tl: 'Makikita rito ang lahat ng officer, ang role nila, at kung saang branch sila nakatalaga.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="officers-toolbar"]',
                title: { en: 'Search & Filter Officers', tl: 'Maghanap at Mag-filter' },
                description: {
                    en: 'Filter officers by role, status, or branch.',
                    tl: 'Salain ang mga officer ayon sa role, status, o branch.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="officers-list"]',
                title: { en: 'Officer Accounts & Actions', tl: 'Mga Account at Aksyon' },
                description: {
                    en: 'Edit officer details, manage individual permission overrides, or review account status.',
                    tl: 'Mag-edit ng detalye, mag-set ng permission overrides, o tingnan ang status ng officer.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'branches',
        route: '/dashboard/branches',
        group: 'People & Governance',
        icon: 'fas fa-building',
        permission: 'branches.view',
        title: { en: 'Branches', tl: 'Mga Branch' },
        summary: {
            en: 'View and maintain cooperative branches, addresses, and branch-level isolation settings.',
            tl: 'Tingnan at pamahalaan ang mga branch ng kooperatiba, address, at sakop ng bawat branch.',
        },
        steps: [
            {
                en: 'Browse all active branches along with member and officer counts.',
                tl: 'Tingnan ang lahat ng aktibong branch pati ang bilang ng mga member at officer.',
            },
            {
                en: 'Click Add Branch or Edit to update branch name, code, contact details, or address.',
                tl: 'I-click ang Add Branch o Edit para baguhin ang pangalan, code, contact details, o address ng branch.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Branch Management', tl: 'Pamamahala ng Branch' },
                description: {
                    en: 'Each branch isolates its members, loans, transactions, and expenses unless a user has branch bypass access.',
                    tl: 'Hiwalay ang data ng bawat branch para sa members, loans, transactions, at expenses maliban kung may branch bypass access ang user.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="branches-list"]',
                title: { en: 'Branch Cards', tl: 'Listahan ng mga Branch' },
                description: {
                    en: 'Expand any branch to view contact details, head office status, and member/officer counts.',
                    tl: 'Buksan ang branch card para makita ang contact details, head office status, at bilang ng member at officer.',
                },
                side: 'top',
            },
        ],
    },

    // ── Financial Services ───────────────────────────────────────────
    {
        id: 'services',
        route: '/dashboard/services',
        group: 'Financial Services',
        icon: 'fas fa-briefcase',
        permission: 'services.view',
        title: { en: 'Cooperative Services', tl: 'Mga Serbisyo ng Kooperatiba' },
        summary: {
            en: 'Submit deposits, withdrawals, loan applications, and loan payments — or review pending member requests as an officer.',
            tl: 'Magdeposito, mag-withdraw, mag-apply ng loan, at magbayad ng loan — o mag-review ng pending requests bilang officer.',
        },
        steps: [
            {
                en: 'Officers: first search and select a member (not needed when opening Pending Approvals or Loan Reviews).',
                tl: 'Para sa Officer: hanapin at piliin muna ang member (hindi na kailangan kapag magbubukas ng Pending Approvals o Loan Reviews).',
            },
            {
                en: 'Click a service card: Deposit Money, Withdraw Money, Apply for Loan, or Make Payment.',
                tl: 'Pumili ng serbisyo: Magdeposito, Mag-withdraw, Mag-apply ng Loan, o Magbayad ng Loan.',
            },
            {
                en: 'Follow the step-by-step wizard, upload proof if paying online, and confirm submission.',
                tl: 'Sundan ang wizard, mag-upload ng patunay kung online payment, at kumpirmahin ang request.',
            },
            {
                en: 'Track pending requests at the bottom of the page until an officer reviews and approves them.',
                tl: 'Makikita ang status ng mga pending request sa ibaba ng page hanggang ma-approve ng officer.',
            },
        ],
        tips: [
            {
                en: 'Loan payments must be funded externally (Counter, Online, or Xendit) — savings balances are never debited to pay loans.',
                tl: 'Ang bayad sa loan ay galing sa labas (Counter, Online, o Xendit) — hindi binabawas sa savings ang pambayad ng loan.',
            },
            {
                en: 'If a service card shows "Under maintenance", that channel is temporarily paused by management.',
                tl: 'Kapag may nakalagay na "Under maintenance", pansamantalang naka-pause ang serbisyong iyon.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Services Hub', tl: 'Hub ng mga Serbisyo' },
                description: {
                    en: 'Start any cooperative transaction or loan request from this screen.',
                    tl: 'Dito mo sisimulan ang anumang transaksyon o loan request sa kooperatiba.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="services-review-queue"]',
                title: { en: 'Needs Your Review (Officers)', tl: 'Kailangan ng Review Mo (Officers)' },
                description: {
                    en: 'Open Approve Transactions or Loan Applications directly — no member selection required.',
                    tl: 'Buksan agad ang Approve Transactions o Loan Applications — hindi na kailangang pumili ng member.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="services-member-picker"]',
                title: { en: 'Select a Member (Officers)', tl: 'Pumili ng Member (Officers)' },
                description: {
                    en: 'When assisting a walk-in member, search and select their account here first.',
                    tl: 'Kapag nag-aasikaso ng walk-in member, hanapin at piliin muna ang account niya rito.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="services-cards"]',
                title: { en: 'Choose a Service', tl: 'Pumili ng Serbisyo' },
                description: {
                    en: 'Click any available card to launch its guided wizard for deposits, withdrawals, loans, or payments.',
                    tl: 'I-click ang kahit anong available na card para buksan ang wizard ng deposito, withdrawal, loan, o bayad.',
                },
                side: 'top',
            },
            {
                element: '[data-tour="services-pending"]',
                title: { en: 'Balances & Pending Requests', tl: 'Balanse at mga Pending Request' },
                description: {
                    en: 'Monitor your current balances and any requests awaiting officer approval.',
                    tl: 'Tingnan dito ang balanse mo at ang mga request na naghihintay pa ng approval.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'member-loans',
        route: '/dashboard/member-loans',
        group: 'Financial Services',
        icon: 'fas fa-hand-holding-usd',
        roles: ['member'],
        title: { en: 'My Loans', tl: 'Mga Loan Ko' },
        summary: {
            en: 'View all your loan applications, active repayment schedules, due dates, penalties, and uploaded documents.',
            tl: 'Tingnan lahat ng loan application mo, schedule ng hulog, due dates, penalties, at mga dokumentong na-upload.',
        },
        steps: [
            {
                en: 'Review your active and past loans in the list along with status badges (Pending, Under Review, Approved, Active, Paid).',
                tl: 'Tingnan ang mga active at lumang loan mo kasama ang status badge (Pending, Under Review, Approved, Active, Paid).',
            },
            {
                en: 'Click a loan to inspect its repayment schedule, remaining balance, and payment history.',
                tl: 'I-click ang isang loan para makita ang schedule ng bayad, natitirang balanse, at payment history.',
            },
            {
                en: 'Upload supporting documents if requested during review, or go to Services to make a payment.',
                tl: 'Mag-upload ng hinihinging dokumento kung nasa review pa, o pumunta sa Services para magbayad ng hulog.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Your Loans', tl: 'Mga Loan Mo' },
                description: {
                    en: 'Track every loan from application through repayment and closure.',
                    tl: 'Subaybayan dito ang bawat loan mula application hanggang mabayaran nang buo.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="member-loans-list"]',
                title: { en: 'Loan Cards & Schedules', tl: 'Listahan ng Loan at Schedule' },
                description: {
                    en: 'Open any loan to inspect installments, penalties, and supporting documents.',
                    tl: 'Buksan ang kahit anong loan para makita ang bawat hulog, penalty, at mga dokumento.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'loans',
        route: '/dashboard/loans',
        group: 'Financial Services',
        icon: 'fas fa-hand-holding-usd',
        permission: 'loans.view',
        title: { en: 'Loans Management', tl: 'Pamamahala ng mga Loan' },
        summary: {
            en: 'Encode loan applications, review documents, endorse/approve loans, disburse proceeds, and record repayments.',
            tl: 'Mag-encode ng loan application, mag-review ng dokumento, mag-approve, mag-disburse ng pera, at mag-record ng bayad.',
        },
        steps: [
            {
                en: 'Use status tabs and search filters to find Pending, Under Review, Approved, Active, or Overdue loans.',
                tl: 'Gamitin ang status tabs at search para hanapin ang Pending, Under Review, Approved, Active, o Overdue na loans.',
            },
            {
                en: 'Click a loan to inspect member details, co-makers, uploaded documents, and the amortization schedule.',
                tl: 'I-click ang loan para makita ang detalye ng member, co-makers, dokumento, at schedule ng bayad.',
            },
            {
                en: 'Move loans through the workflow: Review → Endorse/Approve → Disburse (cash or explicitly posted to savings ledger) → Record Payments.',
                tl: 'Sundan ang proseso ng loan: Review → Endorse/Approve → Disburse (cash o piliing i-post sa savings ledger) → Record Payments.',
            },
        ],
        tips: [
            {
                en: 'Encoding a loan creates an application record only — funds are released only during explicit Disbursement.',
                tl: 'Application pa lang ang nagagawa kapag nag-encode ng loan — sa Disbursement lang nare-release ang pera.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Loan Operations', tl: 'Operasyon sa Loan' },
                description: {
                    en: 'Encode new loans or manage applications across review, approval, disbursement, and repayment.',
                    tl: 'Mag-encode ng bagong loan o pamahalaan ang mga application mula review hanggang repayment.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="loans-toolbar"]',
                title: { en: 'Filter & Search Loans', tl: 'Salain at Hanapin ang Loan' },
                description: {
                    en: 'Narrow down loans by status, product, or borrower name.',
                    tl: 'Paliitin ang listahan ayon sa status, loan product, o pangalan ng borrower.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="loans-list"]',
                title: { en: 'Loan Queue', tl: 'Listahan ng mga Loan' },
                description: {
                    en: 'Click any loan record to review documents, approve, disburse, or view installments.',
                    tl: 'I-click ang loan para mag-review ng dokumento, mag-approve, mag-disburse, o tingnan ang hulog.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'ledger',
        route: '/dashboard/ledger',
        group: 'Financial Services',
        icon: 'fas fa-book',
        permission: 'transactions.view',
        title: { en: 'Financial Ledger', tl: 'Financial Ledger' },
        summary: {
            en: 'Inspect all recorded cooperative financial transactions, filter by type/status/date, view receipts, and export.',
            tl: 'Tingnan ang lahat ng naka-record na financial transaction, mag-filter ayon sa type/status/petsa, tingnan ang resibo, at mag-export.',
        },
        steps: [
            {
                en: 'Use the toolbar filters (type, status, account type, date range, search) to narrow down ledger entries.',
                tl: 'Gamitin ang filters (type, status, account, petsa, search) para paliitin ang listahan sa ledger.',
            },
            {
                en: 'Click any transaction row to open its full breakdown and printable QR receipt.',
                tl: 'I-click ang anumang transaksyon para makita ang buong detalye at printable na resibo na may QR.',
            },
            {
                en: 'Use Export to download entries matching your currently active filters and branch scope.',
                tl: 'Gamitin ang Export para i-download ang mga entry ayon sa kasalukuyang filter at branch access mo.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Cooperative Ledger', tl: 'Ledger ng Kooperatiba' },
                description: {
                    en: 'Official record of deposits, withdrawals, disbursements, loan payments, and fees. Use Reload or Export from the top right.',
                    tl: 'Opisyal na talaan ng mga deposito, withdrawal, disbursement, bayad sa loan, at fees. Puwedeng mag-Reload o Export sa itaas.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="ledger-category-tabs"]',
                title: { en: 'Filter by Transaction Category', tl: 'Mga Category Tab' },
                description: {
                    en: 'Quickly isolate Deposits, Withdrawals, Loan Payments, Disbursements, Interest, Fees, or Corrections/Reversals.',
                    tl: 'Piliin agad ang Deposits, Withdrawals, Loan Payments, Disbursements, Interest, Fees, o Corrections.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="ledger-toolbar"]',
                title: { en: 'Ledger Filters & Export', tl: 'Filters at Export ng Ledger' },
                description: {
                    en: 'Filter by date, type, or status. Exports automatically respect your active filters.',
                    tl: 'Mag-filter ayon sa petsa, uri, o status. Susundin ng export ang aktibong filters mo.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="ledger-table"]',
                title: { en: 'Transaction Entries', tl: 'Mga Entry ng Transaksyon' },
                description: {
                    en: 'Select any row to view details, approvals, or print a receipt.',
                    tl: 'Pumili ng row para makita ang detalye, approval, o mag-print ng resibo.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'expenses',
        route: '/dashboard/expenses',
        group: 'Financial Services',
        icon: 'fas fa-receipt',
        permission: 'transactions.view',
        title: { en: 'Operating Expenses', tl: 'Mga Gastos ng Kooperatiba' },
        summary: {
            en: 'Record, categorize, and track cooperative operating expenses within your branch.',
            tl: 'Mag-record, mag-kategorya, at mag-monitor ng mga gastusin ng kooperatiba sa branch mo.',
        },
        steps: [
            {
                en: 'Click Record Expense to log a new operating cost with category, amount, date, and description.',
                tl: 'I-click ang Record Expense para magtala ng bagong gastos na may category, halaga, petsa, at detalye.',
            },
            {
                en: 'Filter by category or date range to review spending trends.',
                tl: 'Mag-filter ayon sa category o petsa para suriin ang mga gastusin.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Expenses Tracking', tl: 'Pagtatala ng mga Gastos' },
                description: {
                    en: 'Log and monitor cooperative operating expenses for accurate financial reports.',
                    tl: 'Magtala at mag-monitor ng gastusin para tama ang mga financial report.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="expenses-toolbar"]',
                title: { en: 'Search, Filter & Add Expense', tl: 'Maghanap, Mag-filter at Magdagdag' },
                description: {
                    en: 'Filter expenses by category, branch, or date range — or click Add Expense to record a new cost.',
                    tl: 'Salain ang gastos ayon sa category, branch, o petsa — o i-click ang Add Expense para magtala ng bago.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="expenses-summary"]',
                title: { en: 'Total Recorded Expenses', tl: 'Kabuuang Gastos' },
                description: {
                    en: 'Shows the running total for the currently filtered expenses.',
                    tl: 'Ipinapakita rito ang kabuuang halaga ng mga naka-filter na gastos.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="expenses-table"]',
                title: { en: 'Expense Entries & Countersign Edits', tl: 'Mga Entry at Countersign' },
                description: {
                    en: 'Editing or deleting an existing expense automatically queues a Chairman countersign approval request.',
                    tl: 'Ang pag-edit o pag-delete ng gastos ay awtomatikong dadaan sa approval ng Chairman.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'history',
        route: '/dashboard/history',
        group: 'Financial Services',
        icon: 'fas fa-history',
        roles: ['member'],
        title: { en: 'Transaction History', tl: 'History ng Transaksyon' },
        summary: {
            en: 'Review all your personal deposits, withdrawals, loan disbursements, and loan payments with printable receipts.',
            tl: 'Tingnan lahat ng sarili mong deposito, withdrawal, loan disbursement, at bayad sa loan na may printable na resibo.',
        },
        steps: [
            {
                en: 'Filter your transactions by type (Deposit, Withdrawal, Loan Payment) or status (Pending, Completed, Rejected).',
                tl: 'Mag-filter ayon sa uri (Deposit, Withdrawal, Loan Payment) o status (Pending, Completed, Rejected).',
            },
            {
                en: 'Click any completed transaction to view or print your official receipt with QR verification.',
                tl: 'I-click ang completed na transaksyon para makita o ma-print ang resibo na may QR code.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Your Transaction History', tl: 'History ng mga Transaksyon Mo' },
                description: {
                    en: 'Every deposit, withdrawal, and loan payment you submit is recorded here.',
                    tl: 'Lahat ng deposito, withdrawal, at bayad mo sa loan ay naka-record dito.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="history-filters"]',
                title: { en: 'Search & Filter Transactions', tl: 'Maghanap at Mag-filter' },
                description: {
                    en: 'Filter by keyword, transaction type, date range, or status.',
                    tl: 'Mag-filter gamit ang keyword, uri ng transaksyon, petsa, o status.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="history-list"]',
                title: { en: 'Transaction Cards & Receipts', tl: 'Mga Transaksyon at Resibo' },
                description: {
                    en: 'Click any completed transaction to view or print your official QR receipt.',
                    tl: 'I-click ang completed na transaksyon para makita o ma-print ang opisyal na QR resibo.',
                },
                side: 'top',
            },
        ],
    },

    // ── Communication ────────────────────────────────────────────────
    {
        id: 'announcements',
        route: '/dashboard/announcements',
        group: 'Communication',
        icon: 'fas fa-bullhorn',
        permission: 'announcements.view',
        title: { en: 'Announcements', tl: 'Mga Announcement' },
        summary: {
            en: 'Read cooperative updates and advisories — and publish new announcements if your role permits.',
            tl: 'Basahin ang mga update at abiso ng kooperatiba — at mag-post ng bagong announcement kung may access ang role mo.',
        },
        steps: [
            {
                en: 'Browse recent cooperative announcements and click any card to read the full notice.',
                tl: 'Basahin ang mga bagong announcement at i-click ang card para sa buong detalye.',
            },
            {
                en: 'Authorized officers can click New Announcement to publish notices with optional images and audience targeting.',
                tl: 'Ang mga authorized officer ay puwedeng mag-click ng New Announcement para mag-post ng abiso na may larawan.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Cooperative Announcements', tl: 'Mga Announcement ng Kooperatiba' },
                description: {
                    en: 'Official news, advisories, and member notices are posted here.',
                    tl: 'Dito makikita ang mga opisyal na balita, abiso, at paalala sa mga member.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="announcements-list"]',
                title: { en: 'Announcement Feed', tl: 'Listahan ng mga Announcement' },
                description: {
                    en: 'Click the eye icon to read full notices, or edit/delete if your role permits.',
                    tl: 'I-click ang eye icon para basahin ang buong abiso, o mag-edit/delete kung may access ka.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'notifications',
        route: '/dashboard/notifications',
        group: 'Communication',
        icon: 'fas fa-bell',
        title: { en: 'Notifications', tl: 'Mga Notification' },
        summary: {
            en: 'View all system alerts for your account, mark items as read, and jump directly to related transactions or loans.',
            tl: 'Tingnan lahat ng alert para sa account mo, markahan bilang nabasa, at pumunta agad sa kaugnay na transaksyon o loan.',
        },
        steps: [
            {
                en: 'Filter between Unread and All notifications.',
                tl: 'Pumili sa pagitan ng Unread at All notifications.',
            },
            {
                en: 'Click a notification to mark it read or use "Mark all as read" to clear your badge.',
                tl: 'I-click ang notification para markahang nabasa, o gamitin ang "Mark all as read".',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Notification Center', tl: 'Sentro ng mga Notification' },
                description: {
                    en: 'All account alerts, approvals, and status updates are archived here.',
                    tl: 'Lahat ng alert sa account, approval, at status update ay naka-save dito.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="notifications-filters"]',
                title: { en: 'Filter Alerts', tl: 'Salain ang mga Alert' },
                description: {
                    en: 'Search or filter by Unread/Read status, date, or category.',
                    tl: 'Maghanap o mag-filter ayon sa Unread/Read, petsa, o category.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="notifications-list"]',
                title: { en: 'Open & Mark Read', tl: 'Buksan at Markahang Nabasa' },
                description: {
                    en: 'Click any alert to view its details and mark it as read.',
                    tl: 'I-click ang alert para makita ang detalye at markahan bilang nabasa.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'tickets',
        route: '/dashboard/tickets',
        group: 'Communication',
        icon: 'fas fa-ticket-alt',
        permission: 'tickets.view',
        title: { en: 'Support Tickets', tl: 'Mga Support Ticket' },
        summary: {
            en: 'Manage incoming member inquiries, reply in ticket threads, update priorities, and resolve support issues.',
            tl: 'Sagutin ang mga tanong ng member, makipag-usap sa ticket thread, mag-update ng priority, at mag-resolve ng concern.',
        },
        steps: [
            {
                en: 'Filter tickets by status (Open, In Progress, Resolved, Closed) or priority.',
                tl: 'Salain ang mga ticket ayon sa status (Open, In Progress, Resolved, Closed) o priority.',
            },
            {
                en: 'Open a ticket to read the conversation, send a reply, and update its status when resolved.',
                tl: 'Buksan ang ticket para basahin ang mensahe, mag-reply, at i-update ang status kapag naayos na.',
            },
            {
                en: 'Authorized officers can also check Analytics & Officer Performance for SLA metrics and configure Auto-Close rules.',
                tl: 'Puwedeng tingnan ng authorized officers ang Analytics & Officer Performance para sa SLA metrics at i-set ang Auto-Close rules.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Helpdesk Tickets', tl: 'Mga Helpdesk Ticket' },
                description: {
                    en: 'Track and respond to member support requests from this queue.',
                    tl: 'Dito inaasikaso at sinasagot ang mga support request ng mga member.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="tickets-auto-close"]',
                title: { en: 'Automated Ticket Closing', tl: 'Automated Auto-Close Rules' },
                description: {
                    en: 'Configure how many hours of requester inactivity pass before a waiting ticket auto-closes.',
                    tl: 'Itakda kung ilang oras na walang reply ang requester bago awtomatikong isara ang ticket.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="tickets-analytics-tab"]',
                title: { en: 'Ticket SLA & Performance Analytics', tl: 'Analytics ng Support Performance' },
                description: {
                    en: 'Switch here to inspect average first response time, resolution speed, priority breakdown, and officer metrics.',
                    tl: 'Lumipat dito para makita ang bilis ng pag-reply, resolution time, priority breakdown, at officer metrics.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="tickets-filters"]',
                title: { en: 'Filter Tickets', tl: 'Salain ang mga Ticket' },
                description: {
                    en: 'Filter by status, priority, category, or search by ticket number and subject.',
                    tl: 'Salain ayon sa status, priority, category, o hanapin gamit ang ticket number at subject.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="tickets-list"]',
                title: { en: 'Ticket Queue', tl: 'Listahan ng mga Ticket' },
                description: {
                    en: 'Open any ticket to view the full thread, reply, or update resolution status.',
                    tl: 'Buksan ang ticket para basahin ang usapan, mag-reply, o i-update ang status.',
                },
                side: 'top',
            },
            {
                element: '[data-tour="ticket-analytics-panel"]',
                title: { en: 'Analytics Metrics & Leaderboard', tl: 'SLA Metrics at Officer Table' },
                description: {
                    en: 'Sort officer response metrics or narrow analytics using the filters above.',
                    tl: 'I-sort ang officer metrics o salain ang analytics gamit ang filters sa itaas.',
                },
                side: 'top',
            },
        ],
    },

    // ── Reports & Logs ───────────────────────────────────────────────
    {
        id: 'reports',
        route: '/dashboard/reports',
        group: 'Reports & Logs',
        icon: 'fas fa-chart-bar',
        permission: 'reports.view',
        title: { en: 'Financial Reports', tl: 'Mga Financial Report' },
        summary: {
            en: 'Generate cooperative summaries, charts, and exportable financial statements across date ranges and branches.',
            tl: 'Gumawa ng buod ng pananalapi, charts, at exportable na financial report ayon sa petsa at branch.',
        },
        steps: [
            {
                en: 'Select the report type and date range (plus branch if you have multi-branch access).',
                tl: 'Piliin ang uri ng report at sakop na petsa (pati branch kung may multi-branch access ka).',
            },
            {
                en: 'Review the charts and summary tables directly on screen.',
                tl: 'Suriin ang mga chart at summary table sa screen.',
            },
            {
                en: 'Export or print the report for board meetings or compliance records.',
                tl: 'I-export o i-print ang report para sa meeting o opisyal na record.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Reports & Analytics', tl: 'Mga Report at Analytics' },
                description: {
                    en: 'Generate branch or cooperative-wide financial and operational reports.',
                    tl: 'Gumawa ng financial at operational reports para sa branch o buong kooperatiba.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="reports-picker"]',
                title: { en: 'Choose a Report Type', tl: 'Pumili ng Uri ng Report' },
                description: {
                    en: 'Switch between Financial Summary, Balance Sheet, Member Savings, Loans, Payments, Activity, and Expenses.',
                    tl: 'Pumili ng Financial Summary, Balance Sheet, Member Savings, Loans, Payments, Activity, o Expenses.',
                },
                side: 'right',
            },
            {
                element: '[data-tour="reports-filters"]',
                title: { en: 'Report Filters & Export', tl: 'Filters at Export ng Report' },
                description: {
                    en: 'Pick your date range and report category, then download or print.',
                    tl: 'Piliin ang petsa at uri ng report, pagkatapos ay i-download o i-print.',
                },
                side: 'bottom',
            },
        ],
    },
    {
        id: 'logs',
        route: '/dashboard/logs',
        group: 'Reports & Logs',
        icon: 'fas fa-clipboard-list',
        permission: 'logs.view',
        title: { en: 'Audit Logs', tl: 'Mga Audit Log' },
        summary: {
            en: 'Review the tamper-evident audit trail of logins, approvals, financial changes, and administrative actions.',
            tl: 'Suriin ang audit trail ng mga login, approval, financial changes, at aksyon ng mga admin at officer.',
        },
        steps: [
            {
                en: 'Filter logs by action type, user, or date range to trace a specific event.',
                tl: 'Mag-filter ayon sa uri ng aksyon, user, o petsa para hanapin ang isang pangyayari.',
            },
            {
                en: 'Expand a log entry to inspect before/after metadata and IP/device context.',
                tl: 'Buksan ang detalye ng log entry para makita ang pagbabago at impormasyon ng aksyon.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'System Audit Trail', tl: 'Audit Trail ng System' },
                description: {
                    en: 'State-changing actions are automatically recorded here for accountability (365-day retention).',
                    tl: 'Awtomatikong nire-record dito ang mahahalagang aksyon para sa seguridad at transparency.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="logs-filters"]',
                title: { en: 'Filter Audit Events', tl: 'Salain ang mga Log' },
                description: {
                    en: 'Narrow down logs by keyword, area, action type, date range, or sort order.',
                    tl: 'Paliitin ang listahan gamit ang keyword, area, uri ng aksyon, petsa, o sort order.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="logs-table"]',
                title: { en: 'Activity Timeline', tl: 'Listahan ng Activity' },
                description: {
                    en: 'Click View Details on any entry to inspect who made the change and full metadata.',
                    tl: 'I-click ang View Details para makita kung sino ang gumawa ng pagbabago at ang buong detalye.',
                },
                side: 'top',
            },
        ],
    },

    // ── Account ──────────────────────────────────────────────────────
    {
        id: 'profile',
        route: '/dashboard/profile',
        group: 'Account',
        icon: 'fas fa-user',
        title: { en: 'My Profile', tl: 'Profile Ko' },
        summary: {
            en: 'View and update your personal details, contact info, address, government IDs, photo, and beneficiaries.',
            tl: 'Tingnan at i-update ang personal na impormasyon, contact, address, government IDs, litrato, at mga beneficiary mo.',
        },
        steps: [
            {
                en: 'Check each section (Personal Info, Contact, Address, Employment, Beneficiaries) to keep your record accurate.',
                tl: 'Suriin ang bawat seksyon (Personal Info, Contact, Address, Trabaho, Beneficiaries) para laging updated ang record mo.',
            },
            {
                en: 'Click Edit on a section or Update Profile Photo to save changes.',
                tl: 'I-click ang Edit sa seksyon o Update Profile Photo para i-save ang pagbabago.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Personal Profile', tl: 'Personal na Profile' },
                description: {
                    en: 'Keep your profile complete — a completed profile is required before applying for loans or services.',
                    tl: 'Panatilihing kumpleto ang profile mo — kailangan ito bago makapag-apply ng loan o gumamit ng services.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="profile-summary"]',
                title: { en: 'Profile Photo & Identity', tl: 'Profile Photo at Pangalan' },
                description: {
                    en: 'Click your banner or avatar anytime to upload a new profile photo.',
                    tl: 'I-click ang banner o avatar mo kahit kailan para magpalit ng profile photo.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="profile-tabs"]',
                title: { en: 'Profile Sections', tl: 'Mga Seksyon ng Profile' },
                description: {
                    en: 'Switch between Personal, Contact, Address, Government IDs, Employment, and Beneficiaries.',
                    tl: 'Lumipat sa Personal, Contact, Address, Government IDs, Trabaho, at Beneficiaries.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="profile-sections"]',
                title: { en: 'Review & Edit Details', tl: 'Suriin at I-edit ang Detalye' },
                description: {
                    en: 'Use the Edit button inside each card to keep your cooperative records accurate.',
                    tl: 'Gamitin ang Edit button sa bawat card para laging tama ang record mo sa kooperatiba.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'settings',
        route: '/dashboard/settings',
        group: 'Account',
        icon: 'fas fa-cog',
        title: { en: 'Account Settings & Help', tl: 'Account Settings at Tulong' },
        summary: {
            en: 'Change your password with OTP verification, manage trusted devices, browse FAQs, or submit support tickets.',
            tl: 'Magpalit ng password gamit ang OTP, pamahalaan ang trusted devices, magbasa ng FAQs, o magpadala ng support ticket.',
        },
        steps: [
            {
                en: 'In My Account, update your password (requires OTP) or revoke trusted devices you no longer recognize.',
                tl: 'Sa My Account, magpalit ng password (may OTP) o alisin ang mga trusted device na hindi mo na ginagamit.',
            },
            {
                en: 'Switch to the Help & Support tab to search FAQs or create and reply to Support Tickets.',
                tl: 'Lumipat sa Help & Support tab para maghanap sa FAQs o gumawa at sumagot sa Support Tickets.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Settings & Security', tl: 'Settings at Seguridad' },
                description: {
                    en: 'Manage your login security, trusted devices, and helpdesk support from here.',
                    tl: 'Dito mo maaayos ang seguridad ng account, trusted devices, at support tickets.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="settings-tabs"]',
                title: { en: 'Account & Support Tabs', tl: 'Mga Tab ng Account at Support' },
                description: {
                    en: 'Switch between My Account security controls and the Help & Support center.',
                    tl: 'Lumipat sa pagitan ng My Account security at ng Help & Support center.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="settings-password"]',
                title: { en: 'Change Password (OTP Protected)', tl: 'Palit ng Password (May OTP)' },
                description: {
                    en: 'Update your password securely with email OTP verification; changing it revokes old trusted devices.',
                    tl: 'Magpalit ng password gamit ang OTP sa email; aalisin din nito ang lumang trusted devices.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="settings-devices"]',
                title: { en: 'Trusted Devices', tl: 'Mga Kilalang Device' },
                description: {
                    en: 'Review browsers that can sign in without a new-device code and revoke any device you no longer recognize.',
                    tl: 'Tingnan ang mga browser na nakapag-login na at alisin ang device na hindi mo na ginagamit o kilala.',
                },
                side: 'top',
            },
            {
                element: '[data-tour="settings-deactivate"]',
                title: { en: 'Deactivate Account', tl: 'I-deactivate ang Account' },
                description: {
                    en: 'Temporarily deactivate your account with your current password if needed (contact support to reactivate).',
                    tl: 'Puwedeng i-deactivate ang account gamit ang password mo (makipag-ugnayan sa support para maibalik).',
                },
                side: 'top',
            },
            {
                element: '[data-tour="help-subtabs"]',
                title: { en: 'FAQs & Support Tickets', tl: 'FAQs at Support Tickets' },
                description: {
                    en: 'Switch between the searchable FAQ knowledge base and your Active Support Tickets.',
                    tl: 'Lumipat sa pagitan ng searchable FAQs at mga Active Support Ticket mo.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="help-faq-search"]',
                title: { en: 'Search Help Topics', tl: 'Maghanap sa Help Topics' },
                description: {
                    en: 'Type keywords like loan, withdrawal, or OTP to quickly find answers.',
                    tl: 'Mag-type ng keyword gaya ng loan, withdrawal, o OTP para mahanap agad ang sagot.',
                },
                side: 'bottom',
            },
        ],
    },

    // ── System Settings ──────────────────────────────────────────────
    {
        id: 'public-content',
        route: '/dashboard/public-content',
        group: 'System Settings',
        icon: 'fas fa-globe',
        permission: 'settings.update',
        title: { en: 'Public Page CMS', tl: 'Pamamahala ng Public Page' },
        summary: {
            en: 'Edit the public website’s hero banner, cooperative statistics, services, stories, FAQs, and board members.',
            tl: 'I-edit ang nilalaman ng public website gaya ng hero banner, statistics, services, stories, FAQs, at board members.',
        },
        steps: [
            {
                en: 'Select the website section you want to update (Hero, About, Services, Stories, Board, FAQs).',
                tl: 'Piliin ang seksyon ng website na babaguhin (Hero, About, Services, Stories, Board, FAQs).',
            },
            {
                en: 'Edit text or upload images, then click Save to publish changes to the public site.',
                tl: 'I-edit ang text o mag-upload ng larawan, at i-click ang Save para lumabas sa public website.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Public Website Editor', tl: 'Editor ng Public Website' },
                description: {
                    en: 'Keep visitor-facing cooperative information up to date without touching code.',
                    tl: 'I-update dito ang impormasyong nakikita ng mga bisita sa public website.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="public-content-tabs"]',
                title: { en: 'Choose Website Section', tl: 'Piliin ang Seksyon ng Website' },
                description: {
                    en: 'Switch between Hero, About, Services, Stories, Board, and FAQs.',
                    tl: 'Lumipat sa Hero, About, Services, Stories, Board, at FAQs.',
                },
                side: 'right',
            },
            {
                element: '[data-tour="public-content-editor"]',
                title: { en: 'Edit & Save Content', tl: 'I-edit at I-save ang Nilalaman' },
                description: {
                    en: 'Update text or upload images here, then click Save to publish.',
                    tl: 'Baguhin ang text o mag-upload ng larawan dito, at i-click ang Save para ma-publish.',
                },
                side: 'left',
            },
        ],
    },
    {
        id: 'loan-products',
        route: '/dashboard/loan-products',
        group: 'System Settings',
        icon: 'fas fa-hand-holding-usd',
        permission: 'settings.update',
        title: { en: 'Loan Products', tl: 'Mga Loan Product' },
        summary: {
            en: 'Configure cooperative loan products, monthly interest rates, max terms, eligibility rules, and overdue penalty policies.',
            tl: 'I-configure ang mga loan product, interest rate, max term, eligibility rules, at patakaran sa overdue penalty.',
        },
        steps: [
            {
                en: 'Review active and inactive loan products in the catalog.',
                tl: 'Tingnan ang mga active at inactive na loan product sa listahan.',
            },
            {
                en: 'Click Add Product or Edit to set interest rate, maximum term, minimum share capital, co-maker count, and penalty rules.',
                tl: 'I-click ang Add Product o Edit para itakda ang interest, haba ng bayad, minimum share capital, co-makers, at penalty.',
            },
            {
                en: 'Deactivating a product hides it from new applications while preserving existing loans.',
                tl: 'Kapag ginawang inactive ang product, hindi na ito lalabas sa bagong application pero mananatili sa mga lumang loan.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Loan Product Configuration', tl: 'Configuration ng Loan Products' },
                description: {
                    en: 'Define rates, eligibility checks, and penalty rules copied onto new loan applications.',
                    tl: 'Itakda rito ang mga rate, eligibility, at penalty rules na susundin ng mga bagong loan.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="loan-products-list"]',
                title: { en: 'Manage Loan Products', tl: 'Listahan ng mga Loan Product' },
                description: {
                    en: 'Click any product to expand its limits, eligibility requirements, penalty policy, or Edit/Toggle Active status.',
                    tl: 'I-click ang product para makita ang limits, eligibility, penalty policy, o i-edit at i-toggle ang Active status.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'role-permissions',
        route: '/dashboard/role-permissions',
        group: 'System Settings',
        icon: 'fas fa-user-shield',
        permission: 'officers.manage-permissions',
        title: { en: 'Roles & Permissions', tl: 'Mga Role at Permission' },
        summary: {
            en: 'View or create custom roles and configure which permissions each role grants across the system.',
            tl: 'Tingnan o gumawa ng custom role at itakda kung anong mga permission ang hawak ng bawat role.',
        },
        steps: [
            {
                en: 'Select a role to view its grouped permissions across People, Services, Loans, Ledger, and Settings.',
                tl: 'Pumili ng role para makita ang mga permission nito sa bawat bahagi ng system.',
            },
            {
                en: 'Toggle permissions and submit — role and permission updates require Chairman countersign approval before taking effect.',
                tl: 'I-toggle ang mga permission at i-submit — kailangan muna ng approval ng Chairman bago magkabisa ang pagbabago.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Access Control Matrix', tl: 'Matrix ng Access Control' },
                description: {
                    en: 'Permissions control both sidebar visibility and authoritative backend security checks.',
                    tl: 'Ang permissions ang nagtatakda kung aling screen at aksyon ang puwedeng gamitin ng bawat role.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="roles-selector"]',
                title: { en: 'Select a Role', tl: 'Pumili ng Role' },
                description: {
                    en: 'Pick a built-in or custom role on the left to inspect or update its permissions.',
                    tl: 'Pumili ng role sa kaliwa para makita o baguhin ang mga permission nito.',
                },
                side: 'right',
            },
            {
                element: '[data-tour="roles-header-actions"]',
                title: { en: 'Role Identity & Actions', tl: 'Detalye at Aksyon ng Role' },
                description: {
                    en: 'See how many users hold this role, reset to preset, rename/delete custom roles, or submit changes.',
                    tl: 'Tingnan kung ilan ang may hawak ng role na ito, i-rename/delete ang custom role, o i-save ang pagbabago.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="roles-matrix"]',
                title: { en: 'Toggle Permissions', tl: 'I-toggle ang mga Permission' },
                description: {
                    en: 'Enable or disable permissions by group, then submit for Chairman countersign approval.',
                    tl: 'I-on o i-off ang permissions bawat grupo, at i-submit para sa approval ng Chairman.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'service-availability',
        route: '/dashboard/service-availability',
        group: 'System Settings',
        icon: 'fas fa-toggle-on',
        permission: 'settings.update',
        title: { en: 'Service Availability', tl: 'Availability ng Serbisyo' },
        summary: {
            en: 'Turn sign-in, deposits, withdrawals, loan applications, and loan payments on or off by global, audience, or channel.',
            tl: 'I-on o i-off ang login, deposito, withdrawal, loan application, at bayad sa loan ayon sa global, audience, o channel.',
        },
        steps: [
            {
                en: 'Use the Global switch to pause an entire service during maintenance.',
                tl: 'Gamitin ang Global switch para pansamantalang i-pause ang buong serbisyo.',
            },
            {
                en: 'Use Audience (Member / Officer) and Channel (Counter / Online / Bank Transfer) switches for fine-grained control.',
                tl: 'Gamitin ang Audience (Member/Officer) at Channel (Counter/Online/Bank Transfer) switches para sa mas tiyak na kontrol.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Service Maintenance Switches', tl: 'Mga Switch ng Serbisyo' },
                description: {
                    en: 'Safely pause specific services or channels whenever maintenance is needed. Changes require confirmation (and countersign approval).',
                    tl: 'Ligtas na i-pause ang mga serbisyo o channel kapag may maintenance. Kailangan ng kumpirmasyon at approval.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="service-avail-login"]',
                title: { en: 'Sign-In Availability', tl: 'Availability ng Login' },
                description: {
                    en: 'Pause sign-in globally or separately for Members vs Officers during maintenance windows.',
                    tl: 'I-pause ang login nang buo o hiwalay para sa Members at Officers kapag may maintenance.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="service-avail-deposit"]',
                title: { en: 'Deposit Controls', tl: 'Kontrol sa Deposito' },
                description: {
                    en: 'Toggle deposits globally, by audience (Member/Officer), or by channel (Counter/Online).',
                    tl: 'I-on o i-off ang deposito nang global, ayon sa audience (Member/Officer), o channel (Counter/Online).',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="service-avail-loan_application"]',
                title: { en: 'Loan Application Controls', tl: 'Kontrol sa Loan Application' },
                description: {
                    en: 'Control whether members or officers can submit new loan applications.',
                    tl: 'Kontrolin kung makakapag-submit ng bagong loan application ang mga member o officer.',
                },
                side: 'top',
            },
            {
                element: '[data-tour="service-avail-loan_payment"]',
                title: { en: 'Loan Payment Controls', tl: 'Kontrol sa Bayad ng Loan' },
                description: {
                    en: 'Manage global, audience, and Counter/Online availability for loan repayments.',
                    tl: 'Pamahalaan ang global, audience, at Counter/Online availability para sa pagbabayad ng loan.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'financial-accounts',
        route: '/dashboard/financial-accounts',
        group: 'System Settings',
        icon: 'fas fa-piggy-bank',
        permission: 'financial_settings.update',
        title: { en: 'Financial Accounts & Interest', tl: 'Mga Financial Account at Interest' },
        summary: {
            en: 'Configure Savings & Share Capital interest rates, interest batch options, transaction fees, withdrawal rules/channels, and manual interest runs.',
            tl: 'I-configure ang interest rate ng Savings at Share Capital, interest run options, transaction fees, withdrawal rules/channels, at manual interest runs.',
        },
        steps: [
            {
                en: 'Set annual interest rates, crediting intervals (daily/monthly/yearly), and minimum earning balances for Savings and Share Capital.',
                tl: 'Itakda ang annual interest rate, crediting interval (daily/monthly/yearly), at minimum balance para sa Savings at Share Capital.',
            },
            {
                en: 'Adjust Interest Run Options (minimum payout threshold and whether members are notified when interest credits).',
                tl: 'Ayusin ang Interest Run Options (minimum payout at kung padadalhan ng notification ang member kapag na-credit ang interest).',
            },
            {
                en: 'Configure fixed or percentage Transaction Fees for Deposits, Withdrawals, Loan Payments, and Loan Disbursements.',
                tl: 'Itakda ang fixed o percentage Transaction Fees para sa Deposits, Withdrawals, Loan Payments, at Loan Disbursements.',
            },
            {
                en: 'Set Withdrawal Rules (min/max limits, savings withdrawal toggle, and Global/Audience/Channel availability switches).',
                tl: 'Ayusin ang Withdrawal Rules (min/max limits, savings toggle, at Global/Audience/Channel switches).',
            },
            {
                en: 'Use Manual Interest Run to trigger an immediate batch outside the schedule, and Save Changes to queue everything for Chairman countersign approval.',
                tl: 'Gamitin ang Manual Interest Run para mag-credit ng interest ngayon, at i-click ang Save Changes para ipasa sa Chairman countersign approval.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Financial Accounts Configuration', tl: 'Configuration ng Financial Accounts' },
                description: {
                    en: 'This page manages 5 distinct financial controls: interest rates, run options, transaction fees, withdrawal rules, and manual interest batches.',
                    tl: 'May 5 pangunahing bahagi ang page na ito: interest rates, run options, transaction fees, withdrawal rules, at manual interest run.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="financial-countersign-notice"]',
                title: { en: 'Chairman Countersign Required', tl: 'Kailangan ng Chairman Countersign' },
                description: {
                    en: 'Every edit or manual interest run here is queued for Chairman OTP approval before taking effect.',
                    tl: 'Lahat ng pagbabago o manual interest run dito ay dadaan muna sa OTP approval ng Chairman bago magkabisa.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="financial-interest-rates"]',
                title: { en: '1. Savings & Share Capital Interest', tl: '1. Interest ng Savings at Share Capital' },
                description: {
                    en: 'Set the nominal annual rate (prorated by interval), crediting frequency, and minimum balance required to earn interest.',
                    tl: 'Itakda ang annual rate, gaano kadalas i-credit ang interest, at pinakamababang balanseng kailangan para kumita.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="financial-interest-options"]',
                title: { en: '2. Interest Run Options', tl: '2. Interest Run Options' },
                description: {
                    en: 'Control the minimum payout amount per member and whether members receive an automatic notification when interest lands.',
                    tl: 'Itakda ang minimum payout bawat member at kung makakatanggap sila ng notification kapag na-credit ang interest.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="financial-fees"]',
                title: { en: '3. Transaction Fees', tl: '3. Transaction Fees' },
                description: {
                    en: 'Configure fixed peso or percentage fees for Deposits, Withdrawals, Loan Payments, and Loan Disbursements.',
                    tl: 'I-set ang fixed o porsiyentong fee para sa Deposits, Withdrawals, Loan Payments, at Loan Disbursements.',
                },
                side: 'top',
            },
            {
                element: '[data-tour="financial-withdrawal-rules"]',
                title: { en: '4. Withdrawal Rules & Channels', tl: '4. Withdrawal Rules at Channels' },
                description: {
                    en: 'Set min/max withdrawal limits, allow/block savings withdrawals, and toggle Counter, Online, or Bank Transfer channels.',
                    tl: 'Itakda ang min/max withdrawal limit, savings withdrawal switch, at availability ng Counter, Online, o Bank Transfer.',
                },
                side: 'top',
            },
            {
                element: '[data-tour="financial-manual-run"]',
                title: { en: '5. Manual Interest Run', tl: '5. Manual Interest Run' },
                description: {
                    en: 'Check when interest was last credited and click Run Now to queue an immediate batch (save/discard unsaved edits first).',
                    tl: 'Tingnan kung kailan huling nag-credit at i-click ang Run Now para mag-queue ng agarang batch.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'integrations',
        route: '/dashboard/integrations',
        group: 'System Settings',
        icon: 'fas fa-plug',
        permission: 'settings.update',
        roles: ['admin'],
        title: { en: 'Integrations', tl: 'Integrations' },
        summary: {
            en: 'Configure SMTP email delivery, SMS fallback, and online payment gateways (Xendit / PayMongo).',
            tl: 'I-configure ang email (SMTP), SMS fallback, at online payment gateways (Xendit / PayMongo).',
        },
        steps: [
            {
                en: 'Switch between Email, SMS, and Payment provider tabs.',
                tl: 'Lumipat sa pagitan ng Email, SMS, at Payment provider tabs.',
            },
            {
                en: 'Update provider credentials or toggles and test connectivity before enabling for members.',
                tl: 'I-update ang settings o toggle at i-test muna bago buksan para sa mga member.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'External Integrations', tl: 'Mga External Integration' },
                description: {
                    en: 'Administrator-only panel for email, SMS, and payment gateway configuration.',
                    tl: 'Panel para sa admin lamang para sa email, SMS, at payment gateway.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="integrations-tabs"]',
                title: { en: 'Switch Provider Tabs', tl: 'Mga Tab ng Provider' },
                description: {
                    en: 'Configure Email (SMTP), SMS fallback, and online payment providers separately.',
                    tl: 'I-configure nang hiwalay ang Email (SMTP), SMS fallback, at online payment providers.',
                },
                side: 'bottom',
            },
        ],
    },
    {
        id: 'backups',
        route: '/dashboard/backups',
        group: 'System Settings',
        icon: 'fas fa-hard-drive',
        multiPermission: ['backups.view', 'backups.manage'],
        roles: ['admin'],
        title: { en: 'Backup & Restore', tl: 'Backup at Restore' },
        summary: {
            en: 'Create on-demand backups, verify automated backup schedules, download archives, and request countersigned restores.',
            tl: 'Gumawa ng manual backup, tingnan ang backup schedules, mag-download ng archive, at mag-request ng restore na may countersign.',
        },
        steps: [
            {
                en: 'Check Storage Summary and Off-Site Storage Connection (Backblaze B2) to verify both local and cloud backups are healthy.',
                tl: 'Tingnan ang Storage Summary at Off-Site Storage Connection (Backblaze B2) para masigurong maayos ang local at cloud backups.',
            },
            {
                en: 'Use Backup Restore Testing to safely verify an archive in an isolated test database without touching production data.',
                tl: 'Gamitin ang Backup Restore Testing para subukan ang archive sa hiwalay na test database nang hindi nagagalaw ang live data.',
            },
            {
                en: 'Browse Local Backups and Off-Site Backups (Daily, Weekly, Monthly) to run on-demand backups or download archives.',
                tl: 'Tingnan ang Local Backups at Off-Site Backups (Daily, Weekly, Monthly) para mag-backup ngayon o mag-download ng kopya.',
            },
            {
                en: 'Configure Backup Schedules (GMT+8), initiate a Chairman-countersigned Restore Backup when needed, and review Recent Activity.',
                tl: 'Ayusin ang Backup Schedules (GMT+8), mag-request ng Restore Backup na may approval ng Chairman kung kailangan, at tingnan ang Recent Activity.',
            },
        ],
        tips: [
            {
                en: 'Manual backup deletion is permanently disabled to protect recovery points.',
                tl: 'Naka-disable ang manual delete ng backup para protektahan ang mga recovery file.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="page-header"]',
                title: { en: 'Backup & Disaster Recovery', tl: 'Backup at Disaster Recovery' },
                description: {
                    en: 'Protect cooperative data with automated local & off-site encrypted backups, restore testing, and countersigned restores.',
                    tl: 'Protektahan ang data ng kooperatiba gamit ang local at off-site backups, restore testing, at countersigned restores.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="backup-summary"]',
                title: { en: '1. Storage Summary', tl: '1. Buod ng Storage' },
                description: {
                    en: 'See total storage used and archive counts across on-server and off-site Backblaze B2 tiers.',
                    tl: 'Makikita rito ang kabuuang laki at bilang ng archives sa server at sa Backblaze B2.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="backup-offsite-conn"]',
                title: { en: '2. Off-Site Storage Connection', tl: '2. Koneksyon sa Off-Site Storage' },
                description: {
                    en: 'Verify Backblaze B2 reachability, WORM Object Lock status, and run Test Connection.',
                    tl: 'I-verify kung abot ang Backblaze B2, status ng Object Lock, at magpatakbo ng Test Connection.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="backup-restore-test"]',
                title: { en: '3. Backup Restore Testing', tl: '3. Pagsubok ng Backup Restore' },
                description: {
                    en: 'Test restoring an archive into an isolated verification database so you know your backups actually work.',
                    tl: 'Subukang i-restore ang backup sa hiwalay na verification database para siguradong gumagana ito.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="backup-local"]',
                title: { en: '4. Local Backups (On-Server)', tl: '4. Local Backups (Sa Server)' },
                description: {
                    en: 'Run an immediate Daily backup, prune expired archives, or download Daily/Weekly/Monthly local copies.',
                    tl: 'Magpatakbo ng agarang Daily backup, maglinis ng lumang archive, o mag-download ng local copy.',
                },
                side: 'top',
            },
            {
                element: '[data-tour="backup-offsite"]',
                title: { en: '5. Off-Site Backups (Backblaze B2)', tl: '5. Off-Site Backups (Backblaze B2)' },
                description: {
                    en: 'Inspect cloud-replicated Daily, Weekly, and Monthly archives protected off-site.',
                    tl: 'Suriin ang mga Daily, Weekly, at Monthly archive na naka-save sa cloud.',
                },
                side: 'top',
            },
            {
                element: '[data-tour="backup-schedules"]',
                title: { en: '6. Backup Schedules (GMT+8)', tl: '6. Mga Schedule ng Backup' },
                description: {
                    en: 'Review or request changes to automated Daily, Weekly, and Monthly backup times.',
                    tl: 'Tingnan o mag-request ng pagbabago sa oras ng awtomatikong backup.',
                },
                side: 'top',
            },
            {
                element: '[data-tour="backup-restore-panel"]',
                title: { en: '7. Restore Backup (Countersigned)', tl: '7. Restore Backup (May Countersign)' },
                description: {
                    en: 'Select an archive and scope to request a production restore — requires Chairman OTP approval and briefly enables maintenance mode.',
                    tl: 'Pumili ng archive para mag-request ng restore — kailangan ng Chairman OTP approval at pansamantalang maintenance mode.',
                },
                side: 'top',
            },
            {
                element: '[data-tour="backup-recent"]',
                title: { en: '8. Recent Backup Activity', tl: '8. Kamakailang Backup Runs' },
                description: {
                    en: 'Audit recent scheduled and manual backup outcomes, sizes, and errors.',
                    tl: 'Tingnan ang resulta ng mga kamakailang backup run, laki ng file, at mga error kung mayroon.',
                },
                side: 'top',
            },
        ],
    },
];

export const MODAL_TUTORIALS: FeatureTutorial[] = [
    {
        id: 'modal-deposit',
        route: '/dashboard/services',
        group: 'Financial Services',
        icon: 'fas fa-piggy-bank',
        title: { en: 'Deposit Wizard', tl: 'Gabay sa Pagdeposito' },
        summary: {
            en: 'Add funds to a Savings or Share Capital ledger account via Over-the-Counter, Online transfer, or enabled Xendit checkout.',
            tl: 'Magdagdag sa Savings o Share Capital account gamit ang Over-the-Counter, Online transfer, o Xendit checkout.',
        },
        steps: [
            {
                en: 'Choose the destination account: Savings (withdrawable) or Share Capital (cooperative equity).',
                tl: 'Piliin kung saan ilalagay: Savings (puwedeng i-withdraw) o Share Capital (share mo sa kooperatiba).',
            },
            {
                en: 'Enter the deposit amount and pick an available payment method (Counter, Online, or Xendit).',
                tl: 'Ilagay ang halaga ng deposito at pumili ng available na paraan ng bayad (Counter, Online, o Xendit).',
            },
            {
                en: 'For online transfers, upload a clear screenshot/receipt and reference number, then review and submit.',
                tl: 'Kung online transfer, mag-upload ng malinaw na resibo at reference number, pagkatapos ay i-review at i-submit.',
            },
        ],
        tips: [
            {
                en: 'Member deposits stay Pending until an officer verifies the cash or transfer proof.',
                tl: 'Mananatiling Pending ang deposito ng member hanggang ma-verify ng officer ang cash o resibo.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="dw-account-type"]',
                title: { en: 'Choose Destination Account', tl: 'Piliin ang Account' },
                description: {
                    en: 'Select whether this deposit goes to Savings or Share Capital.',
                    tl: 'Piliin kung sa Savings o Share Capital mapupunta ang deposito.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="dw-amount"]',
                title: { en: 'Enter Deposit Amount', tl: 'Ilagay ang Halaga' },
                description: {
                    en: 'Type the exact deposit amount in pesos.',
                    tl: 'Ilagay ang eksaktong halaga ng deposito sa piso.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="dw-actions"]',
                title: { en: 'Continue or Cancel', tl: 'Magpatuloy o I-cancel' },
                description: {
                    en: 'Proceed to pick your payment channel (Counter, Online, or Xendit) and confirm.',
                    tl: 'Magpatuloy para pumili ng paraan ng bayad (Counter, Online, o Xendit) at kumpirmahin.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'modal-withdrawal',
        route: '/dashboard/services',
        group: 'Financial Services',
        icon: 'fas fa-money-bill-wave',
        title: { en: 'Withdrawal Wizard', tl: 'Gabay sa Pag-withdraw' },
        summary: {
            en: 'Request a withdrawal from a Savings account using Counter, Online, or Bank Transfer channels.',
            tl: 'Mag-request ng withdrawal mula sa Savings account gamit ang Counter, Online, o Bank Transfer.',
        },
        steps: [
            {
                en: 'Check the available Savings balance and enter an amount within your limit.',
                tl: 'Tingnan ang available na Savings balance at ilagay ang halagang iwi-withdraw.',
            },
            {
                en: 'Select how you will receive the funds (Over-the-Counter cash, Online, or Bank Transfer) and fill in payout details if required.',
                tl: 'Piliin kung paano matatanggap ang pera (Counter cash, Online, o Bank Transfer) at ilagay ang detalye kung kailangan.',
            },
            {
                en: 'Complete OTP verification if prompted for larger withdrawals, then confirm your request.',
                tl: 'Kumpletuhin ang OTP verification kung hihingin para sa malaking halaga, at kumpirmahin ang request.',
            },
        ],
        tips: [
            {
                en: 'Withdrawals come from Savings only — Share Capital is not withdrawable through this wizard.',
                tl: 'Sa Savings lang puwedeng mag-withdraw — hindi kasama ang Share Capital sa wizard na ito.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="ww-balance"]',
                title: { en: 'Check Available Savings', tl: 'Tingnan ang Available Balance' },
                description: {
                    en: 'Only your available Savings balance (excluding pending withdrawals) can be withdrawn.',
                    tl: 'Available Savings balance lang (hindi kasama ang pending withdrawals) ang puwedeng i-withdraw.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="ww-amount"]',
                title: { en: 'Enter Withdrawal Amount', tl: 'Ilagay ang Halaga' },
                description: {
                    en: 'Enter an amount within the allowed limit.',
                    tl: 'Ilagay ang halagang pasok sa limit.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="ww-actions"]',
                title: { en: 'Proceed to Payout Method', tl: 'Pumili ng Payout Method' },
                description: {
                    en: 'Continue to select Counter, Online, or Bank Transfer and complete OTP if required.',
                    tl: 'Magpatuloy para pumili ng Counter, Online, o Bank Transfer at kumpletuhin ang OTP kung kailangan.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'modal-loan-application',
        route: '/dashboard/services',
        group: 'Financial Services',
        icon: 'fas fa-file-signature',
        title: { en: 'Loan Application Wizard', tl: 'Gabay sa Pag-apply ng Loan' },
        summary: {
            en: 'Choose a loan product, review estimated installments, add required co-makers or documents, and submit for officer review.',
            tl: 'Pumili ng loan product, tingnan ang tinatayang hulog, maglagay ng co-maker o dokumento kung kailangan, at i-submit para sa review.',
        },
        steps: [
            {
                en: 'Pick a loan product to see its interest rate, maximum term, and eligibility rules.',
                tl: 'Pumili ng loan product para makita ang interest rate, pinakamahabang term, at mga requirement.',
            },
            {
                en: 'Enter your desired loan amount, repayment term, and purpose to preview estimated installments.',
                tl: 'Ilagay ang halagang hihiramin, haba ng bayad, at dahilan para makita ang tinatayang hulog.',
            },
            {
                en: 'Provide required co-makers, interview schedule, or supporting documents if the product requires them, then submit.',
                tl: 'Ilagay ang hinihinging co-maker, interview schedule, o dokumento kung kailangan ng product, at i-submit.',
            },
        ],
        tips: [
            {
                en: 'Submitting creates an application for review — loan funds are only released after approval and disbursement.',
                tl: 'Application pa lang ang naisusumite rito — ire-release lang ang pera pagkatapos ng approval at disbursement.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="law-body"]',
                title: { en: 'Complete Each Application Step', tl: 'Kumpletuhin ang Bawat Hakbang' },
                description: {
                    en: 'Choose a loan product, enter amount and term, provide required co-makers or documents, then review and submit.',
                    tl: 'Pumili ng loan product, ilagay ang halaga at term, magdagdag ng co-maker o dokumento kung kailangan, at i-submit.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'modal-loan-payment',
        route: '/dashboard/services',
        group: 'Financial Services',
        icon: 'fas fa-hand-holding-dollar',
        title: { en: 'Loan Payment Wizard', tl: 'Gabay sa Pagbayad ng Loan' },
        summary: {
            en: 'Pay active loan installments via Counter, Online transfer with proof, or enabled Xendit hosted checkout.',
            tl: 'Magbayad ng hulog sa active loan gamit ang Counter, Online transfer na may resibo, o Xendit checkout.',
        },
        steps: [
            {
                en: 'Select the active loan you want to pay and review the amount due (including any overdue penalties).',
                tl: 'Piliin ang active loan na babayaran at tingnan ang halagang dapat bayaran (kasama ang penalty kung mayroon).',
            },
            {
                en: 'Enter the payment amount and choose an external payment channel (Counter, Online, or Xendit).',
                tl: 'Ilagay ang halagang ibabayad at pumili ng paraan ng bayad (Counter, Online, o Xendit).',
            },
            {
                en: 'Attach transfer proof if paying online, then confirm — your loan balance updates once the payment is completed/approved.',
                tl: 'Mag-upload ng resibo kung online payment, at kumpirmahin — mababawas ito sa balanse kapag na-approve o nakumpleto.',
            },
        ],
        tips: [
            {
                en: 'Loan payments are always externally funded; member savings are never debited to settle a loan.',
                tl: 'Laging galing sa labas ang bayad sa loan; hindi kailanman ibinabawas sa savings ang pambayad sa loan.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="lpw-loan-select"]',
                title: { en: 'Select Active Loan', tl: 'Piliin ang Active Loan' },
                description: {
                    en: 'Choose which active loan you are paying to load its remaining balance and due installments.',
                    tl: 'Piliin kung aling active loan ang babayaran para lumabas ang balanse at mga hulog.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="lpw-installments"]',
                title: { en: 'Pick Installments to Pay', tl: 'Piliin ang mga Hulog' },
                description: {
                    en: 'Select one or more installments in order, then proceed to choose Counter, Online, or Xendit checkout.',
                    tl: 'Pumili ng isa o higit pang hulog nang sunod-sunod, pagkatapos ay pumili ng Counter, Online, o Xendit.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'modal-transaction-approval',
        route: '/dashboard/services',
        group: 'Financial Services',
        icon: 'fas fa-clipboard-check',
        title: { en: 'Approve Transactions Queue', tl: 'Queue ng Pag-approve ng Transaksyon' },
        summary: {
            en: 'Review pending member deposits, withdrawals, and loan payments, verify proof of payment, and approve or reject.',
            tl: 'Suriin ang mga pending na deposito, withdrawal, at bayad sa loan, i-check ang resibo, at i-approve o i-reject.',
        },
        steps: [
            {
                en: 'Filter or pick a pending transaction from the queue to inspect member details, amount, and channel.',
                tl: 'Pumili ng pending transaction sa listahan para makita ang detalye ng member, halaga, at channel.',
            },
            {
                en: 'For online transfers, open and verify the uploaded payment screenshot and reference number.',
                tl: 'Para sa online transfer, buksan at i-verify ang naka-upload na resibo at reference number.',
            },
            {
                en: 'Click Approve to post to the ledger, or Reject with a clear reason so the member is notified.',
                tl: 'I-click ang Approve para ma-post sa ledger, o Reject na may malinaw na dahilan para maabisuhan ang member.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="ta-filters"]',
                title: { en: 'Filter Pending Requests', tl: 'Salain ang mga Pending Request' },
                description: {
                    en: 'Search by member or loan #, filter by transaction type, date range, branch, or hide items you recorded yourself.',
                    tl: 'Maghanap ng member o loan #, mag-filter ayon sa type, petsa, branch, o itago ang mga transaksyong ikaw ang nag-record.',
                },
                side: 'right',
            },
            {
                element: '[data-tour="ta-workflow-note"]',
                title: { en: 'Approval Policy Reminder', tl: 'Paalala sa Approval Workflow' },
                description: {
                    en: 'Check which requests need manager/chairman review, OTP verification, or Xendit confirmation before approving.',
                    tl: 'Tingnan dito kung aling request ang nangangailangan ng manager/chairman review, OTP, o Xendit verification.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="ta-queue"]',
                title: { en: 'Pending Transactions Queue', tl: 'Listahan ng Pending Transactions' },
                description: {
                    en: 'Review each card’s amount, account type, and uploaded proof of payment here.',
                    tl: 'Suriin dito ang halaga, account type, at naka-upload na resibo ng bawat request.',
                },
                side: 'left',
            },
            {
                element: '[data-tour="ta-actions"]',
                title: { en: 'Approve or Reject', tl: 'Mag-approve o Mag-reject' },
                description: {
                    en: 'Choose Approve to post to the ledger, or Reject and select a clear reason for the member.',
                    tl: 'Piliin ang Approve para ma-post sa ledger, o Reject at maglagay ng malinaw na dahilan para sa member.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'modal-loan-review',
        route: '/dashboard/services',
        group: 'Financial Services',
        icon: 'fas fa-file-alt',
        title: { en: 'Loan Applications Review', tl: 'Pag-review ng Loan Applications' },
        summary: {
            en: 'Assign pending loan applications, verify member eligibility and documents, and endorse or approve loans.',
            tl: 'Mag-assign ng pending loan applications, mag-verify ng eligibility at dokumento, at mag-endorse o mag-approve ng loan.',
        },
        steps: [
            {
                en: 'Select a pending application to inspect borrower history, share capital, co-makers, and uploaded documents.',
                tl: 'Pumili ng application para makita ang history ng borrower, share capital, co-makers, at mga dokumento.',
            },
            {
                en: 'Record review notes or background checks, then endorse for approval or approve/reject as permitted.',
                tl: 'Maglagay ng review notes o check, at i-endorse para sa approval o i-approve/reject ayon sa access mo.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="lr-queue"]',
                title: { en: 'Pending Loan Applications', tl: 'Mga Pending na Loan Application' },
                description: {
                    en: 'Each card displays the loan number, review stage, borrower details, and applied date.',
                    tl: 'Makikita sa bawat card ang loan number, stage ng review, pangalan ng borrower, at petsa ng application.',
                },
                side: 'top',
            },
            {
                element: '[data-tour="lr-review-btn"]',
                title: { en: 'Open Full Application Review', tl: 'Buksan ang Detalye ng Review' },
                description: {
                    en: 'Click Review to inspect financials, IDs, documents, complete interviews, endorse, or issue final approval.',
                    tl: 'I-click ang Review para tingnan ang financials, IDs, dokumento, interview, i-endorse, o mag-approve.',
                },
                side: 'left',
            },
            {
                element: '[data-tour="lr-detail-summary"]',
                title: { en: 'Borrower & Loan Summary', tl: 'Buod ng Borrower at Loan' },
                description: {
                    en: 'Review loan amount, term, co-makers, interview status, and endorsement/approval actions below.',
                    tl: 'Suriin ang halaga, term, co-makers, interview status, at mga aksyon sa ibaba.',
                },
                side: 'bottom',
            },
        ],
    },
    {
        id: 'modal-loan-details',
        route: '/dashboard/loans',
        group: 'Financial Services',
        icon: 'fas fa-file-invoice-dollar',
        title: { en: 'Loan Details & Schedule', tl: 'Detalye at Schedule ng Loan' },
        summary: {
            en: 'Inspect principal, interest, overdue penalties, installment schedule, payment history, and supporting documents.',
            tl: 'Tingnan ang principal, interest, penalties, schedule ng bawat hulog, payment history, at mga dokumento ng loan.',
        },
        steps: [
            {
                en: 'Review the top summary for Principal, Total Interest, Remaining Balance, and current overdue charges.',
                tl: 'Tingnan ang buod sa itaas para sa Principal, Total Interest, Remaining Balance, at overdue charges.',
            },
            {
                en: 'Switch tabs inside the modal to view the full Installment Schedule, Payment History, Co-Makers, or Documents.',
                tl: 'Lumipat sa mga tab sa loob ng modal para makita ang Installment Schedule, Payment History, Co-Makers, o Documents.',
            },
            {
                en: 'Only completed payments reduce the remaining balance; pending payments still require officer approval.',
                tl: 'Completed payments lang ang nakakabawas sa balanse; kailangan pa ng approval ang mga pending payment.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="ld-tabs"]',
                title: { en: 'Switch Loan Sections', tl: 'Mga Tab ng Loan' },
                description: {
                    en: 'Move between Overview, Schedule, Payments, Co-Makers, and Documents.',
                    tl: 'Lumipat sa Overview, Schedule, Payments, Co-Makers, at Documents.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="ld-summary"]',
                title: { en: 'Loan Balance Breakdown', tl: 'Buod ng Balanse ng Loan' },
                description: {
                    en: 'Inspect principal, total interest, overdue penalties, and remaining balance.',
                    tl: 'Makikita rito ang principal, total interest, overdue penalty, at natitirang balanse.',
                },
                side: 'bottom',
            },
        ],
    },
    {
        id: 'modal-member-wizard',
        route: '/dashboard/members',
        group: 'People & Governance',
        icon: 'fas fa-user-plus',
        title: { en: 'Add / Edit Member Form', tl: 'Form sa Pagdagdag / Pag-edit ng Member' },
        summary: {
            en: 'Encode a walk-in member application or update an existing member’s personal, contact, address, and branch details.',
            tl: 'Mag-encode ng bagong walk-in member o mag-update ng detalye, contact, address, at branch ng member.',
        },
        steps: [
            {
                en: 'Fill in personal information, valid email address, contact number, and complete address step by step.',
                tl: 'Punan ang personal info, tamang email address, contact number, at kumpletong address nang sunod-sunod.',
            },
            {
                en: 'Double-check the email address — new members receive a one-time password setup link by email.',
                tl: 'Siguraduhing tama ang email — padadalhan ng one-time password setup link sa email ang bagong member.',
            },
            {
                en: 'Review all tabs and click Save/Submit to create or update the member record.',
                tl: 'Suriin lahat ng detalye at i-click ang Save/Submit para maitala ang member.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="mw-steps"]',
                title: { en: 'Multi-Step Member Form', tl: 'Mga Hakbang ng Member Form' },
                description: {
                    en: 'Track your progress across Personal, Address, Contact, IDs, Employment, Beneficiaries, Agreement, and Review.',
                    tl: 'Sundan ang bawat hakbang mula Personal, Address, Contact, IDs, Trabaho, Beneficiaries, Agreement, hanggang Review.',
                },
                side: 'bottom',
            },
        ],
    },
    {
        id: 'modal-officer-form',
        route: '/dashboard/officers',
        group: 'People & Governance',
        icon: 'fas fa-user-tie',
        title: { en: 'Officer Account Form', tl: 'Form ng Officer Account' },
        summary: {
            en: 'Create or edit an officer account, assign their role preset, and set their branch assignment.',
            tl: 'Gumawa o mag-edit ng officer account, pumili ng role preset, at itakda ang branch assignment.',
        },
        steps: [
            {
                en: 'Enter the officer’s name, email, role preset, and assigned branch.',
                tl: 'Ilagay ang pangalan, email, role preset, at nakatalagang branch ng officer.',
            },
            {
                en: 'Submit the form — privileged officer/admin creations or role changes may queue for Chairman countersign approval.',
                tl: 'I-submit ang form — ang mga sensitibong officer/admin change ay dadaan sa Chairman countersign approval.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="ofm-body"]',
                title: { en: 'Officer Details & Role', tl: 'Detalye at Role ng Officer' },
                description: {
                    en: 'Complete required officer info, select their role preset and branch, then save.',
                    tl: 'Punan ang detalye ng officer, piliin ang role preset at branch, at i-save.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'modal-officer-permissions',
        route: '/dashboard/officers',
        group: 'People & Governance',
        icon: 'fas fa-user-shield',
        title: { en: 'Officer Permission Overrides', tl: 'Permission Overrides ng Officer' },
        summary: {
            en: 'Grant or deny specific permissions for an individual officer on top of their assigned role preset.',
            tl: 'Magbigay o magbawal ng partikular na permission para sa isang officer bukod sa default ng role niya.',
        },
        steps: [
            {
                en: 'Leave permissions as Inherit to follow the role preset, or switch specific ones to Allow or Deny.',
                tl: 'Iwanang Inherit para sundin ang role preset, o palitan ng Allow o Deny ang partikular na permission.',
            },
            {
                en: 'Save your changes — permission overrides take effect after Chairman countersign approval.',
                tl: 'I-save ang pagbabago — magkakabisa ito pagkatapos ma-approve ng Chairman.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="opm-summary"]',
                title: { en: 'Override Summary', tl: 'Buod ng Overrides' },
                description: {
                    en: 'See how many permissions come from the officer’s role plus any explicit Allow or Deny overrides.',
                    tl: 'Makikita rito ang bilang ng permissions mula sa role pati ang mga naka-Allow o naka-Deny.',
                },
                side: 'bottom',
            },
        ],
    },
    {
        id: 'modal-new-ticket',
        route: '/dashboard/settings',
        group: 'Communication',
        icon: 'fas fa-ticket-alt',
        title: { en: 'Create Support Ticket', tl: 'Gumawa ng Support Ticket' },
        summary: {
            en: 'Send a direct support request to cooperative staff with a clear subject, category, priority, and message.',
            tl: 'Magpadala ng support request sa staff ng kooperatiba na may malinaw na subject, category, priority, at mensahe.',
        },
        steps: [
            {
                en: 'Choose the closest category (Account, Loan, Deposit/Withdrawal, Technical) and priority level.',
                tl: 'Piliin ang tamang category (Account, Loan, Deposit/Withdrawal, Technical) at priority level.',
            },
            {
                en: 'Include any relevant transaction or loan number in your message so staff can help faster, then submit.',
                tl: 'Isama ang transaction o loan number sa mensahe para mas mabilis kang matulungan, at i-submit.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="ntm-form"]',
                title: { en: 'Fill Out Your Support Request', tl: 'Punan ang Support Request' },
                description: {
                    en: 'Pick a category and priority, describe your concern clearly, and click Submit.',
                    tl: 'Pumili ng category at priority, ipaliwanag nang malinaw ang concern mo, at i-click ang Submit.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'modal-ticket-detail',
        route: '/dashboard/tickets',
        group: 'Communication',
        icon: 'fas fa-comments',
        title: { en: 'Support Ticket Thread', tl: 'Usapan sa Support Ticket' },
        summary: {
            en: 'Read the conversation history, reply with updates, and track or update the ticket’s resolution status.',
            tl: 'Basahin ang usapan, mag-reply ng update, at tingnan o i-update ang status ng ticket.',
        },
        steps: [
            {
                en: 'Review the messages from top to bottom to see all replies and status changes.',
                tl: 'Basahin ang mga mensahe para makita ang lahat ng sagot at update sa status.',
            },
            {
                en: 'Type your reply in the message box below and click Send; support staff can also update the ticket status.',
                tl: 'Mag-type ng sagot sa ibaba at i-click ang Send; puwede ring mag-update ng status ang support staff.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="tdm-reply"]',
                title: { en: 'Attach Screenshots & Send Reply', tl: 'Mag-attach at Mag-reply' },
                description: {
                    en: 'Attach up to 5 images if helpful and click Send Reply to notify the other party.',
                    tl: 'Puwedeng mag-attach ng hanggang 5 larawan at i-click ang Send Reply.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'modal-receipt',
        route: '/dashboard/history',
        group: 'Financial Services',
        icon: 'fas fa-receipt',
        title: { en: 'Transaction Receipt', tl: 'Resibo ng Transaksyon' },
        summary: {
            en: 'Inspect your official transaction breakdown, reference number, and QR verification code, or print a copy.',
            tl: 'Tingnan ang opisyal na detalye ng transaksyon, reference number, at QR verification code, o mag-print ng kopya.',
        },
        steps: [
            {
                en: 'Verify the transaction number, date, amount, fees (if any), and operator details.',
                tl: 'Suriin ang transaction number, petsa, halaga, fees (kung mayroon), at detalye ng transaksyon.',
            },
            {
                en: 'Click Print Receipt to print or save a PDF copy for your personal records.',
                tl: 'I-click ang Print Receipt para mag-print o mag-save ng PDF copy.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="trm-actions"]',
                title: { en: 'Print or Save Receipt', tl: 'I-print o I-save ang Resibo' },
                description: {
                    en: 'Click Print receipt to print a physical copy or save as PDF for your records.',
                    tl: 'I-click ang Print receipt para mag-print o mag-save ng PDF copy.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'modal-ticket-auto-close',
        route: '/dashboard/tickets',
        group: 'Communication',
        icon: 'fas fa-clock',
        title: { en: 'Automated Ticket Closing Rules', tl: 'Automated Auto-Close Rules' },
        summary: {
            en: 'Turn inactive ticket auto-closing on or off and set the exact inactivity window in hours.',
            tl: 'I-on o i-off ang awtomatikong pagsasara ng ticket at itakda ang oras bago ito magsara.',
        },
        steps: [
            {
                en: 'Toggle Enable Automated Closing depending on whether waiting tickets should auto-close after silence.',
                tl: 'I-toggle ang Enable Automated Closing kung dapat awtomatikong magsara ang waiting tickets.',
            },
            {
                en: 'Pick a preset (12h to 7 days) or enter custom hours between 1 and 720, then save.',
                tl: 'Pumili ng preset o mag-type ng oras mula 1 hanggang 720, pagkatapos ay i-save.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="tac-toggle"]',
                title: { en: 'Enable or Pause Auto-Close', tl: 'I-on o I-off ang Auto-Close' },
                description: {
                    en: 'When enabled, tickets waiting on a requester reply auto-close once the inactivity window expires.',
                    tl: 'Kapag naka-on, kusa nang magsasara ang ticket kapag lumipas ang oras na walang sagot ang requester.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="tac-hours"]',
                title: { en: 'Inactivity Threshold (Hours)', tl: 'Oras Bago Magsara' },
                description: {
                    en: 'Choose a quick preset or enter any custom duration between 1 and 720 hours.',
                    tl: 'Pumili sa mga preset button o mag-type ng bilang ng oras mula 1 hanggang 720.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'modal-loan-agreement',
        route: '/dashboard/loans',
        group: 'Financial Services',
        icon: 'fas fa-file-contract',
        title: { en: 'Printable Loan Agreement', tl: 'Kontrata ng Loan (Loan Agreement)' },
        summary: {
            en: 'Review the generated cooperative loan agreement, installment breakdown, and download a PDF or print for signing.',
            tl: 'Suriin ang nabuong kontrata ng loan, breakdown ng hulog, at mag-download ng PDF o mag-print para sa pirma.',
        },
        steps: [
            {
                en: 'Verify borrower details, loan terms, installment deductions, and signature blocks in the agreement document.',
                tl: 'Suriin ang detalye ng borrower, terms, deductions, at bahagi para sa pirma.',
            },
            {
                en: 'Use Download PDF to save an official copy or Print Agreement for physical signing.',
                tl: 'Gamitin ang Download PDF para mag-save ng kopya o Print Agreement para sa pagpirma.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="la-actions"]',
                title: { en: 'Download PDF or Print', tl: 'Download PDF o Print' },
                description: {
                    en: 'Export this agreement as a PDF file or open the print layout for signatures.',
                    tl: 'I-save ang kontrata bilang PDF o buksan ang print view para pirmahan.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="la-document"]',
                title: { en: 'Agreement Details & Clauses', tl: 'Detalye ng Kontrata' },
                description: {
                    en: 'Check borrower information, payment schedule breakdown, and approval/co-borrower blocks.',
                    tl: 'Tingnan ang impormasyon ng borrower, breakdown ng bayad, at approval details.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'modal-member-profile',
        route: '/dashboard/members',
        group: 'People & Governance',
        icon: 'fas fa-id-badge',
        title: { en: 'Member Profile & Review', tl: 'Profile at Review ng Member' },
        summary: {
            en: 'Inspect member personal info, government IDs, account balances, beneficiaries, documents, and activity tabs.',
            tl: 'Tingnan ang personal info, government IDs, balances, beneficiaries, dokumento, at activity ng member.',
        },
        steps: [
            {
                en: 'Use the tabs at the top to switch between Overview, Contact & IDs, Financial, Beneficiaries, Documents, and Activity.',
                tl: 'Gamitin ang tabs sa itaas para tingnan ang Overview, Contact & IDs, Financial, Beneficiaries, Documents, at Activity.',
            },
            {
                en: 'For pending applications, approve or decline directly from the footer controls, or edit/resend invitation as permitted.',
                tl: 'Para sa pending application, puwede mong i-approve, i-decline, i-edit, o mag-resend ng invitation ayon sa access mo.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="mp-tabs"]',
                title: { en: 'Switch Member Record Tabs', tl: 'Mga Tab ng Member Profile' },
                description: {
                    en: 'Browse Overview, Contact & IDs, Financial accounts, Beneficiaries, Documents, and Activity.',
                    tl: 'Tingnan ang Overview, Contact & IDs, Financial accounts, Beneficiaries, Documents, at Activity.',
                },
                side: 'bottom',
            },
        ],
    },
    {
        id: 'modal-officer-profile',
        route: '/dashboard/officers',
        group: 'People & Governance',
        icon: 'fas fa-user-tie',
        title: { en: 'Officer Profile', tl: 'Profile ng Officer' },
        summary: {
            en: 'Review an officer’s personal record, assigned role preset, branch, effective permissions, contact IDs, and documents.',
            tl: 'Suriin ang profile ng officer, role preset, branch, permissions, contact IDs, at mga dokumento.',
        },
        steps: [
            {
                en: 'Check the Overview tab for system role, position, and active capability summary.',
                tl: 'Tingnan sa Overview tab ang system role, posisyon, at buod ng access.',
            },
            {
                en: 'Switch to Contact & IDs or Documents to verify records, or use footer actions to edit info or override permissions.',
                tl: 'Lumipat sa Contact & IDs o Documents para mag-verify, o gamitin ang actions para mag-edit o mag-override ng permissions.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="op-tabs"]',
                title: { en: 'Switch Officer Tabs', tl: 'Mga Tab ng Officer Profile' },
                description: {
                    en: 'Move between Overview, Contact & IDs, and Documents.',
                    tl: 'Lumipat sa Overview, Contact & IDs, at Documents.',
                },
                side: 'bottom',
            },
        ],
    },
    {
        id: 'modal-member-export',
        route: '/dashboard/members',
        group: 'People & Governance',
        icon: 'fas fa-file-export',
        title: { en: 'Export Member Directory', tl: 'Pag-export ng Member List' },
        summary: {
            en: 'Download scoped member records as PDF or Excel filtered by registration date range.',
            tl: 'Mag-download ng listahan ng members bilang PDF o Excel ayon sa sakop na petsa.',
        },
        steps: [
            {
                en: 'Choose whether to generate a PDF report or Excel spreadsheet.',
                tl: 'Piliin kung PDF report o Excel spreadsheet ang ida-download.',
            },
            {
                en: 'Pick a Start Date and End Date, then click Download Export.',
                tl: 'Pumili ng Start Date at End Date, pagkatapos ay i-click ang Download Export.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="me-format"]',
                title: { en: 'Choose Export Format', tl: 'Piliin ang Format' },
                description: {
                    en: 'Pick PDF for formatted printing or Excel for spreadsheet analysis.',
                    tl: 'Piliin ang PDF para sa printing o Excel para sa spreadsheet.',
                },
                side: 'bottom',
            },
            {
                element: '[data-tour="me-dates"]',
                title: { en: 'Select Date Range', tl: 'Sakop na Petsa' },
                description: {
                    en: 'Set Start and End dates before downloading the member export.',
                    tl: 'Ilagay ang Start at End dates bago i-download ang file.',
                },
                side: 'top',
            },
        ],
    },
    {
        id: 'modal-decline-application',
        route: '/dashboard/members',
        group: 'People & Governance',
        icon: 'fas fa-user-times',
        title: { en: 'Decline Membership Application', tl: 'Pag-decline ng Application' },
        summary: {
            en: 'Select or enter a clear reason when declining a pending membership application.',
            tl: 'Pumili o maglagay ng malinaw na dahilan kapag nagde-decline ng pending membership application.',
        },
        steps: [
            {
                en: 'Choose a preset reason or choose Other and write a detailed explanation for the applicant.',
                tl: 'Pumili ng preset na dahilan o piliin ang Other at maglagay ng malinaw na paliwanag.',
            },
            {
                en: 'Confirm Decline Application — the applicant is notified and their pending record is archived.',
                tl: 'I-confirm ang Decline Application — mapapadalhan ng abiso ang aplikante at maia-archive ang record.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="da-reason"]',
                title: { en: 'Select or Specify Reason', tl: 'Piliin o Isulat ang Dahilan' },
                description: {
                    en: 'Provide a clear reason why the membership application cannot be approved yet.',
                    tl: 'Maglagay ng malinaw na dahilan kung bakit hindi pa maaprubahan ang application.',
                },
                side: 'bottom',
            },
        ],
    },
    {
        id: 'modal-profile-completion',
        route: '/complete-profile',
        group: 'Account',
        icon: 'fas fa-user-check',
        title: { en: 'Complete Your Profile', tl: 'Kumpletuhin ang Profile' },
        summary: {
            en: 'Finish missing personal, address, contact, government ID, employment, and beneficiary fields required to unlock dashboard services.',
            tl: 'Punan ang mga kulang na detalye sa personal info, address, contact, IDs, trabaho, at beneficiaries para mabuksan ang dashboard.',
        },
        steps: [
            {
                en: 'Only the sections still missing on your account appear below — fill out all required (*) fields.',
                tl: 'Ang mga kulang na bahagi lang sa account mo ang ipapakita — punan lahat ng required (*) fields.',
            },
            {
                en: 'Add at least one beneficiary when prompted, then click Save & Continue to enter your cooperative dashboard.',
                tl: 'Magdagdag ng kahit isang beneficiary kung hinihingi, tapos i-click ang Save & Continue para makapasok sa dashboard.',
            },
        ],
        tourSteps: [
            {
                element: '[data-tour="pc-form"]',
                title: { en: 'Required Onboarding Sections', tl: 'Mga Kulang na Detalye' },
                description: {
                    en: 'Review each card shown here and fill out every field marked with a red asterisk (*).',
                    tl: 'Suriin ang bawat card dito at punan ang lahat ng may pulang asterisk (*).',
                },
                side: 'top',
            },
            {
                element: '[data-tour="pc-actions"]',
                title: { en: 'Save & Unlock Dashboard', tl: 'I-save at Tumuloy' },
                description: {
                    en: 'Click Save & Continue once completed to finish setup and unlock member services.',
                    tl: 'I-click ang Save & Continue kapag tapos na para makapasok sa iyong dashboard.',
                },
                side: 'top',
            },
        ],
    },
];

export function findTutorialById(id: string): FeatureTutorial | null {
    if (id === SHELL_NAVIGATION_TOUR.id) return SHELL_NAVIGATION_TOUR;
    return (
        FEATURE_TUTORIALS.find(item => item.id === id) ??
        MODAL_TUTORIALS.find(item => item.id === id) ??
        null
    );
}

export function isModalTutorialId(id: string): boolean {
    return MODAL_TUTORIALS.some(item => item.id === id);
}

export function isTutorialVisibleForUser(tutorial: FeatureTutorial, user: TutorialUser | null): boolean {
    if (!user) return false;
    const role = user.primary_role ?? '';
    const perms = user.permissions ?? [];

    if (role === 'admin' && !ADMIN_NAV_PATHS.has(tutorial.route)) {
        return false;
    }
    if (role === 'chairman' && !CHAIRMAN_NAV_PATHS.has(tutorial.route)) {
        return false;
    }
    if (tutorial.roles && tutorial.roles.includes(role)) {
        return true;
    }
    if (tutorial.multiPermission) {
        return tutorial.multiPermission.some(p => perms.includes(p));
    }
    if (!tutorial.permission) {
        return !tutorial.roles;
    }
    return perms.includes(tutorial.permission);
}

export function getVisibleTutorials(user: TutorialUser | null): FeatureTutorial[] {
    return FEATURE_TUTORIALS.filter(item => isTutorialVisibleForUser(item, user));
}

export function resolveTutorialForPath(pathname: string, visibleTutorials: FeatureTutorial[]): FeatureTutorial | null {
    const normalized = pathname.replace(/\/+$/, '') || '/dashboard';
    const exact = visibleTutorials.find(item => item.route === normalized);
    if (exact) return exact;

    // Fallback for subpaths like /dashboard/loans/123
    const prefixMatch = visibleTutorials
        .filter(item => item.route !== '/dashboard' && normalized.startsWith(`${item.route}/`))
        .sort((a, b) => b.route.length - a.route.length)[0];

    return prefixMatch ?? visibleTutorials.find(item => item.route === '/dashboard') ?? visibleTutorials[0] ?? null;
}
