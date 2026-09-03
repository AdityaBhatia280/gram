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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div 
        id="qr-code-modal"
        className="relative w-full max-w-md p-6 rounded-xl bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-[#1F2522] dark:text-[#E7ECE9] shadow-xl space-y-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E3E4DF] dark:border-[#29312E]">
          <div>
            <span className="text-[11px] font-mono text-[#68736D] uppercase tracking-wider block">
              OFFLINE SYNC
            </span>
            <h3 className="text-base font-semibold text-[#1F2522] dark:text-[#E7ECE9] flex items-center gap-2 mt-0.5">
              <span>Match {record.match_number}</span>
              <span>•</span>
              <span className="text-[#174A3A] dark:text-[#A8C7B8] font-mono">Team {record.team_number}</span>
            </h3>
          </div>
          <button
            id="close-qr-modal-btn"
            onClick={onClose}
            className="p-1 rounded-md text-[#68736D] hover:text-[#1F2522] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Chips */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E]">
            <span className="text-[10px] uppercase font-mono text-[#68736D] block">Rating</span>
            <span className="text-lg font-semibold font-mono text-[#174A3A] dark:text-[#A8C7B8]">{record.overall_rating}</span>
          </div>
          <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E]">
            <span className="text-[10px] uppercase font-mono text-[#68736D] block">Fuel</span>
            <span className="text-lg font-semibold font-mono text-[#1F2522] dark:text-[#E7ECE9]">
              {(record.auto_fuel_scored || 0) + (record.teleop_fuel_scored || 0)}
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-[#F7F6F2] dark:bg-[#1E2422] border border-[#E3E4DF] dark:border-[#29312E]">
            <span className="text-[10px] uppercase font-mono text-[#68736D] block">Driver Skill</span>
            <span className="text-lg font-semibold font-mono text-[#1F2522] dark:text-[#E7ECE9]">
              {'★'.repeat(record.driver_skill || 3)}
            </span>
          </div>
        </div>

        {/* QR Code Container */}
        <div className="flex flex-col items-center justify-center p-4 bg-[#F7F6F2] dark:bg-[#1E2422] rounded-lg border border-[#E3E4DF] dark:border-[#29312E]">
          <div className="p-2.5 bg-white rounded border border-[#E3E4DF]">
            <QRCodeSVG
              id="scout-qr-code-svg"
              value={jsonString}
              size={220}
              level="M"
              includeMargin={true}
            />
          </div>
          <span className="text-[11px] font-mono text-[#68736D] mt-2">
            Hold up to pit lead scanner or camera
          </span>
        </div>

        {/* Info */}
        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[#E7F0EA] dark:bg-[#1A2E26] text-[#174A3A] dark:text-[#A8C7B8] text-xs">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span className="font-mono text-[11px]">Stored locally in device memory</span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 pt-1">
          <button
            id="copy-json-btn"
            onClick={handleCopy}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white dark:bg-[#181D1B] border border-[#E3E4DF] dark:border-[#29312E] text-xs font-medium text-[#1F2522] dark:text-[#E7ECE9] hover:bg-[#F2F1EC] transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#174A3A] dark:text-[#A8C7B8]" /> : <Copy className="w-3.5 h-3.5 text-[#68736D]" />}
            <span>{copied ? 'Copied' : 'Copy JSON'}</span>
          </button>
          <button
            id="download-qr-btn"
            onClick={handleDownload}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#174A3A] hover:bg-[#133E31] text-white text-xs font-medium transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save Image</span>
          </button>
        </div>

      </div>
    </div>
  );
};
