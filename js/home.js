// Copy email
(() => {
  const b = document.getElementById('copy'); if (!navigator.clipboard) return; b.hidden = false; let t;
  b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; } catch { b.textContent = 'Copy didn’t work'; } clearTimeout(t); t = setTimeout(() => b.textContent = 'Copy email', 1800); });
})();
