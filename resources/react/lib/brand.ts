export interface CooperativeBrand {
    name: string;
    shortName: string;
    tagline: string;
    email: string;
    address: string;
    phone: string;
    logoUrl: string;
}

declare global {
    interface Window {
        __COOP_BRAND__?: Partial<CooperativeBrand>;
    }
}

const injected = (typeof window !== 'undefined' && window.__COOP_BRAND__) || {};

export const brand: CooperativeBrand = {
    name: injected.name || 'Cooperative Management System',
    shortName: injected.shortName || 'Cooperative',
    tagline: injected.tagline || 'Credit Cooperative',
    email: injected.email || 'info@cooperative.example',
    address: injected.address || 'Main Office',
    phone: injected.phone || '+63 XXX XXX XXXX',
    logoUrl: injected.logoUrl || '/images/Logo.png',
};
