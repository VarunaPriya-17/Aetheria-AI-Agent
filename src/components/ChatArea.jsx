import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Sparkles, ArrowRight, Copy, Check, ChevronDown, ChevronUp, Download, Maximize2, RotateCcw, AlertCircle, Pencil } from 'lucide-react';

// Collapsible thinking accordion sub-component
function ThinkingAccordion({ steps }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="thinking-accordion">
      <div className="thinking-header" onClick={() => setIsOpen(!isOpen)}>
        <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Sparkles size={12} className="spinner" style={{ animationDuration: '3s' }} />
          Reasoning Process ({steps.length} steps)
        </span>
        {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </div>
      {isOpen && (
        <div className="thinking-content">
          {steps.map((step, idx) => (
            <div key={idx} style={{ display: 'flex', gap: '0.5rem', marginBottom: idx === steps.length - 1 ? 0 : '0.4rem' }}>
              <span style={{ color: 'hsl(var(--primary))', fontWeight: 600 }}>{idx + 1}.</span>
              <span>{step}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Copyable CodeBlock sub-component
function CodeBlock({ language, value }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{ position: 'relative', margin: '1rem 0' }}>
      <div className="code-header">
        <span>{language || 'code'}</span>
        <button className="code-copy-btn" onClick={handleCopy}>
          {copied ? <Check size={12} style={{ color: '#22c55e' }} /> : <Copy size={12} />}
          <span>{copied ? 'Copied!' : 'Copy code'}</span>
        </button>
      </div>
      <pre>
        <code>{value}</code>
      </pre>
    </div>
  );
}

// Visual Image Generation Card
function ImageGenCard({ imageUrl, prompt, onRemix, onZoom }) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  const handleDownload = async () => {
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `aetheria-${prompt.toLowerCase().replace(/[^a-z0-9]/g, '-')}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error("Download failed:", err);
      // Fallback: open in new tab
      window.open(imageUrl, '_blank');
    }
  };

  return (
    <div className="image-generation-card">
      <div className="image-wrapper">
        {!imgLoaded && !hasError && (
          <div className="image-overlay-loader">
            <div className="spinner"></div>
            <span style={{ fontSize: '0.8rem', color: 'hsl(var(--text-secondary))' }}>
              Synthesizing visual elements...
            </span>
          </div>
        )}
        {hasError ? (
          <div className="image-overlay-loader" style={{ background: 'rgba(239, 68, 68, 0.1)' }}>
            <AlertCircle size={24} style={{ color: '#ef4444' }} />
            <span style={{ fontSize: '0.8rem', color: '#ef4444' }}>
              Failed to generate image. Try again.
            </span>
          </div>
        ) : (
          <img
            src={imageUrl}
            alt={prompt}
            className={imgLoaded ? 'loaded' : ''}
            onLoad={() => setImgLoaded(true)}
            onError={() => setHasError(true)}
          />
        )}
      </div>
      <div className="image-actions">
        <div className="image-prompt" title={prompt}>
          Prompt: <em>{prompt}</em>
        </div>
        {imgLoaded && (
          <div className="image-buttons">
            <button className="image-btn" onClick={() => onZoom(imageUrl, prompt)} title="Zoom Image" aria-label="Zoom Image">
              <Maximize2 size={13} />
            </button>
            <button className="image-btn" onClick={handleDownload} title="Download Image" aria-label="Download Image">
              <Download size={13} />
            </button>
            <button className="image-btn" onClick={() => onRemix(prompt)} title="Remix Prompt" aria-label="Remix Prompt">
              <RotateCcw size={13} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ChatArea({
  messages,
  isLoading,
  onSelectSuggestion,
  onRemixPrompt,
  onEditMessage
}) {
  const scrollContainerRef = useRef(null);
  const [zoomData, setZoomData] = useState(null);
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editText, setEditText] = useState('');
  const [copiedMessageId, setCopiedMessageId] = useState(null);

  const handleStartEdit = (id, text) => {
    setEditingMessageId(id);
    setEditText(text);
  };

  const handleSaveEdit = (id) => {
    if (editText.trim()) {
      onEditMessage(id, editText.trim());
      setEditingMessageId(null);
      setEditText('');
    }
  };

  const handleCopyMessageText = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedMessageId(id);
    setTimeout(() => setCopiedMessageId(null), 2000);
  };

  // Auto scroll to bottom
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const suggestions = [
    {
      title: "Generate Image",
      desc: "Create high-fidelity visuals using specific style cues.",
      prompt: "/image a futuristic neon cyberpunk street with rain puddles, volumetric lighting, photorealistic, 8k resolution",
      icon: "🎨"
    },
    {
      title: "Write Code",
      desc: "Get helper functions, layouts, or debug scripts.",
      prompt: "Write a React state hook for user session authentication with secure LocalStorage storage.",
      icon: "💻"
    },
    {
      title: "Deep Explanations",
      desc: "Deconstruct complex ideas or physics properties.",
      prompt: "Explain how quantum computing superposition works in plain english with an analogy.",
      icon: "🔬"
    },
    {
      title: "Draft Materials",
      desc: "Summaries, comparison grids, or marketing pitches.",
      prompt: "Create a markdown comparison table of leading database engines highlighting scaling, syntax and pricing.",
      icon: "📝"
    }
  ];

  const handleZoom = (url, prompt) => {
    setZoomData({ url, prompt });
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <div className="messages-container" ref={scrollContainerRef}>
        <div className="chat-inner-width" style={{ height: messages.length === 0 ? '100%' : 'auto' }}>
          {messages.length === 0 ? (
            <div className="welcome-container">
              <div className="welcome-logo">✨</div>
              <h1 className="welcome-title">How can AetherIA assist you today?</h1>
              <p className="welcome-subtitle">
                An advanced creative companion. Ask general reasoning questions, construct complex scripts, or trigger high-definition image generation.
              </p>
              
              <div className="suggestion-grid">
                {suggestions.map((card, idx) => (
                  <button
                    key={idx}
                    className="suggestion-card"
                    onClick={() => onSelectSuggestion(card.prompt)}
                  >
                    <div className="suggestion-icon">{card.icon}</div>
                    <h4>{card.title}</h4>
                    <p>{card.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {messages.map((msg) => (
                <div key={msg.id} className={`message-row ${msg.sender === 'user' ? 'user' : 'ai'}`}>
                  {msg.sender === 'ai' && (
                    <div className="avatar ai">Æ</div>
                  )}
                  
                  <div className="message-bubble">
                    {/* Render reasoning steps first if assistant message has them */}
                    {msg.sender === 'ai' && msg.thinkingSteps && msg.thinkingSteps.length > 0 && (
                      <ThinkingAccordion steps={msg.thinkingSteps} />
                    )}

                    {msg.isImage ? (
                      <ImageGenCard
                        imageUrl={msg.imageUrl}
                        prompt={msg.prompt}
                        onRemix={onRemixPrompt}
                        onZoom={handleZoom}
                      />
                    ) : (
                      <>
                        {msg.sender === 'user' ? (
                          editingMessageId === msg.id ? (
                            <div className="edit-message-container">
                              <textarea
                                value={editText}
                                onChange={(e) => setEditText(e.target.value)}
                                className="edit-message-textarea"
                              />
                              <div className="edit-message-actions">
                                <button type="button" className="btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', borderRadius: '8px' }} onClick={() => setEditingMessageId(null)}>
                                  Cancel
                                </button>
                                <button type="button" className="btn-primary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', borderRadius: '8px' }} onClick={() => handleSaveEdit(msg.id)}>
                                  Save & Submit
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div style={{ position: 'relative' }}>
                              {msg.attachedImage && (
                                <div className="message-attached-image-container">
                                  <img src={msg.attachedImage.previewUrl} alt="Attached" className="message-attached-image" />
                                </div>
                              )}
                              <p style={{ whiteSpace: 'pre-wrap' }}>{msg.text}</p>
                              <button
                                type="button"
                                className="message-edit-btn"
                                onClick={() => handleStartEdit(msg.id, msg.text)}
                                title="Edit Prompt"
                                aria-label="Edit Prompt"
                              >
                                <Pencil size={11} />
                              </button>
                            </div>
                          )
                        ) : (
                          <>
                            <div className="markdown-body">
                              <ReactMarkdown
                                remarkPlugins={[remarkGfm]}
                                components={{
                                  code: renderCodeBlock
                                }}
                              >
                                {msg.text}
                              </ReactMarkdown>
                            </div>
                            {msg.text && (
                              <div className="message-utility-bar">
                                <button
                                  type="button"
                                  className="utility-btn"
                                  onClick={() => handleCopyMessageText(msg.id, msg.text)}
                                  title="Copy response"
                                  aria-label="Copy response"
                                >
                                  {copiedMessageId === msg.id ? <Check size={12} style={{ color: '#22c55e' }} /> : <Copy size={12} />}
                                  <span>{copiedMessageId === msg.id ? 'Copied!' : 'Copy'}</span>
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </>
                    )}
                  </div>

                  {msg.sender === 'user' && (
                    <div className="avatar user">U</div>
                  )}
                </div>
              ))}

              {/* Streaming loading skeleton */}
              {isLoading && (
                <div className="message-row ai">
                  <div className="avatar ai">Æ</div>
                  <div className="message-bubble">
                    <div className="typing-indicator">
                      <div className="typing-dot"></div>
                      <div className="typing-dot"></div>
                      <div className="typing-dot"></div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Image Zoom Portal Modal */}
      {zoomData && (
        <div className="image-zoom-overlay" onClick={() => setZoomData(null)}>
          <button className="image-zoom-close" onClick={() => setZoomData(null)} aria-label="Close zoom view">
            <ChevronDown size={24} style={{ transform: 'rotate(90deg)' }} />
          </button>
          <div className="image-zoom-wrapper" onClick={(e) => e.stopPropagation()}>
            <img src={zoomData.url} alt={zoomData.prompt} />
            <div className="image-zoom-prompt">
              "{zoomData.prompt}"
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ReactMarkdown code block renderer override function
function renderCodeBlock({ node, inline, className, children, ...props }) {
  const match = /language-(\w+)/.exec(className || '');
  const lang = match ? match[1] : '';
  const code = String(children).replace(/\n$/, '');

  return !inline && match ? (
    <CodeBlock language={lang} value={code} />
  ) : (
    <code className={className} {...props}>
      {children}
    </code>
  );
}
