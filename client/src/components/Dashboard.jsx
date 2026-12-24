import React, { useState, useEffect, useCallback, useRef } from 'react';
import AddPartyModal from './AddPartyModal';
import PartyListItem from './PartyListItem';
import PartyDetail from './PartyDetail';
import Reservations from './Reservations';
import { apiFetch, save } from '../api';

const RECENT_LIMIT = 50; // past parties History loads at first

const isSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const Dashboard = ({ onLogout }) => {
    const [activeTab, setActiveTab] = useState('active'); // active | archived
    const [parties, setParties] = useState([]);
    const [removingIds, setRemovingIds] = useState([]); // hidden while the server saves the change
    const [selectedId, setSelectedId] = useState(null);
    const [showAll, setShowAll] = useState(false); // History only: every past party, not just recent ones
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingParty, setEditingParty] = useState(null);
    const [showReservations, setShowReservations] = useState(false);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [notice, setNotice] = useState('');
    const [user] = useState(JSON.parse(localStorage.getItem('user')));

    const visibleParties = parties.filter((p) => !removingIds.includes(p.id));
    const selectedParty = visibleParties.find((p) => p.id === selectedId) || visibleParties[0] || null;
    const selectParty = useCallback((party) => setSelectedId(party.id), []);

    const latestRequest = useRef(0);
    const isFetching = useRef(false);
    const hasLoaded = useRef(false);
    const refresh = useRef(null); // always loads the tab that is open now

    const fetchParties = useCallback(async () => {
        const request = ++latestRequest.current;
        isFetching.current = true;

        try {
            const query = activeTab === 'archived' && !showAll ? `?limit=${RECENT_LIMIT}` : '';
            const res = await apiFetch(`/api/parties/${activeTab}${query}`, { signal: AbortSignal.timeout(60000) });
            if (!res.ok) return;
            const data = await res.json();
            if (request !== latestRequest.current) return; // a newer request has taken over

            // Keep the old objects when nothing changed, so nothing is redrawn.
            setParties((prev) => (isSame(prev, data) ? prev : data));
            hasLoaded.current = true;
            setLoading(false);
        } catch (err) {
            console.error('Failed to fetch', err);
        } finally {
            if (request === latestRequest.current) isFetching.current = false;
        }
    }, [activeTab, showAll]);

    // Refresh the waitlist every 5 seconds, skipping a turn if the last refresh is still loading.
    // History doesn't change by itself, so it only repeats until it has loaded.
    useEffect(() => {
        refresh.current = fetchParties;
        hasLoaded.current = false;
        fetchParties();
        const interval = setInterval(() => {
            if (!isFetching.current && (activeTab === 'active' || !hasLoaded.current)) fetchParties();
        }, 5000);
        return () => clearInterval(interval);
    }, [fetchParties, activeTab]);

    const loadAllHistory = () => {
        if (activeTab !== 'archived' || showAll) return;
        setShowAll(true);
        setLoading(true);
    };

    const switchTab = (tab) => {
        if (tab === activeTab) return;
        setActiveTab(tab);
        setShowAll(searchQuery !== ''); // a search covers all of History
        setParties([]);
        setSelectedId(null);
        setLoading(true);
    };

    // Throws if it fails, so the form can stay open and show why.
    const handleSaveParty = async (partyData) => {
        if (editingParty) await save(`/api/parties/${editingParty.id}`, 'PATCH', partyData);
        else await save('/api/parties', 'POST', partyData);
        refresh.current();
    };

    // Takes the party off the list right away, and puts it back if the change doesn't save.
    const removeFromList = async (id, failure, request) => {
        setNotice('');
        setRemovingIds((ids) => [...ids, id]);
        try {
            await request();
            setParties((prev) => prev.filter((p) => p.id !== id));
        } catch (err) {
            setNotice(`${failure} ${err.message}`);
        }
        setRemovingIds((ids) => ids.filter((other) => other !== id));
        refresh.current();
    };

    const handleStatusChange = ({ id, party_name }, status) => {
        const failure = {
            seated: `${party_name} was not seated.`,
            no_show: `${party_name} was not marked as a no-show.`,
            not_seated: `${party_name} was not put back on the waitlist.`,
        }[status];
        return removeFromList(id, failure, () => save(`/api/parties/${id}`, 'PATCH', { status }));
    };

    const handleDelete = ({ id, party_name }) => (
        removeFromList(id, `${party_name} was not deleted.`, () => save(`/api/parties/${id}`, 'DELETE'))
    );

    const handleSendSMS = async ({ id, party_name }, type) => {
        setNotice('');
        try {
            await save(`/api/sms/${id}/${type}`, 'POST');
        } catch {
            setNotice(`The text to ${party_name} may not have been sent. Check their message history before sending it again.`);
        }
        refresh.current();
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
                            onClick={() => switchTab('active')}
                            className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'active' ? 'bg-[#383838] text-white shadow-sm' : 'text-gray-400 hover:text-gray-200'
                                }`}
                        >
                            Active
                        </button>
                        <button
                            onClick={() => switchTab('archived')}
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
                            onChange={(e) => { setSearchQuery(e.target.value); loadAllHistory(); }}
                            className="w-full px-4 py-2 bg-[#252525] border border-[#333] rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-[#444] transition-colors text-sm"
                        />
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto">
                    {loading && visibleParties.length === 0 ? (
                        <div className="p-8 text-center text-gray-600 animate-pulse">Loading...</div>
                    ) : visibleParties.length === 0 ? (
                        <div className="p-8 text-center text-gray-600">
                            {activeTab === 'active' ? 'No active parties.' : 'History empty.'}
                        </div>
                    ) : (() => {
                        // Filter parties based on search query
                        const filteredParties = visibleParties.filter(party => {
                            if (!searchQuery) return true;
                            const query = searchQuery.toLowerCase();
                            return party.party_name.toLowerCase().includes(query) ||
                                party.phone_number?.includes(query);
                        });

                        if (filteredParties.length === 0) {
                            return (
                                <div className="p-8 text-center text-gray-600">
                                    {loading ? 'Searching...' : 'No parties match your search.'}
                                </div>
                            );
                        }

                        return filteredParties.map(party => (
                            <PartyListItem
                                key={party.id}
                                party={party}
                                isSelected={selectedParty?.id === party.id}
                                onClick={selectParty}
                            />
                        ));
                    })()}
                    {activeTab === 'archived' && !showAll && parties.length >= RECENT_LIMIT && (
                        <button onClick={loadAllHistory} className="w-full py-4 text-sm text-gray-400 active:bg-[#2a2a2a]">
                            Show older parties
                        </button>
                    )}
                    {showAll && loading && visibleParties.length > 0 && (
                        <p className="py-4 text-center text-sm text-gray-500">Loading older parties...</p>
                    )}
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
                        key={selectedParty.id}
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

            {notice && (
                <div role="alert" className="fixed top-4 inset-x-4 z-40 mx-auto max-w-xl flex items-start gap-3 rounded-md border border-red-500 bg-[#3a1d1d] p-4 text-white">
                    <p className="flex-1 min-w-0 break-words">{notice}</p>
                    <button type="button" aria-label="Dismiss" onClick={() => setNotice('')} className="w-11 h-11 -m-2 shrink-0 text-2xl leading-none">&times;</button>
                </div>
            )}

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
                onSave={handleSaveParty}
            />
        </div>
    );
};

export default Dashboard;
