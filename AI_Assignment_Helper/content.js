let container = null;

function createContainer() {
  if (document.getElementById('ai-assignment-helper-container')) {
    container = document.getElementById('ai-assignment-helper-container');
    return;
  }

  container = document.createElement('div');
  container.id = 'ai-assignment-helper-container';
  
  container.innerHTML = `
    <div id="ai-assignment-toolbar">
      <h3 id="ai-assignment-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
        </svg>
        AI Assignment Helper
      </h3>
      <button id="ai-assignment-close" aria-label="Close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
    </div>
    <div id="ai-assignment-content"></div>
  `;

  document.body.appendChild(container);

  document.getElementById('ai-assignment-close').addEventListener('click', () => {
    hideContainer();
  });
}

function showContainer() {
  if (!container) createContainer();
  container.offsetHeight; // Trigger reflow
  container.classList.add('ai-visible');
}

function hideContainer() {
  if (container) {
    container.classList.remove('ai-visible');
  }
}

function simpleMarkdownToHTML(text) {
  let html = text
    // Escaped markdown chars
    .replace(/\\([*_\`])/g, '$1')
    // Code blocks
    .replace(/\`\`\`([\s\S]*?)\`\`\`/g, '<pre><code>$1</code></pre>')
    // Inline code
    .replace(/\`([^\`]+)\`/g, '<code>$1</code>')
    // Bold
    .replace(/\*\*([^\*]+)\*\*/g, '<strong>$1</strong>')
    // Italic
    .replace(/\*([^\*]+)\*/g, '<em>$1</em>')
    // Headers
    .replace(/^### (.*$)/gim, '<h3>$1</h3>')
    .replace(/^## (.*$)/gim, '<h2>$1</h2>')
    .replace(/^# (.*$)/gim, '<h1>$1</h1>')
    // Bullet Points (very basic)
    .replace(/^\* (.*$)/gim, '<li>$1</li>')
    .replace(/^- (.*$)/gim, '<li>$1</li>')
    // Paragraphs vs Breaks
    .split('\n\n').map(p => {
      // Don't wrap tags that already are block elements
      if (p.trim().startsWith('<h') || p.trim().startsWith('<pre') || p.trim().startsWith('<li')) {
        return p;
      }
      return `<p>${p.replace(/\n/g, '<br>')}</p>`;
    }).join('');

  // Wrap loose LIs into UL
  html = html.replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');
  
  return html;
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "show_loading") {
    createContainer();
    const content = document.getElementById('ai-assignment-content');
    content.innerHTML = `
      <div id="ai-assignment-loader">
        <div class="ai-spinner"></div>
        <span>Analyzing text...</span>
      </div>
    `;
    showContainer();
  } 
  else if (request.action === "show_result") {
    if (!container) createContainer();
    const content = document.getElementById('ai-assignment-content');
    content.innerHTML = simpleMarkdownToHTML(request.result);
    showContainer();
  }
  else if (request.action === "show_error") {
    if (!container) createContainer();
    const content = document.getElementById('ai-assignment-content');
    content.innerHTML = `<div class="ai-error"><strong>Error:</strong><br>${request.error}</div>`;
    showContainer();
  }
});
