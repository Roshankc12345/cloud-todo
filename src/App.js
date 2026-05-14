import React, { useState, useEffect } from 'react';
import { auth, db, googleProvider } from './firebase';
import { 
  signInWithPopup, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  onAuthStateChanged, 
  signOut 
} from 'firebase/auth';
import { 
  collection, 
  addDoc, 
  query, 
  onSnapshot, 
  deleteDoc, 
  doc, 
  updateDoc, 
  where, 
  orderBy,
  serverTimestamp
} from 'firebase/firestore';

function App() {
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLogin, setIsLogin] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [newTask, setNewTask] = useState('');
  const [taskDate, setTaskDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [editDate, setEditDate] = useState('');

  // Monitor Auth State
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Real-time Firestore Sync
  useEffect(() => {
    if (!user) {
      setTasks([]);
      return;
    }

    const q = query(
      collection(db, "tasks"),
      where("userId", "==", user.uid),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setTasks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => {
      console.error("Snapshot error, possibly missing index:", error);
      // Fallback if index isn't ready yet
      const fallbackQ = query(collection(db, "tasks"), where("userId", "==", user.uid));
      onSnapshot(fallbackQ, (s) => setTasks(s.docs.map(d => ({ id: d.id, ...d.data() }))));
    });

    return () => unsubscribe();
  }, [user]);

  // Auth Actions
  const handleAuth = async (e) => {
    e.preventDefault();
    try {
      if (isLogin) await signInWithEmailAndPassword(auth, email, password);
      else await createUserWithEmailAndPassword(auth, email, password);
    } catch (err) { alert(err.message); }
  };

  const handleGoogleLogin = async () => {
    try { await signInWithPopup(auth, googleProvider); } 
    catch (err) { alert(err.message); }
  };

  const handleLogout = () => signOut(auth);

  // Task Actions
  const addTask = async (e) => {
    e.preventDefault();
    if (!newTask.trim()) return;
    try {
      await addDoc(collection(db, "tasks"), {
        text: newTask,
        dueDate: taskDate,
        completed: false,
        userId: user.uid,
        createdAt: serverTimestamp()
      });
      setNewTask('');
      setTaskDate('');
    } catch (err) { alert(err.message); }
  };

  const toggleComplete = async (task) => {
    await updateDoc(doc(db, "tasks", task.id), { completed: !task.completed });
  };

  const startEdit = (task) => {
    setEditingId(task.id);
    setEditText(task.text);
    setEditDate(task.dueDate || '');
  };

  const saveEdit = async (id) => {
    if (!editText.trim()) return;
    await updateDoc(doc(db, "tasks", id), { 
      text: editText,
      dueDate: editDate
    });
    setEditingId(null);
  };

  const deleteTask = async (id) => {
    await deleteDoc(doc(db, "tasks", id));
  };

  if (loading) return <div className="text-center">Loading...</div>;

  return (
    <div className="glass-card">
      {!user ? (
        <form onSubmit={handleAuth}>
          <h1>Cloud To-Do</h1>
          <div className="form-group">
            <label>Email Address</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <button type="submit" className="btn-primary">{isLogin ? 'Sign In' : 'Register'}</button>
          
          <div style={{ margin: '1rem 0', textAlign: 'center', color: 'var(--text-muted)' }}>OR</div>
          
          <button type="button" onClick={handleGoogleLogin} className="btn-secondary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
            Continue with Google
          </button>

          <p className="text-center mt-4 cursor-pointer" onClick={() => setIsLogin(!isLogin)}>
            {isLogin ? "Don't have an account? Sign Up" : "Already have an account? Login"}
          </p>
        </form>
      ) : (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
            <h2>My Tasks</h2>
            <button onClick={handleLogout} className="btn-secondary" style={{ width: 'auto', padding: '8px 16px', marginTop: 0 }}>
              Logout
            </button>
          </div>

          <form onSubmit={addTask} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', gap: '10px' }}>
              <input 
                type="text" 
                placeholder="What needs to be done?" 
                value={newTask} 
                onChange={(e) => setNewTask(e.target.value)} 
                style={{ flex: 2 }}
              />
              <input 
                type="datetime-local" 
                value={taskDate} 
                onChange={(e) => setTaskDate(e.target.value)} 
                style={{ flex: 1 }}
              />
            </div>
            <button type="submit" className="btn-primary">Add Task</button>
          </form>

          <ul className="task-list">
            {tasks.map(task => (
              <li key={task.id} className="task-item">
                {editingId === task.id ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input type="text" value={editText} onChange={(e) => setEditText(e.target.value)} style={{ flex: 2 }} />
                      <input type="datetime-local" value={editDate} onChange={(e) => setEditDate(e.target.value)} style={{ flex: 1 }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                      <button onClick={() => saveEdit(task.id)} className="btn-primary" style={{ width: 'auto', padding: '6px 12px' }}>Save</button>
                      <button onClick={() => setEditingId(null)} className="btn-secondary" style={{ width: 'auto', padding: '6px 12px', marginTop: 0 }}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                      <span className={`task-text ${task.completed ? 'completed' : ''}`}>{task.text}</span>
                      {task.dueDate && (
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                          📅 {new Date(task.dueDate).toLocaleString()}
                        </span>
                      )}
                    </div>
                    <div className="task-actions">
                      <button onClick={() => startEdit(task)} className="icon-btn">✏️</button>
                      <button onClick={() => toggleComplete(task)} className={`icon-btn complete-btn ${task.completed ? 'active' : ''}`}>
                        {task.completed ? '✓' : '○'}
                      </button>
                      <button onClick={() => deleteTask(task.id)} className="icon-btn delete-btn">🗑</button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default App;
