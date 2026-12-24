import { API_BASE_URL } from './config';

// fetch() with the login token attached. Returns to the login screen if the token is no longer valid.
export const apiFetch = async (path, options = {}) => {
    const res = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers: { ...options.headers, Authorization: `Bearer ${localStorage.getItem('token')}` },
    });
    if (res.status === 401) {
        localStorage.removeItem('token');
        window.location.reload();
    }
    return res;
};

// Sends a change to the server. Throws an error with a message for the host if it didn't go through.
export const save = async (path, method, body) => {
    let res;
    try {
        res = await apiFetch(path, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: body && JSON.stringify(body),
            signal: AbortSignal.timeout(20000),
        });
    } catch {
        throw new Error('No answer from the server. Check the Wi-Fi and try again.');
    }
    if (!res.ok) throw new Error('The server had a problem. Please try again.');
};
