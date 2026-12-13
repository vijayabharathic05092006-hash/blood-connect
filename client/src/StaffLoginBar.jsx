import { API_URL } from './api';
import { useState, useEffect } from 'react';
import axios from 'axios';

function StaffLoginBar({ staffUser, setStaffUser }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post(`${API_URL}/api/auth/login`, { username, password });
      localStorage.setItem('bc_token', res.data.token);
      localStorage.setItem('bc_user', JSON.stringify(res.data.user));
      axios.defaults.headers.common['Authorization'] = 'Bearer ' + res.data.token;
      setStaffUser(res.data.user);
      setUsername('');
      setPassword('');
    } catch (err) {
      alert(err.response?.data?.error || 'Invalid Staff ID or Password.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('bc_token');
    localStorage.removeItem('bc_user');
    delete axios.defaults.headers.common['Authorization'];
    setStaffUser(null);
  };

  if (staffUser) {
    return (
      <div
        style={{
          background: '#f1f5f9',
          border: '1px solid #cbd5e1',
          borderRadius: '10px',
          padding: '12px 16px',
          marginBottom: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px'
        }}
      >
        <div style={{ fontSize: '13.5px', color: '#0f172a' }}>
          <span
            style={{
              display: 'inline-block',
              width: '9px',
              height: '9px',
              borderRadius: '50%',
              background: isOnline ? '#16a34a' : '#eab308',
              marginRight: '8px'
            }}
          />
          Logged in as <strong>{staffUser.name}</strong> ({staffUser.role})
        </div>
        <button
          type="button"
          onClick={handleLogout}
          style={{
            width: 'auto',
            marginTop: 0,
            padding: '6px 14px',
            background: '#dc2626',
            color: '#fff',
            border: 'none',
            borderRadius: '6px',
            fontSize: '12.5px',
            fontWeight: 600,
            cursor: 'pointer'
          }}
        >
          Logout
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        background: '#f8fafc',
        border: '1.5px solid #cbd5e1',
        borderRadius: '12px',
        padding: '20px',
        marginBottom: '20px'
      }}
    >
      <div className="section-title" style={{ marginTop: 0 }}>
        Authorized Medical Officer & Camp Staff Login
      </div>
      <p style={{ fontSize: '13.5px', color: '#475569', marginBottom: '14px' }}>
        Please sign in with your staff credentials to record vitals, link blood bags, or verify patient requests.
      </p>

      <form onSubmit={handleLogin}>
        <div className="grid-2">
          <div className="form-group">
            <label>Staff / Doctor ID</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter Staff ID"
              required
            />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter Password"
              required
            />
          </div>
        </div>
        <button type="submit" className="submit-btn" style={{ marginTop: '4px' }}>
          Sign In as Staff
        </button>
      </form>
    </div>
  );
}

export default StaffLoginBar;

