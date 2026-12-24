import React from 'react';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', null, '0', 'back'];

// On-screen number pad. iPads have no numeric keyboard of their own for web pages.
// Keys register the moment they're touched: iPads drop the click when quick taps overlap.
const Keypad = ({ onKey }) => (
    <div className="touch-none grid grid-cols-3 gap-2 content-start">
        {KEYS.map((key) => key === null ? <span key="blank" /> : (
            <button
                key={key}
                type="button"
                aria-label={key === 'back' ? 'Delete' : key}
                onPointerDown={(e) => { e.preventDefault(); onKey(key); }}
                onClick={(e) => { if (e.detail === 0) onKey(key); }} // keyboard and VoiceOver only
                className="h-16 rounded-xl bg-[#333] text-white text-2xl select-none touch-none active:bg-[#555]"
            >
                {key === 'back' ? '⌫' : key}
            </button>
        ))}
    </div>
);

export default Keypad;
