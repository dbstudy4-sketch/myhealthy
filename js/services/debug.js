// js/services/debug.js
export const Logger = {
    info: (...args) => console.info('[myhealthy]', ...args),
    warn: (...args) => console.warn('[myhealthy]', ...args),
    error: (...args) => console.error('[myhealthy]', ...args),
};
