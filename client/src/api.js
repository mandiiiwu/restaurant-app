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
