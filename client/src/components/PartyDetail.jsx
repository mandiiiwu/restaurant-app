import React, { useState, useEffect, useRef } from 'react';
import { apiFetch } from '../api';

const PartyDetail = ({ party, onStatusChange, onDelete, onSendSMS, onEdit }) => {
    const [history, setHistory] = useState([]);
    const [loadingHistory, setLoadingHistory] = useState(false);
    const [waitTime, setWaitTime] = useState('');

    const historyEndRef = useRef(null);

    useEffect(() => {
        historyEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [history]);

    // Function to fetch history
    const fetchHistory = () => {
        if (party?.id) {
            setLoadingHistory(true);
            apiFetch(`/api/sms/${party.id}/history`)
                .then(res => res.json())
                .then(data => {
                    if (Array.isArray(data)) setHistory(data);
                })
                .catch(console.error)
                .finally(() => setLoadingHistory(false));
        }
    };

    // Fetch history on mount or party change
    useEffect(() => {
        fetchHistory();
        updateWaitTime();
    }, [party?.id]);

    // Auto-refresh message history every 10 seconds
    useEffect(() => {
        if (!party?.id) return;

        const interval = setInterval(() => {
            fetchHistory();
        }, 10000); // 10 seconds

        return () => clearInterval(interval);
    }, [party?.id]);

    // Wait Time Calculation
    const updateWaitTime = () => {
        if (!party?.arrival_time) return;
        const start = new Date(party.arrival_time);
        const now = new Date();
        const diffMs = now - start;
        const diffMins = Math.floor(diffMs / 60000);

        if (diffMins < 1) setWaitTime('Just arrived');
        else if (diffMins < 60) setWaitTime(`${diffMins} min`);
        else {
            const hours = Math.floor(diffMins / 60);
            const mins = diffMins % 60;
            setWaitTime(`${hours}h ${mins}m`);
        }
    };

    useEffect(() => {
        updateWaitTime();
        const interval = setInterval(updateWaitTime, 60000);
        return () => clearInterval(interval);
    }, [party?.arrival_time]);


    const handleSendSMSClick = async (type) => {
        await onSendSMS(party.id, type);
        fetchHistory();
    };

    if (!party) {
        return (
            <div className="h-full flex flex-col items-center justify-center text-gray-500 p-8 text-center bg-[#1a1a1a]">
                <div className="text-6xl mb-4 opacity-20">👋</div>
                <p className="text-xl font-light">Select a party to view details</p>
            </div>
        );
    }

    const time = new Date(party.arrival_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const isSeated = party.status === 'seated';
    const isNoShow = party.status === 'no_show';

    // Helper to render message content based on type
    const renderMessageContent = (msg) => {
        switch (msg.message_type) {
            case 'greeting':
                return msg.delivery_status === 'failed' ? '⚠️ Greeting could not be sent. Check the phone number.' : 'You\'ve been added to the waitlist.';
            case 'confirmation':
                return 'Reply "YES" to confirm you are still waiting.';
            case 'table_ready':
                return 'Your table is ready! Please see the host.';
            case 'warning_no_response':
                return '⚠️ No response after 15+ minutes';
            case 'warning_not_seated':
                return '⚠️ Not seated after 15+ minutes';
            case 'no_show':
                return '❌ Marked as No-Show';
            default:
                return msg.message_type;
        }
    };

    const renderMessageLabel = (msg) => {
        switch (msg.message_type) {
            case 'greeting':
                return 'Greeting';
            case 'confirmation':
                return 'Confirmation Request';
            case 'table_ready':
                return 'Table Ready Alert';
            case 'warning_no_response':
                return 'Warning: No Response';
            case 'warning_not_seated':
                return 'Warning: Not Seated';
            case 'no_show':
                return 'No-Show Event';
            default:
                return msg.message_type;
        }
    };

    return (
        <div className="h-full flex flex-col bg-[#1a1a1a] p-8 lg:p-12 overflow-y-auto">
            {/* Header */}
            <div className="flex justify-between items-start gap-6 mb-8 border-b border-[#333] pb-6">
                <div className="min-w-0">
                    <div className="flex items-center gap-2 group cursor-pointer mb-2" onClick={() => onEdit(party)}>
                        <h2 className="text-4xl font-bold text-white break-words min-w-0">{party.party_name}</h2>
                        <span className="text-gray-500 opacity-0 group-hover:opacity-100 transition-opacity text-xl">✏️</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 lg:gap-4 text-gray-400 whitespace-nowrap">
                        <span className="bg-[#252525] px-3 py-1 rounded text-sm border border-[#333]">
                            Arrival: {time} <span className="text-gray-500 ml-1">({waitTime === 'Just arrived' ? 'just now' : `${waitTime} ago`})</span>
                        </span>
                        <span className={`px-3 py-1 rounded text-sm border ${isSeated ? 'border-emerald-900 text-emerald-500 bg-emerald-900/10' :
                            isNoShow ? 'border-orange-900 text-orange-500 bg-orange-900/10' :
                                'border-red-900 text-red-500 bg-red-900/10'
                            }`}>
                            {isSeated ? 'Seated' : isNoShow ? 'No-Show' : 'Not Seated'}
                        </span>
                    </div>
                </div>

                <div
                    onClick={() => onEdit(party)}
                    className="text-center bg-[#252525] p-4 rounded-xl border border-[#333] min-w-[100px] shrink-0 cursor-pointer group hover:border-gray-500 transition-colors relative"
                >
                    <span className="absolute -top-1 -right-1 opacity-0 group-hover:opacity-100 transition-opacity text-xs bg-gray-700 p-1 rounded-full">✏️</span>
                    <span className="block text-3xl font-bold text-white mb-1">{party.party_size}</span>
                    <span className="text-xs text-gray-500 uppercase tracking-widest">Guests</span>
                </div>
            </div>

            {/* Info Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
                <div className="space-y-1">
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Phone Number</label>
                    <div className="flex items-center gap-2 group cursor-pointer" onClick={() => onEdit(party)}>
                        <p className="text-xl text-gray-200 font-mono">
                            {party.phone_number || <span className="text-gray-600 italic">No number provided</span>}
                        </p>
                        <span className="text-gray-600 opacity-0 group-hover:opacity-100 transition-opacity text-sm">✏️</span>
                    </div>
                </div>

                <div className="space-y-1">
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Wait</label>
                    <p className="text-xl text-gray-200">
                        <span className={`${waitTime === 'Just arrived' ? 'text-gray-500' : 'font-medium'}`}>
                            {isSeated ? 'Completed' : waitTime}
                        </span>
                    </p>
                </div>
            </div>

            {/* Message History (SMS) */}
            <div className="mb-10 flex-1 min-h-[150px]">
                <h3 className="text-sm font-semibold text-gray-500 uppercase mb-4 tracking-wider">Message History</h3>
                <div className="bg-[#1f1f1f] rounded-xl border border-[#333] p-4 h-full max-h-[300px] overflow-y-auto space-y-3">
                    {loadingHistory ? (
                        <div className="text-center text-gray-600 text-sm">Loading history...</div>
                    ) : history.length === 0 ? (
                        <div className="text-center text-gray-600 text-sm italic py-4">No messages sent yet.</div>
                    ) : (
                        history.map(msg => (
                            <div key={msg.id} className="text-sm">
                                <div className="flex justify-between text-gray-500 text-xs mb-1">
                                    <span className="uppercase font-bold tracking-wider">{renderMessageLabel(msg)}</span>
                                    <span>{new Date(msg.sent_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                </div>
                                <div className={`p-3 rounded-lg border ${msg.message_type.startsWith('warning') ? 'bg-yellow-900/10 border-yellow-900/30 text-yellow-400' :
                                    msg.message_type === 'no_show' ? 'bg-orange-900/10 border-orange-900/30 text-orange-400' :
                                        'bg-[#2a2a2a] border-[#333] text-gray-300'
                                    }`}>
                                    {renderMessageContent(msg)}
                                </div>

                                {/* Show customer reply if exists */}
                                {msg.customer_reply && (
                                    <div className="mt-2 ml-4 text-sm">
                                        <div className="flex justify-between text-gray-500 text-xs mb-1">
                                            <span className="uppercase font-bold tracking-wider">Customer Reply</span>
                                            <span>{msg.reply_received_at ? new Date(msg.reply_received_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                                        </div>
                                        <div className="p-3 rounded-lg border border-emerald-900/30 bg-emerald-900/10 text-emerald-400 whitespace-pre-line">
                                            "{msg.customer_reply}"
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                    <div ref={historyEndRef} />
                </div>
            </div>

            {/* Actions */}
            <div className="mt-auto pt-6 border-t border-[#333]">
                <h3 className="text-sm font-semibold text-gray-500 uppercase mb-4 tracking-wider">Actions</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Row 1: Status Controls */}
                    {!isNoShow && (
                        <button
                            onClick={() => {
                                if (isSeated || window.confirm(`Seat ${party.party_name} at a table?`)) {
                                    onStatusChange(party.id, isSeated ? 'not_seated' : 'seated')
                                }
                            }}
                            className={`lg:col-span-2 py-4 rounded-md font-bold text-lg transition-all border ${isSeated
                                ? 'border-gray-700 text-gray-300 hover:bg-[#252525]'
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white border-transparent'
                                }`}
                        >
                            {isSeated ? 'Undo Seat' : 'Seat Table'}
                        </button>
                    )}

                    {!isSeated && !isNoShow && (
                        <button
                            onClick={() => {
                                if (window.confirm(`Mark ${party.party_name} as No-Show?`)) {
                                    onStatusChange(party.id, 'no_show');
                                }
                            }}
                            className="lg:col-span-2 py-4 rounded-md font-bold text-lg border border-orange-500/20 bg-orange-500/10 text-orange-500 hover:bg-orange-500/20 hover:border-orange-500/30 transition-all"
                        >
                            Mark as No-Show
                        </button>
                    )}

                    {/* Row 2: SMS & Delete */}
                    {!isSeated && !isNoShow ? (
                        <>
                            <button
                                onClick={() => party.phone_number && handleSendSMSClick('confirmation')}
                                disabled={!party.phone_number}
                                className={`lg:col-span-1 py-4 rounded-md font-bold text-sm bg-[#252525] border border-[#333] transition-all 
                                    ${party.phone_number
                                        ? 'text-blue-400 hover:bg-[#2a2a2a] hover:border-blue-900 hover:text-blue-300'
                                        : 'text-gray-600 opacity-40 cursor-not-allowed'
                                    }`}
                            >
                                📱 Confirm
                            </button>
                            <button
                                onClick={() => party.phone_number && handleSendSMSClick('ready')}
                                disabled={!party.phone_number}
                                className={`lg:col-span-1 py-4 rounded-md font-bold text-sm bg-[#252525] border border-[#333] transition-all 
                                    ${party.phone_number
                                        ? 'text-yellow-500 hover:bg-[#2a2a2a] hover:border-yellow-900 hover:text-yellow-400'
                                        : 'text-gray-600 opacity-40 cursor-not-allowed'
                                    }`}
                            >
                                🔔 Table Ready
                            </button>
                        </>
                    ) : (
                        <div className="hidden lg:block lg:col-span-2"></div>
                    )}

                    <button
                        onClick={() => {
                            if (window.confirm(`Are you sure you want to delete ${party.party_name}?`)) {
                                onDelete(party.id);
                            }
                        }}
                        className={`py-4 rounded-md font-bold text-sm border 
                        border-red-500/10 bg-red-500/5 text-red-500 hover:bg-red-500/10 hover:border-red-500/20 hover:text-red-400 active:bg-red-500/20 active:text-red-300 transition-all shadow-sm
                        lg:col-span-2 ${isSeated ? '' : 'md:col-span-2'}
                    `}
                    >
                        🗑️ Delete Party
                    </button>
                </div>
            </div>
        </div>
    );
};

export default PartyDetail;
