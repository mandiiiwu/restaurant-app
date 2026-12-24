import React, { memo } from 'react';

const PartyListItem = ({ party, isSelected, onClick }) => {
    const { has_warning: hasWarning, reply_status: replyStatus } = party;
    const time = new Date(party.arrival_time).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit'
    });

    // Status visual indicator (Dot only)
    const isSeated = party.status === 'seated';
    const statusColor = isSeated ? 'bg-emerald-500' : 'bg-red-500';

    return (
        <div
            onClick={() => onClick(party)}
            className={`p-4 border-b border-[#333] cursor-pointer hover:bg-[#252525] ${isSelected ? 'bg-[#2a2a2a] border-l-4 border-l-blue-500' : ''
                }`}
        >
            <div className="flex justify-between items-start gap-3 mb-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                    <h3 className="font-semibold text-white break-words min-w-0">{party.party_name}</h3>
                    {replyStatus === 'confirmed' && (
                        <span className="text-emerald-500 whitespace-nowrap text-xs font-bold px-2 py-0.5 bg-emerald-900/20 border border-emerald-900/30 rounded" title="Customer confirmed - ready to seat">
                            ✓ Ready
                        </span>
                    )}
                    {replyStatus === 'replied' && (
                        <span className="text-blue-400 whitespace-nowrap text-xs font-bold px-2 py-0.5 bg-blue-900/20 border border-blue-900/30 rounded" title="Customer replied, but didn't confirm - open to read">
                            💬 Replied
                        </span>
                    )}
                    {replyStatus !== 'confirmed' && hasWarning && (
                        <span className="text-yellow-500 text-lg" title="Overdue response">
                            ⚠️
                        </span>
                    )}
                </div>
                <span className="text-sm text-gray-500 whitespace-nowrap shrink-0">{time}</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-gray-400">
                <span>{party.party_size} guests</span>
                {party.phone_number && <span className="text-gray-600">•</span>}
                {party.phone_number && <span className="font-mono text-xs">{party.phone_number}</span>}
            </div>
        </div>
    );
};

export default memo(PartyListItem);
