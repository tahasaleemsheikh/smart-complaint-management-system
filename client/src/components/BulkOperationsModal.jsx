import { useState, useCallback, useEffect } from 'react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';
import Spinner from './Spinner';

/**
 * Modal for bulk operations on selected complaints.
 * Supports bulk assign, bulk status update, and bulk priority update.
 */
export default function BulkOperationsModal({ isOpen, complaints, onClose, onSuccess }) {
  const { pushToast } = useSocket();
  const [mode, setMode] = useState('assign'); // 'assign', 'status', 'priority'
  const [staffId, setStaffId] = useState('');
  const [newStatus, setNewStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [remark, setRemark] = useState('');
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(false);
  const [staffLoading, setStaffLoading] = useState(false);
  const [error, setError] = useState('');

  // Fetch staff list when modal opens
  const fetchStaff = useCallback(async () => {
    if (!isOpen) return;
    setStaffLoading(true);
    try {
      const { data } = await api.get('/users', { params: { role: 'staff', limit: 100 } });
      setStaff(data.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load staff');
    } finally {
      setStaffLoading(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      fetchStaff();
    }
  }, [isOpen, fetchStaff]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const complaintIds = complaints.map((c) => c._id);

      let result;
      if (mode === 'assign') {
        if (!staffId) throw new Error('Please select a staff member');
        result = await api.put('/complaints/bulk/assign', { complaintIds, staffId });
      } else if (mode === 'status') {
        if (!newStatus) throw new Error('Please select a new status');
        result = await api.put('/complaints/bulk/status', { complaintIds, newStatus, remark });
      } else if (mode === 'priority') {
        if (!priority) throw new Error('Please select a priority');
        result = await api.put('/complaints/bulk/priority', { complaintIds, priority });
      }

      const { modified, failed } = result.data.data;
      const message = `Updated ${modified} complaint(s)${failed ? ` (${failed} failed)` : ''}`;
      pushToast({ message, type: 'success' });

      // Reset form
      setStaffId('');
      setNewStatus('');
      setPriority('');
      setRemark('');
      setMode('assign');

      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.message || 'Operation failed');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="card max-w-md w-full mx-4">
        <div className="card-head flex items-center justify-between">
          <h2 className="text-lg font-semibold">Bulk Operations</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-[color:var(--text-muted)] hover:text-[color:var(--text-1)]"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-4">
          {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</p>}

          {/* Mode selection */}
          <div className="space-y-2">
            <label className="block text-sm font-medium">Operation</label>
            <div className="space-y-1">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="mode"
                  value="assign"
                  checked={mode === 'assign'}
                  onChange={(e) => setMode(e.target.value)}
                  className="radio radio-sm"
                />
                <span className="text-sm">Assign to staff</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="mode"
                  value="status"
                  checked={mode === 'status'}
                  onChange={(e) => setMode(e.target.value)}
                  className="radio radio-sm"
                />
                <span className="text-sm">Update status</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="mode"
                  value="priority"
                  checked={mode === 'priority'}
                  onChange={(e) => setMode(e.target.value)}
                  className="radio radio-sm"
                />
                <span className="text-sm">Update priority</span>
              </label>
            </div>
          </div>

          {/* Assign mode */}
          {mode === 'assign' && (
            <div className="space-y-2">
              <label className="block text-sm font-medium">Staff Member</label>
              {staffLoading ? (
                <div className="flex justify-center py-2">
                  <Spinner size={16} />
                </div>
              ) : (
                <select
                  value={staffId}
                  onChange={(e) => setStaffId(e.target.value)}
                  className="input input-sm"
                >
                  <option value="">Select staff member...</option>
                  {staff.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name} ({s.department})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Status mode */}
          {mode === 'status' && (
            <div className="space-y-2">
              <label className="block text-sm font-medium">New Status</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="input input-sm"
              >
                <option value="">Select status...</option>
                <option value="pending">Pending</option>
                <option value="assigned">Assigned</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
                <option value="rejected">Rejected</option>
              </select>

              <label className="block text-sm font-medium mt-2">Remark (optional)</label>
              <textarea
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                className="textarea textarea-sm text-xs"
                placeholder="Add a note about this status change..."
                rows={2}
                maxLength={500}
              />
            </div>
          )}

          {/* Priority mode */}
          {mode === 'priority' && (
            <div className="space-y-2">
              <label className="block text-sm font-medium">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="input input-sm"
              >
                <option value="">Select priority...</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          )}

          {/* Summary */}
          <div className="text-xs text-[color:var(--text-muted)] bg-[color:var(--bg-2)] p-2 rounded">
            {complaints.length} complaint(s) selected
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-2 border-t border-[color:var(--hairline)]">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost btn-sm flex-1"
              disabled={loading}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm flex-1" disabled={loading}>
              {loading ? <Spinner size={12} /> : null}
              Apply
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
