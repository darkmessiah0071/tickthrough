// The sample list on the home page. Nothing is saved.
document.getElementById('demo').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true'));
  document.getElementById('n').textContent = document.querySelectorAll('#demo [aria-checked=true]').length;
});
