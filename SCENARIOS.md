# DormCare Interactive Scenarios

All three scenarios below are runnable directly inside the prototype from the **Scenarios Hub** (`#/scenarios`) and the sticky **Scenario Guide Bar** at the top of the screen.

---

## Who Is Responsible for Setting Up the System?

| Responsibility | Primary Role | Why |
|---|---|---|
| Register boarding house, rooms & shared areas | **Owner** | Legal property owner who adopts DormCare and controls staff authorization. |
| Designate & invite Caretaker | **Owner** | Issues a one-time Caretaker Activation Code (`CT-XXXX`), then steps back to a read-only oversight role. |
| Activate operational workspace & manage Tenants & Rooms | **Caretaker** | Handles daily tenant move-ins/move-outs, room assignments, and one-time tenant invite codes. |
| Connect personal phone/account to assigned room | **Tenant** | Redeems the caretaker's room invite code (`DC-204-XXXX`) so only verified residents can file room complaints. |

---

## Scenario 1: System Setup (Owner → Caretaker Handoff)

1. Launch **Scenario 1** from the Scenarios Hub (loads an unconfigured system).
2. **Owner (*Elena Villanueva*)** completes the **Set Up Your Boarding House** form:
   - Boarding house: `Mabuhay House`, `Tibanga, Iligan City`
   - Rooms: `101, 102, 108, 204, 302`
   - Shared areas: `Shared kitchen, Shared hallway, Shared laundry area`
   - Designated Caretaker: `Jo Santos` (`jo.caretaker@mabuhayhouse.ph`)
3. DormCare saves the property and generates a one-time **Caretaker Activation Code** (`CT-XXXX`).
4. **Caretaker (*Jo Santos*)** opens **Activate Caretaker Workspace**, enters the activation code and a password, and enters the live Caretaker Dashboard.
5. **Owner (*Elena*)** switches to the **Owner** view, which is strictly **Read-Only**.

---

## Scenario 2: Tenant Connection (Caretaker Invite → Tenant Join)

1. Launch **Scenario 2** from the Scenarios Hub (*Mabuhay House* and *Jo Santos* are active; Room 204 is open for onboarding).
2. **Caretaker (*Jo*)** goes to **Tenants & Rooms** and clicks **Add Tenant & Generate Invite**:
   - Name: `Alex Reyes`, Room: `204`
   - DormCare creates an `Invited · Pending Join` row and generates a one-time code (e.g., `DC-204-XXXX`).
3. **Tenant (*Alex Reyes*)** opens **Connect to Your Boarding House** (`#/join`) on their phone browser, enters the invite code, email, and password, and clicks **Connect Account & Open Room**.
4. Alex's status flips to `Connected` in the Caretaker directory, and Alex lands in their **Room 204** Tenant Home screen.

---

## Scenario 3: Tenant Complaint Flow (Caretaker-First Assessment → Tenant Availability Acknowledgment)

1. Launch **Scenario 3** from the Scenarios Hub (*Alex Reyes · Room 204* is connected).
2. **Submit (Tenant — No Availability Input):** Alex clicks **Report Maintenance**, selects `Plumbing` + `Room 204`, enters *"Leaking bathroom faucet"*, attaches the sample faucet photo (or uploads an image), and submits. DormCare issues receipt `DC-2026-001` (`Submitted`).
3. **Acknowledge (Caretaker):** Switch to **Caretaker**, open `DC-2026-001`, review category/priority, and click **Review & Acknowledge** (`Acknowledged`).
4. **Assess Timing & Duration (Caretaker):** Caretaker coordinates outside DormCare, clicks **Assess & Propose Repair Schedule**, sets the **Proposed Repair Start** + **Estimated Duration** (e.g., `2 hours`) + preparation note, and sends it to Alex (`Schedule Proposed`).
5. **Acknowledge Availability (Tenant):** Switch to **Tenant**, open `DC-2026-001`, review the proposed repair window and estimated duration, and click **Acknowledge Availability** (`Scheduled` — or click **Request Different Time** to propose an alternative).
6. **Repair & Resolution (Caretaker):** Switch to **Caretaker**, mark **In Progress**, then click **Record Completed Work (Resolved)** with repair notes (`Resolved` — awaiting tenant check).
7. **Verification (Tenant):** Switch to **Tenant**, review the completion note, and click **Yes, Issue Fixed (Close)** (`Closed`), or **Concern Persists (Reopen)** to return `DC-2026-001` to `Acknowledged` with history preserved.
8. **Read-Only Oversight (Owner):** Switch to **Owner** to inspect updated KPIs, category distribution, overdue commitments, and the full audit timeline of `DC-2026-001`.
