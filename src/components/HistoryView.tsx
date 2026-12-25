import React from 'react';
import { Phone, PhoneIncoming, Video } from 'lucide-react';
import { CallRecord } from '../types/heyYoo';
import { GoldVerifiedTick } from './HeyYooLogo';

interface HistoryViewProps {
  calls: CallRecord[];
  onCallAgain: (callType: 'voice' | 'video', peerId: string, peerName: string, peerVip: boolean) => void;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const HistoryView: React.FC<HistoryViewProps> = ({ calls, onCallAgain }) => {
  return (
    <div className="flex flex-col h-full overflow-y-auto px-5 py-5 max-w-3xl mx-auto w-full">
      <h1 className="font-display text-3xl font-extrabold text-[#17211E] mb-6">History</h1>

      {calls.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-28">
          <p className="text-base text-[#5A6560]">No calls yet.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {calls.map((call) => (
            <div
              key={call.id}
              className="rounded-2xl bg-white border border-[#E5E0D5] px-4 py-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-full bg-[#E8F1EE] text-[#115E59] flex items-center justify-center shrink-0">
                  {call.callType === 'video' ? (
                    <Video className="w-5 h-5" />
                  ) : (
                    <PhoneIncoming className="w-5 h-5" />
                  )}
                </div>

                <div className="min-w-0">
                  <p className="font-semibold text-[#17211E] text-sm truncate flex items-center gap-1.5">
                    <span className="truncate">{call.peerName}</span>
                    {call.peerVip && <GoldVerifiedTick className="w-4 h-4" />}
                  </p>
                  <p className="text-xs text-[#5A6560] tabular-nums mt-0.5">
                    {call.callType === 'video' ? 'Video call' : 'Voice call'} ·{' '}
                    {formatDuration(call.durationSeconds)} ·{' '}
                    {new Date(call.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onCallAgain(call.callType, call.receiverId, call.peerName, call.peerVip)
                }
                aria-label={`Call ${call.peerName} again`}
                className="w-11 h-11 rounded-full bg-[#F9F7F1] border border-[#E5E0D5] flex items-center justify-center text-[#115E59] hover:bg-[#E8F1EE] shrink-0"
              >
                {call.callType === 'video' ? (
                  <Video className="w-4 h-4" />
                ) : (
                  <Phone className="w-4 h-4" />
                )}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
