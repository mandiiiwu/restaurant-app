import React, { useState } from 'react';
import { PhoneInput, defaultCountries } from 'react-international-phone';
import 'react-international-phone/style.css';
import Keypad from './Keypad';

const MAX_PARTY_SIZE = 50;

// List of countries enabled in Twilio
const enabledCountryCodes = ['us', 'ca', 'bs', 'cr', 'do', 'sv', 'gt', 'hn', 'ht', 'mx', 'ni', 'pr', 'ar', 'bo', 'br', 'cl', 'co', 'ec', 'pe', 'py', 'uy', 've'];
const filteredCountries = defaultCountries.filter((c) => enabledCountryCodes.includes(c[1]));

// Digits only, no leading zeros, capped at the largest party we take.
const cleanSize = (text) => {
    const digits = String(text).replace(/\D/g, '').replace(/^0+/, '');
    return Number(digits) > MAX_PARTY_SIZE ? null : digits;
};

const PartyForm = ({ onClose, onSave, initialData }) => {
    const [name, setName] = useState(initialData?.party_name || '');
    const [size, setSize] = useState(String(initialData?.party_size || ''));
    const [phone, setPhone] = useState(initialData?.phone_number || '');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [newId] = useState(() => crypto.randomUUID()); // same on every retry, so a party can't be added twice
    const [keypadField, setKeypadField] = useState('size'); // which field the keypad types into
    const sizeRef = React.useRef(null);
    const phoneRef = React.useRef(null);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (saving) return;
        setSaving(true);
        setError('');
        try {
            await onSave({
                id: initialData ? undefined : newId,
                party_name: name,
                party_size: size,
                phone_number: phone.length > 5 ? phone : '', // a bare country code isn't a number
            });
            onClose();
        } catch (err) {
            setError(`${name} was not saved. ${err.message}`);
            setSaving(false);
        }
    };

    const changeSize = (text) => {
        const next = cleanSize(text);
        if (next !== null) setSize(next);
    };

    const handleKey = (key) => {
        // Dismiss the iPad keyboard if the name field had it open.
        const field = (keypadField === 'size' ? sizeRef : phoneRef).current;
        if (document.activeElement !== field) document.activeElement?.blur();

        if (keypadField === 'size') {
            changeSize(key === 'back' ? size.slice(0, -1) : size + key);
            return;
        }
        const countryCode = `+${phoneRef.current.state.country.dialCode}`;
        const current = phone || countryCode;
        if (key === 'back') {
            // Stop at the country code, or the number would switch countries.
            if (current.length > countryCode.length) setPhone(current.slice(0, -1));
        } else if (current.length < (countryCode === '+1' ? 12 : 16)) {
            setPhone(current + key);
        }
    };

    const sizeBorder = keypadField === 'size' ? 'border-gray-300' : 'border-gray-600';

    return (
        <div className="fixed inset-0 min-h-screen w-full bg-black/75 flex items-center justify-center p-4 z-50">
            <div className="glass-panel w-full max-w-2xl max-sm:max-h-full max-sm:overflow-y-auto rounded-2xl border border-gray-700">

                <div className="p-6 border-b border-white/5 flex justify-between items-center bg-gray-900/40 rounded-t-2xl">
                    <h3 className="text-xl font-bold text-white tracking-wide">
                        {initialData ? 'Edit Party' : 'Add New Party'}
                    </h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors text-2xl leading-none">&times;</button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="space-y-5">
                    <div className="space-y-2">
                        <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider ml-1">Party Name</label>
                        <input
                            required
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full bg-gray-800/50 text-white rounded-xl border border-gray-600 focus:border-gray-300 p-3 outline-none transition-all placeholder-gray-600"
                            placeholder="e.g. Smith"
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider ml-1">Party Size</label>
                        <input
                            required
                            ref={sizeRef}
                            type="text"
                            inputMode="none"
                            autoComplete="off"
                            value={size}
                            onFocus={() => setKeypadField('size')}
                            onChange={(e) => changeSize(e.target.value)}
                            className={`w-full bg-gray-800/50 text-white rounded-xl border ${sizeBorder} focus:border-gray-300 p-3 outline-none transition-all placeholder-gray-600`}
                            placeholder="Number of guests"
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider ml-1">Phone Number <span className="text-gray-600 normal-case font-normal">(Optional)</span></label>
                        <PhoneInput
                            ref={phoneRef}
                            style={{
                                '--react-international-phone-height': '50px',
                                '--react-international-phone-font-size': '16px',
                                '--react-international-phone-background-color': '#1f2632',
                                '--react-international-phone-text-color': '#fff',
                                '--react-international-phone-border-color': keypadField === 'phone' ? '#d1d5dc' : '#4b5563',
                                '--react-international-phone-country-selector-background-color-hover': '#333',
                                '--react-international-phone-dropdown-item-background-color': '#252525',
                                '--react-international-phone-selected-dropdown-item-background-color': '#333',
                                '--react-international-phone-selected-dropdown-item-text-color': '#fff',
                            }}
                            defaultCountry="us"
                            countries={filteredCountries}
                            value={phone}
                            onChange={(phone) => setPhone(phone)}
                            inputClassName="w-full"
                            inputProps={{
                                inputMode: 'none',
                                type: 'tel',
                                onFocus: () => setKeypadField('phone')
                            }}
                        />
                        <p className="text-xs text-gray-500 mt-1 ml-1">Required for SMS notifications</p>
                    </div>

                    </div>

                    <Keypad onKey={handleKey} />

                    {error && <p role="alert" className="sm:col-span-2 rounded-md border border-red-500 bg-[#3a1d1d] p-3 text-white break-words">{error}</p>}

                    <div className="flex gap-4 sm:col-span-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 py-3 text-gray-400 hover:text-white font-medium transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="flex-1 py-3 bg-white text-black rounded-lg font-bold active:bg-gray-300 disabled:opacity-50"
                        >
                            {saving ? 'Saving...' : initialData ? 'Save Changes' : 'Add Party'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

// The form mounts fresh each time it opens, so it always starts from the party being edited.
const AddPartyModal = ({ isOpen, onClose, onSave, initialData = null }) => (
    isOpen ? <PartyForm onClose={onClose} onSave={onSave} initialData={initialData} /> : null
);

export default AddPartyModal;
