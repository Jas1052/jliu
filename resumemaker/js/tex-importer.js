import { createBlankResume, makeId } from './state.js';

function cleanLatexText(str) {
  return String(str || '')
    .replace(/\\textbf\{([^{}]*)\}/g, '**$1**')
    .replace(/\\textit\{([^{}]*)\}/g, '*$1*')
    .replace(/\\emph\{([^{}]*)\}/g, '*$1*')
    .replace(/\\href\{[^{}]*\}\{([^{}]*)\}/g, '$1')
    .replace(/\\textbackslash\{\}/g, '\\')
    .replace(/\\&/g, '&')
    .replace(/\\%/g, '%')
    .replace(/\\\$/g, '$')
    .replace(/\\#/g, '#')
    .replace(/\\_/g, '_')
    .replace(/\\\{/g, '{')
    .replace(/\\\}/g, '}')
    .replace(/\\textasciitilde\{\}/g, '~')
    .replace(/\\textasciicircum\{\}/g, '^')
    .replace(/--/g, '-')
    .replace(/\\\\(\[[^\]]*\])?/g, '')
    .replace(/\\par\b/g, '')
    .replace(/\\vspace\*?\{[^{}]*\}/g, '')
    .replace(/\\hspace\*?\{[^{}]*\}/g, '')
    .replace(/\\color\{[^{}]*\}/g, '')
    .replace(/\\(Huge|LARGE|Large|large|normalsize|small|footnotesize|scshape|bfseries|itshape|MakeUppercase)\b/g, '')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripInlineMarkers(str) {
  return cleanLatexText(str).replace(/\*\*/g, '').replace(/\*/g, '').trim();
}

export function importLatex(texSource) {
  const data = createBlankResume();
  data.experience = [];
  data.education = [];
  data.projects = [];
  data.skills = [];

  const bodyMatch = texSource.match(/\\begin\{document\}([\s\S]*?)\\end\{document\}/);
  const body = bodyMatch ? bodyMatch[1] : texSource;

  // Split by section headers (\header{...}, \resumeSection{...}, \section*{...}, \section{...})
  const headerRegex = /\\(?:header|resumeSection|section\*?)\{([^{}]+)\}/g;
  const sections = [];
  let match;
  let lastIdx = 0;
  let lastTitle = '__HEADER__';

  while ((match = headerRegex.exec(body)) !== null) {
    sections.push({ title: lastTitle, content: body.slice(lastIdx, match.index) });
    lastTitle = stripInlineMarkers(match[1]);
    lastIdx = headerRegex.lastIndex;
  }
  sections.push({ title: lastTitle, content: body.slice(lastIdx) });

  // Parse profile header
  const headerBlock = sections[0]?.content || '';
  parseHeader(headerBlock, data);

  const detectedOrder = [];

  for (let i = 1; i < sections.length; i += 1) {
    const sec = sections[i];
    const lower = sec.title.toLowerCase();

    if (lower.includes('summary') || lower.includes('objective') || lower.includes('profile')) {
      data.basics.summary = cleanLatexText(sec.content);
      data.meta.sectionVisibility.summary = Boolean(data.basics.summary);
      data.meta.sectionTitles.summary = sec.title;
      detectedOrder.push('summary');
    } else if (lower.includes('experience') || lower.includes('employment') || lower.includes('work')) {
      data.experience = parseExperienceSection(sec.content);
      data.meta.sectionVisibility.experience = true;
      data.meta.sectionTitles.experience = sec.title;
      detectedOrder.push('experience');
    } else if (lower.includes('project')) {
      data.projects = parseProjectsSection(sec.content);
      data.meta.sectionVisibility.projects = data.projects.length > 0;
      data.meta.sectionTitles.projects = sec.title;
      detectedOrder.push('projects');
    } else if (lower.includes('education')) {
      data.education = parseEducationSection(sec.content);
      data.meta.sectionVisibility.education = true;
      data.meta.sectionTitles.education = sec.title;
      detectedOrder.push('education');
    } else if (lower.includes('skill') || lower.includes('technolog')) {
      data.skills = parseSkillsSection(sec.content);
      data.meta.sectionVisibility.skills = true;
      data.meta.sectionTitles.skills = sec.title;
      detectedOrder.push('skills');
    }
  }

  for (const key of ['summary', 'experience', 'projects', 'education', 'skills']) {
    if (!detectedOrder.includes(key)) detectedOrder.push(key);
  }
  data.meta.sectionOrder = detectedOrder;

  if (data.experience.length === 0) {
    data.experience = createBlankResume().experience;
  }
  if (data.education.length === 0) {
    data.education = createBlankResume().education;
  }
  if (data.skills.length === 0) {
    data.skills = createBlankResume().skills;
  }

  return data;
}

function parseHeader(block, data) {
  const rawLines = block
    .split('\n')
    .map((l) => l.replace(/%.*$/, '').trim())
    .filter((l) => l && !l.startsWith('\\begin{') && !l.startsWith('\\end{') && !l.startsWith('\\vspace'));

  for (const line of rawLines) {
    if (!data.basics.name && /\\(Huge|LARGE|Large)/i.test(line)) {
      data.basics.name = stripInlineMarkers(line);
      continue;
    }

    // Extract email, phone, website, linkedin, github from contact lines
    const emailMatch = line.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    if (emailMatch && !data.basics.email) data.basics.email = emailMatch[0];

    const phoneMatch = line.match(/(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4})/);
    if (phoneMatch && !data.basics.phone) data.basics.phone = phoneMatch[0];

    const hrefRegex = /\\href\{([^{}]*)\}\{([^{}]*)\}/g;
    let hrefMatch;
    while ((hrefMatch = hrefRegex.exec(line)) !== null) {
      const target = hrefMatch[1].trim();
      const label = stripInlineMarkers(hrefMatch[2]);
      const combined = `${target} ${label}`.toLowerCase();
      if (combined.includes('mailto:')) {
        if (!data.basics.email) data.basics.email = target.replace(/^mailto:/i, '');
      } else if (combined.includes('linkedin.com')) {
        data.basics.linkedin = target.replace(/^https?:\/\/(www\.)?/i, '');
      } else if (combined.includes('github.com')) {
        data.basics.github = target.replace(/^https?:\/\/(www\.)?/i, '');
      } else if (!data.basics.website) {
        data.basics.website = (label || target).replace(/^https?:\/\//i, '');
      }
    }

    // Fallback plain domain mention if no \href
    if (!data.basics.website) {
      const domainMatch = line.match(/\b(?:www\.)?[a-z0-9-]+\.(?:com|dev|io|org|net)\b/i);
      if (
        domainMatch &&
        !domainMatch[0].includes('linkedin.com') &&
        !domainMatch[0].includes('github.com') &&
        (!data.basics.email || !data.basics.email.includes(domainMatch[0]))
      ) {
        data.basics.website = domainMatch[0];
      }
    }
  }
}

function parseExperienceSection(content) {
  const companies = [];
  let currentCompany = null;
  let currentRole = null;
  let inItemize = false;
  let itemBuffer = '';

  const flushItem = () => {
    if (itemBuffer.trim() && currentRole) {
      currentRole.bullets.push(cleanLatexText(itemBuffer));
    }
    itemBuffer = '';
  };

  const rawLines = content.split('\n');
  for (const rawLine of rawLines) {
    const line = rawLine.replace(/(?<!\\)%.*$/, '').replace(/\\\\(\[[^\]]*\])?\s*$/, '').trim();
    if (!line || /^\\vspace\*?\{[^{}]*\}$/.test(line)) continue;

    if (/^\\begin\{itemize\}/.test(line)) {
      inItemize = true;
      continue;
    }
    if (/^\\end\{itemize\}/.test(line)) {
      flushItem();
      inItemize = false;
      continue;
    }

    if (inItemize) {
      if (line.startsWith('\\item')) {
        flushItem();
        itemBuffer = line.replace(/^\\item\s*/, '');
      } else {
        itemBuffer += ` ${line}`;
      }
      continue;
    }

    // Company line: \textbf{Company} \hfill Location
    const companyMatch = line.match(/^\\textbf\{([^{}]+)\}(?:\s*\\hfill\s*(.*))?$/);
    if (companyMatch) {
      currentCompany = {
        id: makeId('exp'),
        company: stripInlineMarkers(companyMatch[1]),
        location: stripInlineMarkers(companyMatch[2] || ''),
        roles: [],
      };
      companies.push(currentCompany);
      currentRole = null;
      continue;
    }

    // Role line: \textit{Title} \hfill Dates
    const roleMatch = line.match(/^\\textit\{([^{}]+)\}(?:\s*\\hfill\s*(.*))?$/);
    if (roleMatch && currentCompany) {
      currentRole = {
        id: makeId('role'),
        title: stripInlineMarkers(roleMatch[1]),
        subtitle: '',
        dates: stripInlineMarkers(roleMatch[2] || ''),
        summary: '',
        bullets: [],
      };
      currentCompany.roles.push(currentRole);
      continue;
    }

    // Text line right after role (either subtitle/team or single-line summary like internships)
    const plain = cleanLatexText(line);
    if (plain && currentRole) {
      const looksLikeSentence = plain.endsWith('.') || plain.length > 68;
      if (!currentRole.subtitle && !looksLikeSentence && currentRole.bullets.length === 0) {
        currentRole.subtitle = stripInlineMarkers(line);
      } else {
        currentRole.summary = currentRole.summary ? `${currentRole.summary} ${plain}` : plain;
      }
    }
  }

  for (const comp of companies) {
    if (comp.roles.length === 0) {
      comp.roles.push({
        id: makeId('role'),
        title: '',
        subtitle: '',
        dates: '',
        summary: '',
        bullets: [],
      });
    }
  }

  return companies;
}

function parseProjectsSection(content) {
  const projects = [];
  let current = null;
  let inItemize = false;
  let itemBuffer = '';

  const flushItem = () => {
    if (itemBuffer.trim() && current) {
      current.bullets.push(cleanLatexText(itemBuffer));
    }
    itemBuffer = '';
  };

  for (const rawLine of content.split('\n')) {
    const line = rawLine.replace(/(?<!\\)%.*$/, '').replace(/\\\\(\[[^\]]*\])?\s*$/, '').trim();
    if (!line || /^\\vspace\*?\{[^{}]*\}$/.test(line)) continue;

    if (/^\\begin\{itemize\}/.test(line)) {
      inItemize = true;
      continue;
    }
    if (/^\\end\{itemize\}/.test(line)) {
      flushItem();
      inItemize = false;
      continue;
    }

    if (inItemize) {
      if (line.startsWith('\\item')) {
        flushItem();
        itemBuffer = line.replace(/^\\item\s*/, '');
      } else {
        itemBuffer += ` ${line}`;
      }
      continue;
    }

    if (/\\textbf\{/.test(line)) {
      const [left, right] = line.split(/\\hfill/);
      const hrefMatch = left.match(/\\href\{([^{}]*)\}/);
      const nameMatch = left.match(/\\textbf\{([^{}]+)\}/);
      const techMatch = left.match(/\\textit\{([^{}]+)\}/);
      current = {
        id: makeId('proj'),
        name: stripInlineMarkers(nameMatch ? nameMatch[1] : left),
        tech: stripInlineMarkers(techMatch ? techMatch[1] : ''),
        dates: stripInlineMarkers(right || ''),
        url: hrefMatch ? hrefMatch[1].replace(/^https?:\/\//i, '') : '',
        bullets: [],
      };
      projects.push(current);
    }
  }

  return projects;
}

function parseEducationSection(content) {
  const entries = [];
  let current = null;

  for (const rawLine of content.split('\n')) {
    const line = rawLine.replace(/(?<!\\)%.*$/, '').replace(/\\\\(\[[^\]]*\])?\s*$/, '').trim();
    if (!line || /^\\vspace\*?\{[^{}]*\}$/.test(line)) continue;

    const schoolMatch = line.match(/^\\textbf\{([^{}]+)\}(?:\s*\\hfill\s*(.*))?$/);
    if (schoolMatch) {
      current = {
        id: makeId('edu'),
        school: stripInlineMarkers(schoolMatch[1]),
        location: stripInlineMarkers(schoolMatch[2] || ''),
        degree: '',
        gpa: '',
        dates: '',
        details: '',
      };
      entries.push(current);
      continue;
    }

    if (!current) continue;

    if (!current.degree && (line.includes('\\hfill') || /bachelor|master|ph\.?d|b\.s|m\.s|gpa/i.test(line))) {
      const [left, right] = line.split(/\\hfill/);
      const gpaMatch = left.match(/GPA:\s*([0-9.]+)/i);
      if (gpaMatch) current.gpa = gpaMatch[1];
      const cleanedLeft = stripInlineMarkers(
        left.replace(/\\textit\{\s*GPA:\s*[0-9.]+\s*\}/i, '').replace(/GPA:\s*[0-9.]+/i, '')
      );
      current.degree = cleanedLeft;
      if (right) current.dates = stripInlineMarkers(right);
      continue;
    }

    const detail = stripInlineMarkers(line);
    if (detail) {
      current.details = current.details ? `${current.details}; ${detail}` : detail;
    }
  }

  return entries;
}

function parseSkillsSection(content) {
  const skills = [];
  for (const rawLine of content.split('\n')) {
    const line = rawLine.replace(/(?<!\\)%.*$/, '').trim();
    if (!line || line.startsWith('\\begin{') || line.startsWith('\\end{') || line.startsWith('\\vspace')) {
      continue;
    }
    if (line.includes('&')) {
      const [catRaw, itemsRaw] = line.split(/(?<!\\)&/);
      const category = stripInlineMarkers(catRaw).replace(/:$/, '').trim();
      const items = stripInlineMarkers(itemsRaw || '').trim();
      if (category || items) {
        skills.push({ id: makeId('skill'), category, items });
      }
    } else if (line.includes(':')) {
      const idx = line.indexOf(':');
      const category = stripInlineMarkers(line.slice(0, idx)).trim();
      const items = stripInlineMarkers(line.slice(idx + 1)).trim();
      if (category || items) {
        skills.push({ id: makeId('skill'), category, items });
      }
    }
  }
  return skills;
}
