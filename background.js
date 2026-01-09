function sendMessage(tabId) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, { type: "EXPORT_PDF" }, (resp) => {
      if (chrome.runtime.lastError) return resolve({ ok: false, retry: true });
      resolve(resp);
    });
  });
}

async function sendExportPdf(tabId) {
  const first = await sendMessage(tabId);
  if (first?.ok || !first?.retry) return first;

  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"]
  });

  return sendMessage(tabId);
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
