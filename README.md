# DormCare — High-Fidelity Prototype

Official interactive high-fidelity prototype for **DormCare: A Tenant Complaint and Maintenance Request Management System for Selected Boarding Houses in Iligan City** (ISY130 – Customer Relationship Management).

## Two Separate Files / Entry Points

1. **Official Working System (`Start_DormCare.cmd` / `node server.mjs`):**
   - Run `node server.mjs` (or double-click `Start_DormCare.cmd`) and open **http://127.0.0.1:4180**.
   - Uses the official unified **Sign In / Join with Room Code / Activate Caretaker / Property Setup** flow.
   - Includes a small collapsible **Dev Switcher** floating tab in the bottom-right corner for quick testing and debugging across Tenant, Caretaker, and Owner sessions.
   - Default seeded test accounts (password: `password`):
     - **Tenant:** `alex@dorm.ph` (Room 204)
     - **Caretaker:** `caretaker@dorm.ph`
     - **Owner:** `owner@dorm.ph`

2. **Standalone Scenarios Guide (`DormCare_Scenarios.html`):**
   - Double-click `DormCare_Scenarios.html` directly in Windows File Explorer — **no local server required**.
   - Explains real-world deployment (local vs. online), why no separate Admin role is needed, why Tenant accounts are required, and walks through Scenarios 1, 2, and 3 (including the printed QR/room invite slip and Caretaker-first assessment → Tenant availability acknowledgment flow).
