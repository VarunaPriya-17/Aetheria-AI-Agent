// API & AI Agent Integration Service

// Pollinations.ai Image Generation URL builder
export function getGeneratedImageUrl(prompt, model = 'flux-realism') {
  const cleanPrompt = encodeURIComponent(prompt.trim());
  const randomSeed = Math.floor(Math.random() * 1000000);
  return `https://image.pollinations.ai/prompt/${cleanPrompt}?width=1024&height=1024&nologo=true&seed=${randomSeed}&enhance=true&model=${model}`;
}

// Generate realistic reasoning/thinking steps based on the user prompt
export function getThinkingSteps(prompt, isImageGen) {
  if (isImageGen) {
    return [
      "Analyzing image generation request: '" + prompt.slice(0, 40) + "...'",
      "Deconstructing visual elements, lighting, composition and artistic style",
      "Injecting quality modifiers (8k resolution, cinematic lighting, highly detailed)",
      "Sending request to Pollinations.ai synthesis engine...",
      "Rendering canvas elements and refining details"
    ];
  }

  const promptLower = prompt.toLowerCase();
  
  if (promptLower.includes("code") || promptLower.includes("function") || promptLower.includes("program") || promptLower.includes("write a script")) {
    return [
      "Analyzing code generation prompt and checking language context",
      "Determining optimal algorithm and design patterns for requested task",
      "Structuring code organization (imports, functions, execution flow)",
      "Drafting code with syntax considerations and inline documentation",
      "Performing self-correction checks for edge cases and potential bugs"
    ];
  }
  
  if (promptLower.includes("why") || promptLower.includes("how") || promptLower.includes("explain") || promptLower.includes("difference")) {
    return [
      "Identifying target concepts for explanation",
      "Accessing semantic knowledge base for background information",
      "Structuring explanation logically (introduction, core mechanism, comparison, summary)",
      "Simplifying complex analogies for educational clarity",
      "Formatting output with markdown headings and lists for readability"
    ];
  }
  
  return [
    "Receiving conversational input sequence",
    "Resolving user intent and emotional tone",
    "Retrieving contextual history parameters",
    "Synthesizing coherent and natural conversational response"
  ];
}

// Main AI chat generation call
// Main AI chat generation call
export async function sendChatMessage(prompt, chatHistory = [], apiKey = '', model = 'gemini-3.5-flash', attachedImage = null) {
  // If no API key, use keyless fallback immediately
  if (!apiKey) {
    return simulateMockResponse(prompt, chatHistory);
  }

  const maxRetries = 1; // Limit retries to 1 for high speed
  let delay = 400; // Small delay for fast fallback
  let currentModel = model;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      // Format conversation history for Gemini API
      const contents = [];
      
      // Add past history (limit to last 10 messages for token safety)
      const recentHistory = chatHistory.slice(-10);
      recentHistory.forEach(msg => {
        const role = msg.sender === 'user' ? 'user' : 'model';
        const parts = [];
        
        // If history message contains an attached image, send it
        if (msg.attachedImage) {
          parts.push({
            inlineData: {
              mimeType: msg.attachedImage.mimeType,
              data: msg.attachedImage.base64
            }
          });
        }
        
        parts.push({ text: msg.isImage ? `[Generated Image prompt: ${msg.prompt}]` : msg.text });
        
        contents.push({
          role: role,
          parts: parts
        });
      });

      // Add current user prompt + image
      const currentParts = [];
      if (attachedImage) {
        currentParts.push({
          inlineData: {
            mimeType: attachedImage.mimeType,
            data: attachedImage.base64
          }
        });
      }
      currentParts.push({ text: prompt });

      contents.push({
        role: 'user',
        parts: currentParts
      });

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${currentModel}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            contents: contents,
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 2048,
            },
            tools: [
              { google_search: {} }
            ]
          })
        }
      );

      if (!response.ok) {
        const errData = await response.json();
        const errMsg = errData?.error?.message || '';
        const statusCode = response.status;

        // Check for rate limit (429) or service unavailable (503 / overloaded)
        if ((statusCode === 503 || statusCode === 429 || errMsg.toLowerCase().includes("high demand") || errMsg.toLowerCase().includes("overloaded")) && attempt < maxRetries) {
          console.warn(`Gemini API overloaded/rate-limited (attempt ${attempt + 1}). Retrying...`);
          
          // Fallback sequentially to lighter/more stable models if overloaded
          if (currentModel === 'gemini-3.5-pro') {
            currentModel = 'gemini-3.5-flash';
          } else if (currentModel === 'gemini-3.5-flash') {
            currentModel = 'gemini-3.1-flash-lite';
          } else if (currentModel === 'gemini-3.1-flash-lite') {
            currentModel = 'gemini-2.5-flash';
          }

          await new Promise(resolve => setTimeout(resolve, delay));
          delay *= 2; // Exponential backoff
          continue; // Try again
        }

        throw new Error(errMsg || `HTTP error! Status: ${response.status}`);
      }

      const data = await response.json();
      const replyText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      
      if (!replyText) {
        throw new Error("Empty response received from Gemini API.");
      }

      return replyText;
    } catch (error) {
      if (attempt === maxRetries) {
        console.warn("Gemini API failed. Instantly falling back to keyless mode...", error);
        try {
          const fallbackText = await simulateMockResponse(prompt, chatHistory);
          return fallbackText;
        } catch (fallbackError) {
          // Return both errors clearly so the user can diagnose the network or credential issue!
          return `⚠️ **Gemini API connection failed**: ${error.message}\n\n⚠️ **Keyless Fallback connection failed**: ${fallbackError.message}\n\n*Tip: If both failed with 'Failed to fetch', a browser extension (like uBlock Origin, AdBlock, or Brave Shields) or firewall is likely blocking requests to AI endpoints. Please try disabling them for this page.*`;
        }
      }
      // Retry after delay
      await new Promise(resolve => setTimeout(resolve, delay));
      delay *= 2;
    }
  }
}

// Groq AI chat generation call
export async function sendGroqMessage(prompt, chatHistory = [], apiKey = '', model = 'llama-3.3-70b-versatile', attachedImage = null) {
  if (!apiKey) {
    return simulateMockResponse(prompt, chatHistory);
  }

  try {
    let currentModel = model;
    if (attachedImage && !currentModel.includes('vision')) {
      currentModel = 'llama-3.2-11b-vision-preview';
    }

    const messages = [
      {
        role: "system",
        content: "You are AetherIA, a helpful AI assistant. Answer the user prompt accurately. Keep the reply highly professional."
      }
    ];

    const recentHistory = chatHistory.slice(-10);
    recentHistory.forEach(msg => {
      if (msg.id && msg.id.includes('_temp')) return;

      const role = msg.sender === 'user' ? 'user' : 'assistant';
      if (msg.attachedImage) {
        messages.push({
          role: role,
          content: [
            { type: "text", text: msg.isImage ? `[Generated Image prompt: ${msg.prompt}]` : msg.text },
            {
              type: "image_url",
              image_url: {
                url: `data:${msg.attachedImage.mimeType};base64,${msg.attachedImage.base64}`
              }
            }
          ]
        });
      } else {
        messages.push({
          role: role,
          content: msg.isImage ? `[Generated Image prompt: ${msg.prompt}]` : msg.text
        });
      }
    });

    if (attachedImage) {
      messages.push({
        role: "user",
        content: [
          { type: "text", text: prompt },
          {
            type: "image_url",
            image_url: {
              url: `data:${attachedImage.mimeType};base64,${attachedImage.base64}`
            }
          }
        ]
      });
    } else {
      messages.push({
        role: "user",
        content: prompt
      });
    }

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: currentModel,
        messages: messages,
        temperature: 0.7,
        max_tokens: 2048
      })
    });

    if (!response.ok) {
      const errData = await response.json();
      const errMsg = errData?.error?.message || `HTTP error! Status: ${response.status}`;
      throw new Error(errMsg);
    }

    const data = await response.json();
    const replyText = data.choices?.[0]?.message?.content;
    if (!replyText) {
      throw new Error("Empty response received from Groq API.");
    }

    return replyText;
  } catch (error) {
    console.error("Groq API failed, falling back to keyless mode...", error);
    try {
      return await simulateMockResponse(prompt, chatHistory);
    } catch (fallbackError) {
      return `⚠️ **Groq API connection failed**: ${error.message}\n\n⚠️ **Keyless Fallback connection failed**: ${fallbackError.message}\n\n*Tip: If both failed with 'Failed to fetch', a browser extension or firewall is likely blocking requests. Please verify your internet connection.*`;
    }
  }
}

// Helper to fetch from text.pollinations.ai using a fallback chain: Direct -> corsproxy.io -> allorigins.win
async function fetchTextWithProxy(promptPath) {
  const targetUrl = `https://text.pollinations.ai/${promptPath}`;
  
  // 1. Direct fetch with no-referrer (bypasses some browser origin protections)
  try {
    const res = await fetch(targetUrl, { referrerPolicy: 'no-referrer' });
    if (res.ok) {
      const text = await res.text();
      if (text && text.trim()) return text;
    }
  } catch (e) {
    console.warn("Direct fetch failed, attempting corsproxy.io...", e);
  }

  // 2. corsproxy.io
  try {
    const res = await fetch(`https://corsproxy.io/?url=${encodeURIComponent(targetUrl)}`);
    if (res.ok) {
      const text = await res.text();
      if (text && text.trim()) return text;
    }
  } catch (e) {
    console.warn("corsproxy.io fallback failed, attempting api.allorigins.win...", e);
  }

  // 3. api.allorigins.win
  try {
    const res = await fetch(`https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`);
    if (res.ok) {
      const json = await res.json();
      if (json && json.contents && json.contents.trim()) return json.contents;
    }
  } catch (e) {
    console.warn("api.allorigins.win fallback failed", e);
  }

  throw new Error("All proxy attempts failed.");
}

// Intelligent keyless fallback responses using Pollinations AI GET endpoint (CORS-safe & lightning-fast)
async function simulateMockResponse(prompt, chatHistory = []) {
  try {
    let fullPrompt = "You are AetherIA, a helpful AI assistant. Answer the user prompt accurately. Keep the reply highly professional.\n\n";
    
    // Append last 4 messages of history for context
    const recentHistory = chatHistory.slice(-4);
    recentHistory.forEach(msg => {
      // Skip the initial placeholder nodes
      if (msg.id && msg.id.includes('_temp')) return;
      
      fullPrompt += `${msg.sender === 'user' ? 'User' : 'Assistant'}: ${msg.text}\n`;
    });
    
    fullPrompt += `User: ${prompt}\nAssistant:`;

    // Clean prompt to prevent Cloudflare WAF (Web Application Firewall) blocking (403 Forbidden)
    // We replace newlines and colons with simple readable text to avoid looking like SQLi/script injections
    const cleanedPromptPath = encodeURIComponent(fullPrompt)
      .replace(/%0A/g, ' ')  // Replace newlines with space
      .replace(/%3A/g, ' '); // Replace colons with space

    try {
      return await fetchTextWithProxy(cleanedPromptPath);
    } catch (innerError) {
      console.warn("Cleaned history proxy fallback failed, retrying with raw prompt only...", innerError);
      // Absolute fallback: send ONLY the latest prompt via proxy (guaranteed to bypass WAF)
      const rawPromptPath = encodeURIComponent(prompt.trim());
      try {
        return await fetchTextWithProxy(rawPromptPath);
      } catch (rawError) {
        throw new Error(`Fallback proxy failed: ${rawError.message}`);
      }
    }
  } catch (error) {
    console.error("Keyless fallback API failed:", error);
    throw new Error(`Fallback connection failed: ${error.message}`);
  }
}
