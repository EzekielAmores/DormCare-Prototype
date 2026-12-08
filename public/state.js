export const STORAGE_KEY = 'dormcare-official-v4';
export const SESSION_KEY = 'dormcare-session-v4';

export const STAGES = [
  'Submitted',
  'Acknowledged',
  'Schedule Proposed',
  'Scheduled',
  'In Progress',
  'Resolved',
  'Closed',
];

export const CATEGORIES = [
  'Plumbing',
  'Electrical',
  'Door / lock',
  'Sanitation',
  'Furniture',
  'Property internet',
  'Other',
];

export const DURATION_OPTIONS = [
  { minutes: 30, label: '30 minutes' },
  { minutes: 60, label: '1 hour' },
  { minutes: 90, label: '1.5 hours' },
  { minutes: 120, label: '2 hours' },
  { minutes: 180, label: '3 hours' },
  { minutes: 240, label: 'Half day (4 hours)' },
];

export const SAMPLE_FAUCET_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 260">
    <rect width="420" height="260" fill="#F4EDE5"/>
    <rect x="0" y="185" width="420" height="75" fill="#E6DACB"/>
    <path d="M90 185 Q90 95 165 95 L235 95 Q275 95 275 130 L275 145" fill="none" stroke="#6E665F" stroke-width="24" stroke-linecap="round"/>
    <rect x="65" y="168" width="52" height="18" rx="6" fill="#524B45"/>
    <rect x="135" y="64" width="60" height="14" rx="7" fill="#524B45"/>
    <circle cx="275" cy="176" r="10" fill="#3B82A6"/>
    <path d="M275 156 L283 172 Q275 186 267 172 Z" fill="#3B82A6"/>
    <ellipse cx="275" cy="214" rx="58" ry="12" fill="#9EC7DC" opacity="0.65"/>
    <text x="20" y="34" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#7B3F26">Sample Evidence Photo · Room 204 Bathroom Faucet</text>
  </svg>`
)}`;

function uid() {
  return crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2, 10);
}

export function makeCode(prefix = 'DC') {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}-${out}`;
}

export function makeRoomInviteCode(roomCode) {
  const clean = String(roomCode || 'RM').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'RM';
  return makeCode(`DC-${clean}`);
}

function isoOffset(daysOffset, hour, minute = 0) {
  const d = new Date('2026-12-08T09:00:00+08:00');
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function makeEvent(title, body, actor, at, audience) {
  return { id: uid(), title, body, actor, at, audience };
}

function baseComplaints() {
  const specs = [
    ['002', 'Plumbing', 'Room 101', 'Lea Mendoza', 'Closed', 'Loose sink fitting'],
    ['003', 'Electrical', 'Room 108', 'Mina Santos', 'Closed', 'Study lamp socket'],
    ['004', 'Door / lock', 'Room 302', 'Sam Cruz', 'Closed', 'Door latch adjustment'],
    ['005', 'Plumbing', 'Room 102', 'Ali Dizon', 'Resolved', 'Shower valve drips after turning off'],
    ['006', 'Electrical', 'Shared hallway', 'Sam Cruz', 'Scheduled', 'Second-floor hallway light flickers'],
    ['007', 'Door / lock', 'Room 108', 'Mina Santos', 'Acknowledged', 'Door lock sticks when raining'],
    ['008', 'Plumbing', 'Shared kitchen', 'Lea Mendoza', 'In Progress', 'Shared kitchen sink drains slowly'],
  ];

  return specs.map(([num, category, location, tenant, status, title]) => {
    const created = isoOffset(-4, 9, 0);
    const history = [makeEvent('Submitted', 'Complaint saved in DormCare.', tenant, created, 'caretaker')];
    if (status !== 'Submitted') {
      history.push(makeEvent('Acknowledged', 'Received and reviewed by caretaker.', 'Jo Santos · Caretaker', isoOffset(-4, 9, 25), 'tenant'));
    }
    let schedule = null;
    let nextUpdate = null;
    if (status === 'Acknowledged' && num === '007') {
      nextUpdate = isoOffset(-1, 16, 0);
      history.push(makeEvent('Next update committed', 'Checking locksmith availability for door cylinder alignment.', 'Jo Santos · Caretaker', isoOffset(-3, 14, 0), 'tenant'));
    }
    if (status === 'Scheduled' || status === 'In Progress') {
      schedule = {
        start: isoOffset(1, 10, 0),
        end: isoOffset(1, 11, 30),
        durationMinutes: 90,
        note: 'Technician will inspect the fixture. Please keep the area clear.',
        availabilityStatus: 'confirmed',
        tenantResponseNote: 'Confirmed available.',
        respondedAt: isoOffset(-3, 11, 0),
      };
      history.push(makeEvent('Schedule proposed', 'Estimated 1.5 hours repair window sent for tenant confirmation.', 'Jo Santos · Caretaker', isoOffset(-3, 10, 15), 'tenant'));
      history.push(makeEvent('Availability acknowledged', 'Tenant confirmed availability for the proposed window.', tenant, isoOffset(-3, 11, 0), 'caretaker'));
    }
    if (status === 'In Progress') {
      history.push(makeEvent('In Progress', 'Repair work is currently underway.', 'Jo Santos · Caretaker', isoOffset(0, 8, 30), 'tenant'));
    }
    if (status === 'Resolved' || status === 'Closed') {
      history.push(makeEvent('Resolved', 'Completed repair and tested the fixture. Please verify.', 'Jo Santos · Caretaker', isoOffset(-2, 15, 0), 'tenant'));
    }
    if (status === 'Closed') {
      history.push(makeEvent('Closed', 'Tenant confirmed that the issue is fixed.', tenant, isoOffset(-2, 16, 15), 'caretaker'));
    }
    return {
      id: `DC-2026-${num}`,
      title,
      category,
      location,
      tenant,
      priority: num === '006' ? 'High' : 'Normal',
      status,
      description: `Sample maintenance record for ${title.toLowerCase()} in ${location}.`,
      photo: null,
      channel: num === '007' ? 'In person' : 'DormCare',
      created,
      history,
      schedule,
      nextUpdate,
      archived: false,
    };
  });
}

function baseRooms(occupyRoom204 = true) {
  return [
    {
      id: 'room-101',
      code: '101',
      inviteCode: 'DC-101-A4K2',
      tenant: { id: 'lea', name: 'Lea Mendoza', email: 'lea@dorm.ph', password: 'password', joinedAt: isoOffset(-20, 10) },
    },
    {
      id: 'room-102',
      code: '102',
      inviteCode: 'DC-102-B7M9',
      tenant: { id: 'ali', name: 'Ali Dizon', email: 'ali@dorm.ph', password: 'password', joinedAt: isoOffset(-18, 11) },
    },
    {
      id: 'room-108',
      code: '108',
      inviteCode: 'DC-108-C3P5',
      tenant: { id: 'mina', name: 'Mina Santos', email: 'mina@dorm.ph', password: 'password', joinedAt: isoOffset(-15, 14) },
    },
    {
      id: 'room-204',
      code: '204',
      inviteCode: 'DC-204-X8K2',
      tenant: occupyRoom204
        ? { id: 'alex', name: 'Alex Reyes', email: 'alex@dorm.ph', password: 'password', joinedAt: isoOffset(-5, 13) }
        : null,
    },
    {
      id: 'room-302',
      code: '302',
      inviteCode: 'DC-302-D9R4',
      tenant: { id: 'sam', name: 'Sam Cruz', email: 'sam@dorm.ph', password: 'password', joinedAt: isoOffset(-12, 9) },
    },
    {
      id: 'room-305',
      code: '305',
      inviteCode: 'DC-305-E6T8',
      tenant: null,
    },
  ];
}

export function createPresetState(preset = 'live') {
  const now = new Date('2026-12-08T09:00:00+08:00').toISOString();

  if (preset === 'fresh') {
    return {
      version: 4,
      clock: now,
      nextId: 1,
      property: {
        configured: false,
        name: '',
        address: '',
        sharedAreas: ['Shared kitchen', 'Shared hallway'],
      },
      rooms: [
        { id: uid(), code: '101', inviteCode: makeRoomInviteCode('101'), tenant: null },
        { id: uid(), code: '102', inviteCode: makeRoomInviteCode('102'), tenant: null },
        { id: uid(), code: '204', inviteCode: makeRoomInviteCode('204'), tenant: null },
      ],
      defaultAdmin: {
        username: 'admin',
        password: 'admin',
        active: true,
      },
      owner: {
        name: '',
        email: '',
        password: '',
      },
      caretaker: {
        name: '',
        email: '',
        password: '',
        inviteCode: '',
        activated: false,
      },
      complaints: [],
      read: { tenant: [], caretaker: [] },
    };
  }

  return {
    version: 4,
    clock: now,
    nextId: 9,
    property: {
      configured: true,
      name: 'Mabuhay House',
      address: 'Tibanga, Iligan City',
      sharedAreas: ['Shared kitchen', 'Shared hallway', 'Shared laundry area'],
    },
    rooms: baseRooms(preset === 'live'),
    defaultAdmin: {
      username: 'admin',
      password: 'admin',
      active: false,
    },
    owner: {
      name: 'Elena Villanueva',
      email: 'owner@dorm.ph',
      password: 'password',
    },
    caretaker: {
      name: 'Jo Santos',
      email: 'caretaker@dorm.ph',
      password: 'password',
      inviteCode: 'CT-MAB7',
      activated: true,
    },
    complaints: baseComplaints(),
    read: { tenant: [], caretaker: [] },
  };
}

export async function loadState() {
  try {
    const res = await fetch('/api/state', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data && data.version === 4) return data;
    }
  } catch {
    // Offline fallback
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 4) return parsed;
    }
  } catch {
    // Ignore
  }
  const initial = createPresetState('live');
  await saveState(initial);
  return initial;
}

export async function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore
  }
  try {
    await fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    });
  } catch {
    // Offline fallback
  }
}

export function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession(session) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}

// --- Authentication ---

export function authenticateUser(state, { email, password }) {
  const cleanId = (email || '').trim().toLowerCase();
  const cleanPass = password || '';
  if (!cleanId || !cleanPass) throw new Error('Enter your username/email and password.');

  // Default setup account (only active before Owner completes initial setup)
  if (!state.property.configured && state.defaultAdmin?.active) {
    if (cleanId === state.defaultAdmin.username.toLowerCase() && cleanPass === state.defaultAdmin.password) {
      return { role: 'setup_admin', userId: 'default-admin', name: 'Default Setup Admin', email: 'admin' };
    }
    throw new Error('This boarding house is not set up yet. Sign in with default admin / admin to configure it.');
  }

  if (state.owner.email.toLowerCase() === cleanId && state.owner.password === cleanPass) {
    return { role: 'owner', userId: 'owner', name: state.owner.name, email: state.owner.email };
  }

  if (
    state.caretaker.activated &&
    state.caretaker.email.toLowerCase() === cleanId &&
    state.caretaker.password === cleanPass
  ) {
    return { role: 'caretaker', userId: 'caretaker', name: state.caretaker.name, email: state.caretaker.email };
  }

  const room = state.rooms.find(
    (r) => r.tenant && r.tenant.email.toLowerCase() === cleanId && r.tenant.password === cleanPass
  );
  if (room) {
    return {
      role: 'tenant',
      userId: room.tenant.id,
      name: room.tenant.name,
      email: room.tenant.email,
      roomId: room.id,
      room: room.code,
    };
  }

  throw new Error('Invalid credentials. New tenants should use "Join with Room Code".');
}

export function getOccupiedRooms(state) {
  return state.rooms.filter((r) => Boolean(r.tenant));
}

export function getSessionRoom(state, session) {
  if (!session || session.role !== 'tenant') return null;
  return state.rooms.find((r) => r.tenant && r.tenant.id === session.userId) || null;
}

export function canViewComplaint(state, complaint, session) {
  if (!session) return false;
  if (session.role === 'setup_admin') return false;
  if (session.role !== 'tenant') return true;
  const room = getSessionRoom(state, session);
  return Boolean(room && complaint.tenant === room.tenant.name);
}

export function advanceClock(state, minutes = 10) {
  const next = new Date(new Date(state.clock).getTime() + minutes * 60000);
  state.clock = next.toISOString();
  return state.clock;
}

// --- Owner First-Time Setup & Ongoing Property Configuration ---

export function completeInitialOwnerSetup(state, { propertyName, address, ownerName, ownerEmail, ownerPassword, confirmPassword }) {
  if (!propertyName?.trim()) throw new Error('Enter the boarding house name.');
  if (!address?.trim()) throw new Error('Enter the boarding house address.');
  if (!state.rooms.length) throw new Error('Add at least one room to the room list before finishing setup.');
  if (!ownerName?.trim()) throw new Error('Enter the Owner full name.');
  if (!ownerEmail?.trim() || !ownerEmail.includes('@')) throw new Error('Enter a valid Owner login email.');
  if (!ownerPassword || ownerPassword.length < 4) throw new Error('Owner password must be at least 4 characters.');
  if (ownerPassword !== confirmPassword) throw new Error('Passwords do not match. Please retype the same password.');

  state.property.configured = true;
  state.property.name = propertyName.trim();
  state.property.address = address.trim();
  state.owner = {
    name: ownerName.trim(),
    email: ownerEmail.trim(),
    password: ownerPassword,
  };
  state.defaultAdmin.active = false;

  return { role: 'owner', userId: 'owner', name: state.owner.name, email: state.owner.email };
}

export function ownerUpdatePropertyInfo(state, { propertyName, address }) {
  if (!propertyName?.trim()) throw new Error('Enter the boarding house name.');
  if (!address?.trim()) throw new Error('Enter the boarding house address.');
  state.property.name = propertyName.trim();
  state.property.address = address.trim();
}

export function ownerAddRoom(state, code) {
  const clean = (code || '').trim().replace(/^Room\s+/i, '');
  if (!clean) throw new Error('Enter a room code (e.g. 204 or A-1).');
  if (state.rooms.some((r) => r.code.toLowerCase() === clean.toLowerCase())) {
    throw new Error(`Room ${clean} already exists.`);
  }
  const room = {
    id: uid(),
    code: clean,
    inviteCode: makeRoomInviteCode(clean),
    tenant: null,
  };
  state.rooms.push(room);
  return room;
}

export function ownerRenameRoom(state, roomId, newCode) {
  const clean = (newCode || '').trim().replace(/^Room\s+/i, '');
  if (!clean) throw new Error('Enter a valid room code.');
  const room = state.rooms.find((r) => r.id === roomId);
  if (!room) throw new Error('Room not found.');
  if (state.rooms.some((r) => r.id !== roomId && r.code.toLowerCase() === clean.toLowerCase())) {
    throw new Error(`Room ${clean} already exists.`);
  }
  room.code = clean;
}

export function ownerRemoveRoom(state, roomId) {
  const room = state.rooms.find((r) => r.id === roomId);
  if (!room) throw new Error('Room not found.');
  if (room.tenant) throw new Error(`Room ${room.code} is currently occupied by ${room.tenant.name}. Clear occupancy first.`);
  state.rooms = state.rooms.filter((r) => r.id !== roomId);
}

export function ownerAddSharedArea(state, name) {
  const clean = (name || '').trim();
  if (!clean) throw new Error('Enter a shared area name.');
  if (state.property.sharedAreas.some((a) => a.toLowerCase() === clean.toLowerCase())) {
    throw new Error('That shared area already exists.');
  }
  state.property.sharedAreas.push(clean);
}

export function ownerRenameSharedArea(state, index, newName) {
  const clean = (newName || '').trim();
  if (!clean) throw new Error('Enter a shared area name.');
  if (index < 0 || index >= state.property.sharedAreas.length) throw new Error('Shared area not found.');
  state.property.sharedAreas[index] = clean;
}

export function ownerRemoveSharedArea(state, index) {
  if (index < 0 || index >= state.property.sharedAreas.length) throw new Error('Shared area not found.');
  state.property.sharedAreas.splice(index, 1);
}

export function ownerDesignateCaretaker(state, { caretakerName, caretakerEmail }) {
  if (!caretakerName?.trim()) throw new Error('Enter the caretaker full name.');
  if (!caretakerEmail?.trim() || !caretakerEmail.includes('@')) throw new Error('Enter a valid caretaker email.');
  state.caretaker = {
    name: caretakerName.trim(),
    email: caretakerEmail.trim(),
    password: '',
    inviteCode: makeCode('CT'),
    activated: false,
  };
  return state.caretaker.inviteCode;
}

export function activateCaretakerAccount(state, { inviteCode, password, confirmPassword }) {
  if (!state.property.configured) throw new Error('The owner must set up the property first.');
  if (!inviteCode?.trim()) throw new Error('Enter the caretaker activation code.');
  if (inviteCode.trim().toUpperCase() !== state.caretaker.inviteCode.toUpperCase()) {
    throw new Error('Activation code does not match the owner invite.');
  }
  if (!password || password.length < 4) throw new Error('Choose a password of at least 4 characters.');
  if (confirmPassword !== undefined && password !== confirmPassword) {
    throw new Error('Passwords do not match.');
  }
  state.caretaker.password = password;
  state.caretaker.activated = true;
  return { role: 'caretaker', userId: 'caretaker', name: state.caretaker.name, email: state.caretaker.email };
}

// --- Caretaker Room & Occupancy Operations ---

export function caretakerRegenerateRoomCode(state, roomId) {
  const room = state.rooms.find((r) => r.id === roomId);
  if (!room) throw new Error('Room not found.');
  room.inviteCode = makeRoomInviteCode(room.code);
  return room.inviteCode;
}

export function caretakerClearRoomTenant(state, roomId) {
  const room = state.rooms.find((r) => r.id === roomId);
  if (!room || !room.tenant) throw new Error('Room is already unoccupied.');
  const hasActive = state.complaints.some(
    (c) => c.tenant === room.tenant.name && !c.archived && c.status !== 'Closed'
  );
  if (hasActive) {
    throw new Error(`${room.tenant.name} has active complaints. Close or archive them before marking Room ${room.code} unoccupied.`);
  }
  room.tenant = null;
  room.inviteCode = makeRoomInviteCode(room.code); // Fresh code for the next resident
}

// --- Tenant Self-Join via Room Code / Scanned QR ---

export function tenantJoinRoom(state, { inviteCode, name, email, password, confirmPassword }) {
  if (!state.property.configured) throw new Error('This boarding house is not configured yet.');
  if (!inviteCode?.trim()) throw new Error('Enter the Room Invite Code from your room QR slip.');
  if (!name?.trim()) throw new Error('Enter your full name.');
  if (!email?.trim() || !email.includes('@')) throw new Error('Enter a valid email address.');
  if (!password || password.length < 4) throw new Error('Choose a password of at least 4 characters.');
  if (password !== confirmPassword) throw new Error('Passwords do not match. Please retype your password.');

  const room = state.rooms.find((r) => r.inviteCode.toUpperCase() === inviteCode.trim().toUpperCase());
  if (!room) throw new Error('Room invite code not found. Double-check the QR slip or ask your caretaker.');
  if (room.tenant) {
    throw new Error(`Room ${room.code} is already occupied by ${room.tenant.name}. Sign in instead or contact your caretaker.`);
  }
  const emailTaken =
    state.owner.email.toLowerCase() === email.trim().toLowerCase() ||
    state.caretaker.email.toLowerCase() === email.trim().toLowerCase() ||
    state.rooms.some((r) => r.tenant && r.tenant.email.toLowerCase() === email.trim().toLowerCase());
  if (emailTaken) throw new Error('That email address is already registered in DormCare.');

  room.tenant = {
    id: uid(),
    name: name.trim(),
    email: email.trim(),
    password,
    joinedAt: advanceClock(state, 2),
  };

  return {
    role: 'tenant',
    userId: room.tenant.id,
    name: room.tenant.name,
    email: room.tenant.email,
    roomId: room.id,
    room: room.code,
  };
}

// --- Complaint Lifecycle (Caretaker-First Assessment -> Tenant Availability Ack) ---

export function createComplaint(state, data, session) {
  if (!session || session.role === 'owner' || session.role === 'setup_admin') {
    throw new Error('Only tenants and caretakers can create complaints.');
  }
  let tenantName;
  if (session.role === 'tenant') {
    const room = getSessionRoom(state, session);
    if (!room) throw new Error('Your account is not linked to an occupied room.');
    tenantName = room.tenant.name;
  } else {
    tenantName = data.tenant;
    if (!state.rooms.some((r) => r.tenant && r.tenant.name === tenantName)) {
      throw new Error('Select a connected tenant.');
    }
  }
  if (!data.title || data.title.trim().length < 5) throw new Error('Add a short issue summary (at least 5 characters).');
  if (!data.description || data.description.trim().length < 10) throw new Error('Describe the issue (at least 10 characters).');
  if (!data.location?.trim()) throw new Error('Select a room or shared area.');

  const usePrimaryId = !state.complaints.some((c) => c.id === 'DC-2026-001');
  const id = usePrimaryId ? 'DC-2026-001' : `DC-2026-${String(state.nextId++).padStart(3, '0')}`;
  const at = advanceClock(state, 5);
  const channel = session.role === 'tenant' ? 'DormCare' : data.channel || 'In person';

  const complaint = {
    id,
    title: data.title.trim(),
    category: data.category || 'Plumbing',
    location: data.location.trim(),
    tenant: tenantName,
    priority: 'Normal',
    status: 'Submitted',
    description: data.description.trim(),
    photo: data.photo || null,
    channel,
    created: at,
    history: [
      makeEvent(
        session.role === 'tenant' ? 'Submitted' : `Recorded from ${channel}`,
        session.role === 'tenant'
          ? 'Complaint saved. Awaiting caretaker acknowledgment and repair assessment.'
          : `Caretaker logged this ${channel.toLowerCase()} report on behalf of ${tenantName}.`,
        session.role === 'tenant' ? tenantName : `${state.caretaker.name || 'Caretaker'} · Caretaker`,
        at,
        session.role === 'tenant' ? 'caretaker' : 'tenant'
      ),
    ],
    schedule: null,
    nextUpdate: null,
    archived: false,
  };

  state.complaints.unshift(complaint);
  return complaint;
}

export function performComplaintAction(state, complaintId, action, data, session) {
  const c = state.complaints.find((item) => item.id === complaintId);
  if (!c) throw new Error('Complaint not found.');
  if (!canViewComplaint(state, c, session)) throw new Error('You are not authorized to access this complaint.');
  if (session.role === 'owner') throw new Error('Owners have read-only access to complaints.');

  const actor = session.role === 'tenant' ? session.name : `${state.caretaker.name || 'Jo Santos'} · Caretaker`;
  const audience = session.role === 'tenant' ? 'caretaker' : 'tenant';
  const at = advanceClock(state, 15);
  const msg = (data.message || '').trim();

  if (action === 'message') {
    if (!msg) throw new Error('Write a message first.');
    c.history.push(makeEvent(session.role === 'tenant' ? 'Tenant message' : 'Caretaker message', msg, actor, at, audience));
    return;
  }

  if (session.role === 'tenant') {
    if (action === 'ack_availability') {
      if (c.status !== 'Schedule Proposed' || !c.schedule) throw new Error('No proposed repair schedule to acknowledge.');
      c.status = 'Scheduled';
      c.schedule.availabilityStatus = 'confirmed';
      c.schedule.tenantResponseNote = msg || 'I am available during the proposed repair window.';
      c.schedule.respondedAt = at;
      c.history.push(makeEvent('Availability acknowledged', c.schedule.tenantResponseNote, actor, at, 'caretaker'));
      return;
    }
    if (action === 'request_reschedule') {
      if (!['Schedule Proposed', 'Scheduled'].includes(c.status) || !c.schedule) throw new Error('No repair schedule is active.');
      if (!msg) throw new Error('Explain your schedule conflict or suggest a better time.');
      c.status = 'Acknowledged';
      c.schedule.availabilityStatus = 'reschedule_requested';
      c.schedule.tenantResponseNote = msg;
      c.schedule.respondedAt = at;
      c.history.push(makeEvent('Reschedule requested', `Tenant unavailable for proposed window: ${msg}`, actor, at, 'caretaker'));
      return;
    }
    if (action === 'confirm' && c.status === 'Resolved') {
      c.status = 'Closed';
      c.history.push(makeEvent('Closed', 'Tenant verified and confirmed that the issue is fixed.', actor, at, 'caretaker'));
      return;
    }
    if (action === 'reopen' && ['Resolved', 'Closed'].includes(c.status)) {
      if (!msg) throw new Error('Describe what issue persists.');
      c.status = 'Acknowledged';
      c.schedule = null;
      c.nextUpdate = null;
      c.history.push(makeEvent('Reopened', msg, actor, at, 'caretaker'));
      return;
    }
    throw new Error('That action is not available at this stage.');
  }

  if (action === 'acknowledge' && c.status === 'Submitted') {
    c.status = 'Acknowledged';
    c.category = data.category || c.category;
    c.priority = data.priority || 'Normal';
    c.history.push(
      makeEvent('Acknowledged', msg || 'Received. I will assess the repair timing and duration and send a proposed schedule.', actor, at, 'tenant')
    );
    return;
  }

  if (action === 'propose_schedule' && ['Acknowledged', 'Schedule Proposed', 'Scheduled', 'On hold'].includes(c.status)) {
    const start = new Date(data.start);
    const durationMinutes = Number(data.durationMinutes || 120);
    if (!Number.isFinite(start.getTime())) throw new Error('Choose a valid repair start date and time.');
    if (!Number.isFinite(durationMinutes) || durationMinutes < 15) throw new Error('Choose a valid estimated repair duration.');
    const end = new Date(start.getTime() + durationMinutes * 60000);
    const durLabel = durationMinutes >= 60 ? `${durationMinutes / 60} hour${durationMinutes === 60 ? '' : 's'}` : `${durationMinutes} minutes`;
    c.status = 'Schedule Proposed';
    c.nextUpdate = null;
    c.schedule = {
      start: start.toISOString(),
      end: end.toISOString(),
      durationMinutes,
      note: msg || 'Please confirm if you are available for this repair window.',
      availabilityStatus: 'pending',
      tenantResponseNote: '',
      respondedAt: null,
    };
    const fmt = (v) =>
      new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' }).format(v);
    c.history.push(
      makeEvent('Schedule proposed — awaiting tenant availability', `Proposed window: ${fmt(start)} – ${fmt(end)} (Est. ${durLabel}). ${c.schedule.note}`, actor, at, 'tenant')
    );
    return;
  }

  if (action === 'next_update' && !['Resolved', 'Closed'].includes(c.status)) {
    const nextAt = new Date(data.nextUpdate);
    if (!Number.isFinite(nextAt.getTime()) || !msg) throw new Error('Provide a future update time and explain what is pending.');
    c.nextUpdate = nextAt.toISOString();
    c.schedule = null;
    c.status = data.hold === 'yes' ? 'On hold' : 'Acknowledged';
    const fmt = (v) =>
      new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' }).format(v);
    c.history.push(makeEvent('Next update committed', `${msg} (Update by ${fmt(nextAt)}).`, actor, at, 'tenant'));
    return;
  }

  if (action === 'start' && ['Acknowledged', 'Schedule Proposed', 'Scheduled', 'On hold'].includes(c.status)) {
    c.status = 'In Progress';
    c.history.push(makeEvent('In Progress', 'Caretaker recorded that repair work is underway.', actor, at, 'tenant'));
    return;
  }

  if (action === 'complete' && ['Acknowledged', 'Schedule Proposed', 'Scheduled', 'In Progress', 'On hold'].includes(c.status)) {
    if (!msg) throw new Error('Describe the completed repair work.');
    c.status = 'Resolved';
    c.nextUpdate = null;
    c.history.push(makeEvent('Resolved', msg, actor, at, 'tenant'));
    return;
  }

  if (action === 'archive') {
    c.archived = true;
    c.history.push(makeEvent('Archived', 'Moved to archive. History retained.', actor, at, 'tenant'));
    return;
  }

  if (action === 'restore') {
    c.archived = false;
    c.history.push(makeEvent('Restored', 'Returned to active complaint inbox.', actor, at, 'tenant'));
    return;
  }

  throw new Error('That action is not available at this stage.');
}
