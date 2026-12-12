let lastCalledId = null;
let audioContext = null;
let soundEnabled = false;
const $ = id => document.getElementById(id);

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}
function chime() {
  if (!soundEnabled || !audioContext) return;
  const now = audioContext.currentTime;
  [0, 0.22].forEach((offset, index) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = index ? 880 : 660;
    gain.gain.setValueAtTime(0.0001, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.16, now + offset + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.32);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now + offset);
    oscillator.stop(now + offset + 0.34);
  });
}
$("enableSound").addEventListener("click", async () => {
  try {
    audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
    await audioContext.resume();
    soundEnabled = true;
    $("enableSound").textContent = "Sound enabled ✓";
    $("enableSound").classList.add("enabled");
    chime();
  } catch { $("enableSound").textContent = "Sound unavailable"; }
});
async function updateDisplay() {
  try {
    const response = await fetch("/api/state", { cache: "no-store" });
    const data = await response.json();
    const appointment = data.currentAppointment;
    if (appointment) {
      $("displayStatus").textContent = appointment.status.toUpperCase();
      $("displayStatus").className = `status status-${appointment.status.toLowerCase()}`;
      $("displayPatient").innerHTML = `<div class="display-number">${escapeHtml(appointment.appointmentNumber)}</div><h2>${escapeHtml(appointment.name)}</h2><p>Please proceed to the doctor's room.</p>`;
      if (lastCalledId && lastCalledId !== appointment.id) chime();
      lastCalledId = appointment.id;
    } else {
      $("displayStatus").textContent = "WAITING";
      $("displayStatus").className = "status status-waiting";
      $("displayPatient").innerHTML = `<div class="display-number">---</div><h2>Waiting for next patient</h2><p>Your appointment will appear here.</p>`;
      lastCalledId = null;
    }
    $("lastUpdated").textContent = `Updated ${new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
  } catch {
    $("lastUpdated").textContent = "Reconnecting…";
  }
}
updateDisplay();
setInterval(updateDisplay, 1500);
