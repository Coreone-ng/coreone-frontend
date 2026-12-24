export const sections = {
  overview: ["Overview", "Platform health and what needs attention today."],
  devices: [
    "Device Approval Queue",
    "Review, approve or reject device registration requests from your team members.",
  ],
  businesses: ["Businesses", "Manage your registered businesses in one place."],
  payments: [
    "Payment & Billing",
    "View customer payments, next billing dates and payment status.",
  ],
  compliance: [
    "Compliance",
    "Track and review compliance-related activities across businesses.",
  ],
  audit: [
    "Audit Log",
    "Review administrator actions, system events and security activities.",
  ],
  analytics: [
    "Businesses Analytics",
    "Track business growth, activity and engagement over time.",
  ],
  plans: [
    "Plan Report",
    "Generate, filter and export plan reports across CoreOne.",
  ],
  administration: [
    "Administration",
    "Manage team members, roles and platform access.",
  ],
  settings: [
    "Settings",
    "Manage your platform-wide settings and configurations.",
  ],
} as const;

export type Section = keyof typeof sections;
export function canView(
  section: Section,
  can: (permission: string) => boolean,
) {
  switch (section) {
    case "devices":
    case "compliance":
      return false;
    case "administration":
      return can("staff.read");
    case "audit":
      return can("audit.read");
    case "overview":
      return can("overview.read") || can("system_health.read");
    case "analytics":
      return can("overview.read");
    case "plans":
      return can("payments.read");
    case "settings":
      return can("plans.read");
    default:
      return can(section + ".read");
  }
}
export const href = (section: Section) =>
  section === "overview" ? "/admin" : "/admin/" + section;
export const navigation: { label: string; icon: string; pages: Section[] }[] = [
  { label: "Dashboard", icon: "BulkHome2", pages: ["overview"] },
  { label: "Device Approval Queue", icon: "BulkCheck", pages: ["devices"] },
  { label: "Businesses", icon: "BulkBuildings", pages: ["businesses"] },
  { label: "Payments & Billing", icon: "BulkMoney2", pages: ["payments"] },
  {
    label: "Risks & Compliance",
    icon: "BulkFlag",
    pages: ["compliance", "audit"],
  },
  {
    label: "Reporting",
    icon: "BulkDocumentText",
    pages: ["analytics", "plans"],
  },
  {
    label: "Administration",
    icon: "BulkUserTag",
    pages: ["administration"],
  },
  { label: "Settings", icon: "BulkSetting", pages: ["settings"] },
];
export const periods = ["12 months", "30 days", "7 days", "24 hours"];
export const roles = [
  "Super Administrator",
  "Platform Administrator",
  "Compliance Administrator",
  "Customer Support Agent",
  "Billing Admin",
  "Analyst",
  "View Only",
];
export const names = [
  "Pomaline Moses",
  "Jasper Linwood",
  "Amina Qureshi",
  "Leandro Chavez",
  "Sam Naths",
  "Michael Ade",
  "Ella James",
  "Ada Okafor",
  "David Bello",
  "Abiola Thomas",
  "Zara Yusuf",
];
const companies = [
  "DreamWeave Design House",
  "PixelCraft Media",
  "GoldenPaw Pet Care",
  "PureGlow Skincare",
  "SwiftWave Communications",
  "Skyline Ventures LLC",
  "Apex Logistics Group",
  "RusticRoots Farm",
  "Okafor Styles Ltd",
  "NovaTech Solutions",
  "BrightWave Enterprises",
  "Zenith Creatives Inc.",
];
const cities = [
  "Lagos, Nigeria",
  "Abuja, Nigeria",
  "Toronto, Canada",
  "Kano, Nigeria",
];
export const services = ["Invoicing", "Advanced Reporting", "Expenses"];
export const health = [
  ["Receipt OCR", "4", "Healthy"],
  ["Statement Import", "5", "Delayed"],
  ["Invoice PDFs", "6", "Healthy"],
  ["Bank Sync", "4", "Slow"],
  ["Payment Webhooks", "7", "Healthy"],
];
export const queue = [
  ["12 statement imports failed", "System & jobs · 2 hours ago", "audit"],
  [
    "47 invoices missing Tax ID",
    "Compliance · across 20 businesses",
    "compliance",
  ],
  [
    "3 support access requests waiting",
    "Support · waiting for the business owner",
    "businesses",
  ],
  [
    "5 bank connections need to reconnect",
    "System & jobs · consent expired",
    "audit",
  ],
  ["Admin access requests", "Device access requests · sign-in", "devices"],
] as const;
export const alerts = [
  [
    "New KYC Submission",
    "Olivia Rhye submitted Tier 2 verification.",
    "compliance",
  ],
  [
    "Large Transaction Alert",
    "Transfer of $12,500 requires review.",
    "payments",
  ],
  ["Compliance Alert", "3 flagged transactions need attention.", "compliance"],
  ["Device approval", "A new sign-in request needs review.", "devices"],
] as const;
export type Row = {
  id: string;
  status: string;
  date: string;
  [key: string]: string;
};
export type Collection =
  | "businesses"
  | "devices"
  | "payments"
  | "compliance"
  | "audit"
  | "administration"
  | "regions"
  | "subscriptions"
  | "policies";
export type Records = Record<Collection, Row[]>;
const date = (i: number) => `2026-09-${String(24 - i).padStart(2, "0")}`;
// The preview uses a fixed reporting date so filters still work as the sample ages.
export function planTransactions(rows: Row[], period: number) {
  const end = new Date(date(0));
  const start = new Date(end);
  if (period === 0) start.setUTCFullYear(end.getUTCFullYear() - 1);
  else start.setUTCDate(end.getUTCDate() - [0, 30, 7, 1][period]);
  const after = start.toISOString().slice(0, 10);
  return rows.filter((row) => row.date > after && row.date <= date(0));
}

export function createRecords(): Records {
  const businesses = companies.map((name, i) => ({
    id: "B-" + (100 + i),
    name,
    email: "info@" + name.split(" ")[0].toLowerCase() + ".example",
    contact: names[i % names.length],
    location: cities[i % 4],
    plan: ["Starter", "Pro", "Free", "Free", "Ultra", "Ultra"][i % 6],
    last: ["2 hr ago", "4 days ago", "7 mins ago"][i % 3],
    date: date(i),
    status: [3, 6, 9].includes(i) ? "Suspended" : "Active",
    members: String(4 + (i % 4)),
    invoices: String(120 + (i % 5)),
  }));
  const payments = businesses.map((b, i) => ({
    id: "CRO-TXN-2026-" + String(i + 1).padStart(3, "0"),
    date: date(i),
    customer: b.contact,
    business: b.name,
    email: b.email,
    type: i % 3 ? "Business" : "Individual",
    plan: b.plan,
    amount: String([4500, 4500, 7250, 4500, 3150][i % 5]),
    method: i % 4 ? "Card Payment" : "Bank Payment",
    currency: ["CAD - NGN", "USD - NGN", "GBP - NGN", "CAD - NGN", "EUR - NGN"][
      i % 5
    ],
    status: ["Paid", "Paid", "Paid", "Pending", "Failed"][i % 5],
    region: b.location.split(", ")[1],
  }));
  const administration = names.map((name, i) => ({
    id: "ADM-" + (i + 1),
    name,
    email: name.toLowerCase().replace(" ", ".") + "@example.test",
    role: roles[i % roles.length],
    status: i < 6 ? "Active" : i < 9 ? "Pending Invite" : "Inactive",
    date: date(i),
  }));
  const devices = administration.map((member, i) => ({
    id: "DEV-" + (i + 1),
    user: member.name,
    email: member.email,
    device: ["MacBook Pro", "iPhone 15", "Dell XPS 13"][i % 3],
    os: ["macOS 14.5", "iOS 18", "Windows 11"][i % 3],
    location: cities[i % 4],
    date: date(i),
    status: i < 2 ? "Pending" : i % 4 ? "Approved" : "Rejected",
  }));
  const compliance = businesses.slice(0, 10).map((b, i) => ({
    id: "NFR-TXN-2026-0" + (10 + i),
    type: ["Unverified business", "Missing Tax ID", "Transaction review"][
      i % 3
    ],
    business: b.name,
    email: b.email,
    risk: ["High", "Medium", "Low"][i % 3],
    admin: names[i % 3],
    status: ["Open", "Under Review", "Resolved", "Open"][i % 4],
    date: date(i),
  }));
  const audit = [
    "Support session started",
    "Failed import retried",
    "Business suspended",
    "User signed out everywhere",
    "Business suspended",
    "Device approved",
    "Payment received",
    "Business approved",
    "Role updated",
  ].map((action, i) => ({
    id: "EVT-" + i,
    action,
    actor: i % 3 ? names[i] : "System",
    module: ["Business Ops", "System", "Compliance", "Security"][i % 4],
    type: i % 3 ? "Admin" : "System",
    target: companies[i + 4] || names[i],
    status: i === 1 ? "Failed" : "Success",
    date: date(i),
  }));
  const regions = ["Nigeria", "Canada"].map((name, i) => ({
    id: "region-" + i,
    name,
    services: services.join(", "),
    status: "Active",
    date: date(i),
  }));
  const subscriptions = ["Basic", "Starter", "Pro", "Ultra"].map((name, i) => ({
    id: "plan-" + i,
    name,
    status: "Active",
    date: date(i),
    monthly: ["0", "4500", "7250", "12500"][i],
    annual: ["0", "45000", "72500", "125000"][i],
    subscribers: String(120 - i * 15),
    description: "Accounting and invoicing for growing businesses.",
  }));
  const policies: Row[] = [
    {
      id: "security",
      status: "Enabled",
      date: "",
      0: "30",
      1: "3",
      2: "5",
      3: "15",
    },
    { id: "data", status: "Enabled", date: "", 0: "365", 1: "90", 2: "30" },
  ];
  return {
    businesses,
    payments,
    administration,
    devices,
    compliance,
    audit,
    regions,
    subscriptions,
    policies,
  };
}

export function filterRows(
  rows: Row[],
  query: string,
  filters: Record<string, string>,
) {
  const term = query.trim().toLowerCase();
  return rows.filter(
    (row) =>
      Object.values(row).some((value) => value.toLowerCase().includes(term)) &&
      Object.entries(filters).every(
        ([key, value]) =>
          !value ||
          (key === "services"
            ? row.services.split(", ").includes(value)
            : row[key] === value),
      ),
  );
}
export function changeRecord(
  data: Records,
  key: Collection,
  row: Row,
  action: string,
  note: string,
  now: string,
): Records {
  const exists = data[key].some((item) => item.id === row.id);
  const updated = exists
    ? data[key].map((item) => (item.id === row.id ? row : item))
    : [row, ...data[key]];
  const log: Row = {
    id: "EVT-" + data.audit.length,
    actor: names[0],
    action,
    module:
      sections[
        key === "regions" || key === "subscriptions" || key === "policies"
          ? "settings"
          : key
      ][0],
    type: "Admin",
    target: row.name || row.user || row.business || row.id,
    status: "Success",
    date: now,
    note,
  };
  return { ...data, [key]: updated, audit: [log, ...data.audit] };
}
