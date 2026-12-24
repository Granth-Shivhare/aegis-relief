# AegisRelief

**AegisRelief** is a transparent, real-time disaster-relief coordination and resource-matching platform connecting **Donors**, **NGOs**, **Volunteers**, **Suppliers**, and **Administrators** so critical aid reaches the right people at the right time.

---

## Core Problem

During disasters, relief efforts often suffer from:
- **Shortages & Duplication** — uncoordinated deliveries cause surplus in some zones and critical gaps in others.
- **Delayed Aid** — slow verification and manual procurement bottlenecks delay urgent supplies.
- **Low Transparency** — donors lack visibility into how funds and resources are allocated and delivered.

## How AegisRelief Works

1. **Identify & Prioritize** — Verified field needs (food, clean water, medicine, shelter, hygiene) are reported and validated.
2. **Donate & Match** — Contributions are intelligently matched to active, high-priority disaster requirements.
3. **Coordinate & Deliver** — NGOs, suppliers, and volunteers coordinate procurement and geo-located dispatch.
4. **Track & Verify** — QR-verified delivery confirmation, media evidence, and real-time analytics ensure end-to-end accountability.

---

## Architecture & Tech Stack

### Frontend (`client/`)
- **React 18** + **Vite**
- **Tailwind CSS**
- **React Router**
- **Leaflet / React-Leaflet** (OpenStreetMap & Geolocation)
- **Recharts** (Real-time analytics)

### Backend (`server/`)
- **Node.js** + **Express.js**
- **Socket.IO** (Real-time status & dispatch updates)
- **MongoDB / Mongoose**
- **JWT & bcryptjs** (Role-based authentication for Admin, Donor, NGO, Supplier, Volunteer)
- **Multer / Cloudinary** (Delivery evidence uploads)
- **Razorpay** (Donation checkout integration)

---

## Project Structure

```text
aegis-relief/
├── client/                 # React + Vite + Tailwind CSS frontend
│   ├── index.html
│   ├── package.json
│   └── src/
│       ├── App.jsx
│       ├── main.jsx
│       └── index.css
├── server/                 # Node.js + Express + Socket.IO API
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── index.js
│       └── routes/
│           └── health.js
├── docs/                   # Architecture & design documentation
│   └── architecture.md
├── .gitignore
├── CONTRIBUTING.md
├── LICENSE
└── README.md
```

---

## Getting Started

### Prerequisites
- Node.js 18+
- npm 9+
- MongoDB (local or MongoDB Atlas)

### 1. Clone the repository
```bash
git clone https://github.com/Granth-Shivhare/aegis-relief.git
cd aegis-relief
```

### 2. Start the Backend (`server/`)
```bash
cd server
cp .env.example .env
npm install
npm run dev
```
The API server runs on `http://localhost:5000` by default (`GET /api/health`).

### 3. Start the Frontend (`client/`)
```bash
cd client
npm install
npm run dev
```
The Vite dev server runs on `http://localhost:5173`.

---

## License

This project is licensed under the [MIT License](LICENSE).
