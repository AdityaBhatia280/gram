import React, { useState } from 'react';
import { X, QrCode, ArrowRight, CheckCircle2, AlertCircle, Upload } from 'lucide-react';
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
      setError('Please paste the QR Code JSON payload or scan data.');
      return;
    }

    try {
      setIsProcessing(true);
      const parsed = JSON.parse(rawInput.trim());

      if (!parsed.match_number || !parsed.team_number) {
        throw new Error('Payload must contain match_number and team_number');
      }

      // Recompute or verify overall rating
      const rating = parsed.overall_rating ?? calculateOverallRating(parsed);
      
      const record: ScoutingRecord = {
        ...parsed,
        overall_rating: rating,
        timestamp: parsed.timestamp || Date.now(),
        scouted_by: parsed.scouted_by || 'QR Import'
      };

      const result = await submitScoutingData(record, record.scouted_by);
      setSuccessMsg(`Successfully imported Match ${record.match_number} for Team ${record.team_number} (Overall: ${result.overallRating})`);
      onImportSuccess(result.record);
      setRawInput('');
    } catch (err: any) {
      setError(err?.message || 'Invalid QR data format. Ensure raw JSON is provided.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-md">
      <div 
        id="qr-import-modal"
        className="w-full max-w-lg p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Import Scouter QR Code</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Sync data from offline scouting phones at the pit desk</p>
            </div>
          </div>
          <button
            id="close-qr-scanner-modal-btn"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/80 text-rose-700 dark:text-rose-300 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 text-xs">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block">
            Scan via USB/Bluetooth Barcode Scanner or Paste JSON:
          </label>
          <textarea
            id="qr-data-input"
            rows={5}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder='{"match_number":"Q5","team_number":"7503","auto_moved":true,...}'
            className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-200 text-xs font-mono focus:border-emerald-500 focus:outline-none placeholder:text-slate-400 dark:placeholder:text-slate-600 resize-none shadow-inner"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors border border-slate-200 dark:border-slate-700"
          >
            Cancel
          </button>
          <button
            id="process-qr-import-btn"
            onClick={handleProcessImport}
            disabled={isProcessing || !rawInput.trim()}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-xs"
          >
            <Upload className="w-4 h-4" />
            <span>{isProcessing ? 'Importing...' : 'Sync into Database'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

