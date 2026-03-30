import { useState, useEffect, useRef } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { html as langHtml } from '@codemirror/lang-html';
import { css as langCss } from '@codemirror/lang-css';
import { javascript as langJs } from '@codemirror/lang-javascript';
import {
  auth, db, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged,
  doc, getDoc, setDoc, query, collection, where, orderBy, getDocs, addDoc, serverTimestamp, deleteDoc
} from './firebase';

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [htmlCode, setHtmlCode] = useState(`<div class="container">\n    <h1>Hello, Nexus React!</h1>\n    <p>Start editing to see some magic happen.</p>\n    <button class="btn">Click Me!</button>\n</div>`);
  const [cssCode, setCssCode] = useState(`body {\n    font-family: system-ui, -apple-system, sans-serif;\n    display: flex;\n    justify-content: center;\n    align-items: center;\n    height: 100vh;\n    margin: 0;\n    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);\n    color: white;\n}\n\n.container {\n    text-align: center;\n    background: rgba(255, 255, 255, 0.1);\n    padding: 2.5rem 4rem;\n    border-radius: 16px;\n    backdrop-filter: blur(12px);\n    -webkit-backdrop-filter: blur(12px);\n    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);\n    border: 1px solid rgba(255, 255, 255, 0.1);\n}\n\n.btn {\n    background: white;\n    color: #764ba2;\n    border: none;\n    padding: 0.875rem 2rem;\n    border-radius: 8px;\n    font-size: 1.125rem;\n    font-weight: 600;\n    cursor: pointer;\n}`);
  const [jsCode, setJsCode] = useState(`const button = document.querySelector('.btn');\nbutton.addEventListener('click', () => {\n    alert('Button clicked!');\n});`);

  const [activeTab, setActiveTab] = useState('html');
  const [autoRun, setAutoRun] = useState(true);
  const [editorWidth, setEditorWidth] = useState(50);
  const [isResizing, setIsResizing] = useState(false);
  const iframeRef = useRef(null);

  const [isDashboardOpen, setIsDashboardOpen] = useState(false);
  const [dashboardView, setDashboardView] = useState('user'); // 'user' | 'admin'
  const [projectsList, setProjectsList] = useState([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);
  const [currentProjectId, setCurrentProjectId] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        checkAdminStatus(user.uid, user.email);
      } else {
        setIsAdmin(false);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (autoRun) {
      const timeout = setTimeout(runCode, 600);
      return () => clearTimeout(timeout);
    }
  }, [htmlCode, cssCode, jsCode, autoRun]);

  const checkAdminStatus = async (uid, email) => {
    try {
      const userRef = doc(db, 'users', uid);
      const userSnap = await getDoc(userRef);
      let role = 'user';

      if (userSnap.exists()) {
        role = userSnap.data().role;
      }

      // Change this string below to your actual Google login email to become an Admin!
      const myAdminEmail = "kartikeyakk2007@gmail.com";

      if (email === myAdminEmail && role !== 'admin') {
        // Auto-upgrade your existing account to admin
        role = 'admin';
        await setDoc(userRef, { role: 'admin' }, { merge: true });
      } else if (!userSnap.exists()) {
        // Create new user record
        await setDoc(userRef, { email, role });
      }

      setIsAdmin(role === 'admin');
    } catch (error) {
      console.error("Auth rule error", error);
    }
  };

  const login = async () => signInWithPopup(auth, new GoogleAuthProvider());
  const logout = async () => {
    await signOut(auth);
    setCurrentProjectId(null);
  };

  const runCode = () => {
    if (!iframeRef.current) return;
    const doc = iframeRef.current.contentDocument || iframeRef.current.contentWindow.document;

    doc.open();
    // we use replace to safely inject script blocks without breaking react parser
    const safeContent = `<!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <style>${cssCode}</style>
        </head>
        <body>
          ${htmlCode}
          <script>
            try {
              ${jsCode}
            } catch(e) {
              console.error(e);
            }
          </sc` + `ript>
        </body>
      </html>`;
    doc.write(safeContent);
    doc.close();
  };

  const saveProject = async () => {
    if (!currentUser) return alert("Please login first.");
    setIsSaving(true);
    try {
      const title = prompt("Project Title:", currentProjectId ? "Updated" : "Untitled") || "Untitled";
      const projectData = {
        userId: currentUser.uid,
        userEmail: currentUser.email,
        title, html: htmlCode, css: cssCode, js: jsCode,
        updatedAt: serverTimestamp()
      };

      if (!currentProjectId) {
        projectData.createdAt = serverTimestamp();
        const docRef = await addDoc(collection(db, "projects"), projectData);
        setCurrentProjectId(docRef.id);
      } else {
        await setDoc(doc(db, "projects", currentProjectId), projectData, { merge: true });
      }
      alert("Saved!");
    } catch (e) {
      alert("Error saving: " + e.message);
    }
    setIsSaving(false);
  };

  const loadProjects = async (viewType) => {
    setDashboardView(viewType);
    setIsDashboardOpen(true);
    setIsLoadingProjects(true);
    try {
      let q = viewType === 'admin' ?
        query(collection(db, "projects"), orderBy("updatedAt", "desc")) :
        query(collection(db, "projects"), where("userId", "==", currentUser.uid));

      const snap = await getDocs(q);
      const items = [];
      snap.forEach(d => items.push({ id: d.id, ...d.data() }));
      setProjectsList(items);
    } catch (e) {
      console.error(e);
    }
    setIsLoadingProjects(false);
  };

  const selectProject = (proj) => {
    setHtmlCode(proj.html || '');
    setCssCode(proj.css || '');
    setJsCode(proj.js || '');
    setCurrentProjectId(proj.id);
    setIsDashboardOpen(false);
    setTimeout(runCode, 100);
  };

  const deleteProject = async (projectId, e) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this project?")) return;
    
    try {
      await deleteDoc(doc(db, "projects", projectId));
      setProjectsList(prev => prev.filter(p => p.id !== projectId));
      if (currentProjectId === projectId) {
        setCurrentProjectId(null);
        setHtmlCode(`<div class="container">\n    <h1>Hello, Nexus React!</h1>\n    <p>Start editing to see some magic happen.</p>\n    <button class="btn">Click Me!</button>\n</div>`);
        setCssCode(`body {\n    font-family: system-ui, -apple-system, sans-serif;\n    display: flex;\n    justify-content: center;\n    align-items: center;\n    height: 100vh;\n    margin: 0;\n    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);\n    color: white;\n}\n\n.container {\n    text-align: center;\n    background: rgba(255, 255, 255, 0.1);\n    padding: 2.5rem 4rem;\n    border-radius: 16px;\n    backdrop-filter: blur(12px);\n    -webkit-backdrop-filter: blur(12px);\n    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);\n    border: 1px solid rgba(255, 255, 255, 0.1);\n}\n\n.btn {\n    background: white;\n    color: #764ba2;\n    border: none;\n    padding: 0.875rem 2rem;\n    border-radius: 8px;\n    font-size: 1.125rem;\n    font-weight: 600;\n    cursor: pointer;\n}`);
        setJsCode(`const button = document.querySelector('.btn');\nbutton.addEventListener('click', () => {\n    alert('Button clicked!');\n});`);
      }
    } catch (err) {
      alert("Error deleting project: " + err.message);
    }
  };

  // Resize Handlers
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isResizing) return;
      let newWidth = (e.clientX / window.innerWidth) * 100;
      if (newWidth < 20) newWidth = 20;
      if (newWidth > 80) newWidth = 80;
      setEditorWidth(newWidth);
    };
    const handleMouseUp = () => setIsResizing(false);

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'col-resize';
    } else {
      document.body.style.cursor = 'default';
    }
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  const cmTheme = 'dark'; // Add standard CodeMirror theme mappings if needed

  return (
    <div className="app-container">
      {/* HEADER */}
      <header className="header">
        <div className="logo">
          <h1>Nexus React</h1>
        </div>
        <div className="header-actions">
          <div className="auth-section">
            {!currentUser ? (
              <button className="btn btn-outline" onClick={login}>Login with Google</button>
            ) : (
              <div className="user-pills">
                <span className="user-email">{currentUser.email}</span>
                <button className="btn btn-primary" onClick={saveProject} disabled={isSaving}>
                  {isSaving ? 'Saving...' : 'Save Project'}
                </button>
                <button className="btn btn-secondary" onClick={() => loadProjects('user')}>My Projects</button>
                {isAdmin && (
                  <button className="btn btn-danger" onClick={() => loadProjects('admin')}>Admin Panel</button>
                )}
                <button className="btn btn-outline" onClick={logout}>Logout</button>
              </div>
            )}
          </div>
          <div className="divider"></div>
          <div className="toggle-auto-run">
            <label className="switch">
              <input type="checkbox" checked={autoRun} onChange={(e) => setAutoRun(e.target.checked)} />
              <span className="slider round"></span>
            </label>
            <span className="label-text">Auto-Run</span>
          </div>
          <button className="run-button" onClick={runCode}>Run Code</button>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <main className="workspace">
        <div className="editor-section" style={{ width: `${editorWidth}%` }}>
          <div className="editor-tabs">
            <button className={`tab ${activeTab === 'html' ? 'active' : ''}`} onClick={() => setActiveTab('html')}>
              <span className="dot html-dot"></span> index.html
            </button>
            <button className={`tab ${activeTab === 'css' ? 'active' : ''}`} onClick={() => setActiveTab('css')}>
              <span className="dot css-dot"></span> style.css
            </button>
            <button className={`tab ${activeTab === 'js' ? 'active' : ''}`} onClick={() => setActiveTab('js')}>
              <span className="dot js-dot"></span> script.js
            </button>
          </div>
          <div className="editors-container" style={{ flex: 1, overflow: 'auto' }}>
            {activeTab === 'html' && (
              <CodeMirror value={htmlCode} height="100%" extensions={[langHtml()]} theme={cmTheme} onChange={(v) => setHtmlCode(v)} />
            )}
            {activeTab === 'css' && (
              <CodeMirror value={cssCode} height="100%" extensions={[langCss()]} theme={cmTheme} onChange={(v) => setCssCode(v)} />
            )}
            {activeTab === 'js' && (
              <CodeMirror value={jsCode} height="100%" extensions={[langJs()]} theme={cmTheme} onChange={(v) => setJsCode(v)} />
            )}
          </div>
        </div>

        <div className="resizer" onMouseDown={(e) => { e.preventDefault(); setIsResizing(true); }}>
          <div className="resizer-handle"></div>
        </div>

        <div className="preview-section" style={{ pointerEvents: isResizing ? 'none' : 'auto', flex: 1 }}>
          <div className="preview-header">
            <h2>Live Preview</h2>
          </div>
          <div className="iframe-container">
            <iframe ref={iframeRef} title="Live Preview" style={{ width: '100%', height: '100%', border: 'none' }} />
          </div>
        </div>
      </main>

      {/* DASHBOARD MODAL */}
      {isDashboardOpen && (
        <div className="modal">
          <div className="modal-content">
            <div className="modal-header">
              <h2>{dashboardView === 'admin' ? 'All Projects (Admin)' : 'My Projects'}</h2>
              <button className="close-btn" onClick={() => setIsDashboardOpen(false)}>&times;</button>
            </div>
            <div className="modal-body">
              {isLoadingProjects ? (
                <div>Loading projects...</div>
              ) : projectsList.length === 0 ? (
                <div>No projects found.</div>
              ) : (
                <div className="projects-grid">
                  {projectsList.map((p) => (
                    <div key={p.id} className="project-card" onClick={() => selectProject(p)}>
                      <h3>{p.title || 'Untitled'}</h3>
                      <div className="project-meta">{dashboardView === 'admin' ? p.userEmail : 'Last updated'}</div>
                      <div className="project-actions">
                        <button className="btn btn-outline btn-sm">Load</button>
                        <button className="btn btn-danger btn-sm" onClick={(e) => deleteProject(p.id, e)} style={{ marginLeft: '0.5rem' }}>Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
