import React, { useState, useEffect } from 'react';
import Login from './components/Login';
import Dashboard from './components/Dashboard';

function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));

  useEffect(() => {
    // Check for token on mount
    const storedToken = localStorage.getItem('token');
    if (storedToken) {
      setToken(storedToken);
    }
  }, []);

  if (!token) {
    return <Login />;
  }

  return (
    <div className="h-[100dvh] bg-gray-900 text-white overflow-hidden relative">
      <button
        onClick={() => {
          localStorage.removeItem('token');
          window.location.reload();
        }}
        className="absolute top-4 right-4 bg-red-600 hover:bg-red-700 px-4 py-2 rounded"
      >
        Logout
      </button>
      <Dashboard />
    </div>
  );
}

export default App;
