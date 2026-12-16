import 'express-session';

export interface FlashMessage {
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface AdminSession {
  id: number;
  email: string;
  name: string;
  role: 'admin' | 'staff';
}

declare module 'express-session' {
  interface SessionData {
    lang?: 'ar' | 'en';
    csrfToken?: string;
    flash?: FlashMessage[];
    admin?: AdminSession;
    /** Order numbers this browser is allowed to view, so the confirmation page works without a phone in the URL. */
    orderAccess?: string[];
  }
}
