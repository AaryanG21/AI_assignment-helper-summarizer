const API_KEY = "YOUR_API_KEY";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "ask-ai-assignment",
    title: "Ask AI",
    contexts: ["selection"]
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "ask-ai-assignment" && info.selectionText) {
    const selectedText = info.selectionText;

    // Notify content script to show Loading...
    chrome.tabs.sendMessage(tab.id, {
      action: "show_loading",
      text: selectedText
    }).catch(err => console.log("Content script not ready or another issue.", err));

    try {
      const prompt = `Explain the following in simple terms and provide key points:\n\n${selectedText}`;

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

      // Limit response length for readability if requested
      const maxLength = 2000;
      if (aiResponse.length > maxLength) {
        aiResponse = aiResponse.substring(0, maxLength) + "... (Response truncated for readability)";
      }

      // Send the actual result to the content script
      chrome.tabs.sendMessage(tab.id, {
        action: "show_result",
        result: aiResponse,
        text: selectedText
      });

      // Save to storage for the popup to show history
      chrome.storage.local.set({
        lastQuery: selectedText,
        lastResult: aiResponse,
        timestamp: Date.now()
      });

    } catch (error) {
      console.error(error);
      chrome.tabs.sendMessage(tab.id, {
        action: "show_error",
        error: error.message
      });
    }
  }
});
