import {
  STAGES,
  CATEGORIES,
  DURATION_OPTIONS,
  createPresetState,
  loadState,
  saveState,
  loadSession,
  saveSession,
  findRoomByCode,
  authenticateUser,
  getOccupiedRooms,
  getSessionRoom,
  canViewComplaint,
  completeInitialOwnerSetup,
  ownerUpdatePropertyInfo,
  ownerAddRoom,
  ownerRenameRoom,
  ownerRemoveRoom,
  ownerAddSharedArea,
  ownerRenameSharedArea,
  ownerRemoveSharedArea,
  ownerDesignateCaretaker,
  activateCaretakerAccount,
  caretakerRegenerateRoomCode,
  caretakerClearRoomTenant,
  tenantJoinRoom,
  createComplaint,
  performComplaintAction,
} from './state.js';

const appEl = document.getElementById('app');
const modalEl = document.getElementById('modal');
const toastEl = document.getElementById('toast');

let state = null;
let session = null;
let toastTimer = null;
let devOpen = false;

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
  settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  qr: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 3l7 4v5c0 5-3.5 8-7 9-3.5-1-7-4-7-9V7l7-4z"/></svg>',
  logout: '<svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
  building: '<svg viewBox="0 0 24 24"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M8 10h.01M16 10h.01M12 14h.01M8 14h.01M16 14h.01"/></svg>',
};

// Deterministic visual QR SVG generator for printable room slips
function buildQrSvg(seedText) {
  const size = 21;
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const rects = [];
  const finder = (ox, oy) => {
    rects.push(`<rect x="${ox}" y="${oy}" width="7" height="7" fill="#2D2520"/>`);
    rects.push(`<rect x="${ox + 1}" y="${oy + 1}" width="5" height="5" fill="#FFFFFF"/>`);
    rects.push(`<rect x="${ox + 2}" y="${oy + 2}" width="3" height="3" fill="#2D2520"/>`);
  };
  finder(0, 0);
  finder(size - 7, 0);
  finder(0, size - 7);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inFinder = (x < 8 && y < 8) || (x >= size - 8 && y < 8) || (x < 8 && y >= size - 8);
      if (inFinder) continue;
      hash = Math.imul(hash ^ (x * 31 + y * 17), 16777619) >>> 0;
      if ((hash & 3) === 0 || (hash & 7) === 1) {
        rects.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="#2D2520"/>`);
      }
    }
  }
  return `<svg viewBox="0 0 ${size} ${size}" width="100%" height="100%" shape-rendering="crispEdges" aria-label="Room QR Code"><rect width="${size}" height="${size}" fill="#FFFFFF"/>${rects.join('')}</svg>`;
}

function toast(msg) {
  clearTimeout(toastTimer);
  toastEl.textContent = msg;
  toastEl.className = 'toast visible';
  toastTimer = setTimeout(() => {
    toastEl.className = 'toast';
  }, 4200);
}

function parseRoute() {
  const raw = location.hash.slice(1) || '';
  const [path, queryStr = ''] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  const query = new URLSearchParams(queryStr);
  const first = parts[0] || '';

  if (['login', 'join', 'activate-caretaker'].includes(first)) {
    return { mode: 'auth', page: first, id: parts[1] || '', query };
  }
  if (!session) {
    return { mode: 'auth', page: 'login', id: '', query };
  }
  if (session.role === 'setup_admin') {
    return { mode: 'setup', page: 'initial-setup', id: '', query };
  }
  const role = session.role;
  const defaultPage = role === 'tenant' ? 'home' : role === 'caretaker' ? 'dashboard' : 'overview';
  const page = ['tenant', 'caretaker', 'owner'].includes(first) ? parts[1] || defaultPage : first || defaultPage;
  const id = ['tenant', 'caretaker', 'owner'].includes(first) ? parts[2] || '' : parts[1] || '';
  return { mode: 'app', role, page, id, query };
}

function go(hashPath) {
  location.hash = hashPath;
}

function roleHome(role) {
  if (role === 'setup_admin') return '#/setup';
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

function activeRecords() {
  return state.complaints.filter((c) => canViewComplaint(state, c, session) && !c.archived);
}

function visibleNotifications() {
  if (!session || session.role === 'owner' || session.role === 'setup_admin') return [];
  return activeRecords()
    .flatMap((c) => c.history.filter((e) => e.audience === session.role).map((e) => ({ ...e, complaint: c })))
    .sort((a, b) => new Date(b.at) - new Date(a.at));
}

function unreadCount() {
  if (!session || session.role === 'owner' || session.role === 'setup_admin') return 0;
  return visibleNotifications().filter((e) => !state.read[session.role].includes(e.id)).length;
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

// --- Floating Dev / Testing Switcher Tab (Bottom Right) ---
function renderDevFloat() {
  const currentRole = session?.role || '';
  return `
    <div class="dev-float no-print">
      ${
        devOpen
          ? `<div class="dev-panel" role="region" aria-label="Developer testing switcher">
              <h4>
                <span>Dev / Testing Switcher</span>
                <button type="button" data-toggle-dev style="background:none;border:0;color:#FFD9C2;font-size:0.75rem">Hide</button>
              </h4>
              <div class="dev-slider" aria-label="Quick role switcher">
                <button type="button" class="${currentRole === 'tenant' ? 'active' : ''}" data-dev-role="tenant">Tenant</button>
                <button type="button" class="${currentRole === 'caretaker' ? 'active' : ''}" data-dev-role="caretaker">Caretaker</button>
                <button type="button" class="${currentRole === 'owner' ? 'active' : ''}" data-dev-role="owner">Owner</button>
              </div>
              <div class="dev-links">
                <button type="button" data-dev-action="logout">Sign Out → Login Screen</button>
                <button type="button" data-dev-preset="fresh">Reset: Fresh Dorm (admin / admin)</button>
                <button type="button" data-dev-preset="connect">Reset: Room 204 Unoccupied</button>
                <button type="button" data-dev-preset="live">Reset: Live Seeded Mabuhay House</button>
              </div>
              <div class="dev-creds">
                ${
                  !state.property.configured
                    ? `<strong>First-Run Default Setup Account</strong><br>Username: <code>admin</code> · Password: <code>admin</code>`
                    : `<strong>Test logins (password: <code>password</code>)</strong><br>Tenant: <code>alex@dorm.ph</code><br>Caretaker: <code>caretaker@dorm.ph</code><br>Owner: <code>owner@dorm.ph</code>`
                }
              </div>
            </div>`
          : ''
      }
      <button type="button" class="dev-tab-btn" data-toggle-dev>
        <span class="dev-dot"></span>
        <span>${currentRole ? `Dev: ${currentRole === 'setup_admin' ? 'Setup' : currentRole[0].toUpperCase() + currentRole.slice(1)}` : 'Dev Switcher'}</span>
      </button>
    </div>
  `;
}

// --- Official Authentication Portal (Smart QR Login / Sign-Up Routing) ---

function viewAuthPortal(page, query) {
  const isJoinTab = page === 'join';
  const rawCode = (query.get('code') || '').trim();
  const configured = state.property.configured;
  const matchedRoom = configured && rawCode ? findRoomByCode(state, rawCode) : null;

  // Smart QR / Room Code condition:
  // - If code matches an ALREADY REGISTERED room -> show Sign In with room code pre-filled, asking for password
  // - If code matches an UNOCCUPIED room -> show New Tenant Sign Up (Full Name, Email, Password, Retype Password)
  const isRegisteredRoomQr = Boolean(isJoinTab && matchedRoom && matchedRoom.tenant);
  const isNewRoomQr = Boolean(isJoinTab && matchedRoom && !matchedRoom.tenant);
  const showSignIn = !configured || !isJoinTab || isRegisteredRoomQr;

  return `
    <div class="auth-portal">
      <div class="auth-card">
        <div class="brand" style="padding:0;margin-bottom:6px">
          <span class="brand-badge">${ICONS.building}</span>
          DormCare
        </div>
        <p style="font-size:0.88rem;color:var(--muted)">
          ${configured ? `${esc(state.property.name)} · ${esc(state.property.address)}` : 'Boarding House Maintenance Portal · Initial Setup Required'}
        </p>

        ${
          configured
            ? `<div class="auth-tabs" role="tablist">
                <button type="button" class="${showSignIn ? 'active' : ''}" data-go="#/login">Sign In</button>
                <button type="button" class="${!showSignIn ? 'active' : ''}" data-go="#/join">Use Room Code</button>
              </div>`
            : `<div class="callout amber" style="margin:18px 0;padding:12px 14px">
                <p style="font-size:0.82rem"><strong>Initial setup required:</strong> Sign in with your default setup credentials to configure this boarding house and create the official Owner account.</p>
              </div>`
        }

        ${
          showSignIn
            ? `${
                isRegisteredRoomQr
                  ? `<div class="callout sage" style="padding:12px 14px;margin-bottom:16px">
                      <p style="font-size:0.84rem"><strong>Room ${esc(matchedRoom.code)} is already registered.</strong> Enter your password below to sign in.</p>
                    </div>`
                  : ''
              }
              <form data-form="login">
                <div class="field">
                  <label for="login-email">${configured ? 'Email or Access Code' : 'Username'}</label>
                  <input class="input" id="login-email" name="email" type="text" value="${isRegisteredRoomQr ? esc(matchedRoom.inviteCode) : ''}" placeholder="${configured ? 'Enter email, room code, or caretaker code' : 'Enter setup username'}" required>
                </div>
                <div class="field">
                  <label for="login-pass">Password</label>
                  <input class="input" id="login-pass" name="password" type="password" placeholder="Enter your password" required ${isRegisteredRoomQr ? 'autofocus' : ''}>
                </div>
                <button class="btn primary" type="submit" style="width:100%">Sign In</button>
                ${
                  configured
                    ? `<p style="font-size:0.78rem;color:var(--muted);margin-top:14px;text-align:center">
                        Tenants may sign in using their <strong>email</strong> or <strong>room code</strong>. Caretakers may sign in using their <strong>email</strong> or <strong>caretaker code</strong>.
                      </p>
                      <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line);text-align:center;font-size:0.8rem">
                        <a href="#/activate-caretaker" style="color:var(--clay);font-weight:600;text-decoration:none">Activate Caretaker Account</a>
                      </div>`
                    : ''
                }
              </form>`
            : isNewRoomQr
            ? `<form data-form="tenant-join">
                <div class="callout blue" style="padding:12px 14px;margin-bottom:16px">
                  <p style="font-size:0.84rem"><strong>New tenant for Room ${esc(matchedRoom.code)}:</strong> Complete your registration below to connect your account.</p>
                </div>
                <div class="field">
                  <label for="join-code">Room Code *</label>
                  <input class="input" id="join-code" name="inviteCode" value="${esc(matchedRoom.inviteCode)}" readonly required>
                </div>
                <div class="field">
                  <label for="join-name">Full Name *</label>
                  <input class="input" id="join-name" name="name" placeholder="Enter your full name" required>
                </div>
                <div class="field">
                  <label for="join-email">Email Address *</label>
                  <input class="input" id="join-email" name="email" type="email" placeholder="Enter your email address" required>
                </div>
                <div class="form-grid">
                  <div class="field">
                    <label for="join-pass">Password *</label>
                    <input class="input" id="join-pass" name="password" type="password" placeholder="Create password" required minlength="4">
                  </div>
                  <div class="field">
                    <label for="join-pass2">Retype Password *</label>
                    <input class="input" id="join-pass2" name="confirmPassword" type="password" placeholder="Retype password" required minlength="4">
                  </div>
                </div>
                <button class="btn primary" type="submit" style="width:100%">Create Account & Connect to Room ${esc(matchedRoom.code)}</button>
              </form>`
            : `<form data-form="check-room-code">
                <div class="callout" style="padding:12px 14px;margin-bottom:16px">
                  <p style="font-size:0.83rem">Scan your room's QR slip or enter your <strong>Room Code</strong> below. New tenants will be prompted to register; registered tenants will be directed to sign in.</p>
                </div>
                <div class="field">
                  <label for="lookup-code">Room Code *</label>
                  <input class="input" id="lookup-code" name="code" value="${esc(rawCode)}" placeholder="Enter your room code" required>
                </div>
                <button class="btn primary" type="submit" style="width:100%">Continue</button>
              </form>`
        }
      </div>
    </div>
  `;
}

function viewActivateCaretaker(query) {
  const prefillCode = query.get('code') || '';
  return `
    <div class="auth-portal">
      <div class="auth-card">
        <div class="eyebrow">Caretaker Activation</div>
        <h2 style="font-size:1.35rem;margin-top:4px">Activate Caretaker Account</h2>
        <p style="font-size:0.86rem;color:var(--muted);margin:6px 0 18px">Enter the activation code provided by the Owner to set your password and access the Caretaker workspace.</p>
        <form data-form="activate-caretaker">
          <div class="field">
            <label for="act-code">Caretaker Activation Code *</label>
            <input class="input" id="act-code" name="inviteCode" value="${esc(prefillCode)}" placeholder="Enter caretaker activation code" required>
          </div>
          <div class="form-grid">
            <div class="field">
              <label for="act-pass">Password *</label>
              <input class="input" id="act-pass" name="password" type="password" placeholder="Create password" required minlength="4">
            </div>
            <div class="field">
              <label for="act-pass2">Retype Password *</label>
              <input class="input" id="act-pass2" name="confirmPassword" type="password" placeholder="Retype password" required minlength="4">
            </div>
          </div>
          <button class="btn primary" type="submit" style="width:100%">Activate & Sign In</button>
        </form>
        <div style="margin-top:14px;text-align:center;font-size:0.82rem">
          <a href="#/login" style="color:var(--muted);text-decoration:none">← Back to Sign In</a>
        </div>
      </div>
    </div>
  `;
}

// --- Shared Interactive Rooms & Shared Areas List Widgets ---

function renderRoomsListWidget() {
  return `
    <div class="panel panel-pad">
      <h2 style="font-size:1.05rem;margin-bottom:4px">Rooms List (${state.rooms.length})</h2>
      <p style="font-size:0.82rem;color:var(--muted);margin-bottom:14px">Every room automatically receives a unique Room Invite Code and printable QR slip for the Caretaker.</p>
      <ul class="item-list">
        ${
          state.rooms.length
            ? state.rooms
                .map(
                  (r) => `<li>
                    <div>
                      <strong>Room ${esc(r.code)}</strong>
                      <span class="code-pill" style="margin-left:8px">${esc(r.inviteCode)}</span>
                      ${r.tenant ? `<span class="badge sage" style="margin-left:6px">Occupied · ${esc(r.tenant.name)}</span>` : `<span class="badge gray" style="margin-left:6px">Unoccupied</span>`}
                    </div>
                    <div class="btn-row">
                      <button type="button" class="btn sm" data-action="rename-room" data-id="${r.id}">Rename</button>
                      <button type="button" class="btn sm danger" data-action="remove-room" data-id="${r.id}">Remove</button>
                    </div>
                  </li>`
                )
                .join('')
            : `<li style="color:var(--muted)">No rooms configured yet. Add your first room below.</li>`
        }
      </ul>
      <form class="inline-add" data-form="add-room">
        <input class="input" name="code" placeholder="Enter room number or code" required>
        <button class="btn primary" type="submit">${ICONS.plus} Add Room</button>
      </form>
    </div>
  `;
}

function renderSharedAreasListWidget() {
  return `
    <div class="panel panel-pad">
      <h2 style="font-size:1.05rem;margin-bottom:4px">Shared Areas List (${state.property.sharedAreas.length})</h2>
      <p style="font-size:0.82rem;color:var(--muted);margin-bottom:14px">Common areas tenants can select when reporting shared facility concerns.</p>
      <ul class="item-list">
        ${
          state.property.sharedAreas.length
            ? state.property.sharedAreas
                .map(
                  (area, idx) => `<li>
                    <strong>${esc(area)}</strong>
                    <div class="btn-row">
                      <button type="button" class="btn sm" data-action="rename-area" data-idx="${idx}">Rename</button>
                      <button type="button" class="btn sm danger" data-action="remove-area" data-idx="${idx}">Remove</button>
                    </div>
                  </li>`
                )
                .join('')
            : `<li style="color:var(--muted)">No shared areas added yet.</li>`
        }
      </ul>
      <form class="inline-add" data-form="add-area">
        <input class="input" name="name" placeholder="Enter shared area name" required>
        <button class="btn primary" type="submit">${ICONS.plus} Add Area</button>
      </form>
    </div>
  `;
}

// --- First-Time Initial Setup (Only accessible after signing in as default admin / admin) ---

function viewInitialSetup() {
  return `
    <div class="auth-shell" style="max-width:860px">
      <div class="page-head">
        <div>
          <div class="eyebrow">First-Time Boarding House Setup · Signed in as default admin</div>
          <h1>Initialize DormCare & Create Owner Account</h1>
          <p>Set up your boarding house details, rooms, shared areas, and official Owner/Admin account. You will designate your Caretaker separately inside Owner → Property Configuration.</p>
        </div>
        <button class="btn" data-action="sign-out">${ICONS.logout} Cancel & Sign Out</button>
      </div>

      <div class="grid-even" style="margin-bottom:20px">
        ${renderRoomsListWidget()}
        ${renderSharedAreasListWidget()}
      </div>

      <form class="panel panel-pad" data-form="initial-owner-setup">
        <h2 style="margin-bottom:14px">1. Boarding House Details</h2>
        <div class="form-grid">
          <div class="field">
            <label for="setup-prop-name">Boarding house name *</label>
            <input class="input" id="setup-prop-name" name="propertyName" value="${esc(state.property.name || '')}" placeholder="Enter boarding house name" required>
          </div>
          <div class="field">
            <label for="setup-prop-addr">Address *</label>
            <input class="input" id="setup-prop-addr" name="address" value="${esc(state.property.address || '')}" placeholder="Enter boarding house address" required>
          </div>
        </div>

        <h2 style="margin:20px 0 12px">2. Official Owner / Admin Account</h2>
        <div class="callout clay" style="margin-bottom:16px">
          <h3>Warning</h3>
          <p>This account will <strong>permanently replace</strong> the default setup login and serve as the official <strong>Owner / Property Admin</strong> account for this boarding house. Please verify your email and password before confirming.</p>
        </div>

        <div class="form-grid">
          <div class="field">
            <label for="setup-owner-name">Owner full name *</label>
            <input class="input" id="setup-owner-name" name="ownerName" placeholder="Enter full name" required>
          </div>
          <div class="field">
            <label for="setup-owner-email">Owner login email *</label>
            <input class="input" id="setup-owner-email" name="ownerEmail" type="email" placeholder="Enter login email" required>
          </div>
        </div>
        <div class="form-grid">
          <div class="field">
            <label for="setup-owner-pass">Password *</label>
            <input class="input" id="setup-owner-pass" name="ownerPassword" type="password" placeholder="Create password" required minlength="4">
          </div>
          <div class="field">
            <label for="setup-owner-pass2">Retype Password *</label>
            <input class="input" id="setup-owner-pass2" name="confirmPassword" type="password" placeholder="Retype password" required minlength="4">
          </div>
        </div>

        <button class="btn primary" type="submit">Review & Confirm Official Owner Account</button>
      </form>
    </div>
  `;
}

// --- Owner Views (Read-Only Stats + Separate Property Configuration Tab!) ---

function viewOwnerOverview() {
  const records = activeRecords();
  const pending = records.filter((c) => !['Resolved', 'Closed'].includes(c.status));
  const overdue = pending.filter(isOverdue);
  const maxCat = Math.max(1, ...CATEGORIES.map((cat) => records.filter((c) => c.category === cat).length));

  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">Owner Overview</div>
        <h1>Property Maintenance Overview</h1>
        <p>${esc(state.property.name)} · ${esc(state.property.address)} · Caretaker: <strong>${esc(state.caretaker.name || 'Not designated yet')}</strong></p>
      </div>
    </div>

    ${
      !state.caretaker.name
        ? `<div class="callout amber">
            <h3>No Caretaker Designated Yet</h3>
            <p>Open <strong>Property Configuration</strong> to designate your Caretaker and generate their activation code.</p>
            <div style="margin-top:10px"><a class="btn primary sm" href="#/owner/config">Open Property Configuration</a></div>
          </div>`
        : ''
    }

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
          <div><h2>Recent Complaint Records</h2><p>Read-only audit trail</p></div>
          <a class="btn sm" href="#/owner/complaints">View all</a>
        </div>
        ${records.length ? records.slice(0, 6).map((c) => renderComplaintRow(c, 'owner')).join('') : `<div class="panel-pad"><p style="color:var(--muted)">No complaints recorded yet.</p></div>`}
      </div>

      <div class="panel panel-pad">
        <h2 style="font-size:1.05rem;margin-bottom:14px">Complaints by Category</h2>
        <ul class="bar-list">
          ${CATEGORIES.map((cat) => {
            const count = records.filter((c) => c.category === cat).length;
            if (!count) return '';
            const pct = Math.round((count / maxCat) * 100);
            return `<li><div class="bar-item-head"><span>${esc(cat)}</span><strong>${count}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div></li>`;
          }).join('') || '<p style="color:var(--muted)">No category data yet.</p>'}
        </ul>
        <div class="callout" style="margin-top:20px;margin-bottom:0">
          <h3>Room Occupancy</h3>
          <p>${getOccupiedRooms(state).length} of ${state.rooms.length} rooms occupied</p>
        </div>
      </div>
    </div>
  `;
}

function viewOwnerConfig() {
  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">Owner / Property Admin</div>
        <h1>Property Configuration</h1>
        <p>Manage boarding house details, room codes, shared areas, and designate your Caretaker.</p>
      </div>
    </div>

    <div class="grid-even" style="margin-bottom:20px">
      <form class="panel panel-pad" data-form="owner-update-info">
        <h2 style="font-size:1.05rem;margin-bottom:14px">Boarding House Profile</h2>
        <div class="field">
          <label>Boarding house name *</label>
          <input class="input" name="propertyName" value="${esc(state.property.name)}" required>
        </div>
        <div class="field">
          <label>Address *</label>
          <input class="input" name="address" value="${esc(state.property.address)}" required>
        </div>
        <button class="btn primary" type="submit">Save Boarding House Info</button>
      </form>

      <form class="panel panel-pad" data-form="owner-designate-caretaker">
        <h2 style="font-size:1.05rem;margin-bottom:4px">Designated Caretaker</h2>
        <p style="font-size:0.82rem;color:var(--muted);margin-bottom:14px">Separate from your Owner account. The Caretaker operates daily complaints and room onboarding.</p>
        ${
          state.caretaker.name
            ? `<div class="callout ${state.caretaker.activated ? 'sage' : 'amber'}" style="margin-bottom:14px;padding:12px 14px">
                <strong>${esc(state.caretaker.name)}</strong> (${esc(state.caretaker.email)})<br>
                <span style="font-size:0.82rem">${
                  state.caretaker.activated
                    ? `Status: Active · Sign-in Code: <span class="code-pill">${esc(state.caretaker.inviteCode)}</span> <button type="button" class="btn sm" style="margin-left:6px" data-copy="${esc(state.caretaker.inviteCode)}">Copy</button>`
                    : `Pending activation · Code: <span class="code-pill">${esc(state.caretaker.inviteCode)}</span> <button type="button" class="btn sm" style="margin-left:6px" data-copy="${esc(state.caretaker.inviteCode)}">Copy</button>`
                }</span>
              </div>`
            : ''
        }
        <div class="field">
          <label>Caretaker Full Name *</label>
          <input class="input" name="caretakerName" value="${esc(state.caretaker.name || '')}" placeholder="Enter caretaker full name" required>
        </div>
        <div class="field">
          <label>Caretaker Login Email *</label>
          <input class="input" name="caretakerEmail" type="email" value="${esc(state.caretaker.email || '')}" placeholder="Enter caretaker login email" required>
        </div>
        <button class="btn primary" type="submit">${state.caretaker.name ? 'Update Caretaker & Generate New Code' : 'Designate Caretaker & Generate Code'}</button>
      </form>
    </div>

    <div class="grid-even">
      ${renderRoomsListWidget()}
      ${renderSharedAreasListWidget()}
    </div>
  `;
}

// --- Caretaker Views (Room-First "Rooms & Tenants" with Pre-Generated Invite Codes + Printable QR!) ---

function viewCaretakerDashboard() {
  const records = activeRecords();
  const pending = records.filter((c) => !['Resolved', 'Closed'].includes(c.status));
  const awaitingAck = pending.filter((c) => c.status === 'Schedule Proposed');
  const scheduled = pending.filter((c) => c.status === 'Scheduled');
  const overdue = pending.filter(isOverdue);
  const visits = pending.filter((c) => c.schedule).sort((a, b) => new Date(a.schedule.start) - new Date(b.schedule.start));

  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">Caretaker Workspace · Operational Admin</div>
        <h1>Maintenance Dashboard</h1>
        <p>${esc(state.property.name)} · Triage requests, assess repair timing & duration, confirm tenant availability, and track outcomes.</p>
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
        ${pending.length ? pending.slice(0, 5).map((c) => renderComplaintRow(c, 'caretaker')).join('') : `<div class="panel-pad"><p style="color:var(--muted)">No pending complaints.</p></div>`}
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

function viewCaretakerRooms() {
  const occupiedCount = getOccupiedRooms(state).length;
  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">Room-First Directory · Configured by Owner</div>
        <h1>Rooms & Tenants</h1>
        <p>${occupiedCount} of ${state.rooms.length} rooms occupied. Every room already has its invite code and printable QR slip ready for tenants to scan and register.</p>
      </div>
    </div>

    <div class="panel">
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Room</th>
              <th>Occupancy & Tenant Info</th>
              <th>Room Invite Code</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${
              state.rooms.length
                ? state.rooms
                    .map(
                      (r) => `<tr>
                        <td><strong>Room ${esc(r.code)}</strong></td>
                        <td>
                          ${
                            r.tenant
                              ? `<span class="badge sage">Occupied</span>
                                 <div style="margin-top:4px"><strong>${esc(r.tenant.name)}</strong> · <span style="font-size:0.82rem;color:var(--muted)">${esc(r.tenant.email)}</span></div>`
                              : `<span class="badge gray">Unoccupied</span>
                                 <div style="margin-top:4px;font-size:0.82rem;color:var(--muted)">Ready for tenant to scan QR or enter room code</div>`
                          }
                        </td>
                        <td>
                          <span class="code-pill">${esc(r.inviteCode)}</span>
                          <button class="btn sm" style="margin-left:6px" data-copy="${esc(r.inviteCode)}">Copy</button>
                        </td>
                        <td>
                          <div class="btn-row">
                            <button class="btn sm primary" data-action="show-qr" data-id="${r.id}">${ICONS.qr} Print QR</button>
                            ${
                              r.tenant
                                ? `<button class="btn sm danger" data-action="clear-room" data-id="${r.id}">Move Out</button>`
                                : `<button class="btn sm" data-action="regen-code" data-id="${r.id}">New Code</button>`
                            }
                          </div>
                        </td>
                      </tr>`
                    )
                    .join('')
                : `<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:32px">No rooms configured yet. Ask the Owner to add rooms in Property Configuration.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// --- Tenant Views ---

function viewTenantHome() {
  const room = getSessionRoom(state, session);
  const records = activeRecords();
  const open = records.filter((c) => c.status !== 'Closed');
  const needsAvailability = open.find((c) => c.status === 'Schedule Proposed');
  const needsVerification = open.find((c) => c.status === 'Resolved');
  const scheduled = open.find((c) => c.status === 'Scheduled');
  const focus = needsAvailability || needsVerification || scheduled || open[0];
  const recent = visibleNotifications().slice(0, 3);

  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">Room ${esc(room?.code || session.room || '')} · ${esc(state.property.name)}</div>
        <h1>Welcome, ${esc(session.name.split(' ')[0])}</h1>
        <p>Submit routine maintenance requests, acknowledge caretaker-proposed repair windows, and confirm completed work.</p>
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
      <div class="stat-card"><span>Open Complaints</span><strong>${open.length}</strong><small>Active records</small></div>
      <div class="stat-card ${needsAvailability ? 'highlight' : ''}"><span>To Confirm Availability</span><strong>${open.filter((c) => c.status === 'Schedule Proposed').length}</strong><small>Proposed by caretaker</small></div>
      <div class="stat-card"><span>Awaiting My Check</span><strong>${open.filter((c) => c.status === 'Resolved').length}</strong><small>Verify fix to close</small></div>
    </div>

    <div class="grid-2">
      <div class="panel">
        <div class="panel-head">
          <div><h2>My Complaints</h2><p>Private to your resident account</p></div>
          <a class="btn sm" href="#/tenant/complaints">View all</a>
        </div>
        ${records.length ? records.slice(0, 5).map((c) => renderComplaintRow(c, 'tenant')).join('') : `<div class="panel-pad"><p style="color:var(--muted)">No complaints reported yet.</p></div>`}
      </div>

      <div class="panel">
        <div class="panel-head">
          <div><h2>Recent Updates</h2><p>Notifications from ${esc(state.caretaker.name || 'your caretaker')}</p></div>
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
            : `<div class="panel-pad"><p style="color:var(--muted)">No updates yet.</p></div>`
        }
      </div>
    </div>
  `;
}

function viewNewComplaint(role) {
  const isCaretaker = role === 'caretaker';
  const myRoom = getSessionRoom(state, session);
  const occupied = getOccupiedRooms(state);
  const defaultLoc = myRoom ? `Room ${myRoom.code}` : `Room ${state.rooms[0]?.code || '204'}`;
  const locationChoices = [...state.rooms.map((r) => `Room ${r.code}`), ...state.property.sharedAreas];

  return `
    <div style="max-width:740px">
      <div class="page-head">
        <div>
          <div class="eyebrow">${isCaretaker ? 'Assisted Intake · External Channel' : 'New Maintenance Request'}</div>
          <h1>${isCaretaker ? 'Record External Report' : 'Report Maintenance'}</h1>
          <p>${
            isCaretaker
              ? 'Log a concern received in person, by SMS, Messenger, or phone call into the shared record.'
              : 'Describe the issue and location. Your caretaker will assess when and how long the repair will take, then notify you to acknowledge your availability.'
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
                    ${occupied.map((r) => `<option value="${esc(r.tenant.name)}">Room ${esc(r.code)} · ${esc(r.tenant.name)}</option>`).join('')}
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
              ${locationChoices.map((loc) => `<option value="${esc(loc)}" ${loc === defaultLoc ? 'selected' : ''}>${esc(loc)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="field">
          <label for="c-title">Issue Summary *</label>
          <input class="input" id="c-title" name="title" placeholder="Brief summary of the maintenance issue" required minlength="5" maxlength="100">
        </div>

        <div class="field">
          <label for="c-desc">Description *</label>
          <textarea class="input" id="c-desc" name="description" placeholder="Describe the issue, exact location, and any relevant details" required minlength="10"></textarea>
        </div>

        <div class="field">
          <label>Optional Photo Evidence</label>
          <div class="photo-box">
            <img id="photo-preview" class="photo-thumb" src="" alt="Uploaded photo preview" style="display:none">
            <div style="flex:1;min-width:200px">
              <input type="hidden" id="photo-data" name="photo" value="">
              <input type="file" id="photo-file" accept="image/*" style="font-size:0.82rem;margin-bottom:8px;display:block">
              <button type="button" class="btn sm" id="clear-photo-btn" data-action="clear-photo" style="display:none">Remove photo</button>
            </div>
          </div>
        </div>

        <div class="callout blue" style="margin-top:8px">
          <p><strong>Scheduling flow:</strong> After submission, your caretaker will assess when the repair can occur and its estimated duration, then send you a proposed schedule to confirm your availability.</p>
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
          <p>${esc(state.caretaker.name || 'Your caretaker')} will acknowledge this concern, assess repair timing and duration, and notify you to confirm availability.</p>
        </div>
        <div class="btn-row">
          <a class="btn primary" href="#/${role}/complaint/${c.id}">View Complaint Record</a>
          <a class="btn" href="${roleHome(role)}">Back to Home</a>
        </div>
      </div>
    </div>
  `;
}

// --- Shared Complaint List, Detail, Schedule & Updates ---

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
    if (!canViewComplaint(state, c, session) || c.archived !== archive) return false;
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
      ${list.length ? list.map((c) => renderComplaintRow(c, role)).join('') : `<div class="panel-pad"><p style="color:var(--muted)">No matching complaints.</p></div>`}
    </div>
  `;
}

function renderStepper(status) {
  let idx = STAGES.indexOf(status);
  if (status === 'On hold') idx = 1;
  return `<ol class="stepper">${STAGES.map((stage, i) => `<li class="${i < idx ? 'done' : i === idx ? 'current' : ''}">${esc(stage)}</li>`).join('')}</ol>`;
}

function renderCaretakerActionPanel(c, panel) {
  if (panel === 'acknowledge') {
    return `
      <form class="panel panel-pad" style="margin-bottom:18px;border-color:var(--clay)" data-form="ticket-action" data-kind="acknowledge" data-id="${c.id}">
        <h3 style="margin-bottom:12px">Review & Acknowledge Complaint</h3>
        <div class="form-grid">
          <div class="field"><label>Category</label><select class="input" name="category">${CATEGORIES.map((v) => `<option ${v === c.category ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></div>
          <div class="field"><label>Priority</label><select class="input" name="priority">${['Low', 'Normal', 'High'].map((v) => `<option ${v === c.priority ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></div>
        </div>
        <div class="field"><label>Initial Response to Tenant</label><textarea class="input" name="message" placeholder="Confirm receipt and let the tenant know you are reviewing the repair plan" required></textarea></div>
        <div class="btn-row"><button class="btn primary" type="submit">Acknowledge & Notify Tenant</button><a class="btn" href="#/caretaker/complaint/${c.id}">Cancel</a></div>
      </form>
    `;
  }
  if (panel === 'propose_schedule') {
    return `
      <form class="panel panel-pad" style="margin-bottom:18px;border-color:var(--clay)" data-form="ticket-action" data-kind="propose_schedule" data-id="${c.id}">
        <h3 style="margin-bottom:6px">Assess Repair Timing & Duration</h3>
        <p style="font-size:0.84rem;color:var(--muted);margin-bottom:14px">Relay when the repair can happen and how long it will take so ${esc(c.tenant)} can acknowledge availability.</p>
        <div class="form-grid">
          <div class="field"><label>Proposed Repair Start *</label><input class="input" name="start" type="datetime-local" required></div>
          <div class="field"><label>Estimated Duration *</label><select class="input" name="durationMinutes">${DURATION_OPTIONS.map((o) => `<option value="${o.minutes}" ${o.minutes === 120 ? 'selected' : ''}>${o.label}</option>`).join('')}</select></div>
        </div>
        <div class="field"><label>Message & Preparation Note *</label><textarea class="input" name="message" placeholder="Share repair details, room preparation instructions, and request availability confirmation" required></textarea></div>
        <div class="btn-row"><button class="btn primary" type="submit">Send Schedule to Tenant</button><a class="btn" href="#/caretaker/complaint/${c.id}">Cancel</a></div>
      </form>
    `;
  }
  if (panel === 'next_update') {
    return `
      <form class="panel panel-pad" style="margin-bottom:18px;border-color:var(--amber)" data-form="ticket-action" data-kind="next_update" data-id="${c.id}">
        <h3 style="margin-bottom:10px">Set Next-Update Commitment</h3>
        <div class="field"><label>Commit to Update By *</label><input class="input" name="nextUpdate" type="datetime-local" required></div>
        <div class="field"><label>What is pending? *</label><textarea class="input" name="message" required placeholder="Explain what is pending and when you will follow up"></textarea></div>
        <label style="display:flex;align-items:center;gap:8px;margin-bottom:14px;font-size:0.86rem"><input type="checkbox" name="hold" value="yes"> Place status On hold</label>
        <div class="btn-row"><button class="btn primary" type="submit">Save Commitment</button><a class="btn" href="#/caretaker/complaint/${c.id}">Cancel</a></div>
      </form>
    `;
  }
  if (panel === 'complete') {
    return `
      <form class="panel panel-pad" style="margin-bottom:18px;border-color:var(--sage)" data-form="ticket-action" data-kind="complete" data-id="${c.id}">
        <h3 style="margin-bottom:6px">Record Completed Repair Work</h3>
        <p style="font-size:0.84rem;color:var(--muted);margin-bottom:12px">Marking Resolved notifies ${esc(c.tenant)} to verify the fix before closing.</p>
        <div class="field"><label>Completed Work Notes *</label><textarea class="input" name="message" placeholder="Describe the repair work completed and what the tenant should check" required></textarea></div>
        <div class="btn-row"><button class="btn success" type="submit">Mark Resolved & Notify Tenant</button><a class="btn" href="#/caretaker/complaint/${c.id}">Cancel</a></div>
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
        <div class="eyebrow" style="color:var(--amber)">Proposed Repair Window · Awaiting Tenant Availability</div>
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
        <div class="eyebrow" style="color:var(--sage)">Confirmed Schedule · Availability Acknowledged</div>
        <h3>${fmtDay(c.schedule.start)}, ${fmtTime(c.schedule.start)}–${fmtTime(c.schedule.end)} (Est. ${durationText(c.schedule.durationMinutes)})</h3>
        <p style="margin-top:6px">${esc(c.schedule.note)}</p>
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
        <p>Full repair history is retained.${isTenant ? ' Reopen anytime if the fault returns.' : ''}</p>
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
        <p>${c.status === 'Submitted' ? 'The caretaker will review and acknowledge this concern first.' : c.status === 'In Progress' ? 'Work is underway.' : 'The caretaker will assess timing & duration and propose a repair window for your confirmation.'}</p>
      </div>
    `;
  }

  let tenantSubPanel = '';
  if (isTenant && panel === 'reschedule') {
    tenantSubPanel = `
      <form class="panel panel-pad" style="margin-bottom:18px;border-color:var(--amber)" data-form="ticket-action" data-kind="request_reschedule" data-id="${c.id}">
        <h3 style="margin-bottom:8px">Request a Different Repair Time</h3>
        <div class="field"><label>Explain your conflict or preferred window *</label><textarea class="input" name="message" required placeholder="Describe your schedule conflict or preferred repair time"></textarea></div>
        <div class="btn-row"><button class="btn primary" type="submit">Send Reschedule Request</button><a class="btn" href="#/tenant/complaint/${c.id}">Cancel</a></div>
      </form>
    `;
  }
  if (isTenant && panel === 'reopen') {
    tenantSubPanel = `
      <form class="panel panel-pad" style="margin-bottom:18px;border-color:var(--danger)" data-form="ticket-action" data-kind="reopen" data-id="${c.id}">
        <h3 style="margin-bottom:8px">Reopen Complaint (${c.id})</h3>
        <div class="field"><label>What concern persists? *</label><textarea class="input" name="message" required placeholder="Describe what is still unresolved..."></textarea></div>
        <div class="btn-row"><button class="btn danger" type="submit">Reopen & Notify Caretaker</button><a class="btn" href="#/tenant/complaint/${c.id}">Cancel</a></div>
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
            ${c.history.slice().reverse().map((e) => `<li><h4>${esc(e.title)}</h4><small>${fmtDateTime(e.at)} · ${esc(e.actor)}</small><p>${esc(e.body)}</p></li>`).join('')}
          </ul>
        </div>
      </div>

      <div>
        ${isOwner ? `<div class="callout readonly"><div><h3>${ICONS.shield} Read-Only Owner Access</h3><p>Owners monitor histories and schedules without operational write controls.</p></div></div>` : ''}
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
                <div class="field"><textarea class="input" name="message" placeholder="Write a complaint-specific message..." required></textarea></div>
                <button class="btn primary" type="submit" style="width:100%">Send Message</button>
              </form>`
            : ''
        }
      </div>
    </div>
  `;
}

function viewCaretakerSchedule() {
  const visits = activeRecords().filter((c) => c.schedule && !['Resolved', 'Closed'].includes(c.status)).sort((a, b) => new Date(a.schedule.start) - new Date(b.schedule.start));
  return `
    <div class="page-head">
      <div><div class="eyebrow">Repair Calendar</div><h1>Proposed & Confirmed Repair Windows</h1></div>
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

function viewUpdates() {
  const events = visibleNotifications();
  return `
    <div class="page-head">
      <div><div class="eyebrow">In-App Notifications</div><h1>Updates</h1></div>
      <button class="btn" data-action="mark-all-read">Mark All as Read</button>
    </div>
    <div class="panel">
      ${
        events.length
          ? events
              .map((e) => {
                const isRead = state.read[session.role].includes(e.id);
                return `<a class="list-row" href="#/${session.role}/complaint/${e.complaint.id}" data-mark-read="${e.id}">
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

// --- Shell & Render ---

function renderShell(route, mainHtml) {
  const { role, page } = route;
  const unread = unreadCount();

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
          ['rooms', 'Rooms & Tenants', ICONS.users],
          ['updates', 'Updates', ICONS.bell, unread],
          ['archive', 'Archive', ICONS.archive],
        ]
      : [
          ['overview', 'Property Overview', ICONS.chart],
          ['complaints', 'Complaint Records', ICONS.inbox],
          ['config', 'Property Configuration', ICONS.settings],
        ];

  const roleLabel =
    role === 'tenant'
      ? `Room ${session.room || ''} · Tenant`
      : role === 'caretaker'
      ? 'Caretaker · Operational Admin'
      : 'Owner · Property Admin';

  const initials = (session.name || 'U')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return `
    <div class="app-layout">
      <aside class="sidebar">
        <a class="brand" href="${roleHome(role)}">
          <span class="brand-badge">${ICONS.building}</span>
          DormCare
        </a>
        <div class="property-card">
          <small>Boarding House</small>
          <strong>${esc(state.property.name)}</strong>
          <span>${esc(state.property.address)}</span>
        </div>

        <div class="nav-label">Workspace</div>
        <nav class="nav">
          ${navItems
            .map(
              ([key, label, icon, count]) =>
                `<a href="#/${role}/${key}" class="${page === key ? 'active' : ''}">${icon}<span>${label}</span>${count ? `<span class="nav-count">${count}</span>` : ''}</a>`
            )
            .join('')}
        </nav>

        <div class="sidebar-footer">
          <div class="profile-row">
            <span class="avatar">${esc(initials)}</span>
            <div>
              <strong>${esc(session.name)}</strong>
              <small>${esc(roleLabel)}</small>
            </div>
          </div>
          <button class="btn sm" data-action="sign-out" style="width:100%;margin-top:10px">${ICONS.logout} Sign Out</button>
        </div>
      </aside>

      <div class="shell">
        <header class="topbar">
          <div class="breadcrumb">
            <span>${esc(state.property.name)}</span>
            <span>/</span>
            <strong>${esc(roleLabel)}</strong>
          </div>
          <div class="top-controls">
            <span style="font-size:0.82rem;color:var(--muted)">Signed in as <strong>${esc(session.email)}</strong></span>
            <button class="btn sm" data-action="sign-out">${ICONS.logout} Sign Out</button>
          </div>
        </header>
        <main id="main" class="content">${mainHtml}</main>
      </div>
    </div>

    <nav class="mobile-nav" aria-label="Mobile navigation">
      ${navItems
        .slice(0, 4)
        .map(([key, label, icon]) => `<a href="#/${role}/${key}" class="${page === key ? 'active' : ''}">${icon}<span>${label.split(' ')[0]}</span></a>`)
        .join('')}
    </nav>
  `;
}

function render() {
  if (!state) return;
  const route = parseRoute();

  if (route.mode === 'setup') {
    appEl.innerHTML = `${viewInitialSetup()}${renderDevFloat()}`;
    return;
  }

  if (route.mode === 'auth') {
    const body = route.page === 'activate-caretaker' ? viewActivateCaretaker(route.query) : viewAuthPortal(route.page, route.query);
    appEl.innerHTML = `${body}${renderDevFloat()}`;
    return;
  }

  let mainHtml = '';
  const record = route.id && state.complaints.find((c) => c.id === route.id && canViewComplaint(state, c, session));

  if (route.page === 'new' && route.role !== 'owner') {
    mainHtml = viewNewComplaint(route.role);
  } else if (route.page === 'receipt') {
    mainHtml = record ? viewReceipt(record, route.role) : `<div class="callout amber"><h3>Receipt not found</h3><a class="btn" href="${roleHome(route.role)}">Return</a></div>`;
  } else if (route.page === 'complaint') {
    mainHtml = record ? viewComplaintDetail(record, route.role, route.query) : `<div class="callout amber"><h3>Record unavailable</h3><a class="btn" href="${roleHome(route.role)}">Return</a></div>`;
  } else if (route.role === 'owner') {
    if (route.page === 'config') mainHtml = viewOwnerConfig();
    else if (route.page === 'complaints') mainHtml = viewComplaintList('owner', route.query);
    else mainHtml = viewOwnerOverview();
  } else if (route.role === 'caretaker') {
    if (route.page === 'inbox') mainHtml = viewComplaintList('caretaker', route.query, false);
    else if (route.page === 'archive') mainHtml = viewComplaintList('caretaker', route.query, true);
    else if (route.page === 'schedule') mainHtml = viewCaretakerSchedule();
    else if (route.page === 'rooms' || route.page === 'residents') mainHtml = viewCaretakerRooms();
    else if (route.page === 'updates') mainHtml = viewUpdates();
    else mainHtml = viewCaretakerDashboard();
  } else {
    if (route.page === 'complaints') mainHtml = viewComplaintList('tenant', route.query);
    else if (route.page === 'updates') mainHtml = viewUpdates();
    else mainHtml = viewTenantHome();
  }

  appEl.innerHTML = `${renderShell(route, mainHtml)}${renderDevFloat()}`;
}

// --- Modals (Printable QR Slip, Final Owner Confirmation, Rename Dialogs) ---

function openQrModal(room) {
  const joinUrl = `${location.origin}${location.pathname}#/join?code=${encodeURIComponent(room.inviteCode)}`;
  modalEl.innerHTML = `
    <div class="dialog-head no-print">
      <h3>Printable Room QR Slip · Room ${esc(room.code)}</h3>
      <button class="btn sm" type="button" data-close-modal>Close</button>
    </div>
    <div class="dialog-body">
      <div class="qr-slip">
        <div class="eyebrow">${esc(state.property.name)} · DormCare Maintenance Portal</div>
        <h2 style="font-size:1.45rem;margin-top:4px">Room ${esc(room.code)} Join Slip</h2>
        <div class="qr-frame">${buildQrSvg(joinUrl)}</div>
        <p style="font-size:0.86rem;color:var(--ink-soft)">Scan this QR code with your phone camera, or open DormCare and select <strong>Join with Room Code</strong>:</p>
        <div style="margin:12px 0">
          <span class="code-pill" style="font-size:1.1rem;padding:6px 14px">${esc(room.inviteCode)}</span>
        </div>
        <p style="font-size:0.74rem;color:var(--muted);word-break:break-all">${esc(joinUrl)}</p>
      </div>
      <div class="btn-row no-print" style="margin-top:16px;justify-content:center">
        <button class="btn primary" type="button" id="print-qr-btn">Print QR Slip</button>
        <button class="btn" type="button" data-copy="${esc(room.inviteCode)}">Copy Code</button>
        <button class="btn" type="button" id="test-qr-link-btn">Open Room Link</button>
      </div>
    </div>
  `;
  modalEl.querySelectorAll('[data-close-modal]').forEach((b) => (b.onclick = () => modalEl.close()));
  modalEl.querySelector('#print-qr-btn').onclick = () => window.print();
  modalEl.querySelector('#test-qr-link-btn').onclick = () => {
    modalEl.close();
    session = null;
    saveSession(null);
    go(`#/join?code=${encodeURIComponent(room.inviteCode)}`);
    render();
  };
  modalEl.showModal();
}

function openRenameModal(title, label, currentValue, onSave) {
  modalEl.innerHTML = `
    <div class="dialog-head">
      <h3>${esc(title)}</h3>
      <button class="btn sm" type="button" data-close-modal>Close</button>
    </div>
    <form class="dialog-body" id="rename-form">
      <div class="field">
        <label>${esc(label)} *</label>
        <input class="input" name="val" value="${esc(currentValue)}" required>
      </div>
      <div class="btn-row">
        <button class="btn primary" type="submit">Save Name</button>
        <button class="btn" type="button" data-close-modal>Cancel</button>
      </div>
    </form>
  `;
  modalEl.querySelectorAll('[data-close-modal]').forEach((b) => (b.onclick = () => modalEl.close()));
  modalEl.querySelector('#rename-form').onsubmit = async (e) => {
    e.preventDefault();
    const val = new FormData(e.target).get('val');
    const ok = await onSave(val);
    if (ok) {
      modalEl.close();
      render();
    }
  };
  modalEl.showModal();
}

function openOwnerConfirmModal(data) {
  modalEl.innerHTML = `
    <div class="dialog-head">
      <h3>Final Confirmation · Official Owner / Admin Account</h3>
      <button class="btn sm" type="button" data-close-modal>Close</button>
    </div>
    <div class="dialog-body">
      <div class="callout clay">
        <p><strong>Warning:</strong> Confirming will <strong>permanently disable</strong> the default setup login and set the account below as the official Owner / Property Admin for <strong>${esc(data.propertyName)}</strong>.</p>
      </div>
      <p style="font-size:0.9rem;margin-bottom:6px"><strong>Owner Name:</strong> ${esc(data.ownerName)}</p>
      <p style="font-size:0.9rem;margin-bottom:6px"><strong>Login Email:</strong> ${esc(data.ownerEmail)}</p>
      <p style="font-size:0.9rem;margin-bottom:16px"><strong>Configured Rooms:</strong> ${state.rooms.length} room(s) · <strong>Shared Areas:</strong> ${state.property.sharedAreas.length}</p>
      <div class="btn-row">
        <button class="btn primary" type="button" id="confirm-owner-setup">Yes, Create Official Owner Account</button>
        <button class="btn" type="button" data-close-modal>Go Back & Edit</button>
      </div>
    </div>
  `;
  modalEl.querySelectorAll('[data-close-modal]').forEach((b) => (b.onclick = () => modalEl.close()));
  modalEl.querySelector('#confirm-owner-setup').onclick = async () => {
    const res = await mutate((s) => completeInitialOwnerSetup(s, data), 'Setup complete! Signed in as Official Owner.');
    if (res.ok) {
      modalEl.close();
      session = res.result;
      saveSession(session);
      go('#/owner/overview');
      render();
    }
  };
  modalEl.showModal();
}

// --- Global Event Listeners ---

document.addEventListener('click', async (e) => {
  if (e.target.closest('[data-toggle-dev]')) {
    devOpen = !devOpen;
    render();
    return;
  }

  const goBtn = e.target.closest('[data-go]');
  if (goBtn) {
    go(goBtn.dataset.go);
    return;
  }

  const devRoleBtn = e.target.closest('[data-dev-role]');
  if (devRoleBtn) {
    const role = devRoleBtn.dataset.devRole;
    if (!state.property.configured) {
      toast('Dorm not configured yet. Sign in with admin / admin to set it up.');
      go('#/login');
      return;
    }
    if (role === 'owner') {
      session = { role: 'owner', userId: 'owner', name: state.owner.name, email: state.owner.email };
    } else if (role === 'caretaker') {
      if (!state.caretaker.activated) {
        toast('Caretaker not activated yet.');
        go('#/activate-caretaker');
        return;
      }
      session = { role: 'caretaker', userId: 'caretaker', name: state.caretaker.name, email: state.caretaker.email };
    } else {
      const occ = getOccupiedRooms(state)[0];
      if (!occ) {
        toast('No occupied room yet. Join with a Room Invite Code first.');
        go('#/join');
        return;
      }
      session = { role: 'tenant', userId: occ.tenant.id, name: occ.tenant.name, email: occ.tenant.email, roomId: occ.id, room: occ.code };
    }
    saveSession(session);
    toast(`Switched test session → ${session.name} (${role})`);
    go(roleHome(role));
    render();
    return;
  }

  const devPresetBtn = e.target.closest('[data-dev-preset]');
  if (devPresetBtn) {
    const preset = devPresetBtn.dataset.devPreset;
    state = createPresetState(preset);
    await saveState(state);
    session = null;
    saveSession(null);
    toast(`Reset test state: ${preset}`);
    go('#/login');
    render();
    return;
  }

  if (e.target.closest('[data-dev-action="logout"]')) {
    session = null;
    saveSession(null);
    go('#/login');
    render();
    return;
  }

  const copyBtn = e.target.closest('[data-copy]');
  if (copyBtn) {
    try {
      await navigator.clipboard.writeText(copyBtn.dataset.copy);
    } catch {
      // Ignore
    }
    toast(`Copied code: ${copyBtn.dataset.copy}`);
    return;
  }

  const readLink = e.target.closest('[data-mark-read]');
  if (readLink && session && ['tenant', 'caretaker'].includes(session.role)) {
    const id = readLink.dataset.markRead;
    await mutate((s) => {
      if (!s.read[session.role].includes(id)) s.read[session.role].push(id);
    });
  }

  const actBtn = e.target.closest('[data-action]');
  if (!actBtn) return;
  const action = actBtn.dataset.action;
  const id = actBtn.dataset.id;

  if (action === 'sign-out') {
    session = null;
    saveSession(null);
    toast('Signed out.');
    go('#/login');
    render();
  } else if (action === 'clear-photo') {
    document.getElementById('photo-data').value = '';
    const img = document.getElementById('photo-preview');
    img.src = '';
    img.style.display = 'none';
    const fileInput = document.getElementById('photo-file');
    if (fileInput) fileInput.value = '';
    const clearBtn = document.getElementById('clear-photo-btn');
    if (clearBtn) clearBtn.style.display = 'none';
  } else if (action === 'rename-room') {
    const room = state.rooms.find((r) => r.id === id);
    if (room) {
      openRenameModal(`Rename Room ${room.code}`, 'New room code', room.code, async (val) => {
        const r = await mutate((s) => ownerRenameRoom(s, id, val), 'Room renamed.');
        return r.ok;
      });
    }
  } else if (action === 'remove-room') {
    const res = await mutate((s) => ownerRemoveRoom(s, id), 'Room removed.');
    if (res.ok) render();
  } else if (action === 'rename-area') {
    const idx = Number(actBtn.dataset.idx);
    openRenameModal('Rename Shared Area', 'Shared area name', state.property.sharedAreas[idx], async (val) => {
      const r = await mutate((s) => ownerRenameSharedArea(s, idx, val), 'Shared area renamed.');
      return r.ok;
    });
  } else if (action === 'remove-area') {
    const idx = Number(actBtn.dataset.idx);
    const res = await mutate((s) => ownerRemoveSharedArea(s, idx), 'Shared area removed.');
    if (res.ok) render();
  } else if (action === 'show-qr') {
    const room = state.rooms.find((r) => r.id === id);
    if (room) openQrModal(room);
  } else if (action === 'regen-code') {
    const res = await mutate((s) => caretakerRegenerateRoomCode(s, id), 'New room invite code generated.');
    if (res.ok) render();
  } else if (action === 'clear-room') {
    const res = await mutate((s) => caretakerClearRoomTenant(s, id), 'Room marked unoccupied and invite code refreshed.');
    if (res.ok) render();
  } else if (action === 'ack-availability') {
    const res = await mutate((s) => performComplaintAction(s, id, 'ack_availability', {}, session), 'Availability acknowledged!');
    if (res.ok) render();
  } else if (action === 'confirm-fix') {
    const res = await mutate((s) => performComplaintAction(s, id, 'confirm', {}, session), 'Complaint closed after verification.');
    if (res.ok) render();
  } else if (action === 'start-repair') {
    const res = await mutate((s) => performComplaintAction(s, id, 'start', {}, session), 'Status updated to In Progress.');
    if (res.ok) render();
  } else if (action === 'archive-ticket') {
    const res = await mutate((s) => performComplaintAction(s, id, 'archive', {}, session), 'Complaint archived.');
    if (res.ok) go('#/caretaker/archive');
  } else if (action === 'restore-ticket') {
    const res = await mutate((s) => performComplaintAction(s, id, 'restore', {}, session), 'Complaint restored.');
    if (res.ok) go('#/caretaker/inbox');
  } else if (action === 'mark-all-read' && session && ['tenant', 'caretaker'].includes(session.role)) {
    await mutate((s) => {
      s.read[session.role] = visibleNotifications().map((v) => v.id);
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
      const clearBtn = document.getElementById('clear-photo-btn');
      if (clearBtn) clearBtn.style.display = 'inline-flex';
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

  if (kind === 'login') {
    try {
      session = authenticateUser(state, data);
      saveSession(session);
      toast(session.role === 'setup_admin' ? 'Signed in as setup admin.' : `Welcome back, ${session.name}!`);
      go(roleHome(session.role));
      render();
    } catch (err) {
      toast(err.message);
    }
  } else if (kind === 'check-room-code') {
    const room = findRoomByCode(state, data.code);
    if (!room) {
      toast('Room code not found. Check your QR slip or contact your caretaker.');
      return;
    }
    go(`#/join?code=${encodeURIComponent(room.inviteCode)}`);
    render();
  } else if (kind === 'add-room') {
    const res = await mutate((s) => ownerAddRoom(s, data.code), `Room ${data.code} added with invite code.`);
    if (res.ok) render();
  } else if (kind === 'add-area') {
    const res = await mutate((s) => ownerAddSharedArea(s, data.name), 'Shared area added.');
    if (res.ok) render();
  } else if (kind === 'initial-owner-setup') {
    if (!data.propertyName?.trim() || !data.ownerName?.trim() || !data.ownerEmail?.trim()) {
      toast('Complete all required fields.');
      return;
    }
    if (data.ownerPassword !== data.confirmPassword) {
      toast('Passwords do not match. Please retype the same password.');
      return;
    }
    if (!state.rooms.length) {
      toast('Add at least one room before completing setup.');
      return;
    }
    openOwnerConfirmModal(data);
  } else if (kind === 'owner-update-info') {
    const res = await mutate((s) => ownerUpdatePropertyInfo(s, data), 'Boarding house info updated.');
    if (res.ok) render();
  } else if (kind === 'owner-designate-caretaker') {
    const res = await mutate((s) => ownerDesignateCaretaker(s, data), 'Caretaker designated & activation code generated.');
    if (res.ok) render();
  } else if (kind === 'activate-caretaker') {
    const res = await mutate((s) => activateCaretakerAccount(s, data), 'Caretaker account activated!');
    if (res.ok) {
      session = res.result;
      saveSession(session);
      go('#/caretaker/dashboard');
      render();
    }
  } else if (kind === 'tenant-join') {
    const res = await mutate((s) => tenantJoinRoom(s, data), 'Account created & connected to your room!');
    if (res.ok) {
      session = res.result;
      saveSession(session);
      go('#/tenant/home');
      render();
    }
  } else if (kind === 'new-complaint') {
    const res = await mutate((s) => createComplaint(s, data, session), 'Complaint submitted.');
    if (res.ok) {
      go(`#/${session.role}/receipt/${res.result.id}`);
      render();
    }
  } else if (kind === 'ticket-action') {
    const action = form.dataset.kind;
    const id = form.dataset.id;
    const msgMap = {
      acknowledge: 'Complaint acknowledged.',
      propose_schedule: 'Repair schedule proposed — awaiting tenant availability.',
      next_update: 'Next-update commitment saved.',
      complete: 'Marked Resolved — awaiting tenant verification.',
      request_reschedule: 'Reschedule request sent.',
      reopen: 'Complaint reopened.',
      message: 'Message sent.',
    };
    const res = await mutate((s) => performComplaintAction(s, id, action, data, session), msgMap[action] || 'Saved.');
    if (res.ok) {
      go(`#/${session.role}/complaint/${id}`);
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
  session = loadSession();
  if (!state.property.configured && session && session.role !== 'setup_admin') {
    session = null;
    saveSession(null);
  }
  render();
})();
