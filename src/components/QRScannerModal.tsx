import React, { useState } from 'react';
import { X, QrCode, CheckCircle2, AlertCircle, Upload } from 'lucide-react';
import { ScoutingRecord, calculateOverallRating } from '../types';
import { submitScoutingData } from '../lib/scoutingStore';

interface QRScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: (record: ScoutingRecord) => void;
}

export const QRScannerModal: React.FC<QRScannerModalProps> = ({
  isOpen,
  onClose,
  onImportSuccess
}) => {
  const [rawInput, setRawInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const handleProcessImport = async () => {
    setError(null);
    setSuccessMsg(null);

    if (!rawInput.trim()) {
      setError('Please paste the QR code JSON data.');
      return;
    }

    try {
      setIsProcessing(true);
      const parsed = JSON.parse(rawInput.trim());

      if (!parsed.match_number || !parsed.team_number) {
        throw new Error('Payload must contain match_number and team_number');
      }

      const rating = parsed.overall_rating ?? calculateOverallRating(parsed);
      
      const record: ScoutingRecord = {
        ...parsed,
        overall_rating: rating,
        timestamp: parsed.timestamp || Date.now(),
        scouted_by: parsed.scouted_by || 'QR Import'
      };

      const result = await submitScoutingData(record, record.scouted_by);
      setSuccessMsg(`Imported Match ${record.match_number} for Team ${record.team_number} (Overall: ${result.overallRating})`);
      onImportSuccess(result.record);
      setRawInput('');
    } catch (err: any) {
      setError(err?.message || 'Invalid QR data format. Ensure raw JSON is provided.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div 
        id="qr-import-modal"
        className="w-full max-w-lg p-6 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] shadow-xl space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E3E4DF] dark:border-[#29312E]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8]">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-mono text-[#68736D] uppercase tracking-wider block">
                PIT DESK SYNC
              </span>
              <h3 className="text-base font-semibold text-[#1F2522] dark:text-[#E7ECE9]">
                Import Scouter Data
              </h3>
            </div>
          </div>
          <button
            id="close-qr-scanner-modal-btn"
            onClick={onClose}
            className="p-1 rounded-md text-[#68736D] hover:text-[#1F2522] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] text-xs font-mono">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="space-y-1">
          <label className="text-xs font-mono text-[#68736D] block">
            Scan via USB/Bluetooth scanner or paste JSON:
          </label>
          <textarea
            id="qr-data-input"
            rows={5}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder='{"match_number":"Q5","team_number":"7503",...}'
            className="w-full p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-mono focus:outline-none focus:border-[#174A3A] resize-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#68736D] hover:bg-[#F7F6F2] dark:hover:bg-[#1E2422]"
          >
            Cancel
          </button>
          <button
            id="process-qr-import-btn"
            onClick={handleProcessImport}
            disabled={isProcessing || !rawInput.trim()}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#174A3A] hover:bg-[#133E31] disabled:opacity-50 text-white text-xs font-medium transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{isProcessing ? 'Importing...' : 'Sync Record'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
