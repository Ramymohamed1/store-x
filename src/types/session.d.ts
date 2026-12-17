import 'express-session';

export interface FlashMessage {
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface CustomerSession {
  id: number;
  name: string;
  /** E.164, as stored on the account. */
  phone: string;
  /**
   * The account's session epoch at sign-in. A password change moves the account's
   * epoch, so a session still carrying the old one is no longer the account's.
   */
  epoch: number;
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
    /**
     * The signed-in shopper. Written only at sign-in, from the customers row, so a
     * session cannot claim an account it did not authenticate as.
     */
    customer?: CustomerSession;
    /** Order numbers this browser is allowed to view, so the confirmation page works without a phone in the URL. */
    orderAccess?: string[];
    /**
     * The coupon code this browser has applied at checkout. Only a code: what it
     * is worth is worked out again from the database on every page and again when
     * the order is placed.
     */
    coupon?: string;
    /**
     * The last shop page this browser looked at, so the language switch can put
     * the reader back where they were even when the referrer is missing.
     */
    lastPath?: string;
  }
}
