import {
  STAGES,
  CATEGORIES,
  DURATION_OPTIONS,
  SAMPLE_FAUCET_SVG,
  createScenarioState,
  loadState,
  saveState,
  getActiveTenant,
  canViewComplaint,
  ownerConfigureProperty,
  activateCaretakerAccount,
  caretakerAddResident,
  caretakerUpdateResident,
  caretakerDeleteResident,
  tenantConnectWithCode,
  createComplaint,
  performComplaintAction,
} from './state.js';

const appEl = document.getElementById('app');
const modalEl = document.getElementById('modal');
const toastEl = document.getElementById('toast');

let state = null;
let toastTimer = null;

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const fmtDay = (v) =>
  new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }).format(new Date(v));

const fmtTime = (v) =>
  new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' }).format(new Date(v));

const fmtDateTime = (v) => `${fmtDay(v)}, ${fmtTime(v)}`;

const durationText = (mins) =>
  mins >= 60 ? `${mins / 60} hour${mins === 60 ? '' : 's'}` : `${mins} minutes`;

const ICONS = {
  home: '<svg viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>',
  inbox: '<svg viewBox="0 0 24 24"><path d="M4 4h16v12H4z"/><path d="M4 16l4 4h8l4-4"/></svg>',
  calendar: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>',
  users: '<svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
  archive: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v12h14V8"/><path d="M10 12h4"/></svg>',
  chart: '<svg viewBox="0 0 24 24"><path d="M3 3v18h18"/><path d="M7 15l4-4 4 3 5-6"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 3l7 4v5c0 5-3.5 8-7 9-3.5-1-7-4-7-9V7l7-4z"/></svg>',
  key: '<svg viewBox="0 0 24 24"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  building: '<svg viewBox="0 0 24 24"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M8 10h.01M16 10h.01M12 14h.01M8 14h.01M16 14h.01"/></svg>',
};

function toast(msg) {
  clearTimeout(toastTimer);
  toastEl.textContent = msg;
  toastEl.className = 'toast visible';
  toastTimer = setTimeout(() => {
    toastEl.className = 'toast';
  }, 4200);
}

function parseRoute() {
  const raw = location.hash.slice(1) || '/scenarios';
  const [path, queryStr = ''] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  const query = new URLSearchParams(queryStr);
  if (['scenarios', 'setup', 'activate-caretaker', 'join'].includes(parts[0])) {
    return { mode: 'auth', page: parts[0], role: 'scenarios', id: parts[1] || '', query };
  }
  const role = ['tenant', 'caretaker', 'owner'].includes(parts[0]) ? parts[0] : 'tenant';
  const defaultPage = role === 'tenant' ? 'home' : role === 'caretaker' ? 'dashboard' : 'overview';
  return { mode: 'app', role, page: parts[1] || defaultPage, id: parts[2] || '', query };
}

function go(hashPath) {
  location.hash = hashPath;
}

function roleHome(role) {
  if (role === 'caretaker') return '#/caretaker/dashboard';
  if (role === 'owner') return '#/owner/overview';
  return '#/tenant/home';
}

function statusBadge(status) {
  const map = {
    Submitted: 'gray',
    Acknowledged: 'blue',
    'Schedule Proposed': 'amber',
    Scheduled: 'clay',
    'In Progress': 'clay',
    'On hold': 'amber',
    Resolved: 'sage',
    Closed: 'sage',
  };
  return `<span class="badge ${map[status] || 'gray'}">${esc(status)}</span>`;
}

function isOverdue(c) {
  if (['Resolved', 'Closed'].includes(c.status)) return false;
  const now = new Date(state.clock);
  if (c.nextUpdate && new Date(c.nextUpdate) < now) return true;
  if (c.schedule && c.status === 'Scheduled' && new Date(c.schedule.end) < now) return true;
  return false;
}

function activeRecords(role) {
  return state.complaints.filter((c) => canViewComplaint(state, c, role) && !c.archived);
}

function visibleNotifications(role) {
  if (role === 'owner') return [];
  return activeRecords(role)
    .flatMap((c) => c.history.filter((e) => e.audience === role).map((e) => ({ ...e, complaint: c })))
    .sort((a, b) => new Date(b.at) - new Date(a.at));
}

function unreadCount(role) {
  return visibleNotifications(role).filter((e) => !state.read[role].includes(e.id)).length;
}

async function mutate(fn, successMsg) {
  const draft = structuredClone(state);
  try {
    const result = fn(draft);
    state = draft;
    await saveState(state);
    if (successMsg) toast(successMsg);
    return { ok: true, result };
  } catch (err) {
    toast(err.message || 'Could not save change.');
    return { ok: false, error: err };
  }
}

// --- Dynamic Guided Scenario Status ---
function getScenarioGuidance() {
  const sc = state.activeScenario;
  if (sc === 'setup') {
    if (!state.property.configured) {
      return {
        label: 'Scenario 1 · Property Setup',
        text: 'Step 1 of 3: <strong>Owner</strong> sets up the boarding house, rooms, and invites the Caretaker.',
        actionLabel: 'Open Owner Setup',
        actionHash: '#/setup',
      };
    }
    if (!state.caretaker.activated) {
      return {
        label: 'Scenario 1 · Property Setup',
        text: `Step 2 of 3: <strong>Caretaker (${esc(state.caretaker.name)})</strong> activates their workspace using code <strong>${esc(state.caretaker.inviteCode)}</strong>.`,
        actionLabel: 'Activate Caretaker',
        actionHash: '#/activate-caretaker',
      };
    }
    return {
      label: 'Scenario 1 · Complete',
      text: 'Setup complete! <strong>Caretaker</strong> operates the workspace while <strong>Owner</strong> monitors read-only.',
      actionLabel: 'Start Scenario 2 (Connect Tenant)',
      actionScenario: 'connect',
    };
  }

  if (sc === 'connect') {
    const invited = state.residents.find((r) => r.status === 'invited');
    const alex = state.residents.find((r) => r.room === '204' && r.status === 'connected');
    if (!invited && !alex) {
      return {
        label: 'Scenario 2 · Tenant Connection',
        text: 'Step 1 of 2: <strong>Caretaker</strong> opens Tenants & Rooms and creates a Room 204 invite for <strong>Alex Reyes</strong>.',
        actionLabel: 'Open Tenants & Rooms',
        actionHash: '#/caretaker/residents',
      };
    }
    if (invited) {
      return {
        label: 'Scenario 2 · Tenant Connection',
        text: `Step 2 of 2: <strong>${esc(invited.name)} (Room ${esc(invited.room)})</strong> joins DormCare with code <strong>${esc(invited.inviteCode)}</strong>.`,
        actionLabel: 'Open Tenant Join',
        actionHash: `#/join?code=${encodeURIComponent(invited.inviteCode)}`,
      };
    }
    return {
      label: 'Scenario 2 · Complete',
      text: `<strong>${esc(alex.name)}</strong> is now connected to <strong>Room ${esc(alex.room)}</strong>! Ready to test the complaint flow.`,
      actionLabel: 'Start Scenario 3 (Complaint Flow)',
      actionScenario: 'complaint',
    };
  }

  // Scenario 3: Complaint flow
  const primary = state.complaints.find((c) => c.id === 'DC-2026-001');
  if (!primary) {
    return {
      label: 'Scenario 3 · Complaint Flow',
      text: 'Step 1 of 6: <strong>Tenant (Alex · Room 204)</strong> reports a maintenance issue (no availability input required).',
      actionLabel: 'Report as Tenant',
      actionHash: '#/tenant/new',
    };
  }
  if (primary.status === 'Submitted') {
    return {
      label: 'Scenario 3 · Complaint Flow',
      text: 'Step 2 of 6: <strong>Caretaker</strong> reviews DC-2026-001 and acknowledges it.',
      actionLabel: 'Review as Caretaker',
      actionHash: '#/caretaker/complaint/DC-2026-001',
    };
  }
  if (primary.status === 'Acknowledged') {
    return {
      label: 'Scenario 3 · Complaint Flow',
      text: 'Step 3 of 6: <strong>Caretaker</strong> assesses when & how long the repair will take, then proposes the schedule to Alex.',
      actionLabel: 'Propose Schedule (Caretaker)',
      actionHash: '#/caretaker/complaint/DC-2026-001?panel=propose_schedule',
    };
  }
  if (primary.status === 'Schedule Proposed') {
    return {
      label: 'Scenario 3 · Complaint Flow',
      text: 'Step 4 of 6: <strong>Tenant (Alex)</strong> reviews the proposed repair window & duration and acknowledges availability.',
      actionLabel: 'Acknowledge Availability (Tenant)',
      actionHash: '#/tenant/complaint/DC-2026-001',
    };
  }
  if (primary.status === 'Scheduled' || primary.status === 'In Progress') {
    return {
      label: 'Scenario 3 · Complaint Flow',
      text: 'Step 5 of 6: <strong>Caretaker</strong> starts repair and records completed work (Resolved).',
      actionLabel: 'Update Repair (Caretaker)',
      actionHash: '#/caretaker/complaint/DC-2026-001',
    };
  }
  if (primary.status === 'Resolved') {
    return {
      label: 'Scenario 3 · Complaint Flow',
      text: 'Step 6 of 6: <strong>Tenant (Alex)</strong> verifies the repair ("Yes, issue fixed") to close DC-2026-001.',
      actionLabel: 'Verify as Tenant',
      actionHash: '#/tenant/complaint/DC-2026-001',
    };
  }
  return {
    label: 'Scenario 3 · Complete',
    text: 'DC-2026-001 is <strong>Closed</strong>! Inspect the full read-only audit trail in the <strong>Owner</strong> dashboard.',
    actionLabel: 'View Owner Overview',
    actionHash: '#/owner/overview',
  };
}

function renderScenarioBar() {
  const g = getScenarioGuidance();
  return `
    <div class="scenario-bar">
      <div class="scenario-bar-left">
        <span class="scenario-pill">${g.label}</span>
        <span class="scenario-step-text">${g.text}</span>
      </div>
      <div class="scenario-bar-actions">
        ${
          g.actionScenario
            ? `<button class="scenario-btn accent" data-load-scenario="${g.actionScenario}">${esc(g.actionLabel)}</button>`
            : `<a class="scenario-btn accent" href="${g.actionHash}" style="text-decoration:none">${esc(g.actionLabel)}</a>`
        }
        <a class="scenario-btn" href="#/scenarios" style="text-decoration:none">${ICONS.book} Scenarios Hub</a>
      </div>
    </div>
  `;
}

// --- Scenarios Hub & Onboarding Views ---

function viewScenariosHub() {
  return `
    <div class="auth-shell">
      <div class="page-head">
        <div>
          <div class="eyebrow">DormCare · High-Fidelity Interactive Prototype</div>
          <h1>End-to-End System Flow & Guided Scenarios</h1>
          <p>Explore how a boarding house sets up DormCare, how a caretaker connects student tenants, and how maintenance complaints move from report to caretaker-assessed repair scheduling, tenant availability acknowledgment, and verified closure.</p>
        </div>
        ${state.property.configured ? `<a class="btn primary" href="#/tenant/home">Enter App</a>` : ''}
      </div>

      <div class="callout clay" style="margin-bottom:24px">
        <h3>Who is responsible for setting up DormCare?</h3>
        <p style="margin-top:6px">
          <strong>1. Property Owner (Initial Setup):</strong> Registers the boarding house profile (e.g., <em>Mabuhay House</em>), defines the rooms and shared areas, and invites the designated <strong>Caretaker</strong> with a one-time activation code. Afterward, the Owner's operational view is strictly <strong>read-only</strong>.<br>
          <strong>2. Caretaker (Operational Admin & Tenant Connection):</strong> Activates their account, maintains the <strong>Tenants & Rooms</strong> directory, issues one-time room invite codes so tenants can connect their phones, triages complaints, assesses repair timing & duration, and logs work completion.<br>
          <strong>3. Student Tenant (Primary User):</strong> Joins via their room's invite code, submits complaints (without guessing repair schedules upfront), acknowledges availability once the caretaker proposes a repair window, and verifies whether the repair actually fixed the problem.
        </p>
      </div>

      <div class="grid-3">
        <div class="scenario-card">
          <span class="badge blue" style="align-self:flex-start">Scenario 1</span>
          <h3>Property Setup (Owner → Caretaker)</h3>
          <p>Start with an unconfigured system. As <strong>Owner</strong>, register <em>Mabuhay House</em>, add rooms & shared areas, and invite <strong>Jo Santos</strong> as Caretaker. Then activate Jo's account with the generated code.</p>
          <button class="btn primary" data-load-scenario="setup">Launch Scenario 1</button>
        </div>

        <div class="scenario-card">
          <span class="badge amber" style="align-self:flex-start">Scenario 2</span>
          <h3>Tenant Connection (Caretaker → Tenant)</h3>
          <p>Start with <em>Mabuhay House</em> configured. As <strong>Caretaker</strong>, add <strong>Alex Reyes (Room 204)</strong> in Tenants & Rooms to generate an invite code. Then switch to <strong>Tenant Join</strong> and connect Alex's phone.</p>
          <button class="btn primary" data-load-scenario="connect">Launch Scenario 2</button>
        </div>

        <div class="scenario-card">
          <span class="badge sage" style="align-self:flex-start">Scenario 3</span>
          <h3>Tenant Complaint & Availability Flow</h3>
          <p>Run the full lifecycle for <strong>Room 204</strong>: Tenant reports leaking faucet → Caretaker acknowledges & assesses when/how long repair takes → <strong>Tenant acknowledges availability</strong> → Repair completed → Tenant verifies & closes → Owner monitors read-only.</p>
          <button class="btn primary" data-load-scenario="complaint">Launch Scenario 3</button>
        </div>
      </div>

      <div class="panel panel-pad" style="margin-top:24px">
        <h2 style="font-size:1.05rem;margin-bottom:10px">Quick Role Entry (Current State: ${state.property.configured ? esc(state.property.name) : 'Not Set Up Yet'})</h2>
        <div class="btn-row">
          <a class="btn" href="#/setup">${ICONS.building} Owner Setup</a>
          <a class="btn" href="#/activate-caretaker">${ICONS.key} Caretaker Activation</a>
          <a class="btn" href="#/join">${ICONS.users} Tenant Join via Code</a>
          ${
            state.property.configured
              ? `<a class="btn" href="#/tenant/home">Tenant Workspace</a>
                 <a class="btn" href="#/caretaker/dashboard">Caretaker Workspace</a>
                 <a class="btn" href="#/owner/overview">Owner Read-Only View</a>`
              : ''
          }
        </div>
      </div>
    </div>
  `;
}

function viewOwnerSetup() {
  const configured = state.property.configured;
  return `
    <div class="auth-shell">
      <div class="page-head">
        <div>
          <div class="eyebrow">Phase 0 · Owner Onboarding</div>
          <h1>Set Up Your Boarding House</h1>
          <p>As the Property Owner, you initialize the boarding house workspace and designate a Caretaker to run daily maintenance operations.</p>
        </div>
        <a class="btn" href="#/scenarios">Back to Scenarios</a>
      </div>

      ${
        configured
          ? `<div class="callout sage">
              <h3>${esc(state.property.name)} is configured!</h3>
              <p>Caretaker <strong>${esc(state.caretaker.name)}</strong> (${esc(state.caretaker.email)}) has been invited.</p>
              <p style="margin-top:10px">Caretaker Activation Code: <span class="code-pill">${esc(state.caretaker.inviteCode)}</span>
                <button class="btn sm" style="margin-left:8px" data-copy="${esc(state.caretaker.inviteCode)}">Copy code</button>
              </p>
              <div class="btn-row" style="margin-top:14px">
                ${
                  !state.caretaker.activated
                    ? `<a class="btn primary" href="#/activate-caretaker?code=${encodeURIComponent(state.caretaker.inviteCode)}">Proceed as Caretaker to Activate →</a>`
                    : `<a class="btn primary" href="#/caretaker/dashboard">Open Caretaker Workspace</a>`
                }
                <a class="btn" href="#/owner/overview">Open Owner Read-Only Dashboard</a>
              </div>
            </div>`
          : ''
      }

      <form class="panel panel-pad" data-form="owner-setup">
        <h2 style="margin-bottom:16px">1. Boarding House Profile</h2>
        <div class="form-grid">
          <div class="field">
            <label for="prop-name">Boarding house name *</label>
            <input class="input" id="prop-name" name="propertyName" value="${esc(state.property.name || 'Mabuhay House')}" required>
          </div>
          <div class="field">
            <label for="prop-addr">Location / Address *</label>
            <input class="input" id="prop-addr" name="address" value="${esc(state.property.address || 'Tibanga, Iligan City')}" required>
          </div>
        </div>
        <div class="form-grid">
          <div class="field">
            <label for="prop-rooms">Room numbers (comma-separated) *</label>
            <input class="input" id="prop-rooms" name="roomsText" value="${esc(state.property.rooms.join(', '))}" required>
            <span class="hint">Caretaker can add or update rooms anytime later.</span>
          </div>
          <div class="field">
            <label for="prop-shared">Shared areas (comma-separated)</label>
            <input class="input" id="prop-shared" name="sharedAreasText" value="${esc(state.property.sharedAreas.join(', '))}">
          </div>
        </div>

        <h2 style="margin:20px 0 14px">2. Owner & Designated Caretaker</h2>
        <div class="form-grid">
          <div class="field">
            <label for="owner-name">Owner name *</label>
            <input class="input" id="owner-name" name="ownerName" value="${esc(state.owner.name)}" required>
          </div>
          <div class="field">
            <label for="ct-name">Designated caretaker name *</label>
            <input class="input" id="ct-name" name="caretakerName" value="${esc(state.caretaker.name || 'Jo Santos')}" required>
          </div>
        </div>
        <div class="field">
          <label for="ct-email">Caretaker email *</label>
          <input class="input" id="ct-email" name="caretakerEmail" type="email" value="${esc(state.caretaker.email || 'jo.caretaker@mabuhayhouse.ph')}" required>
          <span class="hint">DormCare generates a one-time activation code for the caretaker. Your Owner account remains strictly read-only for maintenance tickets.</span>
        </div>

        <div class="btn-row">
          <button class="btn primary" type="submit">${configured ? 'Update Setup & Regenerate Invite' : 'Create Property & Invite Caretaker'}</button>
        </div>
      </form>
    </div>
  `;
}

function viewActivateCaretaker(query) {
  const prefillCode = query.get('code') || state.caretaker.inviteCode || '';
  return `
    <div class="auth-shell" style="max-width:580px">
      <div class="page-head">
        <div>
          <div class="eyebrow">Phase 0 · Caretaker Activation</div>
          <h1>Activate Caretaker Workspace</h1>
          <p>Enter the activation code issued by the Property Owner to start managing rooms, tenant connections, and maintenance requests.</p>
        </div>
      </div>

      ${
        !state.property.configured
          ? `<div class="callout amber"><h3>Property not set up yet</h3><p>The Property Owner must create the boarding house workspace first.</p><div style="margin-top:12px"><a class="btn primary" href="#/setup">Go to Owner Setup</a></div></div>`
          : `<form class="panel panel-pad" data-form="activate-caretaker">
              <div class="callout blue" style="margin-bottom:18px">
                <strong>Invited to:</strong> ${esc(state.property.name)} (${esc(state.property.address)})<br>
                <strong>Assigned Caretaker:</strong> ${esc(state.caretaker.name)} (${esc(state.caretaker.email)})
              </div>
              <div class="field">
                <label for="act-code">Caretaker Activation Code *</label>
                <input class="input" id="act-code" name="inviteCode" value="${esc(prefillCode)}" placeholder="e.g. CT-XXXX" required>
              </div>
              <div class="field">
                <label for="act-pass">Create Caretaker Password *</label>
                <input class="input" id="act-pass" name="password" type="password" value="dormcare2026" required minlength="4">
              </div>
              <div class="btn-row">
                <button class="btn primary" type="submit">Activate Caretaker Account</button>
                <a class="btn" href="#/setup">Back to Owner Setup</a>
              </div>
            </form>`
      }
    </div>
  `;
}

function viewTenantJoin(query) {
  const prefillCode = query.get('code') || state.residents.find((r) => r.status === 'invited')?.inviteCode || '';
  return `
    <div class="auth-shell" style="max-width:580px">
      <div class="page-head">
        <div>
          <div class="eyebrow">Phase 1 · Tenant Onboarding</div>
          <h1>Connect to Your Boarding House</h1>
          <p>Enter the one-time room invite code provided by your caretaker to link your phone to your room in DormCare.</p>
        </div>
      </div>

      ${
        !state.property.configured
          ? `<div class="callout amber"><h3>System not configured</h3><p>Ask the Property Owner and Caretaker to set up DormCare first.</p></div>`
          : `<form class="panel panel-pad" data-form="tenant-join">
              <div class="callout" style="margin-bottom:18px">
                <strong>${esc(state.property.name)}</strong> · ${esc(state.property.address)}<br>
                <span style="font-size:0.82rem;color:var(--muted)">Only invited residents can join so private room complaints stay protected.</span>
              </div>
              <div class="field">
                <label for="join-code">Room Invite Code *</label>
                <input class="input" id="join-code" name="inviteCode" value="${esc(prefillCode)}" placeholder="e.g. DC-204-XXXX" required>
                <span class="hint">Don't have a code? Switch to Caretaker → Tenants & Rooms to create a room invite.</span>
              </div>
              <div class="field">
                <label for="join-email">Your Student Email *</label>
                <input class="input" id="join-email" name="email" type="email" value="alex.reyes@student.msuiit.edu.ph" required>
              </div>
              <div class="field">
                <label for="join-pass">Create Password *</label>
                <input class="input" id="join-pass" name="password" type="password" value="student2026" required minlength="4">
              </div>
              <div class="btn-row">
                <button class="btn primary" type="submit">Connect Account & Open Room</button>
                <a class="btn" href="#/caretaker/residents">Back to Caretaker Directory</a>
              </div>
            </form>`
      }
    </div>
  `;
}

// --- Tenant Views ---

function viewTenantHome() {
  const tenant = getActiveTenant(state);
  if (!tenant) {
    return `
      <div class="callout amber">
        <h3>No tenant account connected yet</h3>
        <p>Connect a tenant using a room invite code from the Caretaker to submit and track complaints.</p>
        <div class="btn-row" style="margin-top:12px">
          <a class="btn primary" href="#/join">Connect with Invite Code</a>
          <a class="btn" href="#/caretaker/residents">Create Invite as Caretaker</a>
        </div>
      </div>
    `;
  }

  const records = activeRecords('tenant');
  const open = records.filter((c) => c.status !== 'Closed');
  const needsAvailability = open.find((c) => c.status === 'Schedule Proposed');
  const needsVerification = open.find((c) => c.status === 'Resolved');
  const scheduled = open.find((c) => c.status === 'Scheduled');
  const focus = needsAvailability || needsVerification || scheduled || open[0];
  const recent = visibleNotifications('tenant').slice(0, 3);

  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">Tenant Workspace · Room ${esc(tenant.room)}</div>
        <h1>Welcome, ${esc(tenant.name.split(' ')[0])}</h1>
        <p>${esc(state.property.name)} · Report routine maintenance concerns, confirm proposed repair windows, and verify completed fixes.</p>
      </div>
      <a class="btn primary" href="#/tenant/new">${ICONS.plus} Report Maintenance</a>
    </div>

    ${
      focus
        ? `<div class="hero-card">
            <div class="eyebrow">${
              focus.status === 'Schedule Proposed'
                ? 'Action needed · Acknowledge Repair Availability'
                : focus.status === 'Resolved'
                ? 'Action needed · Verify Completed Repair'
                : 'Active Maintenance Request'
            }</div>
            <h2>${esc(focus.title)}</h2>
            <p>${focus.id} · ${esc(focus.location)} · Status: <strong>${esc(focus.status)}</strong></p>
            <div class="hero-meta">
              ${
                focus.schedule
                  ? `<span>${ICONS.calendar} ${fmtDay(focus.schedule.start)}, ${fmtTime(focus.schedule.start)}–${fmtTime(focus.schedule.end)} (Est. ${durationText(focus.schedule.durationMinutes)})</span>`
                  : focus.nextUpdate
                  ? `<span>${ICONS.clock} Next update by ${fmtDateTime(focus.nextUpdate)}</span>`
                  : `<span>${ICONS.clock} Awaiting caretaker assessment & repair schedule</span>`
              }
            </div>
            <div class="btn-row">
              <a class="btn light" href="#/tenant/complaint/${focus.id}">${
                focus.status === 'Schedule Proposed'
                  ? 'Review & Acknowledge Availability'
                  : focus.status === 'Resolved'
                  ? 'Confirm or Reopen Repair'
                  : 'Open Complaint Record'
              }</a>
            </div>
          </div>`
        : ''
    }

    <div class="stats-grid">
      <div class="stat-card"><span>Open Complaints</span><strong>${open.length}</strong><small>Active in ${esc(state.property.name)}</small></div>
      <div class="stat-card ${needsAvailability ? 'highlight' : ''}"><span>To Confirm Availability</span><strong>${open.filter((c) => c.status === 'Schedule Proposed').length}</strong><small>Caretaker proposed schedule</small></div>
      <div class="stat-card"><span>Awaiting My Verification</span><strong>${open.filter((c) => c.status === 'Resolved').length}</strong><small>Confirm fix to close</small></div>
    </div>

    <div class="grid-2">
      <div class="panel">
        <div class="panel-head">
          <div><h2>My Complaints</h2><p>Only your own room & reported concerns appear here.</p></div>
          <a class="btn sm" href="#/tenant/complaints">View all</a>
        </div>
        ${
          records.length
            ? records.slice(0, 5).map((c) => renderComplaintRow(c, 'tenant')).join('')
            : `<div class="panel-pad"><p style="color:var(--muted)">You haven't reported any maintenance issues yet.</p><div style="margin-top:14px"><a class="btn primary" href="#/tenant/new">${ICONS.plus} Report Maintenance</a></div></div>`
        }
      </div>

      <div class="panel">
        <div class="panel-head">
          <div><h2>Recent Notifications</h2><p>Updates from ${esc(state.caretaker.name || 'your caretaker')}</p></div>
          <a class="btn sm" href="#/tenant/updates">All</a>
        </div>
        ${
          recent.length
            ? recent
                .map(
                  (e) => `<a class="list-row" href="#/tenant/complaint/${e.complaint.id}">
                    <div class="list-row-main">
                      <div class="list-row-title">${esc(e.title)}</div>
                      <div class="list-row-meta"><span>${e.complaint.id}</span><span>${fmtDateTime(e.at)}</span></div>
                    </div>
                  </a>`
                )
                .join('')
            : `<div class="panel-pad"><p style="color:var(--muted)">No notifications yet.</p></div>`
        }
      </div>
    </div>
  `;
}

function viewNewComplaint(role) {
  const isCaretaker = role === 'caretaker';
  const activeTenant = getActiveTenant(state);
  const defaultLoc = activeTenant ? `Room ${activeTenant.room}` : `Room ${state.property.rooms[0] || '204'}`;
  const locationChoices = [
    ...state.property.rooms.map((r) => `Room ${r}`),
    ...state.property.sharedAreas,
  ];

  return `
    <div style="max-width:740px">
      <div class="page-head">
        <div>
          <div class="eyebrow">${isCaretaker ? 'Assisted Intake · External Channel' : 'New Maintenance Request'}</div>
          <h1>${isCaretaker ? 'Record External Report' : 'Report Maintenance'}</h1>
          <p>${
            isCaretaker
              ? 'Log a concern reported in person, by SMS, Messenger, or call so it enters the shared DormCare record.'
              : 'Describe the issue and location. Your caretaker will assess when and how long the repair will take, then message you to confirm your availability.'
          }</p>
        </div>
      </div>

      <form class="panel panel-pad" data-form="new-complaint">
        ${
          isCaretaker
            ? `<div class="form-grid">
                <div class="field">
                  <label for="ext-tenant">Resident *</label>
                  <select class="input" id="ext-tenant" name="tenant" required>
                    ${state.residents.map((r) => `<option value="${esc(r.name)}">${esc(r.name)} (Room ${esc(r.room)})</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="ext-channel">Original reporting channel *</label>
                  <select class="input" id="ext-channel" name="channel">
                    <option>In person</option>
                    <option>Messenger / chat</option>
                    <option>SMS</option>
                    <option>Phone call</option>
                    <option>Written log</option>
                  </select>
                </div>
              </div>`
            : ''
        }

        <div class="form-grid">
          <div class="field">
            <label for="c-cat">Category *</label>
            <select class="input" id="c-cat" name="category">
              ${CATEGORIES.map((cat) => `<option value="${esc(cat)}">${esc(cat)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="c-loc">Room or Shared Area *</label>
            <select class="input" id="c-loc" name="location">
              ${locationChoices
                .map((loc) => `<option value="${esc(loc)}" ${loc === defaultLoc ? 'selected' : ''}>${esc(loc)}</option>`)
                .join('')}
            </select>
          </div>
        </div>

        <div class="field">
          <label for="c-title">Issue Summary *</label>
          <input class="input" id="c-title" name="title" placeholder="e.g. Leaking bathroom faucet" value="${!isCaretaker && !state.complaints.some((c) => c.id === 'DC-2026-001') ? 'Leaking bathroom faucet' : ''}" required minlength="5" maxlength="100">
        </div>

        <div class="field">
          <label for="c-desc">Description *</label>
          <textarea class="input" id="c-desc" name="description" placeholder="Explain what is wrong and where it is located..." required minlength="10">${!isCaretaker && !state.complaints.some((c) => c.id === 'DC-2026-001') ? 'The bathroom faucet keeps leaking steadily even when turned fully closed, pooling water beside the sink.' : ''}</textarea>
        </div>

        <div class="field">
          <label>Optional Photo Evidence</label>
          <div class="photo-box">
            <img id="photo-preview" class="photo-thumb" src="${SAMPLE_FAUCET_SVG}" alt="Photo preview" style="display:none">
            <div style="flex:1;min-width:200px">
              <input type="hidden" id="photo-data" name="photo" value="">
              <input type="file" id="photo-file" accept="image/*" style="font-size:0.82rem;margin-bottom:8px;display:block">
              <div class="btn-row">
                <button type="button" class="btn sm" data-action="use-sample-photo">Attach sample faucet photo</button>
                <button type="button" class="btn sm" data-action="clear-photo">Remove photo</button>
              </div>
            </div>
          </div>
        </div>

        <div class="callout blue" style="margin-top:8px">
          <p><strong>How scheduling works:</strong> You don't need to guess a repair time upfront. Once submitted, your caretaker will assess when the repair can happen and how long it will take, then send you the proposed window to confirm your availability.</p>
        </div>

        <div class="btn-row">
          <button class="btn primary" type="submit">${isCaretaker ? 'Save External Report' : 'Submit Complaint'}</button>
          <a class="btn" href="${roleHome(role)}">Cancel</a>
        </div>
      </form>
    </div>
  `;
}

function viewReceipt(c, role) {
  return `
    <div style="max-width:600px">
      <div class="panel panel-pad">
        <div class="eyebrow">Automatic Submission Receipt</div>
        <h1 style="margin-top:6px">Complaint Submitted</h1>
        <div style="margin:16px 0;display:flex;align-items:center;gap:12px">
          <span class="code-pill" style="font-size:1.1rem;padding:6px 12px">${c.id}</span>
          ${statusBadge(c.status)}
        </div>
        <p style="font-weight:700">${esc(c.title)}</p>
        <p style="color:var(--muted);font-size:0.88rem;margin-top:4px">${esc(c.location)} · ${esc(c.category)} · Saved ${fmtDateTime(c.created)}</p>

        <div class="callout amber" style="margin-top:20px">
          <h3>Awaiting Caretaker Review & Assessment</h3>
          <p>Your report is safely logged. Next, ${esc(state.caretaker.name || 'the caretaker')} will acknowledge it, assess when and how long the repair will take, and send you a schedule to confirm your availability.</p>
        </div>

        <div class="btn-row">
          <a class="btn primary" href="#/${role}/complaint/${c.id}">View Complaint Record</a>
          <a class="btn" href="${roleHome(role)}">Back to Home</a>
        </div>
      </div>
    </div>
  `;
}

// --- Caretaker Views ---

function viewCaretakerDashboard() {
  const records = activeRecords('caretaker');
  const pending = records.filter((c) => !['Resolved', 'Closed'].includes(c.status));
  const awaitingAck = pending.filter((c) => c.status === 'Schedule Proposed');
  const scheduled = pending.filter((c) => c.status === 'Scheduled');
  const overdue = pending.filter(isOverdue);
  const visits = pending
    .filter((c) => c.schedule)
    .sort((a, b) => new Date(a.schedule.start) - new Date(b.schedule.start));

  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">Caretaker Workspace · Operational Admin</div>
        <h1>Maintenance Dashboard</h1>
        <p>${esc(state.property.name)} · Review reports, assess repair timing & duration, confirm tenant availability, and track outcomes.</p>
      </div>
      <div class="btn-row">
        <a class="btn" href="#/caretaker/new">${ICONS.plus} Record External Report</a>
        <a class="btn primary" href="#/caretaker/inbox">Open Complaint Inbox</a>
      </div>
    </div>

    <div class="stats-grid">
      <div class="stat-card highlight"><span>New (Unacknowledged)</span><strong>${records.filter((c) => c.status === 'Submitted').length}</strong><small>Needs review</small></div>
      <div class="stat-card"><span>Awaiting Tenant Avail.</span><strong>${awaitingAck.length}</strong><small>Schedule proposed</small></div>
      <div class="stat-card"><span>Confirmed Scheduled</span><strong>${scheduled.length}</strong><small>Ready for visit</small></div>
      <div class="stat-card"><span>Overdue Commitments</span><strong>${overdue.length}</strong><small>Past update or window</small></div>
      <div class="stat-card"><span>Resolved (To Verify)</span><strong>${records.filter((c) => c.status === 'Resolved').length}</strong><small>Awaiting tenant check</small></div>
    </div>

    <div class="grid-2">
      <div class="panel">
        <div class="panel-head">
          <div><h2>Active Complaints</h2><p>Newest reports requiring triage or scheduling</p></div>
          <a class="btn sm" href="#/caretaker/inbox">View inbox</a>
        </div>
        ${
          pending.length
            ? pending.slice(0, 5).map((c) => renderComplaintRow(c, 'caretaker')).join('')
            : `<div class="panel-pad"><p style="color:var(--muted)">No pending complaints right now.</p></div>`
        }
      </div>

      <div class="panel">
        <div class="panel-head">
          <div><h2>Repair Windows</h2><p>Proposed & tenant-confirmed visits</p></div>
          <a class="btn sm" href="#/caretaker/schedule">All</a>
        </div>
        ${
          visits.length
            ? visits
                .slice(0, 4)
                .map(
                  (c) => `<a class="list-row" href="#/caretaker/complaint/${c.id}">
                    <div class="list-row-main">
                      <div class="list-row-title">${fmtDay(c.schedule.start)}, ${fmtTime(c.schedule.start)}–${fmtTime(c.schedule.end)} ${statusBadge(c.status)}</div>
                      <div class="list-row-meta"><span>${c.id} · ${esc(c.title)}</span><span>Est. ${durationText(c.schedule.durationMinutes)}</span></div>
                    </div>
                  </a>`
                )
                .join('')
            : `<div class="panel-pad"><p style="color:var(--muted)">No repair windows scheduled yet.</p></div>`
        }
      </div>
    </div>
  `;
}

function viewResidentsDirectory() {
  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">Tenant Onboarding & Room Directory</div>
        <h1>Tenants & Rooms</h1>
        <p>Assign residents to rooms and issue one-time invite codes so tenants can connect their phones to ${esc(state.property.name)}.</p>
      </div>
      <button class="btn primary" data-action="open-add-resident">${ICONS.plus} Add Tenant & Generate Invite</button>
    </div>

    <div class="panel">
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Tenant</th>
              <th>Room</th>
              <th>Connection Status</th>
              <th>Invite Code</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${
              state.residents.length
                ? state.residents
                    .map(
                      (r) => `<tr>
                        <td><strong>${esc(r.name)}</strong><div style="font-size:0.78rem;color:var(--muted)">${esc(r.email || 'Waiting for tenant to join')}</div></td>
                        <td>Room ${esc(r.room)}</td>
                        <td>${
                          r.status === 'connected'
                            ? `<span class="badge sage">Connected</span>`
                            : `<span class="badge amber">Invited · Pending Join</span>`
                        }</td>
                        <td>
                          <span class="code-pill">${esc(r.inviteCode)}</span>
                          <button class="btn sm" style="margin-left:6px" data-copy="${esc(r.inviteCode)}">Copy</button>
                        </td>
                        <td>
                          <div class="btn-row">
                            ${
                              r.status === 'invited'
                                ? `<a class="btn sm primary" href="#/join?code=${encodeURIComponent(r.inviteCode)}">Simulate Tenant Join →</a>`
                                : ''
                            }
                            <button class="btn sm" data-action="open-edit-resident" data-id="${r.id}">Edit</button>
                            <button class="btn sm danger" data-action="delete-resident" data-id="${r.id}">Remove</button>
                          </div>
                        </td>
                      </tr>`
                    )
                    .join('')
                : `<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:32px">No residents added yet. Click "Add Tenant & Generate Invite" to onboard your first tenant.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// --- Shared Complaint List & Detail ---

function renderComplaintRow(c, role) {
  return `
    <a class="list-row" href="#/${role}/complaint/${c.id}">
      <div class="list-row-main">
        <div class="list-row-title">
          <span>${esc(c.title)}</span>
          ${statusBadge(c.status)}
          ${isOverdue(c) ? '<span class="badge danger">Overdue</span>' : ''}
        </div>
        <div class="list-row-meta">
          <span>${c.id}</span>
          <span>${esc(c.location)}</span>
          <span>${esc(c.category)}</span>
          ${role !== 'tenant' ? `<span>${esc(c.tenant)}</span>` : ''}
          <span>Updated ${fmtDateTime(c.history[c.history.length - 1].at)}</span>
        </div>
      </div>
    </a>
  `;
}

function viewComplaintList(role, query, archive = false) {
  const q = (query.get('q') || '').trim().toLowerCase();
  const status = query.get('status') || 'All';
  const category = query.get('category') || 'All';

  const list = state.complaints.filter((c) => {
    if (!canViewComplaint(state, c, role) || c.archived !== archive) return false;
    if (status !== 'All' && c.status !== status) return false;
    if (category !== 'All' && c.category !== category) return false;
    if (q && !`${c.id} ${c.title} ${c.location} ${c.tenant}`.toLowerCase().includes(q)) return false;
    return true;
  });

  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">${role === 'owner' ? 'Read-Only Records' : archive ? 'Archived Records' : 'Maintenance Tickets'}</div>
        <h1>${archive ? 'Archived Complaints' : role === 'tenant' ? 'My Complaints' : role === 'owner' ? 'Complaint Records' : 'Complaint Inbox'}</h1>
      </div>
      ${
        role === 'tenant'
          ? `<a class="btn primary" href="#/tenant/new">${ICONS.plus} Report Maintenance</a>`
          : role === 'caretaker' && !archive
          ? `<a class="btn primary" href="#/caretaker/new">${ICONS.plus} Record External Report</a>`
          : ''
      }
    </div>

    <div class="panel">
      <form class="toolbar" data-form="filter-list" data-role="${role}" data-page="${archive ? 'archive' : role === 'caretaker' ? 'inbox' : 'complaints'}">
        <input class="input" name="q" value="${esc(query.get('q') || '')}" placeholder="Search reference, room, or issue...">
        <select class="input" name="status">
          <option value="All">All statuses</option>
          ${[...STAGES, 'On hold'].map((s) => `<option value="${esc(s)}" ${status === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
        </select>
        <select class="input" name="category">
          <option value="All">All categories</option>
          ${CATEGORIES.map((cat) => `<option value="${esc(cat)}" ${category === cat ? 'selected' : ''}>${esc(cat)}</option>`).join('')}
        </select>
        <button class="btn" type="submit">Filter</button>
      </form>
      ${
        list.length
          ? list.map((c) => renderComplaintRow(c, role)).join('')
          : `<div class="panel-pad"><p style="color:var(--muted)">No complaints match these filters.</p></div>`
      }
    </div>
  `;
}

function renderStepper(status) {
  let idx = STAGES.indexOf(status);
  if (status === 'On hold') idx = 1;
  return `
    <ol class="stepper" aria-label="Complaint lifecycle progress">
      ${STAGES.map((stage, i) => {
        const cls = i < idx ? 'done' : i === idx ? 'current' : '';
        return `<li class="${cls}">${esc(stage)}</li>`;
      }).join('')}
    </ol>
  `;
}

function renderCaretakerActionPanel(c, panel) {
  const defaultStart = '2026-12-09T14:00';
  const defaultUpdate = '2026-12-08T16:00';

  if (panel === 'acknowledge') {
    return `
      <form class="panel panel-pad" style="margin-bottom:18px;border-color:var(--clay)" data-form="ticket-action" data-kind="acknowledge" data-id="${c.id}">
        <h3 style="margin-bottom:12px">Review & Acknowledge Complaint</h3>
        <div class="form-grid">
          <div class="field">
            <label>Category</label>
            <select class="input" name="category">${CATEGORIES.map((v) => `<option ${v === c.category ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
          </div>
          <div class="field">
            <label>Priority</label>
            <select class="input" name="priority">${['Low', 'Normal', 'High'].map((v) => `<option ${v === c.priority ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
          </div>
        </div>
        <div class="field">
          <label>Initial Response to Tenant</label>
          <textarea class="input" name="message" required>Received. I will assess the repair timing and duration with our technician and send you a proposed schedule shortly.</textarea>
        </div>
        <div class="btn-row">
          <button class="btn primary" type="submit">Acknowledge & Notify Tenant</button>
          <a class="btn" href="#/caretaker/complaint/${c.id}">Cancel</a>
        </div>
      </form>
    `;
  }

  if (panel === 'propose_schedule') {
    return `
      <form class="panel panel-pad" style="margin-bottom:18px;border-color:var(--clay)" data-form="ticket-action" data-kind="propose_schedule" data-id="${c.id}">
        <h3 style="margin-bottom:6px">Assess Repair Timing & Duration</h3>
        <p style="font-size:0.84rem;color:var(--muted);margin-bottom:14px">Set when the repair can occur and how long it is expected to take. DormCare will relay this to ${esc(c.tenant)} so they can acknowledge availability.</p>
        <div class="form-grid">
          <div class="field">
            <label for="sched-start">Proposed Repair Start *</label>
            <input class="input" id="sched-start" name="start" type="datetime-local" value="${defaultStart}" required>
          </div>
          <div class="field">
            <label for="sched-dur">Estimated Duration *</label>
            <select class="input" id="sched-dur" name="durationMinutes">
              ${DURATION_OPTIONS.map((o) => `<option value="${o.minutes}" ${o.minutes === 120 ? 'selected' : ''}>${o.label}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field">
          <label for="sched-note">Message & Preparation Note for Tenant *</label>
          <textarea class="input" id="sched-note" name="message" required>Plumber can visit tomorrow for about 2 hours to replace the faucet washer. Please confirm if you are available and keep the sink area clear.</textarea>
        </div>
        <div class="btn-row">
          <button class="btn primary" type="submit">Send Schedule to Tenant for Availability Check</button>
          <a class="btn" href="#/caretaker/complaint/${c.id}">Cancel</a>
        </div>
      </form>
    `;
  }

  if (panel === 'next_update') {
    return `
      <form class="panel panel-pad" style="margin-bottom:18px;border-color:var(--amber)" data-form="ticket-action" data-kind="next_update" data-id="${c.id}">
        <h3 style="margin-bottom:10px">Set Next-Update Commitment</h3>
        <div class="field">
          <label>Commit to Update Tenant By *</label>
          <input class="input" name="nextUpdate" type="datetime-local" value="${defaultUpdate}" required>
        </div>
        <div class="field">
          <label>What is pending? *</label>
          <textarea class="input" name="message" required placeholder="e.g. Waiting for replacement part availability from hardware store."></textarea>
        </div>
        <label style="display:flex;align-items:center;gap:8px;margin-bottom:14px;font-size:0.86rem">
          <input type="checkbox" name="hold" value="yes"> Mark status as On hold
        </label>
        <div class="btn-row">
          <button class="btn primary" type="submit">Save Commitment</button>
          <a class="btn" href="#/caretaker/complaint/${c.id}">Cancel</a>
        </div>
      </form>
    `;
  }

  if (panel === 'complete') {
    return `
      <form class="panel panel-pad" style="margin-bottom:18px;border-color:var(--sage)" data-form="ticket-action" data-kind="complete" data-id="${c.id}">
        <h3 style="margin-bottom:6px">Record Completed Repair Work</h3>
        <p style="font-size:0.84rem;color:var(--muted);margin-bottom:12px">Marking Resolved notifies ${esc(c.tenant)} to verify the fix. Only tenant confirmation closes the complaint.</p>
        <div class="field">
          <label>Completed Work Notes *</label>
          <textarea class="input" name="message" required>Replaced the worn bathroom faucet washer and tested with the valve fully closed. No leak observed.</textarea>
        </div>
        <div class="btn-row">
          <button class="btn success" type="submit">Mark Resolved & Notify Tenant</button>
          <a class="btn" href="#/caretaker/complaint/${c.id}">Cancel</a>
        </div>
      </form>
    `;
  }

  return '';
}

function viewComplaintDetail(c, role, query) {
  const panel = query.get('panel') || '';
  const isOwner = role === 'owner';
  const isTenant = role === 'tenant';
  const isCaretaker = role === 'caretaker';

  let nextStepCard = '';
  if (c.status === 'Schedule Proposed' && c.schedule) {
    nextStepCard = `
      <div class="callout amber">
        <div class="eyebrow" style="color:var(--amber)">Caretaker Proposed Repair Window · Awaiting Tenant Availability</div>
        <h3>${fmtDay(c.schedule.start)}, ${fmtTime(c.schedule.start)}–${fmtTime(c.schedule.end)} (Est. ${durationText(c.schedule.durationMinutes)})</h3>
        <p style="margin-top:6px">${esc(c.schedule.note)}</p>
        ${
          isTenant
            ? `<div class="btn-row" style="margin-top:14px">
                <button class="btn success" data-action="ack-availability" data-id="${c.id}">${ICONS.check} Acknowledge Availability</button>
                <a class="btn" href="#/tenant/complaint/${c.id}?panel=reschedule">Request Different Time</a>
              </div>`
            : `<p style="margin-top:10px;font-size:0.82rem;color:var(--amber)">Waiting for ${esc(c.tenant)} to confirm availability.</p>`
        }
      </div>
    `;
  } else if (c.status === 'Scheduled' && c.schedule) {
    nextStepCard = `
      <div class="callout sage">
        <div class="eyebrow" style="color:var(--sage)">Confirmed Repair Schedule · Tenant Availability Acknowledged</div>
        <h3>${fmtDay(c.schedule.start)}, ${fmtTime(c.schedule.start)}–${fmtTime(c.schedule.end)} (Est. ${durationText(c.schedule.durationMinutes)})</h3>
        <p style="margin-top:6px">${esc(c.schedule.note)}</p>
        ${c.schedule.tenantResponseNote ? `<p style="margin-top:6px;font-size:0.82rem"><strong>Tenant note:</strong> ${esc(c.schedule.tenantResponseNote)}</p>` : ''}
      </div>
    `;
  } else if (c.status === 'Resolved') {
    nextStepCard = `
      <div class="callout sage">
        <div class="eyebrow" style="color:var(--sage)">Repair Completed · Awaiting Tenant Verification</div>
        <h3>${isTenant ? 'Please check if the issue is fixed' : `Waiting for ${esc(c.tenant)} to confirm`}</h3>
        <p style="margin-top:6px">${esc(c.history.slice().reverse().find((e) => e.title === 'Resolved')?.body || 'Completed work logged.')}</p>
        ${
          isTenant
            ? `<div class="btn-row" style="margin-top:14px">
                <button class="btn success" data-action="confirm-fix" data-id="${c.id}">${ICONS.check} Yes, Issue Fixed (Close)</button>
                <a class="btn danger" href="#/tenant/complaint/${c.id}?panel=reopen">Concern Persists (Reopen)</a>
              </div>`
            : ''
        }
      </div>
    `;
  } else if (c.status === 'Closed') {
    nextStepCard = `
      <div class="callout sage">
        <div class="eyebrow" style="color:var(--sage)">Closed</div>
        <h3>Tenant confirmed resolution</h3>
        <p>The complete audit history remains preserved.${isTenant ? ' If the fault returns, you can reopen this same record.' : ''}</p>
        ${isTenant ? `<div style="margin-top:12px"><a class="btn sm" href="#/tenant/complaint/${c.id}?panel=reopen">Reopen Complaint</a></div>` : ''}
      </div>
    `;
  } else if (c.nextUpdate) {
    nextStepCard = `
      <div class="callout ${isOverdue(c) ? 'clay' : 'blue'}">
        <div class="eyebrow">Next-Update Commitment${isOverdue(c) ? ' · Overdue' : ''}</div>
        <h3>Update promised by ${fmtDateTime(c.nextUpdate)}</h3>
        <p>${esc(c.history.slice().reverse().find((e) => e.title === 'Next update committed')?.body || '')}</p>
      </div>
    `;
  } else {
    nextStepCard = `
      <div class="callout blue">
        <div class="eyebrow">Next Step</div>
        <h3>${c.status === 'Submitted' ? 'Awaiting Caretaker Acknowledgment' : c.status === 'In Progress' ? 'Repair Work Underway' : 'Caretaker Assessing Repair Window & Duration'}</h3>
        <p>${
          c.status === 'Submitted'
            ? 'The caretaker will review this concern and acknowledge it first.'
            : c.status === 'In Progress'
            ? 'The caretaker will log completed work once the repair finishes.'
            : 'The caretaker will assess when and how long the repair will take, then relay the proposed window to the tenant.'
        }</p>
      </div>
    `;
  }

  let tenantSubPanel = '';
  if (isTenant && panel === 'reschedule') {
    tenantSubPanel = `
      <form class="panel panel-pad" style="margin-bottom:18px;border-color:var(--amber)" data-form="ticket-action" data-kind="request_reschedule" data-id="${c.id}">
        <h3 style="margin-bottom:8px">Request a Different Repair Time</h3>
        <div class="field">
          <label>Explain your schedule conflict or preferred window *</label>
          <textarea class="input" name="message" required placeholder="e.g. I have a lab class until 3:00 PM. Could we do 3:30 PM onwards?"></textarea>
        </div>
        <div class="btn-row">
          <button class="btn primary" type="submit">Send Reschedule Request</button>
          <a class="btn" href="#/tenant/complaint/${c.id}">Cancel</a>
        </div>
      </form>
    `;
  }
  if (isTenant && panel === 'reopen') {
    tenantSubPanel = `
      <form class="panel panel-pad" style="margin-bottom:18px;border-color:var(--danger)" data-form="ticket-action" data-kind="reopen" data-id="${c.id}">
        <h3 style="margin-bottom:8px">Reopen Complaint (${c.id})</h3>
        <div class="field">
          <label>What concern still persists? *</label>
          <textarea class="input" name="message" required placeholder="Describe what is still broken or leaking..."></textarea>
        </div>
        <div class="btn-row">
          <button class="btn danger" type="submit">Reopen & Notify Caretaker</button>
          <a class="btn" href="#/tenant/complaint/${c.id}">Cancel</a>
        </div>
      </form>
    `;
  }

  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">${c.id} · ${esc(c.category)} · ${esc(c.location)}</div>
        <h1>${esc(c.title)}</h1>
        <p style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:8px">
          ${statusBadge(c.status)}
          <span class="badge gray">Priority: ${esc(c.priority)}</span>
          <span class="badge gray">Channel: ${esc(c.channel)}</span>
          <span>Reported by <strong>${esc(c.tenant)}</strong></span>
        </p>
      </div>
      <a class="btn" href="#/${role}/${role === 'caretaker' ? 'inbox' : 'complaints'}">Back to List</a>
    </div>

    ${renderStepper(c.status)}
    ${nextStepCard}
    ${isCaretaker ? renderCaretakerActionPanel(c, panel) : ''}
    ${tenantSubPanel}

    <div class="grid-2">
      <div>
        <div class="panel panel-pad" style="margin-bottom:20px">
          <h2 style="font-size:1.05rem;margin-bottom:10px">Reported Concern</h2>
          <p style="color:var(--ink-soft)">${esc(c.description)}</p>
          ${c.photo ? `<img class="photo-large" src="${esc(c.photo)}" alt="Attached maintenance evidence">` : ''}
        </div>

        <div class="panel panel-pad">
          <h2 style="font-size:1.05rem;margin-bottom:16px">Activity Timeline & Conversation</h2>
          <ul class="timeline">
            ${c.history
              .slice()
              .reverse()
              .map(
                (e) => `<li>
                  <h4>${esc(e.title)}</h4>
                  <small>${fmtDateTime(e.at)} · ${esc(e.actor)}</small>
                  <p>${esc(e.body)}</p>
                </li>`
              )
              .join('')}
          </ul>
        </div>
      </div>

      <div>
        ${
          isOwner
            ? `<div class="callout readonly">
                <div>
                  <h3>${ICONS.shield} Read-Only Owner Access</h3>
                  <p>Owners monitor histories and schedules without operational write controls.</p>
                </div>
              </div>`
            : ''
        }

        ${
          isCaretaker
            ? `<div class="panel panel-pad" style="margin-bottom:18px">
                <h2 style="font-size:1.02rem;margin-bottom:12px">Caretaker Actions</h2>
                <div style="display:flex;flex-direction:column;gap:9px">
                  ${
                    c.archived
                      ? `<button class="btn primary" data-action="restore-ticket" data-id="${c.id}">Restore to Active Inbox</button>`
                      : `${c.status === 'Submitted' ? `<a class="btn primary" href="#/caretaker/complaint/${c.id}?panel=acknowledge">1. Review & Acknowledge</a>` : ''}
                         ${['Acknowledged', 'Schedule Proposed', 'Scheduled', 'On hold'].includes(c.status) ? `<a class="btn primary" href="#/caretaker/complaint/${c.id}?panel=propose_schedule">${c.schedule ? 'Adjust Repair Window & Duration' : '2. Assess & Propose Repair Schedule'}</a>` : ''}
                         ${['Acknowledged', 'Schedule Proposed', 'Scheduled', 'On hold'].includes(c.status) ? `<button class="btn" data-action="start-repair" data-id="${c.id}">Mark Repair In Progress</button>` : ''}
                         ${['Acknowledged', 'Schedule Proposed', 'Scheduled', 'In Progress', 'On hold'].includes(c.status) ? `<a class="btn success" href="#/caretaker/complaint/${c.id}?panel=complete">Record Completed Work (Resolved)</a>` : ''}
                         ${!['Resolved', 'Closed'].includes(c.status) ? `<a class="btn" href="#/caretaker/complaint/${c.id}?panel=next_update">Set Next-Update Commitment</a>` : ''}
                         <button class="btn danger" data-action="archive-ticket" data-id="${c.id}">Archive Record</button>`
                  }
                </div>
              </div>`
            : ''
        }

        ${
          !isOwner
            ? `<form class="panel panel-pad" data-form="ticket-action" data-kind="message" data-id="${c.id}">
                <h2 style="font-size:1.02rem;margin-bottom:10px">${isTenant ? 'Message Caretaker' : 'Message Tenant'}</h2>
                <div class="field">
                  <textarea class="input" name="message" placeholder="Write a complaint-specific message..." required></textarea>
                </div>
                <button class="btn primary" type="submit" style="width:100%">Send Message</button>
              </form>`
            : ''
        }
      </div>
    </div>
  `;
}

// --- Caretaker Schedule & Notifications ---

function viewCaretakerSchedule() {
  const visits = activeRecords('caretaker')
    .filter((c) => c.schedule && !['Resolved', 'Closed'].includes(c.status))
    .sort((a, b) => new Date(a.schedule.start) - new Date(b.schedule.start));
  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">Repair Calendar</div>
        <h1>Proposed & Confirmed Repair Windows</h1>
        <p>Repair personnel do not have DormCare accounts. Log external arrangements here so tenants can acknowledge availability.</p>
      </div>
    </div>
    <div class="panel">
      ${
        visits.length
          ? visits
              .map(
                (c) => `<a class="list-row" href="#/caretaker/complaint/${c.id}">
                  <div class="list-row-main">
                    <div class="list-row-title">${fmtDay(c.schedule.start)}, ${fmtTime(c.schedule.start)}–${fmtTime(c.schedule.end)} (Est. ${durationText(c.schedule.durationMinutes)}) ${statusBadge(c.status)}</div>
                    <div class="list-row-meta"><span>${c.id} · ${esc(c.title)}</span><span>${esc(c.location)} · ${esc(c.tenant)}</span><span>Availability: <strong>${c.schedule.availabilityStatus === 'confirmed' ? 'Confirmed' : 'Pending tenant ack'}</strong></span></div>
                  </div>
                </a>`
              )
              .join('')
          : `<div class="panel-pad"><p style="color:var(--muted)">No active repair windows scheduled.</p></div>`
      }
    </div>
  `;
}

function viewUpdates(role) {
  const events = visibleNotifications(role);
  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">In-App Notifications</div>
        <h1>Updates</h1>
      </div>
      <button class="btn" data-action="mark-all-read" data-role="${role}">Mark All as Read</button>
    </div>
    <div class="panel">
      ${
        events.length
          ? events
              .map((e) => {
                const isRead = state.read[role].includes(e.id);
                return `<a class="list-row" href="#/${role}/complaint/${e.complaint.id}" data-mark-read="${e.id}" data-role="${role}">
                  <div class="list-row-main">
                    <div class="list-row-title">${esc(e.title)} ${isRead ? '' : '<span class="badge clay">New</span>'}</div>
                    <div class="list-row-meta"><span>${e.complaint.id} · ${esc(e.complaint.title)}</span><span>${fmtDateTime(e.at)}</span></div>
                  </div>
                </a>`;
              })
              .join('')
          : `<div class="panel-pad"><p style="color:var(--muted)">No notifications yet.</p></div>`
      }
    </div>
  `;
}

// --- Owner Read-Only Overview ---

function viewOwnerOverview() {
  const records = activeRecords('owner');
  const pending = records.filter((c) => !['Resolved', 'Closed'].includes(c.status));
  const overdue = pending.filter(isOverdue);
  const maxCat = Math.max(1, ...CATEGORIES.map((cat) => records.filter((c) => c.category === cat).length));

  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">Owner Monitoring · Strictly Read-Only</div>
        <h1>Property Maintenance Overview</h1>
        <p>${esc(state.property.name)} · ${esc(state.property.address)} · Caretaker: <strong>${esc(state.caretaker.name || 'Not activated')}</strong></p>
      </div>
      <span class="badge gray" style="padding:7px 14px;font-size:0.8rem">${ICONS.shield} READ ONLY</span>
    </div>

    <div class="callout readonly">
      <div>
        <strong>Owner Oversight Boundary</strong>
        <p style="font-size:0.84rem;color:var(--muted)">You can inspect all complaint histories, repair windows, and overdue commitments. Day-to-day intake and scheduling are handled by your Caretaker.</p>
      </div>
      <a class="btn sm" href="#/setup">Property Setup Info</a>
    </div>

    <div class="stats-grid">
      <div class="stat-card"><span>Total Complaints</span><strong>${records.length}</strong><small>All active & closed</small></div>
      <div class="stat-card"><span>Pending</span><strong>${pending.length}</strong><small>Open lifecycle tickets</small></div>
      <div class="stat-card"><span>Resolved (To Verify)</span><strong>${records.filter((c) => c.status === 'Resolved').length}</strong><small>Awaiting tenant check</small></div>
      <div class="stat-card"><span>Closed</span><strong>${records.filter((c) => c.status === 'Closed').length}</strong><small>Tenant confirmed</small></div>
      <div class="stat-card highlight"><span>Overdue Commitments</span><strong>${overdue.length}</strong><small>Subset of pending</small></div>
    </div>

    <div class="grid-2">
      <div class="panel">
        <div class="panel-head">
          <div><h2>Recent Complaint Records</h2><p>Click any record to inspect its full read-only timeline</p></div>
          <a class="btn sm" href="#/owner/complaints">View all</a>
        </div>
        ${
          records.length
            ? records.slice(0, 6).map((c) => renderComplaintRow(c, 'owner')).join('')
            : `<div class="panel-pad"><p style="color:var(--muted)">No complaints recorded yet.</p></div>`
        }
      </div>

      <div class="panel panel-pad">
        <h2 style="font-size:1.05rem;margin-bottom:14px">Complaints by Category</h2>
        <ul class="bar-list">
          ${CATEGORIES.map((cat) => {
            const count = records.filter((c) => c.category === cat).length;
            if (!count) return '';
            const pct = Math.round((count / maxCat) * 100);
            return `<li>
              <div class="bar-item-head"><span>${esc(cat)}</span><strong>${count}</strong></div>
              <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
            </li>`;
          }).join('') || '<p style="color:var(--muted)">No category data yet.</p>'}
        </ul>

        <div class="callout" style="margin-top:20px;margin-bottom:0">
          <h3>Connected Residents</h3>
          <p>${state.residents.filter((r) => r.status === 'connected').length} connected · ${state.residents.filter((r) => r.status === 'invited').length} pending invite</p>
        </div>
      </div>
    </div>
  `;
}

// --- Shell & Main Render ---

function renderShell(route, mainHtml) {
  const { role, page } = route;
  const tenant = getActiveTenant(state);
  const unread = unreadCount(role);

  const navItems =
    role === 'tenant'
      ? [
          ['home', 'Home', ICONS.home],
          ['complaints', 'My Complaints', ICONS.inbox],
          ['updates', 'Updates', ICONS.bell, unread],
        ]
      : role === 'caretaker'
      ? [
          ['dashboard', 'Dashboard', ICONS.home],
          ['inbox', 'Complaint Inbox', ICONS.inbox],
          ['schedule', 'Schedules', ICONS.calendar],
          ['residents', 'Tenants & Rooms', ICONS.users],
          ['updates', 'Updates', ICONS.bell, unread],
          ['archive', 'Archive', ICONS.archive],
        ]
      : [
          ['overview', 'Property Overview', ICONS.chart],
          ['complaints', 'Complaint Records', ICONS.inbox],
        ];

  const profileName =
    role === 'tenant'
      ? tenant
        ? tenant.name
        : 'Not Connected'
      : role === 'caretaker'
      ? state.caretaker.name || 'Caretaker'
      : state.owner.name;

  const profileSub =
    role === 'tenant'
      ? tenant
        ? `Room ${tenant.room} · Tenant`
        : 'Join with invite code'
      : role === 'caretaker'
      ? 'Caretaker · Operational Admin'
      : 'Owner · Read Only';

  const initials = profileName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return `
    ${renderScenarioBar()}
    <div class="app-layout">
      <aside class="sidebar">
        <a class="brand" href="#/scenarios">
          <span class="brand-badge">${ICONS.building}</span>
          DormCare
        </a>
        <div class="property-card">
          <small>Boarding House</small>
          <strong>${esc(state.property.name || 'Not Configured')}</strong>
          <span>${esc(state.property.address || 'Run Setup')}</span>
        </div>

        <div class="nav-label">${role} menu</div>
        <nav class="nav">
          ${navItems
            .map(
              ([key, label, icon, count]) =>
                `<a href="#/${role}/${key}" class="${page === key ? 'active' : ''}">${icon}<span>${label}</span>${count ? `<span class="nav-count">${count}</span>` : ''}</a>`
            )
            .join('')}
        </nav>

        <div class="nav-label">Onboarding & Demo</div>
        <nav class="nav">
          <a href="#/scenarios">${ICONS.book}<span>Scenarios Hub</span></a>
          <a href="#/join">${ICONS.key}<span>Tenant Join</span></a>
        </nav>

        <div class="sidebar-footer">
          <div class="profile-row">
            <span class="avatar">${esc(initials)}</span>
            <div>
              <strong>${esc(profileName)}</strong>
              <small>${esc(profileSub)}</small>
            </div>
          </div>
        </div>
      </aside>

      <div class="shell">
        <header class="topbar">
          <div class="breadcrumb">
            <span>${esc(state.property.name || 'DormCare')}</span>
            <span>/</span>
            <strong>${esc(role[0].toUpperCase() + role.slice(1))}</strong>
          </div>
          <div class="top-controls">
            <div class="role-switcher" aria-label="Switch active role">
              <button class="${role === 'tenant' ? 'active' : ''}" data-switch-role="tenant">Tenant</button>
              <button class="${role === 'caretaker' ? 'active' : ''}" data-switch-role="caretaker">Caretaker</button>
              <button class="${role === 'owner' ? 'active' : ''}" data-switch-role="owner">Owner</button>
            </div>
          </div>
        </header>

        <main id="main" class="content">${mainHtml}</main>
      </div>
    </div>

    <nav class="mobile-nav" aria-label="Mobile navigation">
      ${navItems
        .slice(0, 4)
        .map(
          ([key, label, icon]) =>
            `<a href="#/${role}/${key}" class="${page === key ? 'active' : ''}">${icon}<span>${label.split(' ')[0]}</span></a>`
        )
        .join('')}
    </nav>
  `;
}

function render() {
  if (!state) return;
  const route = parseRoute();

  if (route.mode === 'auth') {
    let body = '';
    if (route.page === 'setup') body = viewOwnerSetup();
    else if (route.page === 'activate-caretaker') body = viewActivateCaretaker(route.query);
    else if (route.page === 'join') body = viewTenantJoin(route.query);
    else body = viewScenariosHub();
    appEl.innerHTML = `${renderScenarioBar()}${body}`;
    return;
  }

  // If property isn't configured yet, guide user to Owner Setup
  if (!state.property.configured) {
    appEl.innerHTML = `${renderScenarioBar()}${viewOwnerSetup()}`;
    return;
  }

  // If Caretaker isn't activated yet and user visits caretaker role
  if (route.role === 'caretaker' && !state.caretaker.activated) {
    appEl.innerHTML = `${renderScenarioBar()}${viewActivateCaretaker(route.query)}`;
    return;
  }

  let mainHtml = '';
  const record = route.id && state.complaints.find((c) => c.id === route.id && canViewComplaint(state, c, route.role));

  if (route.page === 'new' && route.role !== 'owner') {
    mainHtml = viewNewComplaint(route.role);
  } else if (route.page === 'receipt') {
    mainHtml = record ? viewReceipt(record, route.role) : `<div class="callout amber"><h3>Receipt not found</h3><a class="btn" href="${roleHome(route.role)}">Return</a></div>`;
  } else if (route.page === 'complaint') {
    mainHtml = record
      ? viewComplaintDetail(record, route.role, route.query)
      : `<div class="callout amber"><h3>Record unavailable</h3><p>This complaint does not exist or belongs to another resident.</p><div style="margin-top:12px"><a class="btn" href="${roleHome(route.role)}">Return</a></div></div>`;
  } else if (route.role === 'owner') {
    mainHtml = route.page === 'complaints' ? viewComplaintList('owner', route.query) : viewOwnerOverview();
  } else if (route.role === 'caretaker') {
    if (route.page === 'inbox') mainHtml = viewComplaintList('caretaker', route.query, false);
    else if (route.page === 'archive') mainHtml = viewComplaintList('caretaker', route.query, true);
    else if (route.page === 'schedule') mainHtml = viewCaretakerSchedule();
    else if (route.page === 'residents') mainHtml = viewResidentsDirectory();
    else if (route.page === 'updates') mainHtml = viewUpdates('caretaker');
    else mainHtml = viewCaretakerDashboard();
  } else {
    if (route.page === 'complaints') mainHtml = viewComplaintList('tenant', route.query);
    else if (route.page === 'updates') mainHtml = viewUpdates('tenant');
    else mainHtml = viewTenantHome();
  }

  appEl.innerHTML = renderShell(route, mainHtml);
}

// --- Modals for Caretaker Residents ---
function openResidentModal(existing = null) {
  modalEl.innerHTML = `
    <div class="dialog-head">
      <h3>${existing ? 'Edit Tenant Assignment' : 'Add Tenant & Generate Invite Code'}</h3>
      <button class="btn sm" type="button" data-close-modal>Close</button>
    </div>
    <form class="dialog-body" id="resident-modal-form">
      <div class="field">
        <label for="res-name">Tenant Full Name *</label>
        <input class="input" id="res-name" name="name" value="${esc(existing?.name || 'Alex Reyes')}" required>
      </div>
      <div class="field">
        <label for="res-room">Assigned Room *</label>
        <input class="input" id="res-room" name="room" value="${esc(existing?.room || '204')}" required>
      </div>
      <div class="btn-row">
        <button class="btn primary" type="submit">${existing ? 'Save Changes' : 'Create & Generate Code'}</button>
        <button class="btn" type="button" data-close-modal>Cancel</button>
      </div>
    </form>
  `;
  modalEl.querySelectorAll('[data-close-modal]').forEach((b) => (b.onclick = () => modalEl.close()));
  modalEl.querySelector('#resident-modal-form').onsubmit = async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    const res = await mutate(
      (s) => (existing ? caretakerUpdateResident(s, existing.id, data) : caretakerAddResident(s, data)),
      existing ? 'Resident updated.' : 'Resident added and invite code generated!'
    );
    if (res.ok) {
      modalEl.close();
      render();
    }
  };
  modalEl.showModal();
}

// --- Global Event Listeners ---

document.addEventListener('click', async (e) => {
  const scenBtn = e.target.closest('[data-load-scenario]');
  if (scenBtn) {
    const id = scenBtn.dataset.loadScenario;
    state = createScenarioState(id);
    await saveState(state);
    toast(`Loaded Scenario: ${id === 'setup' ? 'Property Setup' : id === 'connect' ? 'Tenant Connection' : 'Tenant Complaint Flow'}`);
    if (id === 'setup') go('#/setup');
    else if (id === 'connect') go('#/caretaker/residents');
    else go('#/tenant/home');
    render();
    return;
  }

  const roleBtn = e.target.closest('[data-switch-role]');
  if (roleBtn) {
    go(roleHome(roleBtn.dataset.switchRole));
    return;
  }

  const copyBtn = e.target.closest('[data-copy]');
  if (copyBtn) {
    try {
      await navigator.clipboard.writeText(copyBtn.dataset.copy);
      toast(`Copied code: ${copyBtn.dataset.copy}`);
    } catch {
      toast(`Code: ${copyBtn.dataset.copy}`);
    }
    return;
  }

  const readLink = e.target.closest('[data-mark-read]');
  if (readLink) {
    const { markRead, role } = readLink.dataset;
    await mutate((s) => {
      if (!s.read[role].includes(markRead)) s.read[role].push(markRead);
    });
  }

  const actBtn = e.target.closest('[data-action]');
  if (!actBtn) return;
  const action = actBtn.dataset.action;
  const id = actBtn.dataset.id;

  if (action === 'use-sample-photo') {
    document.getElementById('photo-data').value = SAMPLE_FAUCET_SVG;
    const img = document.getElementById('photo-preview');
    img.src = SAMPLE_FAUCET_SVG;
    img.style.display = 'block';
    toast('Sample faucet photo attached.');
  } else if (action === 'clear-photo') {
    document.getElementById('photo-data').value = '';
    const img = document.getElementById('photo-preview');
    img.style.display = 'none';
    const fileInput = document.getElementById('photo-file');
    if (fileInput) fileInput.value = '';
  } else if (action === 'open-add-resident') {
    openResidentModal();
  } else if (action === 'open-edit-resident') {
    openResidentModal(state.residents.find((r) => r.id === id));
  } else if (action === 'delete-resident') {
    const res = await mutate((s) => caretakerDeleteResident(s, id), 'Resident association removed.');
    if (res.ok) render();
  } else if (action === 'ack-availability') {
    const res = await mutate(
      (s) => performComplaintAction(s, id, 'ack_availability', {}, 'tenant'),
      'Availability acknowledged! Caretaker has been notified.'
    );
    if (res.ok) render();
  } else if (action === 'confirm-fix') {
    const res = await mutate(
      (s) => performComplaintAction(s, id, 'confirm', {}, 'tenant'),
      'Repair confirmed! Complaint is now Closed.'
    );
    if (res.ok) render();
  } else if (action === 'start-repair') {
    const res = await mutate(
      (s) => performComplaintAction(s, id, 'start', {}, 'caretaker'),
      'Status updated to In Progress.'
    );
    if (res.ok) render();
  } else if (action === 'archive-ticket') {
    const res = await mutate((s) => performComplaintAction(s, id, 'archive', {}, 'caretaker'), 'Complaint archived.');
    if (res.ok) go('#/caretaker/archive');
  } else if (action === 'restore-ticket') {
    const res = await mutate((s) => performComplaintAction(s, id, 'restore', {}, 'caretaker'), 'Complaint restored.');
    if (res.ok) go('#/caretaker/inbox');
  } else if (action === 'mark-all-read') {
    const role = actBtn.dataset.role;
    await mutate((s) => {
      s.read[role] = visibleNotifications(role).map((e) => e.id);
    }, 'All updates marked as read.');
    render();
  }
});

document.addEventListener('change', (e) => {
  if (e.target.id === 'photo-file' && e.target.files?.[0]) {
    const reader = new FileReader();
    reader.onload = () => {
      document.getElementById('photo-data').value = reader.result;
      const img = document.getElementById('photo-preview');
      img.src = reader.result;
      img.style.display = 'block';
    };
    reader.readAsDataURL(e.target.files[0]);
  }
});

document.addEventListener('submit', async (e) => {
  const form = e.target.closest('[data-form]');
  if (!form) return;
  e.preventDefault();
  const kind = form.dataset.form;
  const data = Object.fromEntries(new FormData(form));

  if (kind === 'owner-setup') {
    const res = await mutate((s) => ownerConfigureProperty(s, data), 'Property configured! Caretaker activation code generated.');
    if (res.ok) render();
  } else if (kind === 'activate-caretaker') {
    const res = await mutate((s) => activateCaretakerAccount(s, data), 'Caretaker account activated!');
    if (res.ok) {
      go('#/caretaker/dashboard');
      render();
    }
  } else if (kind === 'tenant-join') {
    const res = await mutate((s) => tenantConnectWithCode(s, data), 'Connected to your room in DormCare!');
    if (res.ok) {
      go('#/tenant/home');
      render();
    }
  } else if (kind === 'new-complaint') {
    const route = parseRoute();
    const res = await mutate((s) => createComplaint(s, data, route.role), 'Complaint submitted.');
    if (res.ok) {
      go(`#/${route.role}/receipt/${res.result.id}`);
      render();
    }
  } else if (kind === 'ticket-action') {
    const route = parseRoute();
    const action = form.dataset.kind;
    const id = form.dataset.id;
    const msgMap = {
      acknowledge: 'Complaint acknowledged and tenant notified.',
      propose_schedule: 'Repair schedule proposed! Awaiting tenant availability acknowledgment.',
      next_update: 'Next-update commitment saved.',
      complete: 'Marked Resolved! Awaiting tenant verification.',
      request_reschedule: 'Reschedule request sent to caretaker.',
      reopen: 'Complaint reopened and returned to Acknowledged.',
      message: 'Message sent.',
    };
    const res = await mutate((s) => performComplaintAction(s, id, action, data, route.role), msgMap[action] || 'Saved.');
    if (res.ok) {
      go(`#/${route.role}/complaint/${id}`);
      render();
    }
  } else if (kind === 'filter-list') {
    const params = new URLSearchParams();
    if (data.q) params.set('q', data.q);
    if (data.status && data.status !== 'All') params.set('status', data.status);
    if (data.category && data.category !== 'All') params.set('category', data.category);
    go(`#/${form.dataset.role}/${form.dataset.page}${params.toString() ? '?' + params.toString() : ''}`);
  }
});

window.addEventListener('hashchange', () => render());

(async function init() {
  state = await loadState();
  render();
})();
