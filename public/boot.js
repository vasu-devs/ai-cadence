// Runs before first paint: social-card mode and saved theme, so there is no flash.
if (/[?&]og(=|&|$)/.test(location.search)) document.documentElement.classList.add('is-og');
try {
  var t = localStorage.getItem('cadence-theme');
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
} catch (e) {}
