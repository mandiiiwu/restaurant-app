import React, { useState, useEffect } from 'react';
import { apiFetch } from '../api';

const pad = (n) => String(n).padStart(2, '0');
const toDateInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toTimeInput = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

const dayLabel = (date) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (toDateInput(date) === toDateInput(new Date())) return 'Today';
    if (toDateInput(date) === toDateInput(tomorrow)) return 'Tomorrow';
    return date.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
};

const toForm = (r) => {
    const when = r ? new Date(r.reserved_for) : null;
    return {
        name: r?.name || '',
        party_size: r?.party_size || 2,
        date: toDateInput(when || new Date()),
        time: when ? toTimeInput(when) : '18:00',
        contact: r?.contact || '',
        notes: r?.notes || '',
    };
};

const inputClass = 'w-full bg-[#2a2a2a] text-white border border-[#3a3a3a] rounded-lg px-3 py-3 outline-none focus:border-gray-500 [color-scheme:dark]';

const Field = ({ label, children }) => (
    <label className="block">
        <span className="block text-sm text-gray-400 mb-1">{label}</span>
        {children}
    </label>
);

const ReservationForm = ({ reservation, onSaved, onCancel }) => {
    const [form, setForm] = useState(() => toForm(reservation));
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });
    const stepSize = (by) => setForm({ ...form, party_size: Math.max(1, form.party_size + by) });

    const send = async (method, body) => {
        setBusy(true);
        setError('');
        try {
            const res = await apiFetch(`/api/reservations${reservation ? `/${reservation.id}` : ''}`, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: body && JSON.stringify(body),
            });
            if (!res.ok) throw new Error((await res.json()).error);
            onSaved();
        } catch (err) {
            setError(err.message || 'Something went wrong');
            setBusy(false);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const { date, time, ...rest } = form;
        send(reservation ? 'PUT' : 'POST', { ...rest, reserved_for: new Date(`${date}T${time}`).toISOString() });
    };

    const stepButton = 'w-14 rounded-lg bg-[#333] text-2xl text-white active:bg-[#555] touch-manipulation';

    return (
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
            <Field label="Name">
                <input required value={form.name} onChange={set('name')} className={inputClass} autoComplete="off" />
            </Field>

            <div className="grid grid-cols-2 gap-3">
                <Field label="Date">
                    <input required type="date" value={form.date} onChange={set('date')} className={inputClass} />
                </Field>
                <Field label="Time">
                    <input required type="time" value={form.time} onChange={set('time')} className={inputClass} />
                </Field>
            </div>

            <div>
                <span className="block text-sm text-gray-400 mb-1">Guests</span>
                <div className="flex h-12 gap-2">
                    <button type="button" aria-label="Fewer guests" onClick={() => stepSize(-1)} className={stepButton}>−</button>
                    <output className="flex-1 flex items-center justify-center text-xl text-white">{form.party_size}</output>
                    <button type="button" aria-label="More guests" onClick={() => stepSize(1)} className={stepButton}>+</button>
                </div>
            </div>

            <Field label="Contact info">
                <input value={form.contact} onChange={set('contact')} className={inputClass} placeholder="Phone, email, etc." autoComplete="off" />
            </Field>

            <Field label="Notes">
                <textarea rows="3" value={form.notes} onChange={set('notes')} className={`${inputClass} resize-none`} />
            </Field>

            {error && <p role="alert" className="text-red-400 text-sm">{error}</p>}

            <div className="flex gap-3 pt-2">
                <button type="button" onClick={onCancel} className="flex-1 py-3 text-gray-400">Cancel</button>
                <button type="submit" disabled={busy} className="flex-1 py-3 bg-white text-black font-semibold rounded-lg active:bg-gray-300 disabled:opacity-50">Save</button>
            </div>

            {reservation && (
                <button
                    type="button"
                    disabled={busy}
                    onClick={() => (confirmDelete ? send('DELETE') : setConfirmDelete(true))}
                    className={`w-full py-3 rounded-lg ${confirmDelete ? 'bg-red-700 text-white' : 'text-red-400'}`}
                >
                    {confirmDelete ? 'Tap again to delete' : 'Delete reservation'}
                </button>
            )}
        </form>
    );
};

const Reservations = ({ onClose }) => {
    const [reservations, setReservations] = useState(null);
    const [failed, setFailed] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);
    const [showPast, setShowPast] = useState(false);
    const [editing, setEditing] = useState(null); // null = list, 'new', or a reservation

    useEffect(() => {
        let ignore = false;
        apiFetch('/api/reservations')
            .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed to load'))))
            .then((data) => { if (!ignore) { setReservations(data); setFailed(false); } })
            .catch(() => { if (!ignore) setFailed(true); });
        return () => { ignore = true; };
    }, [reloadKey]);

    // Today's stay under Upcoming all day, even once their time has passed.
    const startOfToday = new Date().setHours(0, 0, 0, 0);
    const shown = (reservations || []).filter((r) => (new Date(r.reserved_for) < startOfToday) === showPast);
    if (showPast) shown.reverse();

    const tab = (active) => `flex-1 py-2 text-sm rounded-md ${active ? 'bg-[#383838] text-white' : 'text-gray-400'}`;

    return (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/50" onClick={onClose}>
            <div className="w-full max-w-sm h-full bg-[#1f1f1f] border-l border-[#333] flex flex-col" onClick={(e) => e.stopPropagation()}>
                <div className="flex justify-between items-center p-5 border-b border-[#333]">
                    <h2 className="text-xl font-semibold text-white">
                        {editing === null ? 'Reservations' : editing === 'new' ? 'New reservation' : 'Edit reservation'}
                    </h2>
                    <button type="button" aria-label="Close" onClick={onClose} className="w-11 h-11 -m-2 text-2xl text-gray-400">&times;</button>
                </div>

                {editing !== null ? (
                    <ReservationForm
                        reservation={editing === 'new' ? null : editing}
                        onCancel={() => setEditing(null)}
                        onSaved={() => { setEditing(null); setReloadKey((k) => k + 1); }}
                    />
                ) : (
                    <>
                        <div className="flex bg-[#2a2a2a] p-1 rounded-lg mx-5 mt-4">
                            <button type="button" onClick={() => setShowPast(false)} className={tab(!showPast)}>Upcoming</button>
                            <button type="button" onClick={() => setShowPast(true)} className={tab(showPast)}>Past</button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-5">
                            {failed && <p role="alert" className="text-red-400 text-sm mb-3">Couldn't load reservations. Close this and try again.</p>}
                            {!failed && reservations === null && <p className="text-gray-500">Loading...</p>}
                            {!failed && reservations && shown.length === 0 && <p className="text-gray-500">{showPast ? 'No past reservations.' : 'No upcoming reservations.'}</p>}

                            {shown.map((r, i) => {
                                const when = new Date(r.reserved_for);
                                const day = dayLabel(when);
                                const newDay = i === 0 || day !== dayLabel(new Date(shown[i - 1].reserved_for));
                                return (
                                    <React.Fragment key={r.id}>
                                        {newDay && <h3 className="text-sm text-gray-500 mb-2 mt-4 first:mt-0">{day}</h3>}
                                        <button type="button" onClick={() => setEditing(r)} className="w-full text-left bg-[#262626] active:bg-[#303030] border border-[#333] rounded-lg p-4 mb-2">
                                            <span className="flex justify-between gap-3 text-white">
                                                <span className="font-semibold break-words min-w-0">{r.name}</span>
                                                <span className="shrink-0">{when.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
                                            </span>
                                            <span className="block text-sm text-gray-400 mt-1 break-words">
                                                {r.party_size} {r.party_size === 1 ? 'guest' : 'guests'}{r.contact && ` • ${r.contact}`}
                                            </span>
                                            {r.notes && <span className="block text-sm text-gray-300 mt-2 whitespace-pre-wrap break-words">{r.notes}</span>}
                                        </button>
                                    </React.Fragment>
                                );
                            })}
                        </div>

                        <div className="p-4 border-t border-[#333]">
                            <button type="button" onClick={() => setEditing('new')} className="w-full py-3 bg-white text-black font-semibold rounded-lg active:bg-gray-300">
                                Add reservation
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default Reservations;
