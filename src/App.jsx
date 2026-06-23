import React, { useState, useEffect, useRef } from 'react';
import { Menu, Sparkles, Send, Mic, MicOff, Image, ArrowDown, Settings, Cpu, Paperclip, X } from 'lucide-react';
import Sidebar from './components/Sidebar';
import ChatArea from './components/ChatArea';
import SettingsModal from './components/SettingsModal';
import { sendChatMessage, sendGroqMessage, getThinkingSteps, getGeneratedImageUrl } from './services/api';
import { 
  initFirebase, 
  isFirebaseConnected, 
  saveChatSession, 
  fetchChatSessions, 
  deleteChatSession, 
  clearAllChatSessions,
  signInWithGoogle,
  signInWithGoogleRedirect,
  handleRedirectResult,
  signOutUser,
  onAuthStateChangedListener,
  getAuthInstance
} from './services/firebase';

export default function App() {
  // User state from Firebase Authentication
  const [user, setUser] = useState(null);

  // Database Connection State (Only active when Firebase is connected AND user is logged in!)
  const [isDbCloud, setIsDbCloud] = useState(false);

  // Chat state initialization (starts empty, loaded dynamically)
  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);

  // UI state
  const [inputText, setInputText] = useState('');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isImageMode, setIsImageMode] = useState(false);
  
  // Settings state (loads from .env as fallback if localStorage is empty)
  const [apiKey, setApiKey] = useState(() => 
    localStorage.getItem('aetheria_api_key') || import.meta.env.VITE_GEMINI_API_KEY || ''
  );
  const [model, setModel] = useState(() => localStorage.getItem('aetheria_model') || 'gemini-3.5-flash');
  const [imageModel, setImageModel] = useState(() => localStorage.getItem('aetheria_image_model') || 'flux-realism');
  const [connectionMode, setConnectionMode] = useState(() => 
    localStorage.getItem('aetheria_connection_mode') || 'gemini'
  );
  const [groqApiKey, setGroqApiKey] = useState(() => 
    localStorage.getItem('aetheria_groq_api_key') || import.meta.env.VITE_GROQ_API_KEY || ''
  );
  
  // Media attachments
  const [attachedImage, setAttachedImage] = useState(null);
  const fileInputRef = useRef(null);

  // Speech Recognition state
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

  // References
  const textareaRef = useRef(null);

  // Retrieve current active conversation
  const activeChat = chats.find(c => c.id === activeChatId);
  const activeMessages = activeChat ? activeChat.messages : [];

  // Initialize Firebase and Auth listener on mount
  useEffect(() => {
    initFirebase();
    
    // Process redirect result if returning from a sign-in redirect
    handleRedirectResult().catch(err => {
      console.error("Error handling auth redirect result:", err);
      if (err.code !== 'auth/configuration-not-found') {
        alert(`Redirect sign-in error: ${err.message}`);
      }
    });

    const unsubscribe = onAuthStateChangedListener((currentUser) => {
      setUser(currentUser);
      setIsDbCloud(isFirebaseConnected() && currentUser !== null);
    });
    return () => unsubscribe();
  }, []);

  // Migrate legacy model settings from local storage
  useEffect(() => {
    const savedModel = localStorage.getItem('aetheria_model');
    if (savedModel === 'gemini-1.5-flash') {
      localStorage.setItem('aetheria_model', 'gemini-3.5-flash');
      setModel('gemini-3.5-flash');
    } else if (savedModel === 'gemini-1.5-pro') {
      localStorage.setItem('aetheria_model', 'gemini-3.5-pro');
      setModel('gemini-3.5-pro');
    }
  }, []);

  // Sync settings when modified from the Modal
  useEffect(() => {
    const handleSettingsUpdate = () => {
      setApiKey(localStorage.getItem('aetheria_api_key') || import.meta.env.VITE_GEMINI_API_KEY || '');
      setModel(localStorage.getItem('aetheria_model') || 'gemini-3.5-flash');
      setImageModel(localStorage.getItem('aetheria_image_model') || 'flux-realism');
      setConnectionMode(localStorage.getItem('aetheria_connection_mode') || 'gemini');
      setGroqApiKey(localStorage.getItem('aetheria_groq_api_key') || import.meta.env.VITE_GROQ_API_KEY || '');
      
      // Re-initialize Firebase configurations on settings save
      initFirebase();
      const authInstance = getAuthInstance();
      const currentUser = authInstance ? authInstance.currentUser : null;
      setUser(currentUser);
      setIsDbCloud(isFirebaseConnected() && currentUser !== null);
    };
    window.addEventListener('aetheria_settings_updated', handleSettingsUpdate);
    return () => window.removeEventListener('aetheria_settings_updated', handleSettingsUpdate);
  }, []);

  // Load chats from Firestore when Cloud DB connects (logged-in state)
  useEffect(() => {
    const loadChats = async () => {
      if (isDbCloud && user) {
        try {
          const cloudChats = await fetchChatSessions(user.uid);
          setChats(cloudChats);
          // If the currently active chat is not in the loaded cloud chats, switch to the first one or null
          if (activeChatId && !cloudChats.some(c => c.id === activeChatId)) {
            setActiveChatId(cloudChats.length > 0 ? cloudChats[0].id : null);
          }
        } catch (error) {
          console.error("Error fetching chats from Firestore:", error);
        }
      } else {
        // If not logged in, the user does NOT want the history to save or show on refresh
        // "without signin the history need not to save"
        // So we clear the chats in memory
        setChats([]);
        setActiveChatId(null);
      }
    };
    loadChats();
  }, [isDbCloud, user]);

  // Sync active chat session changes to Firestore (with debounce)
  useEffect(() => {
    if (isDbCloud && user && activeChat) {
      const saveActiveChat = async () => {
        try {
          await saveChatSession(activeChat.id, activeChat.title, activeChat.messages, user.uid);
        } catch (error) {
          console.error("Failed to sync chat to Firestore:", error);
        }
      };
      
      const timer = setTimeout(saveActiveChat, 800); // 800ms debounce
      return () => clearTimeout(timer);
    }
  }, [activeChat?.messages, activeChat?.title, isDbCloud, user]);

  // Handle uploaded media attachments
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Only image attachments are currently supported.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result.split(',')[1];
      setAttachedImage({
        base64,
        mimeType: file.type,
        previewUrl: reader.result,
        name: file.name
      });
    };
    reader.readAsDataURL(file);
  };

  // Sync chats to localStorage on update
  useEffect(() => {
    localStorage.setItem('aetheria_chats', JSON.stringify(chats));
  }, [chats]);

  // Sync activeChatId to localStorage on update
  useEffect(() => {
    if (activeChatId) {
      localStorage.setItem('aetheria_active_chat_id', activeChatId);
    } else {
      localStorage.removeItem('aetheria_active_chat_id');
    }
  }, [activeChatId]);

  // Auto-grow input text box
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [inputText]);



  // Handle Google Sign-in with user-friendly instructions on configuration issues
  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error("Google Sign-In popup failed:", err);
      
      if (err.code === 'auth/configuration-not-found' || err.message?.includes('CONFIGURATION_NOT_FOUND')) {
        alert(
          "Firebase Authentication Error: Google Sign-in is not enabled in your Firebase project.\n\n" +
          "To resolve this, please:\n" +
          "1. Open the Firebase Console (https://console.firebase.google.com)\n" +
          "2. Navigate to Authentication ➔ Sign-in method\n" +
          "3. Click 'Add new provider' and choose 'Google'\n" +
          "4. Toggle the 'Enable' switch, choose your support email, and click 'Save'."
        );
        throw err;
      }
      
      // Attempt redirect fallback if browser has strict popup blocking or COOP policies
      console.log("Attempting redirect-based sign-in fallback...");
      try {
        await signInWithGoogleRedirect();
      } catch (redirectErr) {
        console.error("Google Sign-In redirect failed:", redirectErr);
        alert(`Authentication failed: ${redirectErr.message}`);
        throw redirectErr;
      }
    }
  };

  // Create a new blank conversation
  const handleNewChat = async () => {
    const newChat = {
      id: 'chat_' + Date.now(),
      title: 'New Conversation',
      messages: [],
      userId: user ? user.uid : 'guest',
      updatedAt: Date.now()
    };
    setChats(prev => [newChat, ...prev]);
    setActiveChatId(newChat.id);
    setInputText('');

    if (isDbCloud && user) {
      try {
        await saveChatSession(newChat.id, newChat.title, newChat.messages, user.uid);
      } catch (error) {
        console.error("Failed to save new chat to Firestore:", error);
      }
    }
  };

  // Select a past conversation
  const handleSelectChat = (id) => {
    setActiveChatId(id);
    setInputText('');
  };

  // Delete a specific conversation
  const handleDeleteChat = async (id) => {
    const updated = chats.filter(chat => chat.id !== id);
    setChats(updated);
    if (activeChatId === id) {
      setActiveChatId(updated.length > 0 ? updated[0].id : null);
    }

    if (isDbCloud) {
      try {
        await deleteChatSession(id);
      } catch (error) {
        console.error("Failed to delete chat from Firestore:", error);
      }
    }
  };

  // Rename a specific conversation title
  const handleRenameChat = async (id, newTitle) => {
    setChats(prev => prev.map(chat => {
      if (chat.id === id) {
        const updatedChat = { ...chat, title: newTitle, updatedAt: Date.now() };
        if (isDbCloud && user) {
          saveChatSession(id, newTitle, chat.messages, user.uid).catch(err => console.error(err));
        }
        return updatedChat;
      }
      return chat;
    }));
  };

  // Wipe all chats and history
  const handleClearHistory = async () => {
    setChats([]);
    setActiveChatId(null);

    if (isDbCloud && user) {
      try {
        await clearAllChatSessions(user.uid);
      } catch (error) {
        console.error("Failed to clear chats from Firestore:", error);
      }
    }
  };

  // Speech to Text trigger with real-time feedback and auto-submit
  const handleToggleListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Voice input is not supported in this browser. Please try Google Chrome or MS Edge.");
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    let finalTranscript = '';

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onend = () => {
      setIsListening(false);
      // Automatically send the message after speech completion!
      if (finalTranscript.trim()) {
        handleSubmit(null, finalTranscript);
      }
    };
    
    recognition.onresult = (event) => {
      let interimTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const transcriptSegment = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcriptSegment;
        } else {
          interimTranscript += transcriptSegment;
        }
      }
      
      // Update prompt input box live
      setInputText(finalTranscript || interimTranscript);
    };

    recognition.onerror = (e) => {
      console.error("Speech recognition error:", e);
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  // Form submission handler
  const handleSubmit = async (e, textOverride = null) => {
    if (e) e.preventDefault();
    const userPrompt = textOverride ? textOverride.trim() : inputText.trim();
    if (!userPrompt || isLoading) return;

    setInputText(''); // Reset textarea
    if (textareaRef.current) textareaRef.current.style.height = 'auto'; // Reset height
    
    setIsLoading(true);

    // Identify if the prompt triggers image generation
    const isImagePrompt = isImageMode || userPrompt.startsWith('/image ');
    const cleanedPrompt = userPrompt.startsWith('/image ') ? userPrompt.substring(7) : userPrompt;

    let currentChatId = activeChatId;
    let updatedChats = [...chats];

    // If there is no active chat session, create one automatically
    if (!currentChatId) {
      currentChatId = 'chat_' + Date.now();
      const newChat = {
        id: currentChatId,
        title: userPrompt.substring(0, 30) + (userPrompt.length > 30 ? '...' : ''),
        messages: []
      };
      updatedChats = [newChat, ...updatedChats];
      setChats(updatedChats);
      setActiveChatId(currentChatId);
    }

    // Append user message node
    const userMsg = {
      id: 'msg_' + Date.now() + '_user',
      sender: 'user',
      text: userPrompt,
      attachedImage: attachedImage, // save it in the message node!
      timestamp: Date.now()
    };

    // Save image local reference and clear preview
    const imagePayload = attachedImage;
    setAttachedImage(null);

    // Update locally before API fetch
    setChats(prev => prev.map(c => {
      if (c.id === currentChatId) {
        // Automatically rename from 'New Conversation' if it's the first message
        const title = c.messages.length === 0 
          ? userPrompt.substring(0, 30) + (userPrompt.length > 30 ? '...' : '') 
          : c.title;
        return {
          ...c,
          title,
          messages: [...c.messages, userMsg]
        };
      }
      return c;
    }));

    // Precompute thinking steps
    const thinkingSteps = getThinkingSteps(cleanedPrompt, isImagePrompt);

    if (isImagePrompt) {
      // Create image message node with a loading status
      const aiImgMsg = {
        id: 'msg_' + Date.now() + '_ai_img',
        sender: 'ai',
        isImage: true,
        imageUrl: getGeneratedImageUrl(cleanedPrompt, imageModel),
        prompt: cleanedPrompt,
        thinkingSteps: thinkingSteps,
        timestamp: Date.now()
      };

      setChats(prev => prev.map(c => {
        if (c.id === currentChatId) {
          return { ...c, messages: [...c.messages, aiImgMsg] };
        }
        return c;
      }));

      setIsLoading(false);
      setIsImageMode(false); // Reset image mode toggle
    } else {
      // Append a placeholder message node with the thinking steps
      const aiTextMsgPlaceholder = {
        id: 'msg_' + Date.now() + '_ai_text_temp',
        sender: 'ai',
        text: '',
        thinkingSteps: thinkingSteps,
        timestamp: Date.now()
      };

      setChats(prev => prev.map(c => {
        if (c.id === currentChatId) {
          return { ...c, messages: [...c.messages, aiTextMsgPlaceholder] };
        }
        return c;
      }));

      try {
        const currentChatObj = updatedChats.find(c => c.id === currentChatId) || { messages: [] };
        const fullMessagesHistory = [...currentChatObj.messages, userMsg];

        // Call Gemini, Groq, or mock sandbox
        let responseText;
        if (connectionMode === 'groq') {
          responseText = await sendGroqMessage(
            cleanedPrompt,
            fullMessagesHistory,
            groqApiKey,
            model,
            imagePayload // send image!
          );
        } else {
          responseText = await sendChatMessage(
            cleanedPrompt,
            fullMessagesHistory,
            connectionMode === 'sandbox' ? '' : apiKey,
            model,
            imagePayload // send image!
          );
        }

        // Replace placeholder node with actual response text
        setChats(prev => prev.map(c => {
          if (c.id === currentChatId) {
            const updatedMsgs = c.messages.map(m => {
              if (m.id === aiTextMsgPlaceholder.id) {
                return { ...m, text: responseText };
              }
              return m;
            });
            return { ...c, messages: updatedMsgs };
          }
          return c;
        }));
      } catch (err) {
        // Fallback error reply node
        setChats(prev => prev.map(c => {
          if (c.id === currentChatId) {
            const updatedMsgs = c.messages.map(m => {
              if (m.id === aiTextMsgPlaceholder.id) {
                return { 
                  ...m, 
                  text: `⚠️ **System Error**: ${err.message || 'Connection timed out. Please check your credentials.'}`
                };
              }
              return m;
            });
            return { ...c, messages: updatedMsgs };
          }
          return c;
        }));
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleEditMessage = async (messageId, newText) => {
    const currentChatObj = chats.find(c => c.id === activeChatId);
    if (!currentChatObj) return;

    const msgIndex = currentChatObj.messages.findIndex(m => m.id === messageId);
    if (msgIndex === -1) return;

    const updatedUserMsg = {
      ...currentChatObj.messages[msgIndex],
      text: newText,
      timestamp: Date.now()
    };

    const truncatedMessages = currentChatObj.messages.slice(0, msgIndex);
    setIsLoading(true);

    const isImagePrompt = isImageMode || newText.startsWith('/image ');
    const cleanedPrompt = newText.startsWith('/image ') ? newText.substring(7) : newText;

    setChats(prev => prev.map(c => {
      if (c.id === activeChatId) {
        return {
          ...c,
          messages: [...truncatedMessages, updatedUserMsg]
        };
      }
      return c;
    }));

    const thinkingSteps = getThinkingSteps(cleanedPrompt, isImagePrompt);

    if (isImagePrompt) {
      const aiImgMsg = {
        id: 'msg_' + Date.now() + '_ai_img',
        sender: 'ai',
        isImage: true,
        imageUrl: getGeneratedImageUrl(cleanedPrompt, imageModel),
        prompt: cleanedPrompt,
        thinkingSteps: thinkingSteps,
        timestamp: Date.now()
      };

      setChats(prev => prev.map(c => {
        if (c.id === activeChatId) {
          return {
            ...c,
            messages: [...truncatedMessages, updatedUserMsg, aiImgMsg]
          };
        }
        return c;
      }));

      setIsLoading(false);
      setIsImageMode(false);
    } else {
      const aiTextMsgPlaceholder = {
        id: 'msg_' + Date.now() + '_ai_text_temp',
        sender: 'ai',
        text: '',
        thinkingSteps: thinkingSteps,
        timestamp: Date.now()
      };

      setChats(prev => prev.map(c => {
        if (c.id === activeChatId) {
          return {
            ...c,
            messages: [...truncatedMessages, updatedUserMsg, aiTextMsgPlaceholder]
          };
        }
        return c;
      }));

      try {
        const fullHistory = [...truncatedMessages, updatedUserMsg];
        // Call Gemini, Groq, or mock sandbox
        let responseText;
        if (connectionMode === 'groq') {
          responseText = await sendGroqMessage(
            cleanedPrompt,
            fullHistory,
            groqApiKey,
            model
          );
        } else {
          responseText = await sendChatMessage(
            cleanedPrompt,
            fullHistory,
            connectionMode === 'sandbox' ? '' : apiKey,
            model
          );
        }

        setChats(prev => prev.map(c => {
          if (c.id === activeChatId) {
            const updatedMsgs = c.messages.map(m => {
              if (m.id === aiTextMsgPlaceholder.id) {
                return { ...m, text: responseText };
              }
              return m;
            });
            return { ...c, messages: updatedMsgs };
          }
          return c;
        }));
      } catch (err) {
        setChats(prev => prev.map(c => {
          if (c.id === activeChatId) {
            const updatedMsgs = c.messages.map(m => {
              if (m.id === aiTextMsgPlaceholder.id) {
                return {
                  ...m,
                  text: `⚠️ **System Error**: ${err.message || 'Connection timed out.'}`
                };
              }
              return m;
            });
            return { ...c, messages: updatedMsgs };
          }
          return c;
        }));
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleSelectSuggestion = (suggestionPrompt) => {
    setInputText(suggestionPrompt);
    // If it's an image command, trigger image mode automatically
    if (suggestionPrompt.startsWith('/image ')) {
      setIsImageMode(true);
    } else {
      setIsImageMode(false);
    }
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 50);
  };

  const handleRemixPrompt = (promptText) => {
    setInputText(`/image ${promptText}`);
    setIsImageMode(true);
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 50);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="app-container">
      {/* Sidebar history */}
      <Sidebar
        chats={chats}
        activeChatId={activeChatId}
        isCollapsed={isSidebarCollapsed}
        onSelectChat={handleSelectChat}
        onNewChat={handleNewChat}
        onDeleteChat={handleDeleteChat}
        onRenameChat={handleRenameChat}
        onOpenSettings={() => setIsSettingsOpen(true)}
        hasApiKey={connectionMode === 'gemini' ? !!apiKey : connectionMode === 'groq' ? !!groqApiKey : false}
        isDbCloud={isDbCloud}
        user={user}
        onSignIn={handleSignIn}
        connectionMode={connectionMode}
      />

      {/* Main chat interface */}
      <main className="chat-main">
        <header className="chat-header">
          <div className="header-left">
            <button
              className="toggle-sidebar-btn"
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              title="Toggle Sidebar"
              aria-label="Toggle Sidebar"
            >
              <Menu size={18} />
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>
                {activeChat ? activeChat.title : 'AetherIA Agent'}
              </span>
              <span className="model-badge">
                <Cpu size={10} style={{ marginRight: '0.25rem', verticalAlign: 'middle' }} />
                {model === 'gemini-3.5-flash' ? 'Gemini 3.5 Flash' : 
                 model === 'gemini-3.5-pro' ? 'Gemini 3.5 Pro' :
                 model === 'gemini-3.1-flash-lite' ? 'Gemini 3.1 Flash Lite' :
                 model === 'gemini-2.5-flash' ? 'Gemini 2.5 Flash' : 
                 model === 'llama-3.3-70b-versatile' ? 'Llama 3.3 70B' :
                 model === 'llama-3.1-8b-instant' ? 'Llama 3.1 8B' :
                 model === 'llama-3.2-11b-vision-preview' ? 'Llama 3.2 Vision' :
                 model === 'mixtral-8x7b-32768' ? 'Mixtral 8x7B' : model}
              </span>
            </div>
          </div>
          
          <div className="header-right">
            <button
              className="toggle-sidebar-btn"
              onClick={() => setIsSettingsOpen(true)}
              title="Open Settings"
              aria-label="Open Settings"
            >
              <Settings size={18} />
            </button>
          </div>
        </header>

        {/* Scrollable messages panel */}
        <ChatArea
          messages={activeMessages}
          isLoading={isLoading}
          onSelectSuggestion={handleSelectSuggestion}
          onRemixPrompt={handleRemixPrompt}
          onEditMessage={handleEditMessage}
        />

        {/* Floating controls & text input */}
        <div className="chat-input-container">
          <div className="chat-inner-width">
            <form onSubmit={handleSubmit} className="chat-input-wrapper">
              {attachedImage && (
                <div className="input-preview-image-container">
                  <img src={attachedImage.previewUrl} alt="Preview" />
                  <button type="button" className="remove-preview-btn" onClick={() => setAttachedImage(null)} aria-label="Remove image">
                    <X size={10} />
                  </button>
                </div>
              )}
              <div className="textarea-row">
                <textarea
                  ref={textareaRef}
                  className="chat-textarea"
                  rows={1}
                  placeholder={
                    isImageMode
                      ? "Describe the image you want to generate (e.g., 'a futuristic neon city')..."
                      : "Ask AetherIA anything, or type /image to create visuals..."
                  }
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={handleKeyDown}
                />
              </div>

              <div className="input-actions-bar">
                <div className="input-left-buttons">
                  {/* Attach Media Button */}
                  <button
                    type="button"
                    className="input-action-btn"
                    onClick={() => fileInputRef.current?.click()}
                    title="Attach Image"
                    aria-label="Attach Image"
                  >
                    <Paperclip size={16} />
                  </button>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/*"
                    style={{ display: 'none' }}
                  />

                  {/* Image Generation Toggle */}
                  <button
                    type="button"
                    className={`input-action-btn ${isImageMode ? 'active' : ''}`}
                    onClick={() => setIsImageMode(!isImageMode)}
                    title="Toggle Image Generation Mode"
                    aria-label="Toggle Image Generation Mode"
                  >
                    <Image size={16} />
                  </button>

                  {/* Speech Dictation Button */}
                  <button
                    type="button"
                    className={`input-action-btn ${isListening ? 'active' : ''}`}
                    onClick={handleToggleListening}
                    title={isListening ? "Listening... Click to stop" : "Start Voice Typing"}
                    aria-label={isListening ? "Listening... Click to stop" : "Start Voice Typing"}
                    style={isListening ? { animation: 'pulse 1.5s infinite' } : {}}
                  >
                    {isListening ? <MicOff size={16} style={{ color: '#ef4444' }} /> : <Mic size={16} />}
                  </button>
                </div>

                {/* Send Button */}
                <button
                  type="submit"
                  className="send-btn"
                  disabled={!inputText.trim() || isLoading}
                  title="Send Message"
                  aria-label="Send Message"
                >
                  <Send size={16} />
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>

      {/* Settings Panel Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onClearHistory={handleClearHistory}
        user={user}
        onSignOut={signOutUser}
        onSignIn={handleSignIn}
      />
    </div>
  );
}
