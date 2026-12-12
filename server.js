const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");

const apiTreePromise = import("@keshavsoft/api-tree").then(module => module.default);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "appointments.json");
const PUBLIC_DIR = path.join(__dirname, "public");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

let writeQueue = Promise.resolve();

const appointmentApiSource = {
  appointments: {
    register: { action: "register" },
    list: { action: "list" },
    state: { action: "state" },
    call: { action: "call" },
    complete: { action: "complete" }
  }
};

const appointmentApiPaths = [
  "appointments.register",
  "appointments.list",
  "appointments.state",
  "appointments.call",
  "appointments.complete"
];

async function ensureDataFile() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try { await fs.access(DATA_FILE); }
  catch { await fs.writeFile(DATA_FILE, JSON.stringify({ appointments: [], currentAppointmentId: null, lastNumber: 0 }, null, 2)); }
}

async function readStore() {
  await ensureDataFile();
  const raw = await fs.readFile(DATA_FILE, "utf8");
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.appointments)) throw new Error("Invalid data format");
    return { appointments: parsed.appointments, currentAppointmentId: parsed.currentAppointmentId || null, lastNumber: Number(parsed.lastNumber) || 0 };
  } catch {
    throw new Error("appointments.json contains invalid JSON. Restore a valid backup before continuing.");
  }
}

function saveStore(store) {
  writeQueue = writeQueue.then(async () => {
    const temp = DATA_FILE + ".tmp";
    await fs.writeFile(temp, JSON.stringify(store, null, 2));
    await fs.rename(temp, DATA_FILE);
  });
  return writeQueue;
}

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(payload));
}

async function readBody(req) {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 1_000_000) throw new Error("Request body too large");
  }
  return body ? JSON.parse(body) : {};
}

function validPatient(name, mobile) {
  const cleanName = String(name || "").trim();
  const cleanMobile = String(mobile || "").replace(/\s+/g, "");
  if (cleanName.length < 2 || cleanName.length > 70) return "Name must be between 2 and 70 characters.";
  if (!/^[+]?[0-9]{10,13}$/.test(cleanMobile)) return "Enter a valid mobile number (10–13 digits, optional +).";
  return null;
}

function appointmentNumber(n) {
  return `A${String(n).padStart(3, "0")}`;
}

async function appointmentApiExecutor({ inRoutePath, inLeafSpec, inParam }) {
  const action = inLeafSpec.action;
  const store = await readStore();

  if (action === "list") {
    return {
      appointments: store.appointments,
      currentAppointment:
        store.appointments.find(a => a.id === store.currentAppointmentId) || null
    };
  }

  if (action === "state") {
    return {
      currentAppointment:
        store.appointments.find(a => a.id === store.currentAppointmentId) || null,
      latestAppointment: store.appointments[0] || null,
      total: store.appointments.length
    };
  }

  if (action === "register") {
    const body = inParam || {};
    const error = validPatient(body.name, body.mobile);

    if (error) {
      return { status: 400, body: { error } };
    }

    store.lastNumber += 1;

    const appointment = {
      id: crypto.randomUUID(),
      appointmentNumber: appointmentNumber(store.lastNumber),
      name: String(body.name).trim(),
      mobile: String(body.mobile).replace(/\s+/g, ""),
      status: "Waiting",
      createdAt: new Date().toISOString(),
      calledAt: null,
      completedAt: null
    };

    store.appointments.unshift(appointment);
    await saveStore(store);

    return { status: 201, body: { appointment } };
  }

  if (action === "call" || action === "complete") {
    const id = inParam?.id;
    const appointment = store.appointments.find(a => a.id === id);

    if (!appointment) {
      return { status: 404, body: { error: "Appointment not found." } };
    }

    if (action === "call") {
      if (appointment.status === "Completed") {
        return {
          status: 409,
          body: { error: "A completed appointment cannot be called again." }
        };
      }

      const previous = store.appointments.find(
        a => a.id === store.currentAppointmentId
      );

      if (previous && previous.id !== appointment.id && previous.status === "Called") {
        previous.status = "Waiting";
      }

      appointment.status = "Called";
      appointment.calledAt = new Date().toISOString();
      store.currentAppointmentId = appointment.id;
    } else {
      appointment.status = "Completed";
      appointment.completedAt = new Date().toISOString();

      if (store.currentAppointmentId === appointment.id) {
        store.currentAppointmentId = null;
      }
    }

    await saveStore(store);

    return {
      status: 200,
      body: {
        appointment,
        currentAppointment:
          store.appointments.find(a => a.id === store.currentAppointmentId) || null
      }
    };
  }

  return {
    status: 404,
    body: { error: `Unknown API operation: ${inRoutePath}` }
  };
}

let appointmentApi;

async function initializeAppointmentApi() {
  const apiTree = await apiTreePromise;

  appointmentApi = apiTree(
    appointmentApiSource,
    appointmentApiPaths,
    appointmentApiExecutor
  );
}


async function handleApi(req, res, url) {
  let result;

  if (req.method === "GET" && url.pathname === "/api/appointments") {
    result = await appointmentApi.appointments.list();
    return sendJson(res, 200, result);
  }

  if (req.method === "GET" && url.pathname === "/api/state") {
    result = await appointmentApi.appointments.state();
    return sendJson(res, 200, result);
  }

  if (req.method === "POST" && url.pathname === "/api/appointments") {
    const body = await readBody(req);
    result = await appointmentApi.appointments.register(body);
    return sendJson(res, result.status, result.body);
  }

  const match = url.pathname.match(
    /^\/api\/appointments\/([a-f0-9-]+)\/(call|complete)$/i
  );

  if (req.method === "PATCH" && match) {
    const [, id, action] = match;

    if (action === "call") {
      result = await appointmentApi.appointments.call({ id });
    } else {
      result = await appointmentApi.appointments.complete({ id });
    }

    return sendJson(res, result.status, result.body);
  }

  return sendJson(res, 404, { error: "API route not found." });
}


async function serveStatic(req, res, url) {
  let requested = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname.slice(1));
  const filePath = path.resolve(PUBLIC_DIR, requested);
  if (!filePath.startsWith(PUBLIC_DIR + path.sep) && filePath !== PUBLIC_DIR) {
    res.writeHead(403); return res.end("Forbidden");
  }
  try {
    const content = await fs.readFile(filePath);
    res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(content);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  try {
    if (url.pathname.startsWith("/api/")) await handleApi(req, res, url);
    else await serveStatic(req, res, url);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) sendJson(res, 500, { error: "Internal server error. Check the server terminal." });
  }
});

ensureDataFile()
  .then(() => initializeAppointmentApi())
  .then(() => {
    server.listen(PORT, () => {
      console.log(`Appointment system running at http://localhost:${PORT}`);
      console.log("KeshavSoft API-tree initialized successfully.");
    });
  })
  .catch(error => {
    console.error("Could not initialize appointment system:", error);
    process.exit(1);
  });
