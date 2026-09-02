import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, Copy, Check, Download, AlertTriangle, ShieldCheck } from 'lucide-react';
import { ScoutingRecord } from '../types';

interface QRCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: ScoutingRecord | null;
}

export const QRCodeModal: React.FC<QRCodeModalProps> = ({ isOpen, onClose, record }) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen || !record) return null;

  const jsonString = JSON.stringify(record, null, 0);

  const handleCopy = () => {
    navigator.clipboard.writeText(jsonString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const svg = document.getElementById('scout-qr-code-svg');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.onload = () => {
      canvas.width = 400;
      canvas.height = 400;
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 400, 400);
        ctx.drawImage(img, 20, 20, 360, 360);
      }
      const pngFile = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      downloadLink.download = `FRC7503_M${record.match_number}_T${record.team_number}_QR.png`;
      downloadLink.href = pngFile;
      downloadLink.click();
    };
    img.src = 'data:image/svg+xml;base64,' + btoa(svgData);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-md animate-fade-in">
      <div 
        id="qr-code-modal"
        className="relative w-full max-w-md p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden"
      >
        {/* Top Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <span className="text-[11px] font-semibold tracking-wider uppercase text-emerald-600 dark:text-emerald-400">
              Offline Data Transfer
            </span>
            <h3 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2 mt-0.5">
              Match {record.match_number} • Team {record.team_number}
            </h3>
          </div>
          <button
            id="close-qr-modal-btn"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Match Summary Chips */}
        <div className="grid grid-cols-3 gap-2 my-4 text-center">
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800">
            <span className="text-[10px] uppercase text-slate-500 dark:text-slate-400 font-medium block">Overall Rating</span>
            <span className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">{record.overall_rating}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800">
            <span className="text-[10px] uppercase text-slate-500 dark:text-slate-400 font-medium block">Fuel Scored</span>
            <span className="text-xl font-black font-mono text-slate-900 dark:text-white">
              {(record.auto_fuel_scored || 0) + (record.teleop_fuel_scored || 0)}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800">
            <span className="text-[10px] uppercase text-slate-500 dark:text-slate-400 font-medium block">Driver Skill</span>
            <span className="text-xl font-black font-mono text-amber-600 dark:text-amber-400">
              {'★'.repeat(record.driver_skill || 3)}
            </span>
          </div>
        </div>

        {/* QR Code Container with High Contrast Pure White Background */}
        <div className="flex flex-col items-center justify-center p-4 bg-slate-100 dark:bg-white rounded-xl shadow-inner my-2">
          <div className="p-2 bg-white rounded-lg shadow-xs">
            <QRCodeSVG
              id="scout-qr-code-svg"
              value={jsonString}
              size={230}
              level="M"
              includeMargin={true}
            />
          </div>
          <span className="text-[11px] font-mono text-slate-600 mt-2 font-semibold">
            Hold to pit lead scanner or camera
          </span>
        </div>

        {/* Info Note */}
        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800/80 my-3 text-xs text-slate-600 dark:text-slate-300">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>Self-contained offline record. Stored safely in local device storage.</span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 pt-2">
          <button
            id="copy-json-btn"
            onClick={handleCopy}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors border border-slate-200 dark:border-slate-700 shadow-xs"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied JSON' : 'Copy JSON'}</span>
          </button>
          <button
            id="download-qr-btn"
            onClick={handleDownload}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-xs"
          >
            <Download className="w-4 h-4" />
            <span>Save QR Image</span>
          </button>
        </div>

      </div>
    </div>
  );
};

