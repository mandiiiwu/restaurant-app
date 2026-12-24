import React from 'react';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', null, '0', 'back'];

// On-screen number pad. iPads have no numeric keyboard of their own for web pages.
const Keypad = ({ onKey }) => (
    <div className="grid grid-cols-3 gap-2 content-start">
        {KEYS.map((key) => key === null ? <span key="blank" /> : (
            <button
                key={key}
                type="button"
                aria-label={key === 'back' ? 'Delete' : key}
                onClick={() => onKey(key)}
                className="h-16 rounded-xl bg-[#333] text-white text-2xl select-none touch-manipulation active:bg-[#555]"
            >
                {key === 'back' ? '⌫' : key}
            </button>
        ))}
    </div>
);

export default Keypad;
