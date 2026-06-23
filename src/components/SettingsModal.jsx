import React, { useState, useEffect } from 'react';
import { X, Key, Info, Trash2, Cpu, Cloud } from 'lucide-react';
import { isFirebaseConnected } from '../services/firebase';

export default function SettingsModal({ 
  isOpen, 
  onClose, 
  onClearHistory,
  user,
  onSignOut,
  onSignIn
}) {
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('gemini-3.5-flash');
  const [imageModel, setImageModel] = useState('flux-realism');
  const [connectionMode, setConnectionMode] = useState('gemini');
  const [groqApiKey, setGroqApiKey] = useState('');

  // Firebase Config State
  const [fbApiKey, setFbApiKey] = useState('');
  const [fbProjectId, setFbProjectId] = useState('');
  const [fbAppId, setFbAppId] = useState('');
  const [firebaseConnected, setFirebaseConnected] = useState(false);

  // Load settings on open
  useEffect(() => {
    if (isOpen) {
      const savedKey = localStorage.getItem('aetheria_api_key') || '';
      const savedModel = localStorage.getItem('aetheria_model') || 'gemini-3.5-flash';
      const savedImageModel = localStorage.getItem('aetheria_image_model') || 'flux-realism';
      const savedMode = localStorage.getItem('aetheria_connection_mode') || 'gemini';
      const savedGroqKey = localStorage.getItem('aetheria_groq_api_key') || '';
      setApiKey(savedKey);
      setModel(savedModel);
      setImageModel(savedImageModel);
      setConnectionMode(savedMode);
      setGroqApiKey(savedGroqKey);

      // Load Firebase configuration
      const savedConfigStr = localStorage.getItem('aetheria_firebase_config');
      if (savedConfigStr) {
        try {
          const config = JSON.parse(savedConfigStr);
          setFbApiKey(config.apiKey || '');
          setFbProjectId(config.projectId || '');
          setFbAppId(config.appId || '');
        } catch (e) {
          console.error("Failed to parse Firebase config:", e);
        }
      } else {
        setFbApiKey('');
        setFbProjectId('');
        setFbAppId('');
      }

      setFirebaseConnected(isFirebaseConnected());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    localStorage.setItem('aetheria_api_key', apiKey.trim());
    localStorage.setItem('aetheria_groq_api_key', groqApiKey.trim());
    localStorage.setItem('aetheria_model', model);
    localStorage.setItem('aetheria_image_model', imageModel);
    localStorage.setItem('aetheria_connection_mode', connectionMode);

    // Save Firebase settings
    if (fbApiKey.trim() && fbProjectId.trim()) {
      const config = {
        apiKey: fbApiKey.trim(),
        projectId: fbProjectId.trim(),
        appId: fbAppId.trim(),
        authDomain: `${fbProjectId.trim()}.firebaseapp.com`,
        storageBucket: `${fbProjectId.trim()}.appspot.com`
      };
      localStorage.setItem('aetheria_firebase_config', JSON.stringify(config));
    } else {
      localStorage.removeItem('aetheria_firebase_config');
    }

    onClose();
    // Dispatch custom event to notify App.jsx of setting changes
    window.dispatchEvent(new Event('aetheria_settings_updated'));
  };

  const handleRemoveKey = () => {
    localStorage.removeItem('aetheria_api_key');
    setApiKey('');
  };

  const handleRemoveGroqKey = () => {
    localStorage.removeItem('aetheria_groq_api_key');
    setGroqApiKey('');
  };

  const handleRemoveFirebase = () => {
    localStorage.removeItem('aetheria_firebase_config');
    setFbApiKey('');
    setFbProjectId('');
    setFbAppId('');
    setFirebaseConnected(false);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close settings">
          <X size={18} />
        </button>

        <div className="modal-header">
          <h2>Agent Settings</h2>
          <p>Configure your AI models and API credentials.</p>
        </div>

        <div className="form-group">
          <label htmlFor="connection-mode-select">
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Cpu size={14} style={{ color: 'hsl(var(--primary))' }} />
              AI Connection Mode
            </span>
          </label>
          <select
            id="connection-mode-select"
            value={connectionMode}
            onChange={(e) => {
              const val = e.target.value;
              setConnectionMode(val);
              if (val === 'groq') {
                setModel('llama-3.3-70b-versatile');
              } else if (val === 'gemini') {
                setModel('gemini-3.5-flash');
              }
            }}
          >
            <option value="gemini">Google Gemini API (Key Required)</option>
            <option value="groq">Groq API (Super Fast Llama 3)</option>
            <option value="sandbox">Free Sandbox Mode (No Key Required)</option>
          </select>
          <span className="form-help">
            Choose between Google Gemini API, Groq API (extremely fast & reliable), or keyless Sandbox Mode.
          </span>
        </div>

        {connectionMode === 'gemini' && (
          <div className="form-group">
            <label htmlFor="api-key-input">
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Key size={14} style={{ color: 'hsl(var(--primary))' }} />
                Gemini API Key
              </span>
            </label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                id="api-key-input"
                type="password"
                placeholder="AIzaSy..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                style={{ flex: 1 }}
              />
              {apiKey && (
                <button 
                  className="btn-secondary" 
                  onClick={handleRemoveKey}
                  style={{ padding: '0 0.75rem', fontSize: '0.8rem', border: '1px solid rgba(239, 68, 68, 0.25)', color: '#ef4444' }}
                >
                  Clear
                </button>
              )}
            </div>
            <span className="form-help">
              Keys are saved locally in your browser's secure local storage and are sent only to official Google APIs.
            </span>
          </div>
        )}

        {connectionMode === 'groq' && (
          <div className="form-group">
            <label htmlFor="groq-api-key-input">
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Key size={14} style={{ color: 'hsl(var(--primary))' }} />
                Groq API Key
              </span>
            </label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                id="groq-api-key-input"
                type="password"
                placeholder="gsk_..."
                value={groqApiKey}
                onChange={(e) => setGroqApiKey(e.target.value)}
                style={{ flex: 1 }}
              />
              {groqApiKey && (
                <button 
                  className="btn-secondary" 
                  onClick={handleRemoveGroqKey}
                  style={{ padding: '0 0.75rem', fontSize: '0.8rem', border: '1px solid rgba(239, 68, 68, 0.25)', color: '#ef4444' }}
                >
                  Clear
                </button>
              )}
            </div>
            <span className="form-help">
              Keys are saved locally in your browser's secure local storage and are sent only to official Groq APIs.
            </span>
          </div>
        )}

        <div className="form-group">
          <label htmlFor="model-select">
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Cpu size={14} style={{ color: 'hsl(var(--secondary))' }} />
              Active LLM Model
            </span>
          </label>
          <select
            id="model-select"
            value={model}
            onChange={(e) => setModel(e.target.value)}
          >
            {connectionMode === 'groq' ? (
              <>
                <option value="llama-3.3-70b-versatile">Llama 3.3 70B Versatile (Smart & High Context)</option>
                <option value="llama-3.1-8b-instant">Llama 3.1 8B Instant (Blazing Fast Text)</option>
                <option value="llama-3.2-11b-vision-preview">Llama 3.2 11B Vision (Multimodal & Image Analysis)</option>
                <option value="mixtral-8x7b-32768">Mixtral 8x7B (Coding & Complex Logic)</option>
              </>
            ) : (
              <>
                <option value="gemini-3.5-flash">Gemini 3.5 Flash (Super Fast & Light)</option>
                <option value="gemini-3.5-pro">Gemini 3.5 Pro (Advanced Logic & Context)</option>
                <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash Lite (Ultra Cost-Efficient)</option>
                <option value="gemini-2.5-flash">Gemini 2.5 Flash (Balanced & Stable)</option>
              </>
            )}
          </select>
          <span className="form-help">
            {connectionMode === 'groq' 
              ? "Llama 3.3 is ideal for high-intelligence logic. Llama 3.2 Vision handles multimodal attachments."
              : "Flash is ideal for quick dialogue. Pro handles complex coding or deep reasoning."}
          </span>
        </div>

        <div className="form-group">
          <label htmlFor="image-model-select">
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Cpu size={14} style={{ color: 'hsl(var(--primary))' }} />
              Image Generation Model
            </span>
          </label>
          <select
            id="image-model-select"
            value={imageModel}
            onChange={(e) => setImageModel(e.target.value)}
          >
            <option value="flux-realism">Flux Realism (Photorealistic Faces & Details)</option>
            <option value="flux">Flux Schnell (Super Fast & Clean)</option>
            <option value="flux-anime">Flux Anime (Illustration & Anime Art)</option>
            <option value="flux-3d">Flux 3D (3D Render & CGI style)</option>
          </select>
          <span className="form-help">
            Realism produces high-quality, authentic human faces and environments. Anime is best for stylized illustration.
          </span>
        </div>

        <div style={{ margin: '1.5rem 0', borderTop: '1px solid rgba(255,255,255,0.06)' }}></div>

        <div className="form-group">
          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Cloud size={14} style={{ color: 'hsl(var(--primary))' }} />
              Firebase Database Storage
            </span>
            <span className={`connection-status ${firebaseConnected ? 'connected' : 'disconnected'}`} style={{ fontSize: '0.72rem', padding: '0.15rem 0.45rem', borderRadius: '4px', background: firebaseConnected ? 'rgba(34, 197, 94, 0.1)' : 'rgba(255,255,255,0.04)', color: firebaseConnected ? '#22c55e' : '#a1a1aa', fontWeight: 500 }}>
              {firebaseConnected ? 'Connected (Cloud)' : 'Local Storage Only'}
            </span>
          </label>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.50rem', marginTop: '0.5rem' }}>
            <input
              type="password"
              placeholder="Firebase API Key (apiKey)"
              value={fbApiKey}
              onChange={(e) => setFbApiKey(e.target.value)}
              style={{ fontSize: '0.85rem' }}
            />
            <input
              type="text"
              placeholder="Firebase Project ID (projectId)"
              value={fbProjectId}
              onChange={(e) => setFbProjectId(e.target.value)}
              style={{ fontSize: '0.85rem' }}
            />
            <input
              type="text"
              placeholder="Firebase App ID (appId - optional)"
              value={fbAppId}
              onChange={(e) => setFbAppId(e.target.value)}
              style={{ fontSize: '0.85rem' }}
            />
            
            {fbApiKey && fbProjectId && (
              <button 
                type="button"
                className="btn-secondary" 
                onClick={handleRemoveFirebase}
                style={{ padding: '0.5rem', fontSize: '0.8rem', border: '1px solid rgba(239, 68, 68, 0.25)', color: '#ef4444', cursor: 'pointer' }}
              >
                Disconnect Firebase
              </button>
            )}
          </div>
          <span className="form-help">
            Enter your Firebase Web App credentials to sync your chats to the cloud Firestore database. You can also configure them via environment variables in a <code>.env</code> file.
          </span>
        </div>

        <div style={{ margin: '1.5rem 0', borderTop: '1px solid rgba(255,255,255,0.06)' }}></div>

        <div className="form-group">
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Key size={14} style={{ color: 'hsl(var(--secondary))' }} />
            Account Authentication
          </label>
          
          {user ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '0.85rem', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '8px', marginTop: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <img 
                  src={user.photoURL || 'https://www.gravatar.com/avatar/?d=mp'} 
                  alt="Profile" 
                  style={{ width: 32, height: 32, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.1)' }}
                />
                <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#fff' }}>
                    {user.displayName || 'Google User'}
                  </span>
                  <span style={{ fontSize: '0.72rem', color: 'hsl(var(--text-muted))' }}>
                    {user.email}
                  </span>
                </div>
              </div>
              
              <button 
                type="button"
                className="btn-secondary" 
                onClick={() => {
                  onSignOut().then(() => onClose()).catch(err => alert(err.message));
                }}
                style={{ width: '100%', padding: '0.6rem', fontSize: '0.8rem', border: '1px solid rgba(239, 68, 68, 0.25)', color: '#ef4444', cursor: 'pointer' }}
              >
                Sign Out from AetherIA
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' }}>
              <button 
                type="button"
                className="btn-primary" 
                onClick={() => {
                  onSignIn().then(() => onClose()).catch(err => alert(err.message));
                }}
                style={{ width: '100%', padding: '0.65rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', fontWeight: 500, fontSize: '0.8rem', background: 'rgba(66, 133, 244, 0.1)', color: '#4285f4', border: '1px solid rgba(66, 133, 244, 0.25)', cursor: 'pointer' }}
              >
                Sign in with Google
              </button>
              <span className="form-help">
                Sign in to sync your conversation logs permanently across restarts and save chats to the Firestore database.
              </span>
            </div>
          )}
        </div>

        <div style={{ margin: '1.5rem 0', borderTop: '1px solid rgba(255,255,255,0.06)' }}></div>

        <div className="form-group">
          <label style={{ color: '#ef4444' }}>Danger Zone</label>
          <button
            className="btn-secondary"
            onClick={() => {
              if (confirm("Are you sure you want to delete all chat history? This cannot be undone.")) {
                onClearHistory();
                onClose();
              }
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              color: '#ef4444',
              borderColor: 'rgba(239, 68, 68, 0.2)',
              background: 'rgba(239, 68, 68, 0.05)',
              width: '100%',
              padding: '0.75rem'
            }}
          >
            <Trash2 size={16} />
            Wipe Chat History
          </button>
        </div>

        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" onClick={handleSave}>
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}
