# DormCare — High-Fidelity Prototype

Interactive high-fidelity prototype for **DormCare: A Tenant Complaint and Maintenance Request Management System for Selected Boarding Houses in Iligan City** (ISY130 – Customer Relationship Management).

## Quick Start

- **Option 1 (Recommended — Local Full-Stack Prototype Server):**
  Double-click `Start_DormCare.cmd` or run:
  ```powershell
  node server.mjs
  ```
  Then open **http://127.0.0.1:4180** in your browser. State persists to `data/db.json` via `/api/state`.

- **Option 2 (Zero-Server Offline Fallback):**
  Open `public/index.html` directly in a browser (persists to `localStorage`).

## Key Workflow Design

- **Single-Property Scope (Standalone per Boarding House):** Designed for one boarding house deployment (modeled as *Mabuhay House*) without marketplace listings, rent billing, or digital leases.
- **Who Sets Up DormCare?**
  1. **Property Owner** initializes the boarding house workspace, defines rooms and shared areas, and invites the designated **Caretaker** via a one-time activation code. Afterward, the Owner uses a strictly **read-only** monitoring dashboard.
  2. **Caretaker** activates their operational admin workspace, manages **Tenants & Rooms**, issues one-time room invite codes so tenants can connect, triages complaints (including assisted logging of in-person/SMS/Messenger reports), assesses repair timing & duration, and updates ticket statuses.
  3. **Student Tenant** connects via their room's invite code, submits maintenance reports (**without** guessing availability upfront), **acknowledges availability** once the caretaker proposes a repair window and duration, and confirms whether the repair resolved the issue.

See [SCENARIOS.md](./SCENARIOS.md) for the three built-in interactive walkthroughs.
