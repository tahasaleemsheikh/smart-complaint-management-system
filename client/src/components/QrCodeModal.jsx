import { useState, useRef } from 'react';
import Modal from './Modal';

export default function QrCodeModal({ open, onClose, defaultLocation = 'Room 204' }) {
  const [location, setLocation] = useState(defaultLocation);
  const [copied, setCopied] = useState(false);
  const printRef = useRef(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
  const targetUrl = `${origin}/complaints/new?location=${encodeURIComponent(location.trim())}`;
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(
    targetUrl
  )}&margin=10`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Complaint QR Placard - ${location}</title>
          <style>
            @page { size: portrait; margin: 20mm; }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
              text-align: center;
              padding: 40px 20px;
              color: #111;
            }
            .card {
              border: 3px solid #2a78d6;
              border-radius: 16px;
              padding: 40px 30px;
              max-width: 450px;
              margin: 0 auto;
            }
            h1 { font-size: 28px; margin: 0 0 8px; color: #2a78d6; }
            .location { font-size: 36px; font-weight: 800; margin: 15px 0 25px; }
            .qr { width: 220px; height: 220px; margin: 0 auto 20px; }
            p { font-size: 16px; color: #555; margin: 6px 0; }
            .badge { display: inline-block; background: #e8f1fd; color: #2a78d6; padding: 6px 14px; border-radius: 20px; font-weight: 600; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="card">
            <h1>Campus Maintenance</h1>
            <div class="badge">Scan to Report an Issue</div>
            <div class="location">📍 ${location}</div>
            <img class="qr" src="${qrImageUrl}" alt="QR Code" />
            <p><strong>Point your camera to report a problem.</strong></p>
            <p>Electricity • Plumbing • Internet • AC • Furniture</p>
          </div>
          <script>
            window.onload = () => { window.print(); window.close(); };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Location QR Poster Generator"
      description="Print door posters for rooms or labs so residents can report issues in seconds."
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <button type="button" className="btn btn-ghost" onClick={copyLink}>
            {copied ? '✓ Link Copied!' : 'Copy Direct Link'}
          </button>
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Close
            </button>
            <button type="button" className="btn btn-primary" onClick={handlePrint}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="6 9 6 2 18 2 18 9" />
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <rect x="6" y="14" width="12" height="8" />
              </svg>
              Print Placard
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="qr-location-input">
            Room / Area Name
          </label>
          <input
            id="qr-location-input"
            type="text"
            className="input"
            placeholder="e.g. Room 204, Computer Lab 2, Library 3rd Floor"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </div>

        <div
          ref={printRef}
          className="flex flex-col items-center justify-center rounded-xl border border-[color:var(--hairline)] bg-[color:var(--surface-sunken)] p-6 text-center"
        >
          <span className="rounded-full bg-[color:var(--accent-wash)] px-3 py-1 text-xs font-semibold text-[color:var(--accent)]">
            Campus Maintenance QR
          </span>
          <h3 className="mt-2 text-xl font-bold tracking-tight text-[color:var(--text-primary)]">
            📍 {location || 'Select Location'}
          </h3>

          <div className="mt-4 rounded-xl bg-white p-3 shadow-sm">
            <img
              src={qrImageUrl}
              alt={`QR code for ${location}`}
              className="h-44 w-44 object-contain"
            />
          </div>

          <p className="mt-3 text-xs text-[color:var(--text-muted)]">
            Scanning this QR code opens the complaint form with{' '}
            <strong className="text-[color:var(--text-secondary)]">{location || 'this location'}</strong>{' '}
            pre-filled.
          </p>
        </div>
      </div>
    </Modal>
  );
}
