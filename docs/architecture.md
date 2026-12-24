# AegisRelief Architecture

## System Flow

```text
Needs Reported ─▶ Needs Validated ─▶ Funds / Supplies Contributed
      ─▶ Donations Matched ─▶ Resources Procured ─▶ Impact Verified (QR + Evidence)
```

## Layers

1. **Presentation Layer (`client/`)**
   - React + Vite + Tailwind CSS
   - Role-based dashboards: Admin, Donor, NGO, Supplier, Volunteer
   - Live disaster map (OpenStreetMap + Leaflet) and analytics (Recharts)

2. **API & Real-Time Layer (`server/`)**
   - Express REST API + Socket.IO WebSockets
   - JWT authentication + bcryptjs password hashing
   - Donation Management Engine (resource matching, tracking, requirement management)

3. **Data & Verification Layer**
   - MongoDB Atlas for structured campaign, user, requirement, and donation records
   - Cloudinary + Multer for delivery photo/document evidence
   - QR generation and scanning for last-mile delivery verification
