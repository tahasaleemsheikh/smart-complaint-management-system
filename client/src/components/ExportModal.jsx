import { useState } from 'react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';
import Spinner from './Spinner';

/**
 * Modal for exporting complaints to CSV, Excel, or PDF.
 */
export default function ExportModal({ isOpen, filters = {}, onClose }) {
  const { pushToast } = useSocket();
  const [format, setFormat] = useState('csv'); // 'csv', 'excel', 'pdf'
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const handleExport = async () => {
    setError('');
    setExporting(true);

    try {
      // Clean undefined or empty filters
      const cleanFilters = Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== '' && v !== null && v !== undefined)
      );

      const response = await api.get(`/export/complaints/${format}`, {
        params: cleanFilters,
        responseType: 'blob',
      });

      // Get file name from content-disposition header
      const contentDisposition = response.headers['content-disposition'];
      let filename = `complaints_export_${new Date().toISOString().slice(0, 10)}.${format === 'excel' ? 'xlsx' : format}`;
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="?([^"]+)"?/);
        if (match && match[1]) filename = match[1];
      }

      // Create blob and trigger download
      const blob = new Blob([response.data]);
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);

      pushToast({ message: 'Export downloaded successfully', type: 'status' });
      onClose();
    } catch (err) {
      setError(err.message || 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="card max-w-md w-full mx-4">
        <div className="card-head flex items-center justify-between">
          <h2 className="text-lg font-semibold">Export Complaints</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-[color:var(--text-muted)] hover:text-[color:var(--text-1)]"
          >
            ✕
          </button>
        </div>

        <div className="space-y-4 p-4">
          {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</p>}

          {/* Format selection */}
          <div className="space-y-2">
            <label className="block text-sm font-medium">File Format</label>
            <div className="space-y-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="format"
                  value="csv"
                  checked={format === 'csv'}
                  onChange={(e) => setFormat(e.target.value)}
                  className="radio radio-sm"
                />
                <div>
                  <span className="text-sm font-medium">CSV (Comma-Separated Values)</span>
                  <p className="text-xs text-[color:var(--text-muted)]">
                    Open in Excel, Google Sheets, or any spreadsheet app
                  </p>
                </div>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="format"
                  value="excel"
                  checked={format === 'excel'}
                  onChange={(e) => setFormat(e.target.value)}
                  className="radio radio-sm"
                />
                <div>
                  <span className="text-sm font-medium">Excel (.xlsx)</span>
                  <p className="text-xs text-[color:var(--text-muted)]">
                    Formatted workbook with colors and auto-fit columns
                  </p>
                </div>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="format"
                  value="pdf"
                  checked={format === 'pdf'}
                  onChange={(e) => setFormat(e.target.value)}
                  className="radio radio-sm"
                />
                <div>
                  <span className="text-sm font-medium">PDF</span>
                  <p className="text-xs text-[color:var(--text-muted)]">
                    Print-friendly report with summary
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Filter summary */}
          {Object.keys(filters).length > 0 && (
            <div className="text-xs text-[color:var(--text-muted)] bg-[color:var(--bg-2)] p-2 rounded">
              {`Exporting ${Object.keys(filters).length} filter(s) applied`}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-2 border-t border-[color:var(--hairline)]">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost btn-sm flex-1"
              disabled={exporting}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="btn btn-primary btn-sm flex-1"
              disabled={exporting}
            >
              {exporting ? <Spinner size={12} /> : null}
              Download
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
