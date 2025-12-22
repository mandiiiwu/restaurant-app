import React, { useState } from 'react';
import { PhoneInput, defaultCountries } from 'react-international-phone';
import 'react-international-phone/style.css';

const AddPartyModal = ({ isOpen, onClose, onAdd, initialData = null }) => {
    const [name, setName] = useState('');
    const [size, setSize] = useState('');
    const [phone, setPhone] = useState('');

    // Update state when initialData changes (for editing)
    React.useEffect(() => {
        if (initialData) {
            setName(initialData.party_name || '');
            setSize(initialData.party_size || '');
            setPhone(initialData.phone_number || '');
        } else {
            setName('');
            setSize('');
            setPhone('');
        }
    }, [initialData, isOpen]);

    // List of countries enabled in Twilio
    const enabledCountryCodes = ['us', 'ca', 'bs', 'cr', 'do', 'sv', 'gt', 'hn', 'ht', 'mx', 'ni', 'pr', 'ar', 'bo', 'br', 'cl', 'co', 'ec', 'pe', 'py', 'uy', 've'];
    const filteredCountries = defaultCountries.filter((c) => enabledCountryCodes.includes(c[1]));

    if (!isOpen) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        onAdd({ party_name: name, party_size: size, phone_number: phone });
        setName('');
        setSize('');
        setPhone('');
        onClose();
    };

    return (
        <div className="fixed inset-0 min-h-screen w-full bg-gray-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="glass-panel w-full max-w-md rounded-2xl transform transition-all shadow-2xl border border-gray-700 animate-float" style={{ animationDuration: '0s' }}>

                <div className="p-6 border-b border-white/5 flex justify-between items-center bg-gray-900/40 rounded-t-2xl">
                    <h3 className="text-xl font-bold text-white tracking-wide">
                        {initialData ? 'Edit Party' : 'Add New Party'}
                    </h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors text-2xl leading-none">&times;</button>
                </div>

                <form onSubmit={handleSubmit} className="p-8 space-y-6">
                    <div className="space-y-2">
                        <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider ml-1">Party Name</label>
                        <input
                            required
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full bg-gray-800/50 text-white rounded-xl border border-gray-600 focus:border-purple-500 focus:ring-1 focus:ring-purple-500 p-3 outline-none transition-all placeholder-gray-600"
                            placeholder="e.g. Smith"
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider ml-1">Party Size</label>
                        <input
                            required
                            type="number"
                            min="1"
                            max="50"
                            value={size}
                            onChange={(e) => setSize(e.target.value)}
                            className="w-full bg-gray-800/50 text-white rounded-xl border border-gray-600 focus:border-purple-500 focus:ring-1 focus:ring-purple-500 p-3 outline-none transition-all placeholder-gray-600"
                            placeholder="Number of guests"
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider ml-1">Phone Number <span className="text-gray-600 normal-case font-normal">(Optional)</span></label>
                        <PhoneInput
                            defaultCountry="us"
                            countries={filteredCountries}
                            value={phone}
                            onChange={(phone) => setPhone(phone)}
                            inputClassName="w-full bg-gray-800/50 text-white rounded-xl border border-gray-600 focus:border-purple-500 focus:ring-1 focus:ring-purple-500 p-3 outline-none transition-all"
                            inputProps={{
                                inputMode: 'tel',
                                type: 'tel'
                            }}
                        />
                        <p className="text-xs text-gray-500 mt-1 ml-1">Required for SMS notifications</p>
                    </div>

                    <div className="flex gap-4 pt-4 mt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 py-3 text-gray-400 hover:text-white font-medium transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="flex-1 py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white rounded-xl font-bold shadow-lg shadow-purple-900/30 transition-all transform hover:-translate-y-1"
                        >
                            {initialData ? 'Save Changes' : 'Add Party'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default AddPartyModal;
