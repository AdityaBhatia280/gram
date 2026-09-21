import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, Copy, Check, Download, ShieldCheck } from 'lucide-react';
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div 
        id="qr-code-modal"
        className="relative w-full max-w-md p-6 rounded-[28px] bg-white dark:bg-[#1d1d1f] border border-[#d6d6d6]/60 dark:border-white/10 text-[#1d1d1f] dark:text-[#f5f5f7] shadow-2xl space-y-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#d6d6d6]/40 dark:border-white/10">
          <div>
            <span className="text-[11px] font-mono text-[#86868b] uppercase tracking-wider block">
              OFFLINE SYNC
            </span>
            <h3 className="text-base font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] flex items-center gap-2 mt-0.5">
              <span>Match {record.match_number}</span>
              <span>•</span>
              <span className="text-[#0071e3] dark:text-[#3898ec] font-mono">Team {record.team_number}</span>
            </h3>
          </div>
          <button
            id="close-qr-modal-btn"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[#f5f5f7] dark:hover:bg-[#2c2c2e] text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Chips */}
        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="p-3 rounded-2xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10">
            <span className="text-[10px] uppercase font-mono text-[#86868b] block">Rating</span>
            <span className="text-lg font-semibold font-mono text-[#0071e3] dark:text-[#3898ec]">{record.overall_rating}</span>
          </div>
          <div className="p-3 rounded-2xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10">
            <span className="text-[10px] uppercase font-mono text-[#86868b] block">Fuel</span>
            <span className="text-lg font-semibold font-mono text-[#1d1d1f] dark:text-[#f5f5f7]">
              {(record.auto_fuel_scored || 0) + (record.teleop_fuel_scored || 0)}
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-[#d6d6d6]/40 dark:border-white/10">
            <span className="text-[10px] uppercase font-mono text-[#86868b] block">Driver Skill</span>
            <span className="text-lg font-semibold font-mono text-[#1d1d1f] dark:text-[#f5f5f7]">
              {'★'.repeat(record.driver_skill || 3)}
            </span>
          </div>
        </div>

        {/* QR Code Container */}
        <div className="flex flex-col items-center justify-center p-5 bg-[#f5f5f7] dark:bg-[#2c2c2e] rounded-2xl border border-[#d6d6d6]/40 dark:border-white/10">
          <div className="p-3 bg-white rounded-2xl border border-[#d6d6d6]/60 shadow-xs">
            <QRCodeSVG
              id="scout-qr-code-svg"
              value={jsonString}
              size={220}
              level="M"
              includeMargin={true}
            />
          </div>
          <span className="text-[11px] font-mono text-[#86868b] mt-3">
            Hold up to pit lead scanner or camera
          </span>
        </div>

        {/* Info */}
        <div className="flex items-center gap-2 p-3 rounded-2xl bg-[#0071e3]/10 text-[#0071e3] dark:text-[#3898ec] text-xs">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span className="font-mono text-[11px]">Stored locally in device memory</span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 pt-1">
          <button
            id="copy-json-btn"
            onClick={handleCopy}
            className="flex-1 h-10 flex items-center justify-center gap-2 px-4 rounded-full bg-white dark:bg-[#2c2c2e] border border-[#d6d6d6]/60 dark:border-white/10 text-xs font-medium text-[#1d1d1f] dark:text-[#f5f5f7] hover:bg-[#f5f5f7] dark:hover:bg-[#38383a] transition-all cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-[#86868b]" />}
            <span>{copied ? 'Copied' : 'Copy JSON'}</span>
          </button>
          <button
            id="download-qr-btn"
            onClick={handleDownload}
            className="flex-1 h-10 flex items-center justify-center gap-2 px-4 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-medium transition-all cursor-pointer shadow-xs"
          >
            <Download className="w-4 h-4" />
            <span>Save Image</span>
          </button>
        </div>

      </div>
    </div>
  );
};
