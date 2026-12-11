export const getApps = () => globalThis.__fbApps || [];
export const initializeApp = cfg => { const app = { options: cfg }; globalThis.__fbApps = [app]; return app; };
