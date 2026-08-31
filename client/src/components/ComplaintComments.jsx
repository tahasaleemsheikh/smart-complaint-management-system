import { useState, useEffect, useCallback } from 'react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';
import Spinner from './Spinner';
import { formatDate, initials } from '../lib/format';

export default function ComplaintComments({ complaintId, isReporter, canComment = true, userRole }) {
  const { socket, pushToast } = useSocket();
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [text, setText] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchComments();

    // Listen for real-time comment updates
    const handleComment = ({ complaintId: cid, comment }) => {
      if (cid === complaintId) {
        setComments((prev) => [...prev, comment]);
      }
    };

    if (socket) {
      socket.on('complaint:comment', handleComment);
      return () => socket.off('complaint:comment', handleComment);
    }
  }, [complaintId, socket]);

  const fetchComments = async () => {
    try {
      setLoading(true);
      const { data } = await api.get(`/complaints/${complaintId}/comments`);
      setComments(data.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load comments');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;

    try {
      setSubmitting(true);
      const { data } = await api.post(`/complaints/${complaintId}/comments`, {
        text: text.trim(),
        isInternal,
      });
      setComments((prev) => [...prev, data.data]);
      setText('');
      setIsInternal(false);
      pushToast({ message: 'Comment added', type: 'status' });
    } catch (err) {
      setError(err.message || 'Failed to add comment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId) => {
    if (!window.confirm('Delete this comment?')) return;

    try {
      await api.delete(`/complaints/${complaintId}/comments/${commentId}`);
      setComments((prev) =>
        prev.map((c) => (c._id === commentId ? { ...c, text: '[deleted]' } : c))
      );
    } catch (err) {
      setError(err.message || 'Failed to delete comment');
    }
  };

  return (
    <div className="space-y-4">
      <h3 className="font-semibold">Comments & Updates</h3>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {loading ? (
        <div className="flex justify-center py-6">
          <Spinner size={20} />
        </div>
      ) : (
        <>
          {/* Comments list */}
          <div className="space-y-3 max-h-[400px] overflow-y-auto">
            {comments.length === 0 ? (
              <p className="text-sm text-[color:var(--text-muted)] py-6 text-center">
                No comments yet. {canComment ? 'Be the first to comment.' : ''}
              </p>
            ) : (
              comments.map((comment) => (
                <div key={comment._id} className="border-l-2 border-[color:var(--accent-wash)] pl-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs font-semibold"
                        style={{ background: 'var(--accent-wash)', color: 'var(--accent)' }}
                      >
                        {initials(comment.author?.name || 'Unknown')}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {comment.author?.name || 'Unknown'}
                          {comment.visibility === 'internal' ? (
                            <span className="ml-2 text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded">
                              Internal
                            </span>
                          ) : null}
                        </p>
                        <p className="text-xs text-[color:var(--text-muted)]">
                          {formatDate(comment.createdAt)}
                        </p>
                      </div>
                    </div>
                  </div>
                  <p className="text-sm mt-2 text-[color:var(--text-1)] whitespace-pre-wrap break-words">
                    {comment.text}
                  </p>
                </div>
              ))
            )}
          </div>

          {/* Comment form */}
          {canComment && (
            <form onSubmit={handleSubmit} className="border-t border-[color:var(--hairline)] pt-3 mt-4 space-y-2">
              <textarea
                className="input min-h-[80px] resize-none"
                placeholder="Add a comment..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={3}
              />

              {(userRole === 'admin' || userRole === 'staff') && (
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      checked={isInternal}
                      onChange={(e) => setIsInternal(e.target.checked)}
                      className="checkbox checkbox-sm"
                    />
                    <span>Staff internal note only</span>
                  </label>
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={!text.trim() || submitting}
              >
                {submitting ? <Spinner size={12} /> : null}
                Post comment
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
