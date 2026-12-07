# ResQ — AI-Powered Emergency Resource Coordination System

Full-stack emergency coordination platform built with **React**, **Node.js (Express)**, **MongoDB (Mongoose)**, **Socket.IO**, and **Leaflet Live GIS**.

## Features

### Dual-Level Authentication (`/login`)
- **Citizen / User Panel**: Sign in or register to report emergencies, view AI dispatch updates, and inspect live public emergency resources.
- **Command / Admin Panel**: Sign in with Admin credentials (`admin@resq.org` / `admin123`) to access Live GIS Operations, Fleet Management, AI Audit Registry, Resource Override Controls, and Police Verification Analytics.

### User Interface (`/user`)
1. **Emergency Reporting with Live GPS & Compulsory Live Camera**: Captures Incident Title, Emergency Type, Severity, People Affected, GPS coordinates (via browser Geolocation permission or interactive map click), Incident Details, and a **compulsory live camera photo** via `getUserMedia`.
2. **Real-Time AI Coordination & Request Tracking**: Matches nearest hospital with available beds, assigns nearest ambulance with ETA, transmits case dossier to nearest police station, and streams live status updates (including Admin overrides).
3. **Public Live Resource Accessibility**: Interactive map and distance-sorted directory of live Hospitals (bed/ICU availability), Ambulances (status & driver contact), and Police Stations.
4. **Visual AI Fake-vs-Real Detection (% AI Flag)**: Evaluates report authenticity **solely from the captured live camera photo** (not user-written text) and assigns a 0–100% fake-risk score (`AI_APPROVED`, `FLAGGED_REVIEW`, or `AI_REJECTED`).

### Admin Interface (`/admin`)
1. **Live GIS Operation Map**: Interactive Leaflet tactical map with layer toggles, pulsing incident markers, fleet markers, and dispatch vector lines.
2. **Separate Fleet & Facility Manager Window**: Dedicated tabs to add/manage **Hospitals**, **Ambulances**, **Fire Trucks**, **Rescue Teams**, and **Police Stations**.
3. **Backend Incident Registry**: Searchable audit table showing AI fake-risk %, AI verdict, assigned resources, and status.
4. **Admin Allocation Override**: Immediately **Stop AI Allocation** (recalls ambulance, restores bed reservation) or **Alter/Reassign** any unit.
5. **Searchable Graphical Dashboard**: Filter by location/area, past days, or custom date range (`fromDate`–`toDate`) with Recharts visualizations and CSV export for police verification.

## Setup & Running Locally

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure MongoDB (`server/.env`)
- By default, `MONGO_URI=mongodb://127.0.0.1:27017/resq_emergency`.
- If a local `mongod` instance is not running, `USE_IN_MEMORY_FALLBACK=true` automatically boots an embedded MongoDB Memory Server so the entire stack works immediately. Set `USE_IN_MEMORY_FALLBACK=false` in production to enforce an external MongoDB / Atlas cluster.

### 3. Run Backend & Frontend
Terminal 1:
```bash
npm run dev:server
```
Terminal 2:
```bash
npm run dev:client
```
Open `http://localhost:5173`.

## Demo Credentials
- **Citizen User**: `user@resq.org` / `user123`
- **Admin Commander**: `admin@resq.org` / `admin123`
