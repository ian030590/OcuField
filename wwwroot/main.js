import { init } from './app.js';
init().catch((error) => {
  document.getElementById('status').textContent = String(error);
});
