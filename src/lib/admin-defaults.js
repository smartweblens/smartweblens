export const ADMIN_MODULES = [
  { id: "overview", label: "Dashboard", group: "Core" },
  { id: "leads", label: "Contact Leads", group: "CRM & Comms" },
  { id: "chat", label: "Groups & Chat", group: "CRM & Comms" },
  { id: "notices", label: "Notices", group: "CRM & Comms" },
  { id: "reminders", label: "Reminders", group: "CRM & Comms" },
  { id: "blogs", label: "Blog Manager", group: "Content" },
  { id: "employees", label: "Employees", group: "People" },
  { id: "interns", label: "Interns", group: "People" },
  { id: "documents", label: "Generate Docs (Cert/OFR/ID)", group: "People" },
  { id: "attendance", label: "Attendance", group: "HR & Ops" },
  { id: "salary", label: "Salary / Payroll", group: "HR & Ops" },
  { id: "work", label: "Work & Tasks", group: "HR & Ops" },
  { id: "quotations", label: "Quotations", group: "Finance" },
  { id: "invoices", label: "Invoices", group: "Finance" },
  { id: "activity", label: "Activity Log", group: "System" },
  { id: "trash", label: "Trash", group: "System" },
  { id: "settings", label: "Settings", group: "System" },
];

export const ALL_MODULE_IDS = ADMIN_MODULES.map((m) => m.id);

export const EXTRA_PERMISSIONS = [
  {
    id: "notices_post",
    label: "Post & Manage Notices",
    hint: "Super Admin and HR have this access automatically.",
  },
];

export const INTERN_TRACKS = [
  "Full Stack Developer Intern (MERN)",
  "Full Stack Developer Intern (Next.js / Node.js)",
  "Frontend Developer Intern (React / Next.js)",
  "Backend Developer Intern (Node.js / Express)",
  "Web Development Intern",
  "Mobile App Developer Intern (Flutter)",
  "Mobile App Developer Intern (React Native)",
  "Android Developer Intern",
  "iOS Developer Intern",
  "Python / Django Developer Intern",
  "Java / Spring Boot Developer Intern",
  "PHP / Laravel Developer Intern",
  "UI/UX Design Intern",
  "Graphic Design Intern",
  "Video Editing & Motion Intern",
  "SEO & Content Marketing Intern",
  "Digital Marketing Intern",
  "Social Media Manager Intern",
  "Business Development / Sales Intern",
  "Data Science & AI/ML Intern",
  "Data Analytics Intern",
  "QA / Software Testing Intern",
  "DevOps & Cloud Intern",
  "HR & Talent Acquisition Intern",
  "Operations & Project Coordination Intern",
  "Other",
];

export const COMPANY_DEPARTMENTS = [
  "Engineering",
  "Web Development",
  "Mobile App Development",
  "Design & UI/UX",
  "Marketing & SEO",
  "Sales & Business Dev",
  "Data & AI / Analytics",
  "QA & Testing",
  "Content & Video",
  "HR & Ops",
  "Finance & Accounts",
  "Client Support",
  "Management",
  "Other",
];

export const EMPLOYEE_DESIGNATIONS = [
  "Full Stack Developer (MERN)",
  "Full Stack Developer (Next.js / Node.js)",
  "Frontend Developer",
  "Backend Developer",
  "Web Developer",
  "Senior Web Developer",
  "Mobile App Developer (Flutter)",
  "React Native Developer",
  "Android Developer",
  "iOS Developer",
  "Python / Django Developer",
  "Java Developer",
  "PHP / Laravel Developer",
  "UI/UX Designer",
  "Graphic Designer",
  "Video Editor",
  "SEO Specialist",
  "Digital Marketing Executive",
  "Social Media Manager",
  "Business Development Executive",
  "Data Analyst",
  "AI / ML Engineer",
  "QA Engineer",
  "DevOps Engineer",
  "Project Manager",
  "HR & Operations Lead",
  "HR Executive",
  "Accountant",
  "Operations Manager",
  "Director",
  "Other",
];

export const inferDepartmentFromRole = (roleOrTrack = "") => {
  const s = String(roleOrTrack || "").toLowerCase();
  if (!s) return "Engineering";
  if (/ui\/ux|graphic|design|video|motion/.test(s)) return "Design & UI/UX";
  if (/seo|marketing|social media|content/.test(s)) return "Marketing & SEO";
  if (/sales|business dev|bde/.test(s)) return "Sales & Business Dev";
  if (/hr|human resource|talent/.test(s)) return "HR & Ops";
  if (/account|finance/.test(s)) return "Finance & Accounts";
  if (/data|ai|ml|analytics/.test(s)) return "Data & AI / Analytics";
  if (/qa|test/.test(s)) return "QA & Testing";
  if (/support|client success/.test(s)) return "Client Support";
  if (/director|founder|ceo|manager/.test(s) && /operation|project/.test(s)) return "Management";
  return "Engineering";
};

export const uid = (prefix = "id") =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

export const slugify = (text = "") =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");

export const generatePassword = (length = 10) => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#";
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
};

export const todayISO = () => new Date().toISOString().slice(0, 10);
export const currentMonthISO = () => new Date().toISOString().slice(0, 7);

export const extractYear = (dateStr) => {
  const match = String(dateStr || "").match(/^(\d{4})/);
  return match ? match[1] : String(new Date().getFullYear());
};

export const formatPersonCode = (kind, dateStr, seqNum) => {
  const tag = kind === "intern" ? "INT" : "EMP";
  const year = extractYear(dateStr);
  return `SWL/${tag}/${year}/${String(seqNum).padStart(3, "0")}`;
};

export const replaceCodeYear = (code, dateStr) => {
  const year = extractYear(dateStr);
  if (/^SWL\/(INT|EMP)\/\d{4}\//.test(String(code || ""))) {
    return String(code).replace(/^SWL\/(INT|EMP)\/\d{4}\//, `SWL/$1/${year}/`);
  }
  return code;
};

// Unified document reference format matching employee/intern codes:
// Certificate:  SWL/CERT/2026/001
// Offer Letter: SWL/OFR/2026/001
// ID Card:      SWL/ID/2026/001
export const docTypeTag = (docType) => {
  if (docType === "offer") return "OFR";
  if (docType === "idcard") return "ID";
  return "CERT";
};

export const formatDocRef = (docType, dateStr, seqNum = 1) => {
  const tag = docTypeTag(docType);
  const year = extractYear(dateStr);
  return `SWL/${tag}/${year}/${String(seqNum).padStart(3, "0")}`;
};

export const replaceDocRefYear = (refId, dateStr) => {
  const year = extractYear(dateStr);
  if (/^SWL\/(CERT|OFR|ID)\/\d{4}\//.test(String(refId || ""))) {
    return String(refId).replace(/^SWL\/(CERT|OFR|ID)\/\d{4}\//, `SWL/$1/${year}/`);
  }
  return refId;
};

export const normalizeDocRef = (refId, docType, dateStr) => {
  const s = String(refId || "").trim();
  if (/^SWL\/(CERT|OFR|ID)\/\d{4}\/\d+$/i.test(s)) {
    return s.toUpperCase();
  }
  const legacy = s.match(/^SWL[-/](?:CERT|OFFE|OFR|IDCA|ID)[-/](\d+)$/i);
  if (legacy) {
    return formatDocRef(docType, dateStr, Number(legacy[1]));
  }
  return s || formatDocRef(docType, dateStr, 1);
};

export const formatClientCode = (dateStr, seqNum = 1) => {
  const year = extractYear(dateStr);
  return `CL-${year}-${String(seqNum).padStart(3, "0")}`;
};

export const replaceClientCodeYear = (code, dateStr) => {
  const year = extractYear(dateStr);
  if (/^CL-\d{4}-/.test(String(code || ""))) {
    return String(code).replace(/^CL-\d{4}-/, `CL-${year}-`);
  }
  return code;
};

export const formatInvoiceNo = (dateStr, seqNum = 1) => {
  const year = extractYear(dateStr);
  return `SWL/INV/${year}/${String(seqNum).padStart(3, "0")}`;
};

export const formatQuotationNo = (dateStr, seqNum = 1) => {
  const year = extractYear(dateStr);
  return `SWL/QTN/${year}/${String(seqNum).padStart(3, "0")}`;
};

export const EMPTY_ADMIN_STATE = {
  settings: {
    companyName: "SmartWebLens",
    tagline: "Web, App & Custom Software Solutions",
    email: "info@smartweblens.in",
    phone: "+91 70701 74487",
    website: "www.smartweblens.in",
    address: "Murlichack, Bailey Road, Patna, Bihar 800014, India",
    cin: "",
    gstin: "",
    companyPan: "",
    tan: "",
    pfCode: "",
    esicCode: "",
    udyamNo: "",
    payrollBasis: "calendar",
    leaveIsPaid: true,
    signatoryName: "Director, SmartWebLens",
    signatoryTitle: "Authorized Signatory",
    signatorySignature: "",
    adminEmail: "admin@smartweblens.in",
    adminPassword: "",
    adminName: "Super Admin",
  },
  employees: [],
  interns: [],
  blogs: [],
  blogTemplates: [],
  leads: [],
  groups: [
    {
      id: "grp_general",
      name: "General Team",
      description: "Company-wide announcements & daily sync",
      members: ["Super Admin"],
      linkedLeadId: null,
      createdAt: "2026-12-10T09:00:00.000Z",
    },
  ],
  messages: [],
  notices: [],
  reminders: [],
  attendance: {},
  salaryRecords: [],
  tasks: [],
  clients: [],
  onboardingLinks: [],
  invoices: [],
  quotations: [],
  documents: [],
  trash: [],
  activity: [],
};

// Initial seed used ONLY once when Supabase table is completely empty
export const DEFAULT_ADMIN_STATE = {
  ...EMPTY_ADMIN_STATE,
  settings: {
    ...EMPTY_ADMIN_STATE.settings,
    adminPassword: "SwlAdmin@2024",
  },
  employees: [
    {
      id: "emp_1",
      empCode: "SWL/EMP/2024/001",
      name: "Arjun Mehta",
      email: "arjun@smartweblens.in",
      loginId: "arjun.swl",
      password: "Arjun@123",
      phone: "9876543210",
      designation: "Senior Web Developer",
      department: "Engineering",
      salary: 42000,
      joinDate: "2024-03-10",
      status: "Active",
      bloodGroup: "B+",
      permissions: ["overview", "blogs", "work", "chat", "notices", "reminders", "attendance", "leads"],
    },
    {
      id: "emp_2",
      empCode: "SWL/EMP/2024/002",
      name: "Priya Sharma",
      email: "priya@smartweblens.in",
      loginId: "priya.swl",
      password: "Priya@123",
      phone: "9812345670",
      designation: "HR & Operations Lead",
      department: "HR & Ops",
      salary: 35000,
      joinDate: "2024-05-01",
      status: "Active",
      bloodGroup: "O+",
      permissions: ["overview", "employees", "interns", "documents", "attendance", "salary", "notices", "reminders", "chat"],
    },
  ],
  interns: [
    {
      id: "int_1",
      internCode: "SWL/INT/2026/260",
      name: "Sneha Gupta",
      email: "sneha.intern@smartweblens.in",
      loginId: "sneha.int",
      password: "Sneha@123",
      phone: "9123456789",
      college: "Patna Women's College",
      track: "Web Development",
      mentor: "Arjun Mehta",
      stipend: 6000,
      startDate: "2026-10-01",
      endDate: "2027-01-31",
      progress: 78,
      status: "Active",
      bloodGroup: "AB+",
      permissions: ["overview", "work", "chat", "notices", "reminders", "attendance"],
    },
  ],
  groups: [
    {
      id: "grp_general",
      name: "General Team",
      description: "Company-wide announcements & daily sync",
      members: ["Super Admin", "Arjun Mehta", "Priya Sharma", "Sneha Gupta"],
      linkedLeadId: null,
      createdAt: "2026-12-10T09:00:00.000Z",
    },
  ],
  messages: [
    {
      id: "msg_1",
      groupId: "grp_general",
      sender: "Super Admin",
      role: "Admin",
      text: "Welcome to SmartWebLens internal team chat synced with Supabase!",
      tag: "Update",
      createdAt: "2026-12-21T06:00:00.000Z",
    },
  ],
  notices: [
    {
      id: "not_1",
      title: "Monthly Team Review — Saturday 4:00 PM",
      category: "Event",
      audience: "All",
      pinned: true,
      body: "All employees and interns should prepare a progress update.",
      author: "Super Admin",
      createdAt: "2026-12-21T04:00:00.000Z",
    },
  ],
  activity: [
    {
      id: "act_1",
      actor: "Super Admin",
      type: "System",
      message: "SmartWebLens Supabase database initialized.",
      createdAt: "2026-12-21T06:00:00.000Z",
    },
  ],
};

