export const STORAGE_KEY = 'dormcare-official-v1';
export const SESSION_KEY = 'dormcare-session-v1';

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

function baseResidents(includeAlex = true) {
  const list = [
    { id: 'lea', name: 'Lea Mendoza', email: 'lea@dorm.ph', password: 'password', room: '101', status: 'connected', inviteCode: 'DC-101A', joinedAt: isoOffset(-20, 10) },
    { id: 'ali', name: 'Ali Dizon', email: 'ali@dorm.ph', password: 'password', room: '102', status: 'connected', inviteCode: 'DC-102B', joinedAt: isoOffset(-18, 11) },
    { id: 'mina', name: 'Mina Santos', email: 'mina@dorm.ph', password: 'password', room: '108', status: 'connected', inviteCode: 'DC-108C', joinedAt: isoOffset(-15, 14) },
    { id: 'sam', name: 'Sam Cruz', email: 'sam@dorm.ph', password: 'password', room: '302', status: 'connected', inviteCode: 'DC-302D', joinedAt: isoOffset(-12, 9) },
  ];
  if (includeAlex) {
    list.unshift({
      id: 'alex',
      name: 'Alex Reyes',
      email: 'alex@dorm.ph',
      password: 'password',
      room: '204',
      status: 'connected',
      inviteCode: 'DC-204X',
      joinedAt: isoOffset(-5, 13),
    });
  }
  return list;
}

export function createPresetState(preset = 'live') {
  const now = new Date('2026-12-08T09:00:00+08:00').toISOString();

  if (preset === 'fresh') {
    return {
      version: 3,
      clock: now,
      nextId: 1,
      property: {
        configured: false,
        name: '',
        address: 'Tibanga, Iligan City',
        rooms: ['101', '102', '108', '204', '302'],
        sharedAreas: ['Shared kitchen', 'Shared hallway', 'Shared laundry area'],
      },
      owner: {
        name: 'Elena Villanueva',
        email: 'owner@dorm.ph',
        password: 'password',
      },
      caretaker: {
        name: '',
        email: '',
        password: '',
        inviteCode: '',
        activated: false,
      },
      residents: [],
      complaints: [],
      read: { tenant: [], caretaker: [] },
    };
  }

  return {
    version: 3,
    clock: now,
    nextId: 9,
    property: {
      configured: true,
      name: 'Mabuhay House',
      address: 'Tibanga, Iligan City',
      rooms: ['101', '102', '108', '204', '302'],
      sharedAreas: ['Shared kitchen', 'Shared hallway', 'Shared laundry area'],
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
    residents: baseResidents(preset === 'live'),
    complaints: baseComplaints(),
    read: { tenant: [], caretaker: [] },
  };
}

export async function loadState() {
  try {
    const res = await fetch('/api/state', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data && data.version === 3) return data;
    }
  } catch {
    // Offline fallback
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 3) return parsed;
    }
  } catch {
    // Ignore parse error
  }
  const initial = createPresetState('live');
  await saveState(initial);
  return initial;
}

export async function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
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

// --- Session Management (Official Auth Connection) ---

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

export function authenticateUser(state, { email, password }) {
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanPass = password || '';
  if (!cleanEmail || !cleanPass) throw new Error('Enter your email and password.');

  if (state.owner.email.toLowerCase() === cleanEmail && state.owner.password === cleanPass) {
    return { role: 'owner', userId: 'owner', name: state.owner.name, email: state.owner.email };
  }
  if (
    state.caretaker.activated &&
    state.caretaker.email.toLowerCase() === cleanEmail &&
    state.caretaker.password === cleanPass
  ) {
    return { role: 'caretaker', userId: 'caretaker', name: state.caretaker.name, email: state.caretaker.email };
  }
  const resident = state.residents.find(
    (r) => r.status === 'connected' && r.email.toLowerCase() === cleanEmail && r.password === cleanPass
  );
  if (resident) {
    return { role: 'tenant', userId: resident.id, name: resident.name, email: resident.email, room: resident.room };
  }
  throw new Error('Invalid email or password. If you are a new tenant, use "Join with Room Code".');
}

export function getSessionResident(state, session) {
  if (!session || session.role !== 'tenant') return null;
  return state.residents.find((r) => r.id === session.userId && r.status === 'connected') || null;
}

export function canViewComplaint(state, complaint, session) {
  if (!session) return false;
  if (session.role !== 'tenant') return true;
  const resident = getSessionResident(state, session);
  return Boolean(resident && complaint.tenant === resident.name);
}

export function advanceClock(state, minutes = 10) {
  const next = new Date(new Date(state.clock).getTime() + minutes * 60000);
  state.clock = next.toISOString();
  return state.clock;
}

// --- Phase 0: Owner Property Setup & Caretaker Activation ---

export function ownerConfigureProperty(
  state,
  { propertyName, address, roomsText, sharedAreasText, ownerName, ownerEmail, ownerPassword, caretakerName, caretakerEmail }
) {
  if (!propertyName?.trim()) throw new Error('Enter the boarding house name.');
  if (!caretakerName?.trim()) throw new Error('Enter the designated caretaker name.');
  const rooms = roomsText.split(',').map((s) => s.trim()).filter(Boolean);
  const sharedAreas = sharedAreasText.split(',').map((s) => s.trim()).filter(Boolean);
  if (!rooms.length) throw new Error('Add at least one room code.');

  state.property = {
    configured: true,
    name: propertyName.trim(),
    address: (address || 'Iligan City').trim(),
    rooms,
    sharedAreas: sharedAreas.length ? sharedAreas : ['Shared hallway'],
  };
  if (ownerName?.trim()) state.owner.name = ownerName.trim();
  if (ownerEmail?.trim()) state.owner.email = ownerEmail.trim();
  if (ownerPassword?.trim()) state.owner.password = ownerPassword.trim();
  state.caretaker = {
    name: caretakerName.trim(),
    email: (caretakerEmail || 'caretaker@dorm.ph').trim(),
    password: '',
    inviteCode: makeCode('CT'),
    activated: false,
  };
  return state.caretaker.inviteCode;
}

export function activateCaretakerAccount(state, { inviteCode, password }) {
  if (!state.property.configured) throw new Error('The owner must set up the property first.');
  if (!inviteCode?.trim()) throw new Error('Enter the caretaker activation code.');
  if (inviteCode.trim().toUpperCase() !== state.caretaker.inviteCode.toUpperCase()) {
    throw new Error('Activation code does not match the owner invite.');
  }
  if (!password || password.length < 4) throw new Error('Choose a password of at least 4 characters.');
  state.caretaker.password = password;
  state.caretaker.activated = true;
  return { role: 'caretaker', userId: 'caretaker', name: state.caretaker.name, email: state.caretaker.email };
}

// --- Phase 1: Caretaker Tenants & Rooms + Tenant Join ---

export function caretakerAddResident(state, { name, room }) {
  if (!name?.trim() || !room?.trim()) throw new Error('Enter both tenant name and room code.');
  if (state.residents.some((r) => r.name.toLowerCase() === name.trim().toLowerCase())) {
    throw new Error('A resident with that name already exists.');
  }
  const cleanRoom = room.trim().replace(/^Room\s+/i, '');
  if (!state.property.rooms.includes(cleanRoom)) state.property.rooms.push(cleanRoom);
  const resident = {
    id: uid(),
    name: name.trim(),
    email: '',
    password: '',
    room: cleanRoom,
    status: 'invited',
    inviteCode: makeCode(`DC-${cleanRoom}`),
    joinedAt: null,
  };
  state.residents.unshift(resident);
  return resident;
}

export function caretakerUpdateResident(state, id, { name, room }) {
  const target = state.residents.find((r) => r.id === id);
  if (!target) throw new Error('Resident not found.');
  if (!name?.trim() || !room?.trim()) throw new Error('Enter both tenant name and room code.');
  const oldName = target.name;
  target.name = name.trim();
  target.room = room.trim().replace(/^Room\s+/i, '');
  if (!state.property.rooms.includes(target.room)) state.property.rooms.push(target.room);
  state.complaints.filter((c) => c.tenant === oldName).forEach((c) => {
    c.tenant = target.name;
  });
}

export function caretakerDeleteResident(state, id) {
  const target = state.residents.find((r) => r.id === id);
  if (!target) throw new Error('Resident not found.');
  const hasActive = state.complaints.some((c) => c.tenant === target.name && !c.archived && c.status !== 'Closed');
  if (hasActive) throw new Error('This tenant has active complaints. Close or archive them before removing.');
  state.residents = state.residents.filter((r) => r.id !== id);
}

export function tenantConnectWithCode(state, { inviteCode, email, password }) {
  if (!inviteCode?.trim()) throw new Error('Enter the room invite code from your caretaker.');
  const resident = state.residents.find((r) => r.inviteCode.toUpperCase() === inviteCode.trim().toUpperCase());
  if (!resident) throw new Error('Room invite code not found. Verify the code with your caretaker.');
  if (!email?.trim() || !email.includes('@')) throw new Error('Enter a valid email address.');
  if (!password || password.length < 4) throw new Error('Choose a password of at least 4 characters.');

  resident.email = email.trim();
  resident.password = password;
  resident.status = 'connected';
  resident.joinedAt = advanceClock(state, 2);
  return { role: 'tenant', userId: resident.id, name: resident.name, email: resident.email, room: resident.room };
}

// --- Phase 2–4: Complaint Lifecycle ---

export function createComplaint(state, data, session) {
  if (!session || session.role === 'owner') throw new Error('Owners have read-only access.');
  let tenantName;
  if (session.role === 'tenant') {
    const active = getSessionResident(state, session);
    if (!active) throw new Error('Your tenant account is not linked to an active room.');
    tenantName = active.name;
  } else {
    tenantName = data.tenant;
    if (!state.residents.some((r) => r.name === tenantName)) throw new Error('Select a registered tenant.');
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
  if (session.role === 'owner') throw new Error('Owners have read-only access.');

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
      if (!msg) throw new Error('Please explain your conflict or suggest a better time.');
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

  // Caretaker actions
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
