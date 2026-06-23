import React, { useState } from 'react';
import { Sparkles, Plus, MessageSquare, Trash2, Edit2, Check, X, Settings, Database, LogIn } from 'lucide-react';

export default function Sidebar({
  chats,
  activeChatId,
  isCollapsed,
  onSelectChat,
  onNewChat,
  onDeleteChat,
  onRenameChat,
  onOpenSettings,
  hasApiKey,
  isDbCloud,
  user,
  onSignIn,
  connectionMode = 'gemini'
}) {
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');

  const startRename = (e, id, title) => {
    e.stopPropagation();
    setEditingId(id);
    setEditTitle(title);
  };

  const saveRename = (e, id) => {
    e.stopPropagation();
    if (editTitle.trim()) {
      onRenameChat(id, editTitle.trim());
    }
    setEditingId(null);
  };

  const cancelRename = (e) => {
    e.stopPropagation();
    setEditingId(null);
  };

  return (
    <aside className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        <div className="brand">
          <Sparkles size={20} style={{ color: 'hsl(var(--primary))' }} />
          <span>AetherIA</span>
        </div>
      </div>

      <button className="new-chat-btn" onClick={onNewChat}>
        <Plus size={16} />
        New Chat
      </button>

      {/* Guest Mode Notice */}
      {!user && (
        <div style={{ padding: '0.85rem', margin: '0.5rem 0.75rem', background: 'rgba(255, 255, 255, 0.02)', border: '1px dashed rgba(255, 255, 255, 0.08)', borderRadius: '8px', textAlign: 'center' }}>
          <p style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))', marginBottom: '0.5rem', lineHeight: '1.2rem' }}>
            Guest mode. Sign in to store conversations permanently.
          </p>
          <button 
            type="button"
            className="btn-primary" 
            onClick={onSignIn}
            style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', borderRadius: '6px', cursor: 'pointer' }}
          >
            <LogIn size={12} />
            Sign In
          </button>
        </div>
      )}

      <div className="history-container">
        {chats.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'hsl(var(--text-muted))', fontSize: '0.85rem' }}>
            No recent chats
          </div>
        ) : (
          chats.map((chat) => (
            <div
              key={chat.id}
              className={`history-item ${chat.id === activeChatId ? 'active' : ''}`}
              onClick={() => onSelectChat(chat.id)}
            >
              <MessageSquare size={15} style={{ flexShrink: 0, opacity: 0.7 }} />
              
              {editingId === chat.id ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', width: '100%' }} onClick={(e) => e.stopPropagation()}>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveRename(e, chat.id);
                      if (e.key === 'Escape') cancelRename(e);
                    }}
                    style={{
                      flex: 1,
                      background: 'rgba(0,0,0,0.4)',
                      border: '1px solid hsl(var(--primary))',
                      borderRadius: '4px',
                      color: '#fff',
                      fontSize: '0.85rem',
                      padding: '0.15rem 0.35rem',
                      outline: 'none',
                    }}
                    autoFocus
                  />
                  <button className="history-action-btn" onClick={(e) => saveRename(e, chat.id)} aria-label="Confirm rename">
                    <Check size={12} style={{ color: '#22c55e' }} />
                  </button>
                  <button className="history-action-btn" onClick={cancelRename} aria-label="Cancel rename">
                    <X size={12} style={{ color: '#ef4444' }} />
                  </button>
                </div>
              ) : (
                <>
                  <div className="history-title-wrap">
                    {chat.title || 'Untitled Chat'}
                  </div>
                  <div className="history-actions">
                    <button
                      className="history-action-btn"
                      onClick={(e) => startRename(e, chat.id, chat.title)}
                      title="Rename Conversation"
                      aria-label="Rename Conversation"
                    >
                      <Edit2 size={12} />
                    </button>
                    <button
                      className="history-action-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteChat(chat.id);
                      }}
                      title="Delete Conversation"
                      aria-label="Delete Conversation"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </>
              )}
            </div>
          ))
        )}
      </div>

      <div className="sidebar-footer">
        {/* User profile if logged in */}
        {user ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 0.75rem', borderBottom: '1px solid rgba(255,255,255,0.06)', margin: '0.25rem 0', overflow: 'hidden' }}>
            <img 
              src={user.photoURL || 'https://www.gravatar.com/avatar/?d=mp'} 
              alt="Profile" 
              style={{ width: 26, height: 26, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.1)' }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', flex: 1 }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 500, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user.displayName || 'Google User'}
              </span>
              <span style={{ fontSize: '0.62rem', color: 'hsl(var(--text-muted))', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user.email}
              </span>
            </div>
          </div>
        ) : (
          <button 
            type="button"
            className="sidebar-footer-btn" 
            onClick={onSignIn}
            style={{ background: 'rgba(66, 133, 244, 0.08)', color: '#4285f4', border: '1px solid rgba(66, 133, 244, 0.15)', borderRadius: '6px', margin: '0.4rem 0.75rem', padding: '0.45rem', justifyContent: 'center', fontWeight: 500, fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer' }}
          >
            <LogIn size={13} />
            Sign in with Google
          </button>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', padding: '0.4rem 0.75rem', fontSize: '0.72rem', color: 'hsl(var(--text-muted))' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Database size={12} style={{ color: hasApiKey ? '#22c55e' : '#a1a1aa' }} />
            <span>AI Connection: {hasApiKey ? (connectionMode === 'groq' ? 'Live (Groq)' : 'Live (Gemini)') : 'Sandbox Mode'}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Database size={12} style={{ color: isDbCloud ? '#22c55e' : '#a1a1aa' }} />
            <span>Storage: {isDbCloud ? 'Cloud (Firebase)' : 'Local Browser'}</span>
          </div>
        </div>
        
        <button className="sidebar-footer-btn" onClick={onOpenSettings}>
          <Settings size={15} />
          Settings
        </button>
      </div>
    </aside>
  );
}
