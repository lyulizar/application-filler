document.getElementById('opts').onclick = () => chrome.runtime.openOptionsPage();
document.getElementById('fill').onclick = async () => {
  const s = document.getElementById('s');
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  chrome.tabs.sendMessage(tab.id, { type: 'FILL' }, () => {
    s.textContent = chrome.runtime.lastError
      ? "Can't run on this page. Try reloading it."
      : 'Done. Review the highlighted fields.';
  });
};
