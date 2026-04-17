const API_KEY = "YOUR_API_KEY";

document.addEventListener('DOMContentLoaded', () => {
  const welcomeState = document.getElementById('welcome-state');
  const loadingState = document.getElementById('loading-state');
  const resultState = document.getElementById('result-state');
  const originalTextEl = document.getElementById('original-text');
  const responseContentEl = document.getElementById('response-content');
  const askBtn = document.getElementById('ask-btn');
  const manualPromptBtn = document.getElementById('manual-prompt');
  const clearBtn = document.getElementById('clear-btn');

  // Basic Markdown Parser (same as content script)
  function parseMarkdown(text) {
    let html = text
      .replace(/\\([*_\`])/g, '$1')
      .replace(/\`\`\`([\s\S]*?)\`\`\`/g, '<pre><code>$1</code></pre>')
      .replace(/\`([^\`]+)\`/g, '<code>$1</code>')
      .replace(/\*\*([^\*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^\*]+)\*/g, '<em>$1</em>')
      .replace(/^### (.*$)/gim, '<h3>$1</h3>')
      .replace(/^## (.*$)/gim, '<h2>$1</h2>')
      .replace(/^# (.*$)/gim, '<h1>$1</h1>')
      .replace(/^\* (.*$)/gim, '<li>$1</li>')
      .replace(/^- (.*$)/gim, '<li>$1</li>')
      .split('\n\n').map(p => {
        if (p.trim().startsWith('<h') || p.trim().startsWith('<pre') || p.trim().startsWith('<li')) {
          return p;
        }
        return `<p>${p.replace(/\n/g, '<br>')}</p>`;
      }).join('');

    html = html.replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');
    return html;
  }

  function showState(state) {
    welcomeState.classList.add('hidden');
    loadingState.classList.add('hidden');
    resultState.classList.add('hidden');

    if (state === 'welcome') welcomeState.classList.remove('hidden');
    else if (state === 'loading') loadingState.classList.remove('hidden');
    else if (state === 'result') resultState.classList.remove('hidden');
  }

  function loadRecent() {
    chrome.storage.local.get(['lastQuery', 'lastResult'], (data) => {
      if (data.lastQuery && data.lastResult) {
        originalTextEl.textContent = `"${data.lastQuery}"`;
        responseContentEl.innerHTML = parseMarkdown(data.lastResult);
        showState('result');
      } else {
        showState('welcome');
      }
    });
  }

  // Load from local storage initially
  loadRecent();

  // Also listen for changes in local storage in case it's updated while popup is open
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (changes.lastResult) {
      loadRecent();
    }
  });

  async function askAI(text) {
    showState('loading');

    try {
      const prompt = `Explain the following in simple terms and provide key points:\n\n${text}`;

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${API_KEY}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: prompt }]
          }]
        })
      });

      if (!response.ok) {
        let errorMsg = response.statusText;
        try {
          const errorData = await response.json();
          if (errorData.error && errorData.error.message) {
            errorMsg = errorData.error.message;
          }
        } catch (e) { }
        throw new Error(`API Error ${response.status}: ${errorMsg}`);
      }

      const data = await response.json();

      let aiResponse = "No response generated.";
      if (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts.length > 0) {
        aiResponse = data.candidates[0].content.parts[0].text;
      }

      const maxLength = 2000;
      if (aiResponse.length > maxLength) {
        aiResponse = aiResponse.substring(0, maxLength) + "... (Response truncated)";
      }

      chrome.storage.local.set({
        lastQuery: text,
        lastResult: aiResponse,
        timestamp: Date.now()
      });

    } catch (error) {
      originalTextEl.textContent = text;
      responseContentEl.innerHTML = `<div style="color: #f38ba8;"><strong>Error:</strong><br>${error.message}</div>`;
      showState('result');
    }
  }

  askBtn.addEventListener('click', () => {
    const text = manualPromptBtn.value.trim();
    if (text) {
      askAI(text);
      manualPromptBtn.value = '';
    }
  });

  clearBtn.addEventListener('click', () => {
    chrome.storage.local.remove(['lastQuery', 'lastResult', 'timestamp'], () => {
      showState('welcome');
    });
  });
});
