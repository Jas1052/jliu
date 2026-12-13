export const STORAGE_KEY = 'jasonjliu-resumemaker-v1';

export const TEMPLATES = [
  {
    id: 'classic-latex',
    name: 'Classic LaTeX',
    description: 'Latin Modern Roman with small-caps headers and classic academic/tech rules.',
  },
  {
    id: 'jakes-tech',
    name: "Jake's Tech",
    description: 'High-density single-column SWE layout with crisp dividers and tight vertical rhythm.',
  },
  {
    id: 'modern-sans',
    name: 'Modern Sans',
    description: 'Clean Latin Modern Sans typography with subtle architectural slate accents.',
  },
];

let uidCounter = 1;
export function makeId(prefix = 'id') {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter.toString(36)}`;
}

export const DEFAULT_SPACING = {
  headerGap: 4,
  sectionGap: 8,
  sectionTitleGap: 5.5,
  entryGap: 6,
  roleGap: 4.5,
  subtitleGap: 1.5,
  bulletGap: 1.5,
  bulletIndent: 15,
  skillGap: 1.5,
};

export const SPACING_PRESETS = {
  compact: {
    label: 'Compact',
    fontSize: 10.0,
    margin: 0.5,
    lineSpacing: 1.12,
    spacing: {
      headerGap: 2,
      sectionGap: 5,
      sectionTitleGap: 3.5,
      entryGap: 4,
      roleGap: 3,
      subtitleGap: 0.5,
      bulletGap: 0.5,
      bulletIndent: 13,
      skillGap: 0.5,
    },
  },
  balanced: {
    label: 'Balanced',
    fontSize: 10.5,
    margin: 0.65,
    lineSpacing: 1.18,
    spacing: { ...DEFAULT_SPACING },
  },
  spacious: {
    label: 'Spacious',
    fontSize: 11.0,
    margin: 0.75,
    lineSpacing: 1.24,
    spacing: {
      headerGap: 8,
      sectionGap: 12,
      sectionTitleGap: 7.5,
      entryGap: 9,
      roleGap: 7,
      subtitleGap: 3,
      bulletGap: 3,
      bulletIndent: 17,
      skillGap: 3,
    },
  },
};

export function createSampleResume() {
  return {
    meta: {
      template: 'classic-latex',
      fontSize: 10.5,
      margin: 0.65,
      lineSpacing: 1.18,
      accentColor: '#1d4e89',
      spacing: { ...DEFAULT_SPACING },
      sectionOrder: ['summary', 'experience', 'projects', 'education', 'skills'],
      sectionVisibility: {
        summary: false,
        experience: true,
        projects: false,
        education: true,
        skills: true,
      },
      sectionTitles: {
        summary: 'Summary',
        experience: 'Experience',
        projects: 'Projects',
        education: 'Education',
        skills: 'Skills',
      },
    },
    basics: {
      name: 'Alex Rivera',
      headline: '',
      email: 'alex.rivera@example.com',
      phone: '555-019-2834',
      location: '',
      website: 'alexrivera.dev',
      linkedin: 'linkedin.com/in/alexrivera',
      github: 'github.com/alexrivera',
      summary:
        'Distributed systems and applied ML engineer with 6+ years building petabyte-scale data platforms, cloud inference infrastructure, and high-throughput backend services.',
    },
    experience: [
      {
        id: makeId('exp'),
        company: 'Northstar Cloud',
        location: 'San Francisco, CA',
        roles: [
          {
            id: makeId('role'),
            title: 'Staff Software Engineer',
            subtitle: 'ML Lead, Object Storage Intelligence',
            dates: 'Oct 2024 - Present',
            summary: '',
            bullets: [
              'Led inference-at-scale strategy, including applied ML and object processing platforms, to power data enrichment and agentic retrieval across O(PB) datasets.',
              'Architected lightweight in-house models for cloud-scale inference, owning end-to-end research, architecture selection, and latency budgets.',
              'Directed research into custom embeddings, automated distillation, and managed fine-tuning across generative and discriminative workloads.',
            ],
          },
          {
            id: makeId('role'),
            title: 'Senior Software Engineer',
            subtitle: 'Core Subscriptions & Growth Platform',
            dates: 'Feb 2022 - Oct 2024',
            summary: '',
            bullets: [
              'Built real-time growth and offer signal infrastructure serving **millions of QPS** and driving 8M+ net new subscribers annually.',
              'Cut p99 signal serving latency by 42% through shard-aware caching, schema redesign, and read-path consolidation in Java and C++.',
            ],
          },
        ],
      },
      {
        id: makeId('exp'),
        company: 'Meridian Systems',
        location: 'Seattle, WA',
        roles: [
          {
            id: makeId('role'),
            title: 'Software Development Engineer',
            subtitle: 'Region Automation & Orchestration',
            dates: 'Jun 2020 - Feb 2022',
            summary: '',
            bullets: [
              'Redesigned region build orchestration pipelines, cutting new cloud region turnup timelines from six months down to three weeks.',
              'Implemented DAG dependency validation and cycle detection algorithms in Java and Python backed by DynamoDB, Lambda, and S3.',
            ],
          },
        ],
      },
      {
        id: makeId('exp'),
        company: 'Harbor Financial',
        location: 'New York, NY',
        roles: [
          {
            id: makeId('role'),
            title: 'Software Engineer Intern',
            subtitle: '',
            dates: 'Jun 2019 - Aug 2019',
            summary:
              'Built a portfolio analytics service tracking multi-billion-dollar equity positions using Java, Spring, and PostgreSQL.',
            bullets: [],
          },
        ],
      },
    ],
    projects: [
      {
        id: makeId('proj'),
        name: 'VectorMesh',
        tech: 'Rust, PyTorch, gRPC',
        dates: '2025',
        url: 'github.com/alexrivera/vectormesh',
        bullets: [
          'Built a distributed approximate nearest-neighbor index supporting hybrid metadata filtering with sub-15ms p99 recall@10.',
        ],
      },
    ],
    education: [
      {
        id: makeId('edu'),
        school: 'University of Washington',
        location: 'Seattle, WA',
        degree: 'Bachelor of Science in Computer Science',
        gpa: '3.85',
        dates: 'Sept 2016 - May 2020',
        details: 'Minors: Mathematics, Business',
      },
    ],
    skills: [
      {
        id: makeId('skill'),
        category: 'Programming',
        items: 'Python, Java, C++, SQL, TypeScript, PyTorch, JAX',
      },
      {
        id: makeId('skill'),
        category: 'Machine Learning',
        items: 'Distillation, Fine-Tuning, Custom Embeddings, Model Routing, Evaluation',
      },
      {
        id: makeId('skill'),
        category: 'Distributed Systems',
        items: 'Sharding, Load Balancing, Pub/Sub, Orchestration, Latency Optimization',
      },
      {
        id: makeId('skill'),
        category: 'Cloud Infrastructure',
        items: 'GCP (Spanner, BigQuery, GCS, GCE), AWS (DynamoDB, Lambda, S3)',
      },
    ],
  };
}

export function createBlankResume() {
  const sample = createSampleResume();
  return {
    meta: sample.meta,
    basics: {
      name: '',
      headline: '',
      email: '',
      phone: '',
      location: '',
      website: '',
      linkedin: '',
      github: '',
      summary: '',
    },
    experience: [
      {
        id: makeId('exp'),
        company: '',
        location: '',
        roles: [
          {
            id: makeId('role'),
            title: '',
            subtitle: '',
            dates: '',
            summary: '',
            bullets: [''],
          },
        ],
      },
    ],
    projects: [],
    education: [
      {
        id: makeId('edu'),
        school: '',
        location: '',
        degree: '',
        gpa: '',
        dates: '',
        details: '',
      },
    ],
    skills: [
      {
        id: makeId('skill'),
        category: 'Languages',
        items: '',
      },
    ],
  };
}

export function normalizeResumeData(raw) {
  const defaults = createSampleResume();
  if (!raw || typeof raw !== 'object') return defaults;

  // Detect standard JSON Resume / Resumake schema (`work` array instead of `experience`)
  if (Array.isArray(raw.work) && !Array.isArray(raw.experience)) {
    return convertFromJsonResume(raw);
  }

  const defaultOrder = defaults.meta.sectionOrder;
  const incomingOrder = Array.isArray(raw.meta?.sectionOrder)
    ? raw.meta.sectionOrder.filter((k) => defaultOrder.includes(k))
    : [];
  for (const key of defaultOrder) {
    if (!incomingOrder.includes(key)) incomingOrder.push(key);
  }

  const experience = Array.isArray(raw.experience)
    ? raw.experience.map((exp) => ({
        id: exp.id || makeId('exp'),
        company: String(exp.company || ''),
        location: String(exp.location || ''),
        roles: Array.isArray(exp.roles) && exp.roles.length > 0
          ? exp.roles.map((r) => ({
              id: r.id || makeId('role'),
              title: String(r.title || ''),
              subtitle: String(r.subtitle || ''),
              dates: String(r.dates || ''),
              summary: String(r.summary || ''),
              bullets: Array.isArray(r.bullets) ? r.bullets.map((b) => String(b)) : [],
            }))
          : [
              {
                id: makeId('role'),
                title: String(exp.title || ''),
                subtitle: String(exp.subtitle || ''),
                dates: String(exp.dates || ''),
                summary: String(exp.summary || ''),
                bullets: Array.isArray(exp.bullets) ? exp.bullets.map((b) => String(b)) : [],
              },
            ],
      }))
    : defaults.experience;

  const projects = Array.isArray(raw.projects)
    ? raw.projects.map((p) => ({
        id: p.id || makeId('proj'),
        name: String(p.name || ''),
        tech: String(p.tech || ''),
        dates: String(p.dates || ''),
        url: String(p.url || ''),
        bullets: Array.isArray(p.bullets) ? p.bullets.map((b) => String(b)) : [],
      }))
    : [];

  const education = Array.isArray(raw.education)
    ? raw.education.map((e) => ({
        id: e.id || makeId('edu'),
        school: String(e.school || ''),
        location: String(e.location || ''),
        degree: String(e.degree || ''),
        gpa: String(e.gpa || ''),
        dates: String(e.dates || ''),
        details: String(e.details || ''),
      }))
    : defaults.education;

  const skills = Array.isArray(raw.skills)
    ? raw.skills.map((s) => ({
        id: s.id || makeId('skill'),
        category: String(s.category || ''),
        items: String(s.items || ''),
      }))
    : defaults.skills;

  const rawSp = raw.meta?.spacing || {};
  const spacing = {
    headerGap: clampNumber(rawSp.headerGap, 0, 20, DEFAULT_SPACING.headerGap),
    sectionGap: clampNumber(rawSp.sectionGap, 2, 22, DEFAULT_SPACING.sectionGap),
    sectionTitleGap: clampNumber(rawSp.sectionTitleGap, 1.5, 14, DEFAULT_SPACING.sectionTitleGap),
    entryGap: clampNumber(rawSp.entryGap, 0, 16, DEFAULT_SPACING.entryGap),
    roleGap: clampNumber(rawSp.roleGap, 0, 14, DEFAULT_SPACING.roleGap),
    subtitleGap: clampNumber(rawSp.subtitleGap, 0, 10, DEFAULT_SPACING.subtitleGap),
    bulletGap: clampNumber(rawSp.bulletGap, 0, 8, DEFAULT_SPACING.bulletGap),
    bulletIndent: clampNumber(rawSp.bulletIndent, 8, 26, DEFAULT_SPACING.bulletIndent),
    skillGap: clampNumber(rawSp.skillGap, 0, 8, DEFAULT_SPACING.skillGap),
  };

  return {
    meta: {
      template: TEMPLATES.some((t) => t.id === raw.meta?.template)
        ? raw.meta.template
        : defaults.meta.template,
      fontSize: clampNumber(raw.meta?.fontSize, 8.5, 12.0, defaults.meta.fontSize),
      margin: clampNumber(raw.meta?.margin, 0.35, 1.0, defaults.meta.margin),
      lineSpacing: clampNumber(raw.meta?.lineSpacing, 1.02, 1.4, defaults.meta.lineSpacing),
      accentColor:
        typeof raw.meta?.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.meta.accentColor)
          ? raw.meta.accentColor
          : defaults.meta.accentColor,
      spacing,
      sectionOrder: incomingOrder,
      sectionVisibility: {
        ...defaults.meta.sectionVisibility,
        ...(raw.meta?.sectionVisibility || {}),
      },
      sectionTitles: {
        ...defaults.meta.sectionTitles,
        ...(raw.meta?.sectionTitles || {}),
      },
    },
    basics: {
      ...defaults.basics,
      ...(raw.basics || {}),
    },
    experience,
    projects,
    education,
    skills,
  };
}

function convertFromJsonResume(raw) {
  const base = createBlankResume();
  const b = raw.basics || {};
  base.basics.name = b.name || '';
  base.basics.email = b.email || '';
  base.basics.phone = b.phone || '';
  base.basics.website = (b.website || b.url || '').replace(/^https?:\/\//i, '');
  base.basics.location =
    typeof b.location === 'string'
      ? b.location
      : b.location?.address || [b.location?.city, b.location?.region].filter(Boolean).join(', ');
  base.basics.summary = b.summary || '';

  if (Array.isArray(b.profiles)) {
    for (const p of b.profiles) {
      const net = String(p.network || '').toLowerCase();
      const url = String(p.url || '').replace(/^https?:\/\//i, '');
      if (net.includes('linkedin') && url) base.basics.linkedin = url;
      if (net.includes('github') && url) base.basics.github = url;
    }
  }

  if (Array.isArray(raw.work) && raw.work.length > 0) {
    base.experience = raw.work.map((w) => ({
      id: makeId('exp'),
      company: w.company || w.name || '',
      location: w.location || '',
      roles: [
        {
          id: makeId('role'),
          title: w.position || '',
          subtitle: '',
          dates: [w.startDate, w.endDate].filter(Boolean).join(' - '),
          summary: w.summary || '',
          bullets: Array.isArray(w.highlights) ? w.highlights : [],
        },
      ],
    }));
  }

  if (Array.isArray(raw.education) && raw.education.length > 0) {
    base.education = raw.education.map((e) => ({
      id: makeId('edu'),
      school: e.institution || '',
      location: e.location || '',
      degree: [e.studyType, e.area].filter(Boolean).join(' in '),
      gpa: e.gpa || e.score || '',
      dates: [e.startDate, e.endDate].filter(Boolean).join(' - '),
      details: Array.isArray(e.courses) ? e.courses.join(', ') : '',
    }));
  }

  if (Array.isArray(raw.projects) && raw.projects.length > 0) {
    base.meta.sectionVisibility.projects = true;
    base.projects = raw.projects.map((p) => ({
      id: makeId('proj'),
      name: p.name || '',
      tech: Array.isArray(p.keywords) ? p.keywords.join(', ') : '',
      dates: [p.startDate, p.endDate].filter(Boolean).join(' - '),
      url: (p.url || '').replace(/^https?:\/\//i, ''),
      bullets: Array.isArray(p.highlights)
        ? p.highlights
        : p.description
          ? [p.description]
          : [],
    }));
  }

  if (Array.isArray(raw.skills) && raw.skills.length > 0) {
    base.skills = raw.skills.map((s) => ({
      id: makeId('skill'),
      category: s.name || '',
      items: Array.isArray(s.keywords) ? s.keywords.join(', ') : '',
    }));
  }

  if (base.basics.summary) {
    base.meta.sectionVisibility.summary = true;
  }

  return base;
}

function clampNumber(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function loadSavedResume() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSampleResume();
    return normalizeResumeData(JSON.parse(raw));
  } catch (_) {
    return createSampleResume();
  }
}

export function saveResume(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (_) {
    // Ignore storage quota errors in restricted browsers.
  }
}

export function parseInlineSegments(text) {
  // Parses **bold** and *italic* into flat segments: [{ text, bold, italic }]
  const input = String(text || '');
  const segments = [];
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match;

  while ((match = tokenRegex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: input.slice(lastIndex, match.index), bold: false, italic: false });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      segments.push({ text: token.slice(2, -2), bold: true, italic: false });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      segments.push({ text: token.slice(1, -1), bold: false, italic: true });
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({ text: input.slice(lastIndex), bold: false, italic: false });
  }

  return segments.length > 0 ? segments : [{ text: '', bold: false, italic: false }];
}

export function getContactItems(basics) {
  const items = [];
  const email = (basics.email || '').trim();
  const phone = (basics.phone || '').trim();
  const location = (basics.location || '').trim();
  const website = (basics.website || '').trim();
  const linkedin = (basics.linkedin || '').trim();
  const github = (basics.github || '').trim();

  if (email) {
    items.push({ label: email, href: `mailto:${email}` });
  }
  if (phone) {
    items.push({ label: phone, href: null });
  }
  if (location) {
    items.push({ label: location, href: null });
  }
  if (website) {
    const clean = website.replace(/^https?:\/\//i, '').replace(/\/$/, '');
    items.push({ label: clean, href: /^https?:\/\//i.test(website) ? website : `https://${clean}` });
  }
  if (linkedin) {
    const clean = linkedin.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
    items.push({ label: clean, href: /^https?:\/\//i.test(linkedin) ? linkedin : `https://${clean}` });
  }
  if (github) {
    const clean = github.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
    items.push({ label: clean, href: /^https?:\/\//i.test(github) ? github : `https://${clean}` });
  }
  return items;
}
