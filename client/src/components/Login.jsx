import React, { useState } from 'react';
import { API_BASE_URL } from '../config';

const Login = () => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        try {
            const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Something went wrong');
            }

            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            window.location.href = '/';
        } catch (err) {
            setError(err.message);
        }
    };

    const inputClass = 'w-full bg-[#252525] text-white border border-[#333] rounded-lg px-4 py-3 outline-none focus:border-gray-500';

    return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#1a1a1a]">
            <form onSubmit={handleSubmit} className="w-full max-w-xs">
                <h1 className="text-2xl font-semibold text-white mb-6">Mr. Chef's</h1>

                <label htmlFor="username" className="block text-sm text-gray-400 mb-1">Username</label>
                <input
                    id="username"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className={`${inputClass} mb-4`}
                    required
                />

                <label htmlFor="password" className="block text-sm text-gray-400 mb-1">Password</label>
                <input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={inputClass}
                    required
                />

                {error && <p role="alert" className="text-red-400 text-sm mt-3">{error}</p>}

                <button type="submit" className="w-full bg-white text-black font-semibold py-3 rounded-lg mt-6 active:bg-gray-300">
                    Log in
                </button>
            </form>
        </div>
    );
};

export default Login;
