const $ = (id) => document.getElementById(id);
const form = $("registerForm");
let toastTimer;

$("todayDate").textContent = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}
function timeLabel(iso) {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}
function showToast(message, error = false) {
  const toast = $("toast");
  toast.textContent = message;
  toast.className = `toast show${error ? " error" : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.className = "toast", 2800);
}
async function api(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { "Content-Type": "application/json", ...(options.headers || {}) } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}
function renderCurrent(appointment) {
  if (!appointment) {
    $("currentAppointment").innerHTML = `<div class="empty-current"><span>◷</span><strong>No patient called</strong><p>Call an appointment to display it here.</p></div>`;
    return;
  }
  $("currentAppointment").innerHTML = `
    <div class="current-number">${escapeHtml(appointment.appointmentNumber)}</div>
    <h3>${escapeHtml(appointment.name)}</h3>
    <p>Called at ${timeLabel(appointment.calledAt || appointment.createdAt)}</p>
    <span class="status status-called">CALLED</span>`;
}
function renderRows(appointments) {
  $("appointmentRows").innerHTML = appointments.length ? appointments.map(a => {
    const status = a.status.toLowerCase();
    const action = a.status === "Completed"
      ? `<span class="muted small">Finished</span>`
      : `<button class="table-btn call-btn" data-action="call" data-id="${a.id}" ${a.status === "Called" ? "disabled" : ""}>${a.status === "Called" ? "Calling" : "Call patient"}</button>
         <button class="table-btn complete-btn" data-action="complete" data-id="${a.id}">Complete</button>`;
    return `<tr>
      <td><strong class="appointment-id">${escapeHtml(a.appointmentNumber)}</strong></td>
      <td><strong>${escapeHtml(a.name)}</strong></td><td>${escapeHtml(a.mobile)}</td>
      <td>${timeLabel(a.createdAt)}</td><td><span class="status status-${status}">${escapeHtml(a.status)}</span></td><td><div class="actions">${action}</div></td>
    </tr>`;
  }).join("") : `<tr><td colspan="6" class="table-empty">No appointments registered yet. Add the first patient above.</td></tr>`;
}
async function refresh() {
  try {
    const data = await api("/api/appointments");
    const list = data.appointments;
    $("totalCount").textContent = list.length;
    $("waitingCount").textContent = list.filter(a => a.status === "Waiting").length;
    $("completedCount").textContent = list.filter(a => a.status === "Completed").length;
    $("queueTotal").textContent = `${list.length} patient${list.length === 1 ? "" : "s"}`;
    renderRows(list);
    renderCurrent(data.currentAppointment);
  } catch (error) { showToast(error.message, true); }
}
form.addEventListener("submit", async event => {
  event.preventDefault();
  const submit = form.querySelector("button[type=submit]");
  submit.disabled = true;
  try {
    const payload = Object.fromEntries(new FormData(form));
    const data = await api("/api/appointments", { method: "POST", body: JSON.stringify(payload) });
    form.reset();
    $("registerMessage").textContent = `${data.appointment.appointmentNumber} registered successfully for ${data.appointment.name}.`;
    $("registerMessage").className = "message success";
    showToast(`Appointment ${data.appointment.appointmentNumber} created`);
    await refresh();
  } catch (error) {
    $("registerMessage").textContent = error.message;
    $("registerMessage").className = "message error-text";
  } finally { submit.disabled = false; }
});
$("appointmentRows").addEventListener("click", async event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  button.disabled = true;
  try {
    const action = button.dataset.action;
    const result = await api(`/api/appointments/${button.dataset.id}/${action}`, { method: "PATCH" });
    showToast(action === "call" ? `${result.appointment.appointmentNumber} called` : `${result.appointment.appointmentNumber} completed`);
    await refresh();
  } catch (error) { showToast(error.message, true); await refresh(); }
});
refresh();
setInterval(refresh, 3000);
