import React, { useCallback, useEffect, useState } from 'react';
import { API_URL } from '../config';

const CallHistory = ({ token, onClose }) => {
  const [calls, setCalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stats, setStats] = useState(null);
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(20);
  const [offset, setOffset] = useState(0);

  const fetchCallHistory = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetch(`${API_URL}/api/calls/history?limit=${limit}&offset=${offset}&type=${filter}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setCalls(data.calls);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filter, limit, offset, token]);

  const fetchCallStats = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/calls/stats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStats(data);
    } catch (err) {
      console.error('Error fetching stats:', err);
    }
  }, [token]);

  useEffect(() => {
    fetchCallHistory();
    fetchCallStats();
  }, [fetchCallHistory, fetchCallStats]);

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffHours = Math.floor((now - date) / (1000 * 60 * 60));
    
    if (diffHours < 1) {
      const diffMins = Math.floor((now - date) / (1000 * 60));
      return `${diffMins} min ago`;
    } else if (diffHours < 24) {
      return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  const deleteCallRecord = async (callId) => {
    if (!window.confirm('Are you sure you want to delete this call record?')) return;
    
    try {
      const res = await fetch(`${API_URL}/api/calls/${callId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      fetchCallHistory();
    } catch (err) {
      alert('Error deleting call record: ' + err.message);
    }
  };

  return (
    <div className="telly-app">
      <div className="glass-panel" style={{ maxWidth: 600, margin: '20px auto', padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h2 style={{ margin: 0 }}>Call History</h2>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
            ✕
          </button>
        </div>

        {stats && (
          <div style={{ background: 'rgba(0,0,0,0.3)', borderRadius: 12, padding: 16, marginBottom: 20 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 24, fontWeight: 'bold', color: 'var(--primary)' }}>{stats.totalCalls}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Total Calls</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 24, fontWeight: 'bold', color: 'var(--success)' }}>
                  {Math.floor(stats.totalDuration / 60)}m
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Total Duration</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 24, fontWeight: 'bold', color: 'var(--accent)' }}>{stats.totalDataUsed} MB</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Data Used</div>
              </div>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
          <select 
            value={filter} 
            onChange={(e) => setFilter(e.target.value)}
            style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid var(--panel-border)', color: 'white', padding: 8, borderRadius: 8 }}
          >
            <option value="all">All Calls</option>
            <option value="incoming">Incoming</option>
            <option value="outgoing">Outgoing</option>
            <option value="missed">Missed</option>
          </select>
          <select 
            value={limit} 
            onChange={(e) => setLimit(parseInt(e.target.value))}
            style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid var(--panel-border)', color: 'white', padding: 8, borderRadius: 8 }}
          >
            <option value="10">10 per page</option>
            <option value="20">20 per page</option>
            <option value="50">50 per page</option>
          </select>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <div>Loading call history...</div>
          </div>
        ) : error ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--danger)' }}>
            {error}
          </div>
        ) : calls.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
            No call history found.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {calls.map((call) => (
              <div key={call.id} style={{ 
                background: 'rgba(255,255,255,0.05)', 
                border: '1px solid var(--panel-border)', 
                borderRadius: 12, 
                padding: 16,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ 
                    width: 40, 
                    height: 40, 
                    borderRadius: 20, 
                    background: 'var(--primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 16,
                    fontWeight: 'bold'
                  }}>
                    {call.contact.username[0].toUpperCase()}
                  </div>
                  <div>
                    <div style={{ fontWeight: 'bold' }}>{call.contact.username}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {call.type} • {formatDate(call.timestamp)}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 14, color: 'var(--text-muted)' }}>
                      {call.duration ? formatDuration(call.duration) : 'Missed'}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {call.dataUsed ? `${call.dataUsed} MB` : ''}
                    </div>
                  </div>
                  <button 
                    onClick={() => deleteCallRecord(call.id)}
                    style={{ 
                      background: 'transparent', 
                      border: 'none', 
                      color: 'var(--text-muted)', 
                      cursor: 'pointer',
                      padding: 8,
                      borderRadius: 8
                    }}
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {calls.length > 0 && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 20 }}>
            <button 
              onClick={() => setOffset(Math.max(0, offset - limit))}
              disabled={offset === 0}
              style={{ 
                background: 'rgba(255,255,255,0.1)', 
                border: '1px solid var(--panel-border)', 
                color: 'white', 
                padding: '8px 16px',
                borderRadius: 8,
                opacity: offset === 0 ? 0.5 : 1,
                cursor: offset === 0 ? 'not-allowed' : 'pointer'
              }}
            >
              Previous
            </button>
            <button 
              onClick={() => setOffset(offset + limit)}
              style={{ 
                background: 'rgba(255,255,255,0.1)', 
                border: '1px solid var(--panel-border)', 
                color: 'white', 
                padding: '8px 16px',
                borderRadius: 8
              }}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default CallHistory;
