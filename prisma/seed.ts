/**
 * Seeds a realistic workspace: HR, CEO, two project leads and eight interns
 * across six projects in different states, with attendance, leave, reviews and
 * notifications.
 *
 * Run with: npm run db:reset
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();
const DAY = 86_400_000;

const now = new Date();
const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

/** UTC date `offset` days from today, optionally at an hour/minute. */
const at = (offset: number, hour = 0, minute = 0) =>
  new Date(today.getTime() + offset * DAY + hour * 3_600_000 + minute * 60_000);

async function reset() {
  await db.notification.deleteMany();
  await db.performanceReview.deleteMany();
  await db.leaveRequest.deleteMany();
  await db.attendanceRecord.deleteMany();
  await db.task.deleteMany();
  await db.milestone.deleteMany();
  await db.projectAssignment.deleteMany();
  await db.project.deleteMany();
  await db.internProfile.deleteMany();
  await db.user.deleteMany();
}

type InternSpec = {
  key: string;
  name: string;
  email: string;
  join: number;
  completion: number | null;
  hours: number;
  engagement: string;
  paid: boolean;
  university: string;
  degree: string;
  phone: string;
  skills: string;
  mentor: "priya" | "marcus";
  emergency: string;
  status: string;
  notes?: string;
};

const interns: InternSpec[] = [
  {
    key: "sara",
    name: "Sara Ahmed",
    email: "sara@company.com",
    join: -120,
    completion: 60,
    hours: 40,
    engagement: "FULL_TIME",
    paid: true,
    university: "University of Dhaka",
    degree: "BSc Computer Science",
    phone: "+880 1712 555 014",
    skills: "React, TypeScript, UX research",
    mentor: "priya",
    emergency: "Imran Ahmed · +880 1712 555 010",
    status: "ACTIVE",
    notes: "Owns the intern-facing front end of the portal revamp.",
  },
  {
    key: "bilal",
    name: "Bilal Khan",
    email: "bilal@company.com",
    join: -90,
    completion: 90,
    hours: 20,
    engagement: "PART_TIME",
    paid: false,
    university: "NED University of Engineering",
    degree: "BSc Software Engineering",
    phone: "+92 300 555 0182",
    skills: "Node.js, PostgreSQL, test automation",
    mentor: "priya",
    emergency: "Fatima Khan · +92 300 555 0111",
    status: "ACTIVE",
  },
  {
    key: "neha",
    name: "Neha Gupta",
    email: "neha@company.com",
    join: -60,
    completion: 120,
    hours: 40,
    engagement: "FULL_TIME",
    paid: true,
    university: "IIT Delhi",
    degree: "B.Tech Information Technology",
    phone: "+91 98110 55502",
    skills: "Python, data analysis, SQL",
    mentor: "marcus",
    emergency: "Rakesh Gupta · +91 98110 55500",
    status: "ACTIVE",
  },
  {
    key: "tomas",
    name: "Tomás Alvarez",
    email: "tomas@company.com",
    join: -45,
    completion: 150,
    hours: 25,
    engagement: "PART_TIME",
    paid: false,
    university: "Universidad de Buenos Aires",
    degree: "Diseño Gráfico",
    phone: "+54 11 5555 0193",
    skills: "Figma, design systems, prototyping",
    mentor: "priya",
    emergency: "Lucía Alvarez · +54 11 5555 0110",
    status: "ACTIVE",
  },
  {
    key: "omar",
    name: "Omar Haddad",
    email: "omar@company.com",
    join: -160,
    completion: 20,
    hours: 40,
    engagement: "FULL_TIME",
    paid: true,
    university: "American University of Beirut",
    degree: "BSc Computer Science",
    phone: "+961 3 555 017",
    skills: "Next.js, DevOps, documentation",
    mentor: "marcus",
    emergency: "Rana Haddad · +961 3 555 012",
    status: "ACTIVE",
    notes: "Completing soon — final review and report to be scheduled.",
  },
  {
    key: "riya",
    name: "Riya Sharma",
    email: "riya@company.com",
    join: -30,
    completion: 160,
    hours: 40,
    engagement: "FULL_TIME",
    paid: false,
    university: "University of Delhi",
    degree: "BA Economics",
    phone: "+91 99100 55504",
    skills: "Research, writing, spreadsheet modelling",
    mentor: "marcus",
    emergency: "Anil Sharma · +91 99100 55501",
    status: "ACTIVE",
  },
  {
    key: "lena",
    name: "Lena Fischer",
    email: "lena@company.com",
    join: -400,
    completion: -30,
    hours: 40,
    engagement: "FULL_TIME",
    paid: true,
    university: "TU Munich",
    degree: "MSc Informatics",
    phone: "+49 151 5555 0172",
    skills: "Machine learning, Python, statistics",
    mentor: "marcus",
    emergency: "Klaus Fischer · +49 151 5555 0100",
    status: "COMPLETED",
    notes: "Completed the attendance analytics project and joined full-time elsewhere.",
  },
  {
    key: "grace",
    name: "Grace Mwangi",
    email: "grace@company.com",
    join: -220,
    completion: -40,
    hours: 40,
    engagement: "FULL_TIME",
    paid: true,
    university: "University of Nairobi",
    degree: "BSc Statistics",
    phone: "+254 722 555 018",
    skills: "R, visualisation, survey design",
    mentor: "priya",
    emergency: "Peter Mwangi · +254 722 555 010",
    status: "TERMINATED",
    notes: "Left the programme for a full-time role; records retained.",
  },
];

type MilestoneSpec = {
  title: string;
  due: number;
  status: string;
  tasks: { title: string; status: string; due: number; assignee: string; description?: string }[];
};

type ProjectSpec = {
  title: string;
  description: string;
  nature: string;
  type: string;
  lead: "priya" | "marcus";
  start: number;
  expected: number;
  actual?: number;
  status: string;
  interns: string[];
  milestones: MilestoneSpec[];
};

const projects: ProjectSpec[] = [
  {
    title: "Intern Portal Revamp",
    description:
      "Replace the Slack-based intern workflow with a single internal portal covering records, projects and attendance.",
    nature: "DEVELOPMENT",
    type: "SHARED",
    lead: "priya",
    start: -70,
    expected: 30,
    status: "IN_PROGRESS",
    interns: ["sara", "bilal", "tomas"],
    milestones: [
      {
        title: "Discovery & audit",
        due: -50,
        status: "DONE",
        tasks: [
          { title: "Audit the current onboarding flow", status: "DONE", due: -62, assignee: "sara" },
          { title: "Interview five interns about daily pain points", status: "DONE", due: -58, assignee: "tomas" },
          { title: "Write the scope and success metrics", status: "DONE", due: -52, assignee: "sara" },
        ],
      },
      {
        title: "Core build",
        due: 6,
        status: "IN_PROGRESS",
        tasks: [
          { title: "Intern records module", status: "DONE", due: -20, assignee: "sara" },
          { title: "Project progress module", status: "DONE", due: -8, assignee: "bilal" },
          { title: "Attendance module", status: "IN_PROGRESS", due: 2, assignee: "sara" },
          { title: "Leave request workflow", status: "IN_PROGRESS", due: 4, assignee: "bilal" },
        ],
      },
      {
        title: "Launch & handover",
        due: 30,
        status: "TODO",
        tasks: [
          { title: "QA pass on mobile breakpoints", status: "TODO", due: 18, assignee: "tomas" },
          { title: "Handover documentation for HR", status: "TODO", due: 26, assignee: "bilal" },
        ],
      },
    ],
  },
  {
    title: "Retrieval Quality Study",
    description:
      "Benchmark three retrieval configurations and recommend the one that balances answer quality with latency for the internal search product.",
    nature: "RESEARCH",
    type: "SHARED",
    lead: "marcus",
    start: -80,
    expected: -6,
    status: "IN_PROGRESS",
    interns: ["neha", "omar", "riya"],
    milestones: [
      {
        title: "Literature review",
        due: -60,
        status: "DONE",
        tasks: [
          { title: "Summarise evaluation methods", status: "DONE", due: -68, assignee: "neha" },
          { title: "Shortlist benchmark datasets", status: "DONE", due: -62, assignee: "riya" },
        ],
      },
      {
        title: "Benchmark run",
        due: -12,
        status: "IN_PROGRESS",
        tasks: [
          { title: "Build the evaluation harness", status: "DONE", due: -30, assignee: "neha" },
          { title: "Run the three model configurations", status: "BLOCKED", due: -4, assignee: "neha", description: "Blocked on GPU quota approval." },
          { title: "Score and compare outputs", status: "IN_PROGRESS", due: 2, assignee: "omar" },
        ],
      },
      {
        title: "Findings memo",
        due: -6,
        status: "TODO",
        tasks: [
          { title: "Draft the findings memo", status: "TODO", due: -2, assignee: "riya" },
        ],
      },
    ],
  },
  {
    title: "Brand Refresh Kit",
    description:
      "A lightweight component and illustration kit that keeps future intern-facing pages on brand without a designer in the loop.",
    nature: "DEVELOPMENT",
    type: "INDEPENDENT",
    lead: "priya",
    start: 3,
    expected: 75,
    status: "NOT_STARTED",
    interns: ["tomas"],
    milestones: [
      {
        title: "Concept directions",
        due: 20,
        status: "TODO",
        tasks: [
          { title: "Three moodboard directions", status: "TODO", due: 12, assignee: "tomas" },
          { title: "Pick and document the direction", status: "TODO", due: 20, assignee: "tomas" },
        ],
      },
    ],
  },
  {
    title: "Attendance Analytics",
    description:
      "Turn raw check-in data into a weekly attendance summary for HR, with flags for missed check-outs and repeated absences.",
    nature: "RESEARCH",
    type: "INDEPENDENT",
    lead: "marcus",
    start: -150,
    expected: -20,
    actual: -18,
    status: "COMPLETED",
    interns: ["lena", "omar"],
    milestones: [
      {
        title: "Data model",
        due: -120,
        status: "DONE",
        tasks: [
          { title: "Map the attendance schema", status: "DONE", due: -132, assignee: "lena" },
          { title: "Define the flagging rules", status: "DONE", due: -124, assignee: "omar" },
        ],
      },
      {
        title: "Dashboard spec",
        due: -25,
        status: "DONE",
        tasks: [
          { title: "Weekly summary layout", status: "DONE", due: -34, assignee: "lena" },
          { title: "Write the handover notes", status: "DONE", due: -26, assignee: "omar" },
        ],
      },
    ],
  },
  {
    title: "Mobile PWA Shell",
    description:
      "Make the portal installable and usable on a phone, with an offline shell that still renders the last visited screens.",
    nature: "DEVELOPMENT",
    type: "SHARED",
    lead: "priya",
    start: -35,
    expected: 55,
    status: "IN_PROGRESS",
    interns: ["bilal", "sara"],
    milestones: [
      {
        title: "Offline shell",
        due: -5,
        status: "IN_PROGRESS",
        tasks: [
          { title: "Service worker cache strategy", status: "DONE", due: -12, assignee: "bilal" },
          { title: "Install prompt", status: "IN_PROGRESS", due: -1, assignee: "bilal" },
          { title: "Offline fallback page", status: "TODO", due: 3, assignee: "sara" },
        ],
      },
      {
        title: "Install & push",
        due: 40,
        status: "TODO",
        tasks: [
          { title: "Manifest and icons", status: "TODO", due: 16, assignee: "sara" },
          { title: "Notification permission flow", status: "TODO", due: 30, assignee: "bilal" },
        ],
      },
    ],
  },
  {
    title: "Onboarding Handbook",
    description:
      "A written handbook for new interns: expectations, tooling, cadence and where to ask for help.",
    nature: "RESEARCH",
    type: "INDEPENDENT",
    lead: "marcus",
    start: -25,
    expected: 40,
    status: "ON_HOLD",
    interns: ["riya"],
    milestones: [
      {
        title: "Interview notes",
        due: 10,
        status: "IN_PROGRESS",
        tasks: [
          { title: "Collect manager interviews", status: "IN_PROGRESS", due: -2, assignee: "riya" },
          { title: "Summarise recurring themes", status: "TODO", due: 8, assignee: "riya" },
        ],
      },
    ],
  },
];

type LeaveSpec = {
  intern: string;
  start: number;
  end: number;
  reason: string;
  status: string;
  reviewer?: "priya" | "marcus" | "hr";
  note?: string;
};

const leaves: LeaveSpec[] = [
  { intern: "sara", start: 7, end: 9, reason: "Family event out of town.", status: "PENDING" },
  { intern: "riya", start: 2, end: 3, reason: "University exams.", status: "PENDING" },
  {
    intern: "omar",
    start: -3,
    end: -2,
    reason: "Medical appointment.",
    status: "APPROVED",
    reviewer: "marcus",
    note: "Approved — attendance marked as leave.",
  },
  {
    intern: "bilal",
    start: -12,
    end: -12,
    reason: "Urgent personal matter.",
    status: "REJECTED",
    reviewer: "priya",
    note: "Clashes with the core build review; please reschedule.",
  },
  {
    intern: "lena",
    start: -35,
    end: -34,
    reason: "Moving apartments before completing.",
    status: "APPROVED",
    reviewer: "hr",
  },
  {
    intern: "tomas",
    start: 14,
    end: 16,
    reason: "Design conference in São Paulo.",
    status: "PENDING",
  },
];

async function main() {
  console.log("Resetting workspace…");
  await reset();

  const passwordHash = await bcrypt.hash("Passw0rd!", 10);
  const makeUser = (name: string, email: string, role: string) =>
    db.user.create({ data: { name, email, role, passwordHash } });

  const hr = await makeUser("Ayesha Rahman", "hr@company.com", "HR");
  const ceo = await makeUser("Daniel Okafor", "ceo@company.com", "CEO");
  const priya = await makeUser("Priya Nair", "priya@company.com", "LEAD");
  const marcus = await makeUser("Marcus Chen", "marcus@company.com", "LEAD");

  const leads = { priya, marcus } as const;

  const internByKey: Record<string, { profileId: string; userId: string; name: string }> = {};

  for (const spec of interns) {
    const user = await db.user.create({
      data: {
        name: spec.name,
        email: spec.email,
        role: "INTERN",
        passwordHash,
        internProfile: {
          create: {
            joiningDate: at(spec.join),
            completionDate: spec.completion === null ? null : at(spec.completion),
            hoursPerWeek: spec.hours,
            engagement: spec.engagement,
            paid: spec.paid,
            university: spec.university,
            degree: spec.degree,
            phone: spec.phone,
            skills: spec.skills,
            mentorId: leads[spec.mentor].id,
            emergencyContact: spec.emergency,
            status: spec.status,
            notes: spec.notes ?? null,
          },
        },
      },
      include: { internProfile: true },
    });
    internByKey[spec.key] = {
      profileId: user.internProfile!.id,
      userId: user.id,
      name: user.name,
    };
  }

  console.log("Creating projects…");
  const projectIds: Record<string, string> = {};

  for (const spec of projects) {
    const project = await db.project.create({
      data: {
        title: spec.title,
        description: spec.description,
        nature: spec.nature,
        type: spec.type,
        leadId: leads[spec.lead].id,
        startDate: at(spec.start),
        expectedEndDate: at(spec.expected),
        actualEndDate: spec.actual === undefined ? null : at(spec.actual),
        status: spec.status,
      },
    });
    projectIds[spec.title] = project.id;

    for (const key of spec.interns) {
      await db.projectAssignment.create({
        data: { projectId: project.id, internId: internByKey[key].profileId },
      });
    }

    for (const [index, milestoneSpec] of spec.milestones.entries()) {
      const milestone = await db.milestone.create({
        data: {
          projectId: project.id,
          title: milestoneSpec.title,
          dueDate: at(milestoneSpec.due),
          position: index,
          status: milestoneSpec.status,
        },
      });

      for (const taskSpec of milestoneSpec.tasks) {
        await db.task.create({
          data: {
            projectId: project.id,
            milestoneId: milestone.id,
            title: taskSpec.title,
            description: taskSpec.description ?? null,
            assigneeId: internByKey[taskSpec.assignee].profileId,
            dueDate: at(taskSpec.due),
            status: taskSpec.status,
            completedAt: taskSpec.status === "DONE" ? at(taskSpec.due - 1, 16) : null,
          },
        });
      }
    }
  }

  console.log("Recording leave…");
  const leaveDaysByIntern: Record<string, Set<string>> = {};

  for (const spec of leaves) {
    const start = at(spec.start);
    const end = at(spec.end);
    const days = Math.round((end.getTime() - start.getTime()) / DAY) + 1;
    await db.leaveRequest.create({
      data: {
        internId: internByKey[spec.intern].profileId,
        startDate: start,
        endDate: end,
        days,
        reason: spec.reason,
        status: spec.status,
        reviewerId: spec.reviewer ? (spec.reviewer === "hr" ? hr.id : leads[spec.reviewer].id) : null,
        reviewedAt: spec.status === "PENDING" ? null : at(spec.start - 2, 11),
        reviewNote: spec.note ?? null,
      },
    });

    if (spec.status === "APPROVED") {
      const set = (leaveDaysByIntern[spec.intern] ??= new Set());
      for (let offset = spec.start; offset <= spec.end; offset += 1) {
        set.add(at(offset).toISOString());
      }
    }
  }

  console.log("Recording attendance…");
  const quirks: Record<string, { absent?: number[]; missed?: number[]; early?: number[] }> = {
    sara: {},
    bilal: { absent: [-7], missed: [-1] },
    neha: { absent: [-11] },
    tomas: { missed: [-6], early: [-9] },
    omar: {},
    riya: { absent: [-4] },
    lena: {},
    grace: { absent: [-30] },
  };

  for (const spec of interns) {
    const profile = internByKey[spec.key];
    const startOffset = Math.max(spec.join, -21);
    const endOffset = Math.min(spec.completion ?? 21, 21);

    for (let offset = startOffset; offset <= endOffset; offset += 1) {
      const date = at(offset);
      const weekday = date.getUTCDay();
      if (weekday === 0 || weekday === 6) continue;

      const leaveKey = date.toISOString();
      const onLeave = leaveDaysByIntern[spec.key]?.has(leaveKey);
      if (onLeave) {
        await db.attendanceRecord.create({
          data: {
            internId: profile.profileId,
            date,
            status: "LEAVE",
            note: "Approved leave",
          },
        });
        continue;
      }

      const quirk = quirks[spec.key] ?? {};
      if (quirk.absent?.includes(offset)) {
        await db.attendanceRecord.create({
          data: { internId: profile.profileId, date, status: "ABSENT", note: "No check-in" },
        });
        continue;
      }

      const checkIn = at(offset, 9, (offset * 7 + spec.hours) % 25);
      const early = quirk.early?.includes(offset);
      const missed = quirk.missed?.includes(offset);
      const checkOut = missed ? null : at(offset, early ? 15 : 17, early ? 40 : 30);

      await db.attendanceRecord.create({
        data: {
          internId: profile.profileId,
          date,
          status: "PRESENT",
          checkIn,
          checkOut,
          missedCheckout: missed,
          note: missed ? "No check-out recorded" : null,
        },
      });
    }
  }

  console.log("Writing performance reviews…");
  const reviews = [
    {
      intern: "lena",
      reviewer: "marcus",
      period: "COMPLETION",
      label: "Internship completion · 2026",
      scores: [5, 4, 5, 4, 5],
      comment:
        "Lena owned the attendance analytics model end to end. The scoring rules she wrote are still what HR uses today, and she documented every assumption before leaving.",
      final: true,
    },
    {
      intern: "sara",
      reviewer: "priya",
      period: "MONTHLY",
      label: "November 2026",
      scores: [4, 5, 4, 4, 5],
      comment: "Consistently ahead on the portal build; pair her with Tomás for the design pass.",
      final: false,
    },
    {
      intern: "neha",
      reviewer: "marcus",
      period: "MONTHLY",
      label: "November 2026",
      scores: [4, 4, 3, 4, 4],
      comment: "Strong evaluation work; blocked on quota through no fault of hers.",
      final: false,
    },
    {
      intern: "omar",
      reviewer: "marcus",
      period: "MONTHLY",
      label: "November 2026",
      scores: [3, 3, 4, 3, 4],
      comment: "Reliable documentation. Timelines slipped while he was covering two projects.",
      final: false,
    },
    {
      intern: "riya",
      reviewer: "marcus",
      period: "MONTHLY",
      label: "November 2026",
      scores: [4, 3, 4, 5, 3],
      comment: "Great interviews for the handbook; needs firmer deadlines on written output.",
      final: false,
    },
  ];

  for (const review of reviews) {
    await db.performanceReview.create({
      data: {
        internId: internByKey[review.intern].profileId,
        reviewerId: leads[review.reviewer as "priya" | "marcus"].id,
        period: review.period,
        periodLabel: review.label,
        quality: review.scores[0],
        timeliness: review.scores[1],
        communication: review.scores[2],
        initiative: review.scores[3],
        attendance: review.scores[4],
        comment: review.comment,
        isFinal: review.final,
        createdAt: at(-9, 15),
      },
    });
  }

  console.log("Creating notifications…");
  const notifications = [
    {
      user: "sara",
      type: "TASK_DUE_SOON",
      title: "Task due soon: Attendance module",
      body: "Intern Portal Revamp · due in two days",
      read: false,
    },
    {
      user: "bilal",
      type: "TASK_OVERDUE",
      title: "Task overdue: Install prompt",
      body: "Mobile PWA Shell · was due yesterday",
      read: false,
    },
    {
      user: "priya",
      type: "ATTENDANCE_MISSING",
      title: "Check-out still open: Bilal Khan",
      body: "Checked in yesterday and has not checked out.",
      read: false,
    },
    {
      user: "marcus",
      type: "PROJECT_OVERDUE",
      title: "Project overdue: Retrieval Quality Study",
      body: "Expected completion date has passed. Review the pipeline.",
      read: false,
    },
    {
      user: "hr",
      type: "INTERNSHIP_ENDING",
      title: "Internship ending soon: Omar Haddad",
      body: "Completion date in 20 days. Schedule the final review.",
      read: false,
    },
    {
      user: "hr",
      type: "LEAVE_SUBMITTED",
      title: "Leave request from Sara Ahmed",
      body: "3 days requested. Awaiting approval.",
      read: true,
    },
    {
      user: "riya",
      type: "ATTENDANCE_MISSING",
      title: "Attendance not recorded today",
      body: "You have not checked in. Open Attendance to check in or request leave.",
      read: false,
    },
    {
      user: "ceo",
      type: "PROJECT_OVERDUE",
      title: "Project overdue: Retrieval Quality Study",
      body: "Lead Marcus Chen · expected date passed.",
      read: false,
    },
  ] as const;

  const notifUsers: Record<string, string> = {
    hr: hr.id,
    ceo: ceo.id,
    priya: priya.id,
    marcus: marcus.id,
    ...Object.fromEntries(Object.entries(internByKey).map(([key, value]) => [key, value.userId])),
  };

  for (const notification of notifications) {
    await db.notification.create({
      data: {
        userId: notifUsers[notification.user],
        type: notification.type,
        title: notification.title,
        body: notification.body,
        readAt: notification.read ? at(-1, 10) : null,
        createdAt: at(-1, 9),
        channelSent: false,
      },
    });
  }

  console.log("");
  console.log("Seed complete.");
  console.log("  HR            hr@company.com");
  console.log("  CEO           ceo@company.com");
  console.log("  Project lead  priya@company.com");
  console.log("  Project lead  marcus@company.com");
  console.log("  Intern        sara@company.com");
  console.log("  Password      Passw0rd!");
  console.log(`  ${interns.length} interns · ${projects.length} projects`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
