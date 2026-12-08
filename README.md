# DormCare — High-Fidelity Prototype

Official interactive high-fidelity prototype for **DormCare: A Tenant Complaint and Maintenance Request Management System for Selected Boarding Houses in Iligan City** (ISY130 – Customer Relationship Management).

## Two Separate Entry Points

1. **Official Working System (`Start_DormCare.cmd` / `node server.mjs`):**
   - Run `node server.mjs` (or double-click `Start_DormCare.cmd`) and open **http://127.0.0.1:4180**.
   - **First-Time Setup:** On an unconfigured instance, sign in with the default setup account (`admin` / `admin`), configure boarding house details + interactive **Rooms** and **Shared Areas** lists, and create the official **Owner/Admin** account (with Retype Password + Warning & Final Confirmation).
   - **Owner Workspace:** Read-only maintenance statistics & complaint records + a dedicated **Property Configuration** tab (manage rooms, shared areas, and separately designate the **Caretaker**).
   - **Caretaker Workspace:** Room-first **Rooms & Tenants** directory with pre-generated room invite codes, **Printable QR Slips**, and Occupied/Unoccupied status; plus complaint triage, repair timing/duration assessment, and scheduling.
   - **Tenant Join & Workspace:** Tenants scan their room's QR slip or use **Join with Room Code** (Room Code + Full Name + Email + Password + Retype Password), submit maintenance requests, acknowledge caretaker-proposed repair availability, and verify fixes.
   - **Dev Switcher:** Small collapsible floating tab in the bottom-right corner for quick testing across Tenant, Caretaker, Owner, and fresh-setup presets.

2. **Standalone Scenarios Guide (`DormCare_Scenarios.html`):**
   - Double-click `DormCare_Scenarios.html` directly in File Explorer — **no local server required**.
