/** Where the backend is. In development the dev server proxies the same origin to it. */
export const API_BASE: string = import.meta.env.VITE_API_URL ?? window.location.origin
