import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, useNavigate, Navigate } from 'react-router-dom';
import axios from 'axios';
import { LayoutDashboard, UserCheck, BookOpen, Activity, AlertCircle, CheckCircle, LogOut, Edit, List as ListIcon } from 'lucide-react';
import './index.css';

const API_BASE_URL = 'http://localhost:8000/api';

// Set up Axios interceptor for JWT
axios.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const Navbar = ({ user, handleLogout }) => {
  const location = useLocation();
  if (!user) return null;
  
  return (
    <nav className="navbar">
      <div className="nav-brand">
        <Activity color="#6366f1" size={28} />
        <span>LearnLytix</span>
      </div>
      <div className="nav-links" style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
        {(user.role === 'admin' || user.role === 'teacher') && (
          <Link to="/" className={location.pathname === '/' ? 'active' : ''}>Dashboard</Link>
        )}
        <Link to="/student" className={location.pathname.startsWith('/student') ? 'active' : ''}>Portal (Search IDs)</Link>
        {user.role === 'student' && (
          <Link to="/simulator" className={location.pathname === '/simulator' ? 'active' : ''}>Simulator</Link>
        )}
        {user.role === 'admin' && (
          <Link to="/admin" className={location.pathname === '/admin' ? 'active' : ''}>Admin Manage</Link>
        )}
        <div style={{ marginLeft: '20px', padding: '6px 12px', background: 'rgba(255,255,255,0.1)', borderRadius: '20px', fontSize: '13px' }}>
          Role: <strong style={{ textTransform: 'capitalize' }}>{user.role}</strong> ({user.username})
        </div>
        <button onClick={handleLogout} className="btn" style={{ background: 'transparent', padding: '5px' }}>
          <LogOut size={20} color="var(--danger)" />
        </button>
      </div>
    </nav>
  );
};

const AuthPage = ({ setUser }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({ username: '', password: '', role: 'student' });
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleAuth = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (isLogin) {
        const res = await axios.post(`${API_BASE_URL}/auth/login`, { username: formData.username, password: formData.password });
        localStorage.setItem('token', res.data.token);
        setUser({ username: res.data.username, role: res.data.role });
        navigate('/student');
      } else {
        await axios.post(`${API_BASE_URL}/auth/register`, formData);
        setIsLogin(true);
        setError('Registration successful! Please login.');
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Authentication failed');
    }
  };

  return (
    <div className="app-container" style={{ justifyContent: 'center', alignItems: 'center', minHeight: '100vh', display: 'flex' }}>
      <div className="glass-panel" style={{ width: '100%', maxWidth: '400px' }}>
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <Activity color="#6366f1" size={48} style={{ margin: '0 auto' }} />
          <h2 style={{ marginTop: '16px' }}>{isLogin ? 'Sign In' : 'Create Account'}</h2>
        </div>
        
        {error && <div style={{ padding: '12px', background: 'rgba(239, 68, 68, 0.2)', color: 'var(--danger)', borderRadius: '8px', marginBottom: '20px' }}>{error}</div>}

        <form onSubmit={handleAuth}>
          <div className="form-group">
            <label>Username</label>
            <input className="input" type="text" required value={formData.username} onChange={e => setFormData({...formData, username: e.target.value})} />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input className="input" type="password" required value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} />
          </div>
          {!isLogin && (
            <div className="form-group">
              <label>Role</label>
              <select className="input" value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})}>
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          )}
          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '10px' }}>
            {isLogin ? 'Login' : 'Register'}
          </button>
        </form>
        <div style={{ textAlign: 'center', marginTop: '20px' }}>
          <a href="#" onClick={(e) => { e.preventDefault(); setIsLogin(!isLogin); setError(''); }}>
            {isLogin ? "Don't have an account? Sign up" : "Already have an account? Log in"}
          </a>
        </div>
      </div>
    </div>
  );
};

const AdminPanel = () => {
  const [activities, setActivities] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});

  useEffect(() => {
    fetchActivities();
  }, []);

  const fetchActivities = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/activities/raw`);
      setActivities(res.data);
    } catch(err) {
      console.error(err);
    }
  };

  const startEdit = (act) => {
    setEditingId(act._id);
    setEditForm({ course_id: act.course_id, activity_type: act.activity_type, score: act.score || '', time_spent_minutes: act.time_spent_minutes || '' });
  };

  const saveEdit = async () => {
    try {
      await axios.put(`${API_BASE_URL}/activities/${editingId}`, {
         course_id: editForm.course_id,
         activity_type: editForm.activity_type,
         score: editForm.score ? Number(editForm.score) : null,
         time_spent_minutes: editForm.time_spent_minutes ? Number(editForm.time_spent_minutes) : null
      });
      setEditingId(null);
      fetchActivities();
    } catch(err) {
      alert('Edit failed');
    }
  };

  return (
    <div className="animate-fade-in">
       <div className="section-header">
        <h2><ListIcon /> Global Database Sandbox (Admin)</h2>
      </div>
      <div className="glass-panel" style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--panel-border)' }}>
              <th style={{ padding: '12px' }}>ID</th>
              <th style={{ padding: '12px' }}>Student</th>
              <th style={{ padding: '12px' }}>Course</th>
              <th style={{ padding: '12px' }}>Type</th>
              <th style={{ padding: '12px' }}>Score</th>
              <th style={{ padding: '12px' }}>Time (m)</th>
              <th style={{ padding: '12px' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {activities.map(act => (
              <tr key={act._id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                <td style={{ padding: '12px', fontSize: '12px' }}>{act._id}</td>
                <td style={{ padding: '12px' }}>{act.student_id}</td>
                <td style={{ padding: '12px' }}>
                  {editingId === act._id ? <input className="input" value={editForm.course_id} onChange={e=>setEditForm({...editForm, course_id: e.target.value})} /> : act.course_id}
                </td>
                <td style={{ padding: '12px' }}>
                  {editingId === act._id ? <input className="input" value={editForm.activity_type} onChange={e=>setEditForm({...editForm, activity_type: e.target.value})} /> : act.activity_type}
                </td>
                <td style={{ padding: '12px' }}>
                  {editingId === act._id ? <input type="number" className="input" value={editForm.score} onChange={e=>setEditForm({...editForm, score: e.target.value})} /> : (act.score || '-')}
                </td>
                <td style={{ padding: '12px' }}>
                  {editingId === act._id ? <input type="number" className="input" value={editForm.time_spent_minutes} onChange={e=>setEditForm({...editForm, time_spent_minutes: e.target.value})} /> : (act.time_spent_minutes || '-')}
                </td>
                <td style={{ padding: '12px' }}>
                  {editingId === act._id ? (
                    <button onClick={saveEdit} className="btn badge-success" style={{ padding: '6px 12px' }}>Save</button>
                  ) : (
                    <button onClick={() => startEdit(act)} className="btn badge-warning" style={{ padding: '6px 12px' }}><Edit size={14}/> Edit</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const Dashboard = () => {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSummary = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/dashboard/summary`);
        setSummary(response.data);
      } catch (error) {
        console.error("Failed to fetch dashboard summary", error);
      } finally {
        setLoading(false);
      }
    };
    fetchSummary();
  }, []);

  if (loading) return <div className="app-container"><p>Loading...</p></div>;

  return (
    <div className="animate-fade-in">
      <div className="section-header">
        <h2><LayoutDashboard /> Global Platform Analytics</h2>
      </div>
      
      {summary ? (
        <div className="dashboard-grid">
          <div className="glass-panel stat-card">
            <div className="stat-icon"><Activity size={24} /></div>
            <span className="stat-title">Total Records Processing</span>
            <span className="stat-value">{summary.total_records}</span>
          </div>
          <div className="glass-panel stat-card">
            <div className="stat-icon"><UserCheck size={24} /></div>
            <span className="stat-title">Active Students</span>
            <span className="stat-value">{summary.active_students}</span>
          </div>
          <div className="glass-panel stat-card">
            <div className="stat-icon"><BookOpen size={24} /></div>
            <span className="stat-title">Platform Avg. Score</span>
            <span className="stat-value">{summary.overall_average_score}%</span>
          </div>
        </div>
      ) : (
        <div className="glass-panel"><p>Unable to fetch API.</p></div>
      )}
    </div>
  );
};

const StudentPortal = ({ user }) => {
  const [studentId, setStudentId] = useState(user.username); // Default to their username
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const fetchStudentData = async (e) => {
    if (e) e.preventDefault();
    if (!studentId.trim()) return;
    
    setLoading(true);
    setSearched(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/analytics/${studentId}`);
      setAnalytics(response.data);
    } catch (error) {
      console.error(error);
      setAnalytics(null);
    } finally {
      setLoading(false);
    }
  };

  // Auto-fetch if student
  useEffect(() => {
    if (user.role === 'student' && !searched) {
      fetchStudentData();
    }
  }, []);

  return (
    <div className="animate-fade-in">
      <div className="section-header">
        <h2><UserCheck /> Student Analytics Portal</h2>
      </div>

      <div className="glass-panel" style={{ marginBottom: '40px' }}>
        <form onSubmit={fetchStudentData} style={{ display: 'flex', gap: '16px', alignItems: 'flex-end' }}>
          <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
            <label>Student ID Lookup (You can search your friend's ID!)</label>
            <input 
              type="text" 
              className="input" 
              placeholder="e.g. STU123" 
              value={studentId} 
              onChange={(e) => setStudentId(e.target.value)} 
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Searching...' : 'Analyze'}
          </button>
        </form>
      </div>

      {searched && !loading && analytics && (
        <div className="dashboard-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div className="glass-panel stat-card">
               <span className="stat-title">Student Performance ({analytics.student_id})</span>
               <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px' }}>
                  <div>
                    <p style={{ color: 'var(--text-secondary)' }}>Avg. Score</p>
                    <p style={{ fontSize: '24px', fontWeight: 'bold' }}>{analytics.average_score}%</p>
                  </div>
                  <div>
                    <p style={{ color: 'var(--text-secondary)' }}>Time Spent</p>
                    <p style={{ fontSize: '24px', fontWeight: 'bold' }}>{analytics.total_time_spent_minutes} mins</p>
                  </div>
                  <div>
                    <p style={{ color: 'var(--text-secondary)' }}>Activities</p>
                    <p style={{ fontSize: '24px', fontWeight: 'bold' }}>{analytics.total_activities}</p>
                  </div>
               </div>
            </div>

            <div className="glass-panel">
              <h3 style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CheckCircle color="var(--success)" size={20} /> AI Recommendations
              </h3>
              <ul className="recommendation-list">
                {analytics.recommendations && analytics.recommendations.map((rec, i) => (
                  <li key={i} className="recommendation-item">
                    <AlertCircle size={18} color="var(--accent-color)" style={{ marginTop: '2px' }} />
                    <p>{rec}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="glass-panel">
             <h3 style={{ marginBottom: '16px' }}>Recent Activity Feed</h3>
             {analytics.recent_activities && analytics.recent_activities.length > 0 ? (
               <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                 {analytics.recent_activities.map((act, i) => (
                   <div key={i} style={{ padding: '12px', background: 'rgba(255,255,255,0.05)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between' }}>
                     <div>
                       <strong>{act.type.replace('_', ' ').toUpperCase()} ({act.course_id})</strong>
                       <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{new Date(act.date).toLocaleString()}</p>
                     </div>
                     {act.score !== null && (
                       <span className={`badge ${act.score > 70 ? 'badge-success' : 'badge-danger'}`} style={{ alignSelf: 'center' }}>
                         Score: {act.score}
                       </span>
                     )}
                   </div>
                 ))}
               </div>
             ) : (
               <p>No recent activities found.</p>
             )}
          </div>
        </div>
      )}
    </div>
  );
};

const Simulator = () => {
  const [formData, setFormData] = useState({
    student_id: 'john_doe',
    course_id: 'CS101',
    activity_type: 'quiz',
    score: 85,
    time_spent_minutes: 30
  });
  const [message, setMessage] = useState('');

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.type === 'number' ? Number(e.target.value) : e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_BASE_URL}/activities/`, formData);
      setMessage('Activity simulated successfully! Data ingested.');
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      setMessage('Failed to inject data.');
    }
  };

  return (
    <div className="animate-fade-in">
       <div className="section-header">
        <h2><Activity /> Real-Time Event Simulator</h2>
      </div>
      <div className="glass-panel" style={{ maxWidth: '600px', margin: '0 auto' }}>
        <p style={{ marginBottom: '24px', color: 'var(--text-secondary)' }}>
          Inject simulated LMS events into the learning analytics platform. Only Students have access to this.
        </p>
        {message && <div style={{ padding: '12px', background: 'rgba(34, 197, 94, 0.2)', color: 'var(--success)', borderRadius: '8px', marginBottom: '20px' }}>{message}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group"><label>Student ID (Username)</label><input name="student_id" className="input" value={formData.student_id} onChange={handleChange} required /></div>
          <div className="form-group"><label>Course ID</label><input name="course_id" className="input" value={formData.course_id} onChange={handleChange} required /></div>
          <div className="form-group"><label>Activity Type</label>
            <select name="activity_type" className="input" value={formData.activity_type} onChange={handleChange}>
              <option value="quiz">Quiz</option>
              <option value="video_watched">Video Watched</option>
              <option value="assignment_submission">Assignment Submission</option>
              <option value="reading">Reading Module</option>
            </select>
          </div>
          <div style={{ display: 'flex', gap: '16px' }}>
            <div className="form-group" style={{ flex: 1 }}><label>Score (optional)</label><input type="number" name="score" className="input" value={formData.score} onChange={handleChange} /></div>
            <div className="form-group" style={{ flex: 1 }}><label>Time Spent (minutes)</label><input type="number" name="time_spent_minutes" className="input" value={formData.time_spent_minutes} onChange={handleChange} /></div>
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '16px' }}>Simulate Event</button>
        </form>
      </div>
    </div>
  )
}

function AppContent() {
  const [user, setUser] = useState(() => {
    // Basic decode from token just for simple init if available
    const t = localStorage.getItem('token');
    try {
      return t ? { username: JSON.parse(atob(t.split('.')[1])).username, role: JSON.parse(atob(t.split('.')[1])).role } : null;
    } catch {
      return null;
    }
  });

  const handleLogout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  if (!user) {
    return <AuthPage setUser={setUser} />;
  }

  return (
    <div className="app-container" style={{ padding: 0 }}>
      <Navbar user={user} handleLogout={handleLogout} />
      <div style={{ padding: '40px' }}>
        <Routes>
          <Route path="/auth" element={<Navigate to="/student" />} />
          
          {/* Student routes */}
          <Route path="/student" element={<StudentPortal user={user} />} />
          
          {/* Student exclusively gets Simulator + their portal */}
          {user.role === 'student' && (
            <Route path="/simulator" element={<Simulator />} />
          )}
          
          {/* Admin and Teacher Restricted routes */}
          {(user.role === 'admin' || user.role === 'teacher') && (
            <>
              <Route path="/" element={<Dashboard />} />
            </>
          )}
          
          {/* Admin ONLY Restricted routes */}
          {user.role === 'admin' && (
            <Route path="/admin" element={<AdminPanel />} />
          )}
          
          {/* Catch all fallback based on role */}
          <Route path="*" element={<Navigate to={user.role === 'student' ? "/student" : "/"} />} />
        </Routes>
      </div>
    </div>
  );
}

function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}

export default App;
