import React, { useState, useEffect, useCallback } from 'react';
import AddPartyModal from './AddPartyModal';
import PartyListItem from './PartyListItem';
import PartyDetail from './PartyDetail';
import Reservations from './Reservations';
import { apiFetch } from '../api';

const Dashboard = ({ onLogout }) => {
    const [activeTab, setActiveTab] = useState('active'); // active | archived
    const [parties, setParties] = useState([]);
    const [selectedParty, setSelectedParty] = useState(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingParty, setEditingParty] = useState(null);
    const [showReservations, setShowReservations] = useState(false);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [partyWarnings, setPartyWarnings] = useState({}); // Map of partyId -> hasWarning
    const [partyReplies, setPartyReplies] = useState({}); // Map of partyId -> 'confirmed' | 'replied' | null
    const [user] = useState(JSON.parse(localStorage.getItem('user')));

    // Fetch Logic - Wrapped in useCallback to ensure fresh state access
    const fetchParties = useCallback(async () => {
        // Don't set loading on every poll to prevent UI flicker
        // Only set initial loading if parties is empty
        if (parties.length === 0) setLoading(true); // Soft loading

        try {
            const endpoint = activeTab === 'active' ? '/api/parties/active' : '/api/parties/archived';
            const res = await apiFetch(endpoint);
            if (res.ok) {
                const data = await res.json();
                setParties(data);

                const warnings = {};
                const replies = {};
                for (const party of data) {
                    const historyRes = await apiFetch(`/api/sms/${party.id}/history`);
                    if (historyRes.ok) {
                        const history = await historyRes.json();

                        // Check for warnings
                        const hasWarning = history.some(msg =>
                            msg.message_type === 'warning_no_response' ||
                            msg.message_type === 'warning_not_seated'
                        );
                        warnings[party.id] = hasWarning;

                        // Check the reply to the most recent confirmation SMS
                        const confirmationSMS = history
                            .filter(msg => msg.message_type === 'confirmation')
                            .sort((a, b) => new Date(b.sent_at) - new Date(a.sent_at))[0];

                        replies[party.id] = confirmationSMS?.confirmed ? 'confirmed'
                            : (confirmationSMS || history.find(msg => msg.message_type === 'greeting'))?.customer_reply ? 'replied' : null;
                    }
                }
                setPartyWarnings(warnings);
                setPartyReplies(replies);

                // Auto-select logic with FRESH selectedParty
                if (selectedParty) {
                    const stillExists = data.find(p => p.id === selectedParty.id);
                    if (stillExists) {
                        // Only update if data changed to avoid needless re-renders, 
                        // but normally setting state to same object ref might check equality.
                        // Here we want to update the details if backend changed.
                        if (JSON.stringify(stillExists) !== JSON.stringify(selectedParty)) {
                            setSelectedParty(stillExists);
                        }
                    } else {
                        // Selected party is gone (e.g. moved to archive)
                        // Don't auto-jump if user was looking at something, unless it's gone.
                        // If gone, select first.
                        setSelectedParty(data.length > 0 ? data[0] : null);
                    }
                } else if (data.length > 0) {
                    setSelectedParty(data[0]);
                } else {
                    setSelectedParty(null);
                }
            }
        } catch (err) {
            console.error('Failed to fetch', err);
        } finally {
            setLoading(false);
        }
    }, [activeTab, selectedParty]); // Dependencies ensure function recreates when these change

    // Polling Effect
    useEffect(() => {
        fetchParties();
        const interval = setInterval(fetchParties, 5000);
        return () => clearInterval(interval);
    }, [fetchParties]); // fetchParties changes when selectedParty changes, resetting timer. This is good behavior.

    const handleAddParty = async (partyData) => {
        try {
            if (editingParty) {
                // Update existing party
                const res = await apiFetch(`/api/parties/${editingParty.id}`, {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(partyData)
                });
                if (res.ok) fetchParties();
            } else {
                // Add new party
                const res = await apiFetch(`/api/parties`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(partyData)
                });
                if (res.ok) fetchParties();
            }
        } catch (err) { console.error('Failed to save', err); }
        finally {
            setEditingParty(null);
        }
    };

    const handleStatusChange = async (id, newStatus) => {
        try {
            const res = await apiFetch(`/api/parties/${id}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ status: newStatus })
            });

            if (res.ok) {
                fetchParties();
            }
        } catch (err) { console.error('Failed', err); }
    };

    const handleDelete = async (id) => {
        try {
            const res = await apiFetch(`/api/parties/${id}`, {
                method: 'DELETE'
            });

            if (res.ok) {
                // If we deleted the selected party, clear selection locally first
                if (selectedParty?.id === id) setSelectedParty(null);
                fetchParties();
            }
        } catch (err) { console.error('Failed to delete', err); }
    };

    const handleSendSMS = async (id, type) => {
        try {
            const res = await apiFetch(`/api/sms/${id}/${type}`, {
                method: 'POST'
            });

            // fetchParties will update the history via prop propagation if needed,
            // but PartyDetail handles its own history fetching too.
            // We call this to maybe update any other party state.
            if (res.ok) fetchParties();
        } catch (err) { console.error('Failed to send SMS', err); }
    };

    return (
        <div className="h-[100dvh] w-screen bg-[#1a1a1a] flex overflow-hidden">

            {/* SIDEBAR */}
            <div className="w-full md:w-[320px] lg:w-[350px] flex flex-col border-r border-[#333] bg-[#1f1f1f] h-full flex-shrink-0 relative">
                <div className="p-6 border-b border-[#333]">
                    <div className="flex justify-between items-start">
                        <div>
                            <h1 className="text-2xl font-bold text-white tracking-tight mb-1">Host Stand</h1>
                            <p className="text-gray-500 text-sm">Logged in as {user?.username}</p>
                        </div>
                        <button
                            onClick={onLogout}
                            className="bg-red-900/40 hover:bg-red-600 border border-red-500/20 text-red-200 text-[10px] uppercase font-bold tracking-widest px-2 py-1 rounded-md transition-all active:scale-95"
                        >
                            Logout
                        </button>
                    </div>

                    <div className="flex bg-[#2a2a2a] p-1 rounded-lg mt-6">
                        <button
                            onClick={() => { setActiveTab('active'); setSelectedParty(null); }}
                            className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'active' ? 'bg-[#383838] text-white shadow-sm' : 'text-gray-400 hover:text-gray-200'
                                }`}
                        >
                            Active
                        </button>
                        <button
                            onClick={() => { setActiveTab('archived'); setSelectedParty(null); }}
                            className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'archived' ? 'bg-[#383838] text-white shadow-sm' : 'text-gray-400 hover:text-gray-200'
                                }`}
                        >
                            History
                        </button>
                    </div>

                    {/* Search Bar */}
                    <div className="mt-4">
                        <input
                            type="text"
                            placeholder="Search by name or phone..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full px-4 py-2 bg-[#252525] border border-[#333] rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-[#444] transition-colors text-sm"
                        />
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto">
                    {loading && parties.length === 0 ? (
                        <div className="p-8 text-center text-gray-600 animate-pulse">Loading...</div>
                    ) : parties.length === 0 ? (
                        <div className="p-8 text-center text-gray-600">
                            {activeTab === 'active' ? 'No active parties.' : 'History empty.'}
                        </div>
                    ) : (() => {
                        // Filter parties based on search query
                        const filteredParties = parties.filter(party => {
                            if (!searchQuery) return true;
                            const query = searchQuery.toLowerCase();
                            return party.party_name.toLowerCase().includes(query) ||
                                party.phone_number?.includes(query);
                        });

                        if (filteredParties.length === 0) {
                            return (
                                <div className="p-8 text-center text-gray-600">
                                    No parties match your search.
                                </div>
                            );
                        }

                        return filteredParties.map(party => (
                            <PartyListItem
                                key={party.id}
                                party={party}
                                isSelected={selectedParty?.id === party.id}
                                onClick={setSelectedParty}
                                hasWarning={partyWarnings[party.id] || false}
                                replyStatus={partyReplies[party.id]}
                            />
                        ));
                    })()}
                </div>

                <div className="p-4 border-t border-[#333] bg-[#1f1f1f]">
                    <button
                        onClick={() => setIsModalOpen(true)}
                        className="w-full py-3 bg-white text-black font-bold rounded-lg hover:bg-gray-200 transition-colors shadow-lg"
                    >
                        + Add New Party
                    </button>
                </div>
            </div>

            {/* MAIN AREA */}
            <div className="flex-1 bg-[#1a1a1a] h-full hidden md:block">
                {selectedParty ? (
                    <PartyDetail
                        party={selectedParty}
                        onStatusChange={handleStatusChange}
                        onDelete={handleDelete}
                        onSendSMS={handleSendSMS}
                        onEdit={(party) => {
                            setEditingParty(party);
                            setIsModalOpen(true);
                        }}
                    />
                ) : (
                    <div className="h-full flex items-center justify-center text-gray-600">
                        <div className="text-center">
                            <div className="text-4xl mb-3">🍽️</div>
                            <p>Select a party to view details</p>
                        </div>
                    </div>
                )}
            </div>

            {/* Deliberately unmarked: a faint strip on the right edge that opens reservations */}
            <button
                type="button"
                aria-label="Open side panel"
                onClick={() => setShowReservations(true)}
                className="fixed right-0 top-1/2 -translate-y-1/2 z-30 w-8 h-24 flex items-center justify-end outline-none"
            >
                <span className="block w-1 h-12 rounded-l bg-[#2b2b2b]"></span>
            </button>

            {showReservations && <Reservations onClose={() => setShowReservations(false)} />}

            <AddPartyModal
                isOpen={isModalOpen}
                initialData={editingParty}
                onClose={() => {
                    setIsModalOpen(false);
                    setEditingParty(null);
                }}
                onAdd={handleAddParty}
            />
        </div>
    );
};

export default Dashboard;
