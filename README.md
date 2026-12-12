# CareQueue — Appointment Registration and Notification System

A two-screen appointment registration and notification application built using Node.js, HTML, CSS, JavaScript, JSON-file persistence, and the KeshavSoft API-tree package.

## Features

- Register patients using their name and mobile number.
- Automatically generate sequential appointment numbers (`A001`, `A002`, ...).
- Persist appointment records in `data/appointments.json`.
- Display Waiting, Called, and Completed appointment statuses.
- Call patients from the doctor dashboard.
- Mark appointments as Completed.
- Automatically refresh the public patient display.
- Optional audio notification when a new patient is called.
- Recover appointment information after server restarts.
- Validate patient information and handle API errors.
- Use atomic JSON-file writes for data persistence.

## Technologies Used

- Node.js
- JavaScript
- HTML5 and CSS3
- KeshavSoft `@keshavsoft/api-tree` (v11.1.1)
- JSON file storage
- Node.js built-in HTTP, filesystem, path, and crypto modules

## Requirements

- Node.js 20.10 or newer
- npm

## Installation and Setup

Clone or download the project.

Install dependencies:

```bash
npm install
```

Start the application:

```bash
npm start
```

The terminal should display:

```text
Appointment system running at http://localhost:3000
KeshavSoft API-tree initialized successfully.
```

Open the following pages:

- Doctor Dashboard: http://localhost:3000/
- Patient Display: http://localhost:3000/display.html

## Project Structure

```text
appointment-notification-system/
├── data/
│   └── appointments.json
├── public/
│   ├── index.html
│   ├── display.html
│   ├── styles.css
│   ├── app.js
│   └── display.js
├── server.js
├── package.json
├── package-lock.json
├── .gitignore
└── README.md
```

## Architecture

The application uses the following architecture:

1. **Frontend:** The doctor dashboard and patient display are implemented using HTML, CSS, and browser JavaScript.
2. **HTTP Server:** Node.js built-in HTTP module handles incoming requests and serves frontend files.
3. **KeshavSoft API-tree:** The `@keshavsoft/api-tree` package creates callable API routes and forwards operations to a shared executor.
4. **API Executor:** A common executor handles patient registration, appointment retrieval, calling patients, and completing appointments.
5. **Storage:** Appointment information is stored persistently in `data/appointments.json`.
6. **Display Updates:** The dashboard and public display periodically fetch updated appointment information from the backend.
7. **Notifications:** The patient display can play an audio chime when a newly called appointment is detected, after the user enables sound.

## KeshavSoft API-tree Integration

The project integrates the KeshavSoft `@keshavsoft/api-tree` npm package.

KeshavSoft library used

GitHub repository: https://github.com/keshavsoft/api-tree

NPM package: https://www.npmjs.com/package/@keshavsoft/api-tree

Installed version: 11.1.1

Why this library was used:

The @keshavsoft/api-tree library generates callable API routes from declarative route paths and a shared executor. It helps organize appointment operations such as registration, listing, state retrieval, calling and completion, reducing repetitive route-handler code.

The API-tree is configured with five appointment operations:

| API-tree route | Operation |
|---|---|
| `appointments.register` | Register a new patient |
| `appointments.list` | Retrieve all appointments |
| `appointments.state` | Retrieve the current appointment and queue summary |
| `appointments.call` | Call a patient |
| `appointments.complete` | Complete an appointment |

The API-tree uses a shared executor function to process these operations.

The Node.js HTTP server maps incoming REST API requests to the corresponding callable API-tree routes. The executor performs validation, appointment updates, and JSON-file persistence.

The package is dynamically imported because the application uses CommonJS while `@keshavsoft/api-tree` is an ES module.

## REST API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/appointments` | Retrieve all appointments and current appointment |
| GET | `/api/state` | Retrieve current appointment and queue summary |
| POST | `/api/appointments` | Register a patient |
| PATCH | `/api/appointments/:id/call` | Call a patient |
| PATCH | `/api/appointments/:id/complete` | Complete an appointment |

Example registration request:

```json
{
  "name": "Aarav Sharma",
  "mobile": "9876543210"
}
```

## Data Model

Each appointment contains:

- `id`: Unique UUID.
- `appointmentNumber`: Sequential appointment number.
- `name`: Patient name.
- `mobile`: Patient mobile number.
- `status`: Waiting, Called, or Completed.
- `createdAt`: Registration timestamp.
- `calledAt`: Call timestamp or null.
- `completedAt`: Completion timestamp or null.

## Testing

The following operations were tested:

1. Started the Node.js application successfully.
2. Verified successful KeshavSoft API-tree initialization.
3. Registered patients and verified sequential appointment numbers.
4. Retrieved appointment records using the GET endpoint.
5. Called a registered patient and verified the Called status.
6. Verified that the patient display updated automatically.
7. Completed an appointment and verified the Completed status.
8. Verified that the current appointment was cleared after completion.
9. Restarted the Node.js server.
10. Retrieved the appointment records again and verified that all four test records remained saved.

## Limitations and Future Improvements

- Polling is used for display updates instead of WebSockets.
- JSON-file storage is suitable for a small demonstration but is not intended for concurrent multi-server production workloads.
- Authentication and role-based access control are not implemented.
- Appointment numbers continue increasing across server restarts rather than resetting daily.

## License

This project was developed as an appointment registration and notification system assessment project.