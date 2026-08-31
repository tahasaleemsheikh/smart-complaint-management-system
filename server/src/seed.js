/**
 * Demo data generator.
 *
 *   npm run seed
 *
 * Creates an admin, six staff, five students, the seven categories and ~52
 * complaints spread across the last six months in every status.
 *
 * The backdating matters: with all complaints created "now", the monthly chart
 * collapses to a single point and the average-resolution figure is empty, so
 * the dashboard looks broken during a demo.
 */

require('dotenv').config();
const mongoose = require('mongoose');

const connectDB = require('./config/db');
const User = require('./models/User');
const Category = require('./models/Category');
const Complaint = require('./models/Complaint');
const Notification = require('./models/Notification');
const Feedback = require('./models/Feedback');
const Comment = require('./models/Comment');
const AuditLog = require('./models/AuditLog');
const Counter = require('./models/Counter');
const { ROLES, STATUS, PRIORITY } = require('./utils/constants');

// ---------------------------------------------------------------- helpers

const rand = (min, max) => Math.random() * (max - min) + min;
const randInt = (min, max) => Math.floor(rand(min, max + 1));
const pick = (arr) => arr[randInt(0, arr.length - 1)];

/** Pick from a [value, weight] table. */
function weighted(table) {
  const total = table.reduce((sum, [, w]) => sum + w, 0);
  let roll = Math.random() * total;
  for (const [value, w] of table) {
    roll -= w;
    if (roll <= 0) return value;
  }
  return table[table.length - 1][0];
}

const NOW = new Date();
const clamp = (date) => (date > NOW ? new Date(NOW) : date);

// ---------------------------------------------------------------- fixtures

const CATEGORIES = [
  {
    name: 'Electricity',
    icon: '⚡',
    department: 'electrical',
    defaultPriority: PRIORITY.HIGH,
    description: 'Power failure, tripped breakers, faulty sockets and lighting',
    slaHours: { low: 48, medium: 24, high: 6, urgent: 2 },
  },
  {
    name: 'Internet / Wi-Fi',
    icon: '🌐',
    department: 'network',
    defaultPriority: PRIORITY.MEDIUM,
    description: 'No connectivity, weak signal, LAN port and router problems',
    slaHours: { low: 72, medium: 24, high: 8, urgent: 3 },
  },
  {
    name: 'Water / Plumbing',
    icon: '🚰',
    department: 'plumbing',
    defaultPriority: PRIORITY.HIGH,
    description: 'Leaks, blocked drains, no water supply, geyser faults',
    slaHours: { low: 48, medium: 18, high: 6, urgent: 2 },
  },
  {
    name: 'AC / Heating',
    icon: '❄️',
    department: 'hvac',
    defaultPriority: PRIORITY.MEDIUM,
    description: 'Air conditioning and heating not working or making noise',
    slaHours: { low: 72, medium: 36, high: 12, urgent: 4 },
  },
  {
    name: 'Furniture',
    icon: '🪑',
    department: 'carpentry',
    defaultPriority: PRIORITY.LOW,
    description: 'Broken beds, chairs, tables, cupboards, doors and windows',
    slaHours: { low: 96, medium: 48, high: 24, urgent: 8 },
  },
  {
    name: 'Cleaning',
    icon: '🧹',
    department: 'housekeeping',
    defaultPriority: PRIORITY.LOW,
    description: 'Room, washroom and common-area cleanliness, waste removal',
    slaHours: { low: 48, medium: 24, high: 8, urgent: 3 },
  },
  {
    name: 'Computer / Lab Equipment',
    icon: '🖥️',
    department: 'it',
    defaultPriority: PRIORITY.MEDIUM,
    description: 'Lab PCs, projectors, printers and shared equipment faults',
    slaHours: { low: 72, medium: 24, high: 8, urgent: 2 },
  },
];

const STAFF = [
  { name: 'Ahmed Raza', email: 'ahmed@campus.edu', department: 'electrical' },
  { name: 'Bilal Khan', email: 'bilal@campus.edu', department: 'network' },
  { name: 'Usman Tariq', email: 'usman@campus.edu', department: 'plumbing' },
  { name: 'Sana Malik', email: 'sana@campus.edu', department: 'hvac' },
  { name: 'Faisal Iqbal', email: 'faisal@campus.edu', department: 'it' },
  { name: 'Nadia Hussain', email: 'nadia@campus.edu', department: 'housekeeping' },
];

const STUDENTS = [
  { name: 'Taha Saleem', email: 'taha@campus.edu', room: 'Room 204' },
  { name: 'Hira Nawaz', email: 'hira@campus.edu', room: 'Room 118' },
  { name: 'Zain Abbas', email: 'zain@campus.edu', room: 'Room 305' },
  { name: 'Ayesha Siddiq', email: 'ayesha@campus.edu', room: 'Room 410' },
  { name: 'Omar Farooq', email: 'omar@campus.edu', room: 'Room 127' },
];

/** Realistic complaint text per category, so the list does not read as filler. */
const TEMPLATES = {
  Electricity: [
    ['No power in the room since morning', 'The main light and both sockets are dead. The breaker trips again immediately every time I reset it.'],
    ['Socket sparking when plugging in a charger', 'The socket next to the study table sparks and gives off a burning smell. I have stopped using it.'],
    ['Tube light flickering constantly', 'The ceiling tube light flickers all night and it is impossible to study or sleep properly.'],
    ['Corridor lights not working', 'The entire corridor on this floor is dark after sunset, which is unsafe on the stairs.'],
    ['Fan running very slowly on all speeds', 'The ceiling fan barely turns even on speed 5. It was fine until last week.'],
  ],
  'Internet / Wi-Fi': [
    ['Wi-Fi not connecting at all', 'The hostel Wi-Fi shows connected but there is no internet. Other rooms on the floor have the same problem.'],
    ['Extremely slow internet in the evening', 'Between 8pm and midnight the speed drops so much that video lectures will not load.'],
    ['LAN port in the room is dead', 'The wall LAN port gives no link light with two different cables and two different laptops.'],
    ['Wi-Fi signal very weak in this wing', 'Signal drops to one bar past the corner. The nearest access point may be faulty.'],
    ['Cannot log in to the campus network', 'The portal rejects my credentials even though the same login works on the library computers.'],
  ],
  'Water / Plumbing': [
    ['Water leaking from the washroom ceiling', 'Continuous drip from the ceiling has soaked the floor and it is becoming slippery.'],
    ['Washroom drain completely blocked', 'Water is not draining at all and has started backing up into the shower area.'],
    ['No water supply on the third floor', 'There has been no water in the taps since last night on the entire floor.'],
    ['Geyser not heating water', 'The geyser makes a clicking sound but the water stays cold even after an hour.'],
    ['Tap in the room will not shut off', 'The tap keeps running even when fully closed, wasting a lot of water.'],
  ],
  'AC / Heating': [
    ['AC is not cooling', 'The AC runs and the fan blows but the air is not cold. The room is very uncomfortable at night.'],
    ['AC making a loud rattling noise', 'A loud metallic rattle starts a few minutes after switching it on.'],
    ['AC leaking water onto the floor', 'Water drips from the indoor unit onto the bed and the wall below it is damp.'],
    ['Heater not working in the study room', 'The wall heater does not turn on at all and the room is freezing in the morning.'],
    ['AC remote and unit not responding', 'The unit does not respond to the remote or the manual switch.'],
  ],
  Furniture: [
    ['Bed frame is broken', 'One of the side rails has cracked and the bed sags badly in the middle.'],
    ['Study chair broken', 'The backrest support snapped and the chair is not safe to sit on.'],
    ['Cupboard door off its hinges', 'The upper hinge has pulled out of the wood and the door will not stay shut.'],
    ['Window will not close properly', 'The window latch is broken so it stays open, which lets in rain and insects.'],
    ['Study table drawer jammed', 'The drawer is stuck shut with my books inside and will not open.'],
  ],
  Cleaning: [
    ['Washroom has not been cleaned for days', 'The shared washroom on this floor has not been cleaned all week and now smells strongly.'],
    ['Overflowing dustbins in the corridor', 'The corridor bins have not been emptied and rubbish is spilling onto the floor.'],
    ['Common room left very dirty', 'Food waste and wrappers from an event two days ago are still lying around.'],
    ['Insects in the room after rain', 'A lot of insects are coming in and the room needs spraying.'],
    ['Stairwell needs cleaning', 'The stairs between the second and third floor are dusty and slippery.'],
  ],
  'Computer / Lab Equipment': [
    ['Lab PC will not boot', 'Workstation 12 shows no display and only beeps when powered on.'],
    ['Projector in the lecture hall not displaying', 'The projector powers on but shows no signal from either HDMI cable.'],
    ['Printer in the lab out of service', 'The lab printer jams on every job and shows a hardware error.'],
    ['Keyboard and mouse missing from a workstation', 'Workstation 7 has no keyboard or mouse, so it cannot be used.'],
    ['Software not installed on lab machines', 'The compiler we need for the assignment is missing from most machines in Lab B.'],
  ],
};

const LOCATIONS = [
  'Room 101', 'Room 118', 'Room 127', 'Room 204', 'Room 207', 'Room 219',
  'Room 305', 'Room 312', 'Room 410', 'Block A Washroom', 'Block B Washroom',
  'Computer Lab A', 'Computer Lab B', 'Library — Ground Floor', 'Cafeteria',
  'Common Room, 2nd Floor', 'Corridor, 3rd Floor', 'Main Stairwell',
  'Lecture Hall 2', 'Hostel Mess',
];

const RESOLVE_REMARKS = [
  'Faulty part replaced and tested — working normally now.',
  'Cleared the fault on site, checked twice before leaving.',
  'Replaced the unit with a spare from the store.',
  'Repaired and cleaned; please report again if it recurs.',
  'Fixed the wiring connection and verified the load.',
  'Serviced the unit and replaced the filter.',
];

const CLOSE_REMARKS = [
  'Working fine now, thank you.',
  'Confirmed fixed. Quick response, appreciated.',
  'All good now.',
  'Issue resolved properly.',
];

const FEEDBACK_COMMENTS = [
  'Very quick response, thank you.',
  'Took a while but the work was done properly.',
  'Staff was polite and fixed it on the first visit.',
  'Good service overall.',
  'Fixed, though I had to follow up once.',
  null,
];

// ---------------------------------------------------------------- journey

/**
 * Build a status history consistent with the target status: each entry is
 * later than the last, nothing is dated in the future, and resolvedAt /
 * closedAt line up with the timeline.
 */
function buildJourney({ createdAt, status, reporterId, staffId, adminId }) {
  const timeline = [
    { status: STATUS.PENDING, changedBy: reporterId, remark: 'Complaint submitted', at: createdAt },
  ];

  let cursor = new Date(createdAt);
  const advance = (minHours, maxHours) => {
    cursor = clamp(new Date(cursor.getTime() + rand(minHours, maxHours) * 36e5));
    return new Date(cursor);
  };

  const out = { timeline, assignedTo: null, resolvedAt: null, closedAt: null };

  if (status === STATUS.PENDING) return out;

  if (status === STATUS.REJECTED) {
    timeline.push({
      status: STATUS.REJECTED,
      changedBy: adminId,
      remark: pick([
        'Duplicate of an existing complaint for the same room.',
        'Not a maintenance issue — referred to the hostel office.',
        'Reporter confirmed the problem resolved itself.',
      ]),
      at: advance(2, 30),
    });
    return out;
  }

  out.assignedTo = staffId;
  timeline.push({
    status: STATUS.ASSIGNED,
    changedBy: adminId,
    remark: 'Assigned to the relevant department',
    at: advance(0.5, 20),
  });
  if (status === STATUS.ASSIGNED) return out;

  timeline.push({
    status: STATUS.IN_PROGRESS,
    changedBy: staffId,
    remark: pick([
      'Inspected the site, arranging the required part.',
      'Work started on site.',
      'Diagnosed the fault, repair under way.',
    ]),
    at: advance(1, 26),
  });
  if (status === STATUS.IN_PROGRESS) return out;

  const resolvedAt = advance(1, 50);
  timeline.push({
    status: STATUS.RESOLVED,
    changedBy: staffId,
    remark: pick(RESOLVE_REMARKS),
    at: resolvedAt,
  });
  out.resolvedAt = resolvedAt;
  if (status === STATUS.RESOLVED) return out;

  const closedAt = advance(1, 40);
  timeline.push({
    status: STATUS.CLOSED,
    changedBy: reporterId,
    remark: pick(CLOSE_REMARKS),
    at: closedAt,
  });
  out.closedAt = closedAt;
  return out;
}

// ---------------------------------------------------------------- seed

const TOTAL_COMPLAINTS = 52;
const SPREAD_DAYS = 180;

async function seed() {
  await connectDB();

  console.log('\n🧹 Clearing existing data...');
  await Promise.all([
    User.deleteMany({}),
    Category.deleteMany({}),
    Complaint.deleteMany({}),
    Notification.deleteMany({}),
    Feedback.deleteMany({}),
    Comment.deleteMany({}),
    AuditLog.deleteMany({}),
    Counter.deleteMany({}),
  ]);

  // --- categories
  const categories = await Category.insertMany(
    CATEGORIES.map((c) => ({
      ...c,
      slug: c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
    }))
  );
  console.log(`📂 ${categories.length} categories`);

  // --- users (created one by one so the password-hashing hook runs)
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'admin123';

  const admin = await User.create({
    name: 'Maintenance Admin',
    email: process.env.SEED_ADMIN_EMAIL || 'admin@campus.edu',
    password: adminPassword,
    role: ROLES.ADMIN,
    phone: '0300-1112233',
  });

  const staff = [];
  for (const s of STAFF) {
    staff.push(
      // eslint-disable-next-line no-await-in-loop
      await User.create({
        ...s,
        password: 'staff123',
        role: ROLES.STAFF,
        phone: `0301-${randInt(1000000, 9999999)}`,
      })
    );
  }

  const students = [];
  for (const s of STUDENTS) {
    students.push(
      // eslint-disable-next-line no-await-in-loop
      await User.create({
        ...s,
        password: 'user123',
        role: ROLES.USER,
        phone: `0302-${randInt(1000000, 9999999)}`,
      })
    );
  }
  console.log(`👤 1 admin, ${staff.length} staff, ${students.length} students`);

  // Route each category to the staff member who owns that department.
  const staffByDept = new Map(staff.map((s) => [s.department, s]));
  const staffFor = (category) =>
    staffByDept.get(category.department) || pick(staff);

  // --- complaints
  const STATUS_WEIGHTS = [
    [STATUS.CLOSED, 34],
    [STATUS.RESOLVED, 12],
    [STATUS.IN_PROGRESS, 14],
    [STATUS.ASSIGNED, 14],
    [STATUS.PENDING, 21],
    [STATUS.REJECTED, 5],
  ];

  const docs = [];
  const feedbackSeeds = [];
  const commentSeeds = [];
  const auditSeeds = [];

  for (let i = 0; i < TOTAL_COMPLAINTS; i += 1) {
    const category = pick(categories);
    const reporter = pick(students);
    const assignee = staffFor(category);
    const [title, description] = pick(TEMPLATES[category.name]);

    const status = weighted(STATUS_WEIGHTS);

    // Older complaints are more likely to be finished, which is what real
    // data looks like — so bias closed items towards the start of the window.
    const ageBias = [STATUS.CLOSED, STATUS.RESOLVED].includes(status) ? rand(0.25, 1) : rand(0, 0.8);
    const daysAgo = SPREAD_DAYS * ageBias;
    const createdAt = new Date(NOW.getTime() - daysAgo * 864e5 - rand(0, 20) * 36e5);

    const priority = weighted([
      [PRIORITY.LOW, 20],
      [PRIORITY.MEDIUM, 42],
      [PRIORITY.HIGH, 28],
      [PRIORITY.URGENT, 10],
    ]);

    const journey = buildJourney({
      createdAt,
      status,
      reporterId: reporter._id,
      staffId: assignee._id,
      adminId: admin._id,
    });

    const slaHours = category.slaHours?.[priority] || 24;
    const slaDueAt = new Date(createdAt.getTime() + slaHours * 36e5);
    const slaBreached = !journey.resolvedAt && !journey.closedAt && slaDueAt < NOW;

    const ticketNo = 1001 + i;
    const _id = new mongoose.Types.ObjectId();

    docs.push({
      _id,
      ticketNo,
      title,
      description,
      category: category._id,
      location: reporter.room && Math.random() < 0.45 ? reporter.room : pick(LOCATIONS),
      priority,
      imageUrl: null,
      createdBy: reporter._id,
      assignedTo: journey.assignedTo,
      status,
      timeline: journey.timeline,
      resolvedAt: journey.resolvedAt,
      closedAt: journey.closedAt,
      slaDueAt,
      slaBreached,
      createdAt,
      updatedAt: journey.timeline[journey.timeline.length - 1].at,
    });

    // Sample comments for active/resolved complaints
    if ([STATUS.IN_PROGRESS, STATUS.RESOLVED, STATUS.CLOSED].includes(status) && Math.random() < 0.5) {
      const commentTime = new Date(createdAt.getTime() + 2 * 36e5);
      commentSeeds.push({
        complaint: _id,
        author: assignee._id,
        text: 'Inspected the problem. Replacement part ordered from vendor.',
        visibility: 'all',
        createdAt: commentTime,
        updatedAt: commentTime,
      });

      if (Math.random() < 0.6) {
        const replyTime = new Date(commentTime.getTime() + 1 * 36e5);
        commentSeeds.push({
          complaint: _id,
          author: reporter._id,
          text: 'Thanks for the quick response! Please let me know when you arrive.',
          visibility: 'all',
          createdAt: replyTime,
          updatedAt: replyTime,
        });
      }
    }

    // Most closed complaints get rated; a few people never bother.
    if (status === STATUS.CLOSED && Math.random() < 0.72) {
      feedbackSeeds.push({
        complaint: _id,
        user: reporter._id,
        staff: journey.assignedTo,
        rating: weighted([[5, 40], [4, 30], [3, 18], [2, 8], [1, 4]]),
        comment: pick(FEEDBACK_COMMENTS),
        createdAt: journey.closedAt,
        updatedAt: journey.closedAt,
      });
    }

    // Sample audit logs for critical events
    auditSeeds.push({
      actor: reporter._id,
      action: 'complaint_created',
      resourceType: 'Complaint',
      resourceId: _id,
      changes: { after: { ticketNo, title, category: category.name } },
      createdAt,
    });

    if (journey.assignedTo) {
      auditSeeds.push({
        actor: admin._id,
        action: 'complaint_assigned',
        resourceType: 'Complaint',
        resourceId: _id,
        changes: { after: { assignedTo: journey.assignedTo, staffName: assignee.name } },
        createdAt: new Date(createdAt.getTime() + 1 * 36e5),
      });
    }
  }

  // `timestamps: false` keeps the backdated createdAt/updatedAt we just built
  // instead of letting Mongoose overwrite them with "now".
  await Complaint.insertMany(docs, { timestamps: false });
  console.log(`📝 ${docs.length} complaints across ${SPREAD_DAYS} days`);

  if (commentSeeds.length) {
    await Comment.insertMany(commentSeeds, { timestamps: false });
    console.log(`💬 ${commentSeeds.length} comments`);
  }

  if (feedbackSeeds.length) {
    await Feedback.insertMany(feedbackSeeds, { timestamps: false });
    console.log(`⭐ ${feedbackSeeds.length} ratings`);
  }

  if (auditSeeds.length) {
    await AuditLog.insertMany(auditSeeds, { timestamps: false });
    console.log(`📋 ${auditSeeds.length} audit log entries`);
  }

  // Continue ticket numbers from where the seed data stopped.
  await Counter.findByIdAndUpdate(
    'complaint',
    { seq: 1000 + TOTAL_COMPLAINTS },
    { upsert: true }
  );

  // --- a few unread notifications so the bell is not empty on first login
  const recent = docs
    .filter((d) => d.status !== STATUS.PENDING)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 4);

  if (recent.length) {
    await Notification.insertMany(
      recent.map((d) => ({
        user: d.createdBy,
        complaint: d._id,
        message: `Complaint #${d.ticketNo} is now ${String(d.status).replace('_', ' ')}`,
        type: 'status',
        isRead: false,
        createdAt: d.updatedAt,
        updatedAt: d.updatedAt,
      })),
      { timestamps: false }
    );
    console.log(`🔔 ${recent.length} unread notifications`);
  }

  // --- summary
  const counts = await Complaint.aggregate([
    { $group: { _id: '$status', n: { $sum: 1 } } },
    { $sort: { n: -1 } },
  ]);

  console.log('\n📊 Complaints by status');
  counts.forEach((c) => console.log(`   ${String(c._id).padEnd(12)} ${c.n}`));

  console.log('\n🔑 Log in with');
  console.log(`   admin    ${admin.email}  /  ${adminPassword}`);
  console.log(`   staff    ${staff[0].email}  /  staff123`);
  console.log(`   student  ${students[0].email}  /  user123`);
  console.log('\n✅ Seed complete\n');

  await mongoose.connection.close();
  process.exit(0);
}

seed().catch(async (err) => {
  console.error('\n❌ Seed failed:', err);
  await mongoose.connection.close().catch(() => {});
  process.exit(1);
});
