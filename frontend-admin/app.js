const btn = document.getElementById('btn-health');
const output = document.getElementById('health-result');

btn.addEventListener('click', async () => {
  output.textContent = 'Checking...';

  try {
    const res = await fetch('http://localhost:3000/health');
    const json = await res.json();
    output.textContent = JSON.stringify(json, null, 2);
  } catch (err) {
    output.textContent = 'Error: ' + err;
  }
});
