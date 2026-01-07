async function sendExportPdf(tabId) {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"]
  });

  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, { type: "EXPORT_PDF" }, (resp) => {
      if (chrome.runtime.lastError) {
        return resolve({ ok: false, error: "Could not connect to the page." });
      }
      resolve(resp);
    });
  });
}

async function showAlert(tabId, message) {
  await chrome.scripting.executeScript({
    target: { tabId },
    func: (msg) => alert(msg),
    args: [message]
  });
}

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab?.id) return;

  const resp = await sendExportPdf(tab.id);
  if (!resp?.ok) {
    await showAlert(tab.id, resp?.error || "Could not open print view.");
  }
});
