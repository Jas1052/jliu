import { DEFAULT_SPACING, getContactItems, parseInlineSegments } from './state.js';

export function escapeLatex(text) {
  return String(text || '')
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/&/g, '\\&')
    .replace(/%/g, '\\%')
    .replace(/\$/g, '\\$')
    .replace(/#/g, '\\#')
    .replace(/_/g, '\\_')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}');
}

export function formatInlineLatex(text) {
  return parseInlineSegments(text)
    .map((seg) => {
      const escaped = escapeLatex(seg.text);
      if (seg.bold) return `\\textbf{${escaped}}`;
      if (seg.italic) return `\\textit{${escaped}}`;
      return escaped;
    })
    .join('');
}

function escapeHref(url) {
  return String(url || '')
    .replace(/%/g, '\\%')
    .replace(/#/g, '\\#');
}

function hexToRgbTuple(hex) {
  const clean = String(hex || '#1d4e89').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '29,78,137';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r},${g},${b}`;
}

function pt(val) {
  const n = Number(val);
  return `${Number.isFinite(n) ? Number(n.toFixed(1)) : 0}pt`;
}

export function generateLatex(data) {
  const { meta, basics } = data;
  const sp = { ...DEFAULT_SPACING, ...(meta.spacing || {}) };
  const template = meta.template || 'classic-latex';
  const docFontPt = meta.fontSize >= 11.2 ? '12pt' : meta.fontSize <= 10.2 ? '10pt' : '11pt';
  const marginIn = Number(meta.margin || 0.65).toFixed(2);
  const isModernSans = template === 'modern-sans';
  const isJakes = template === 'jakes-tech';
  const accentRgb = hexToRgbTuple(meta.accentColor);

  const lines = [];
  lines.push(`\\documentclass[letterpaper,${docFontPt}]{article}`);
  lines.push('\\usepackage[utf8]{inputenc}');
  lines.push('\\usepackage[T1]{fontenc}');
  lines.push('\\usepackage{lmodern}');
  lines.push(`\\usepackage[left=${marginIn}in,right=${marginIn}in,top=${marginIn}in,bottom=${marginIn}in]{geometry}`);
  lines.push('\\usepackage{enumitem}');
  lines.push('\\usepackage{tabularx}');
  lines.push('\\usepackage{xcolor}');
  lines.push('\\usepackage[hidelinks]{hyperref}');

  if (isModernSans) {
    lines.push('\\renewcommand{\\familydefault}{\\sfdefault}');
    lines.push(`\\definecolor{accent}{RGB}{${accentRgb}}`);
  }

  lines.push('');
  lines.push('\\pagestyle{empty}');
  lines.push('\\raggedright');
  lines.push('\\setlength{\\parindent}{0pt}');
  lines.push('\\setlength{\\parskip}{0pt}');

  const lineStretch = Number(meta.lineSpacing || 1.18) / 1.18;
  if (Math.abs(lineStretch - 1) > 0.02) {
    lines.push(`\\linespread{${lineStretch.toFixed(2)}}`);
  }

  lines.push('');
  if (isModernSans) {
    lines.push('\\newcommand{\\resumeSection}[1]{%');
    lines.push(`  \\vspace{${pt(sp.sectionGap)}}%`);
    lines.push('  {\\large\\bfseries\\color{accent}\\MakeUppercase{#1}}\\par%');
    lines.push('  \\vspace{2pt}%');
    lines.push('  {\\color{accent}\\hrule height 0.6pt}%');
    lines.push(`  \\vspace{${pt(sp.sectionTitleGap)}}%`);
    lines.push('}');
  } else if (isJakes) {
    lines.push('\\newcommand{\\resumeSection}[1]{%');
    lines.push(`  \\vspace{${pt(sp.sectionGap)}}%`);
    lines.push('  {\\large\\scshape\\bfseries #1}\\par%');
    lines.push('  \\vspace{1.5pt}%');
    lines.push('  \\hrule height 0.5pt%');
    lines.push(`  \\vspace{${pt(sp.sectionTitleGap)}}%`);
    lines.push('}');
  } else {
    lines.push('\\newcommand{\\resumeSection}[1]{%');
    lines.push(`  \\vspace{${pt(sp.sectionGap)}}%`);
    lines.push('  {\\large\\scshape #1}\\par%');
    lines.push('  \\vspace{2pt}%');
    lines.push('  \\hrule height 0.45pt%');
    lines.push(`  \\vspace{${pt(sp.sectionTitleGap)}}%`);
    lines.push('}');
  }

  lines.push('');
  lines.push('\\begin{document}');
  lines.push('');

  const contacts = getContactItems(basics);
  const contactTex = contacts
    .map((c) => {
      const label = escapeLatex(c.label);
      return c.href ? `\\href{${escapeHref(c.href)}}{${label}}` : label;
    })
    .join(isJakes ? ' $|$ ' : ' $\\cdot$ ');

  lines.push('%==== Profile ====%');
  if (isModernSans) {
    lines.push(`{\\Huge\\bfseries ${escapeLatex(basics.name || 'Your Name')}}\\par`);
    if (basics.headline) {
      lines.push(`\\vspace{${pt(sp.subtitleGap)}}{\\color{accent}\\normalsize ${escapeLatex(basics.headline)}}\\par`);
    }
    if (contactTex) {
      lines.push(`\\vspace{3pt}{\\small ${contactTex}}\\par`);
    }
    if (sp.headerGap > 0) lines.push(`\\vspace{${pt(sp.headerGap)}}`);
  } else {
    lines.push('\\begin{center}');
    if (isJakes) {
      lines.push(`  {\\Huge\\bfseries\\scshape ${escapeLatex(basics.name || 'Your Name')}}\\\\[3pt]`);
    } else {
      lines.push(`  {\\Huge\\scshape ${escapeLatex(basics.name || 'Your Name')}}\\\\[3pt]`);
    }
    if (basics.headline) {
      lines.push(`  {\\small\\textit{${escapeLatex(basics.headline)}}}\\\\[${pt(Math.max(1, sp.subtitleGap))}]`);
    }
    if (contactTex) {
      lines.push(`  {\\small ${contactTex}}`);
    }
    lines.push('\\end{center}');
    if (sp.headerGap > 0) lines.push(`\\vspace{${pt(sp.headerGap)}}`);
  }

  const bulletOpts = `leftmargin=${pt(sp.bulletIndent)}, topsep=${pt(sp.subtitleGap)}, itemsep=${pt(sp.bulletGap)}, parsep=0pt`;

  for (const key of meta.sectionOrder) {
    if (!meta.sectionVisibility[key]) continue;
    const title = meta.sectionTitles[key] || key;

    if (key === 'summary' && (basics.summary || '').trim()) {
      lines.push('');
      lines.push(`%==== ${title} ====%`);
      lines.push(`\\resumeSection{${escapeLatex(title)}}`);
      lines.push(`${formatInlineLatex(basics.summary.trim())}\\par`);
    }

    if (key === 'experience' && data.experience.length > 0) {
      const nonEmpty = data.experience.filter(
        (exp) =>
          exp.company.trim() ||
          exp.roles.some((r) => r.title.trim() || r.subtitle.trim() || r.summary.trim() || r.bullets.some((b) => b.trim()))
      );
      if (nonEmpty.length === 0) continue;

      lines.push('');
      lines.push(`%==== ${title} ====%`);
      lines.push(`\\resumeSection{${escapeLatex(title)}}`);

      nonEmpty.forEach((exp, expIdx) => {
        const companyLine = exp.location.trim()
          ? `\\textbf{${escapeLatex(exp.company)}} \\hfill ${escapeLatex(exp.location)}\\\\`
          : `\\textbf{${escapeLatex(exp.company)}}\\\\`;
        lines.push(companyLine);

        exp.roles.forEach((role, roleIdx) => {
          const titlePart = role.title.trim() ? `\\textit{${escapeLatex(role.title)}}` : '';
          const datesPart = role.dates.trim() ? escapeLatex(role.dates) : '';
          if (titlePart || datesPart) {
            lines.push(datesPart ? `${titlePart} \\hfill ${datesPart}\\\\` : `${titlePart}\\\\`);
          }
          if (role.subtitle.trim()) {
            if (sp.subtitleGap > 0) lines.push(`\\vspace{${pt(sp.subtitleGap * 0.5)}}`);
            lines.push(`${escapeLatex(role.subtitle)}\\\\`);
          }
          if (role.summary.trim()) {
            if (sp.subtitleGap > 0) lines.push(`\\vspace{${pt(sp.subtitleGap * 0.5)}}`);
            lines.push(`${formatInlineLatex(role.summary.trim())}\\par`);
          }

          const cleanBullets = role.bullets.map((b) => b.trim()).filter(Boolean);
          if (cleanBullets.length > 0) {
            lines.push(`\\begin{itemize}[${bulletOpts}]`);
            for (const bullet of cleanBullets) {
              lines.push(`  \\item ${formatInlineLatex(bullet)}`);
            }
            lines.push('\\end{itemize}');
          }

          if (roleIdx < exp.roles.length - 1 && sp.roleGap > 0) {
            lines.push(`\\vspace{${pt(sp.roleGap)}}`);
          }
        });

        if (expIdx < nonEmpty.length - 1 && sp.entryGap > 0) {
          lines.push(`\\vspace{${pt(sp.entryGap)}}`);
        }
      });
    }

    if (key === 'projects' && data.projects.length > 0) {
      const nonEmpty = data.projects.filter(
        (p) => p.name.trim() || p.tech.trim() || p.bullets.some((b) => b.trim())
      );
      if (nonEmpty.length === 0) continue;

      lines.push('');
      lines.push(`%==== ${title} ====%`);
      lines.push(`\\resumeSection{${escapeLatex(title)}}`);

      nonEmpty.forEach((proj, idx) => {
        const nameTex = proj.url.trim()
          ? `\\href{${escapeHref(/^https?:\/\//i.test(proj.url) ? proj.url : `https://${proj.url}`)}}{\\textbf{${escapeLatex(proj.name)}}}`
          : `\\textbf{${escapeLatex(proj.name)}}`;
        const techTex = proj.tech.trim() ? ` $|$ \\textit{${escapeLatex(proj.tech)}}` : '';
        const dateTex = proj.dates.trim() ? ` \\hfill ${escapeLatex(proj.dates)}` : '';
        lines.push(`${nameTex}${techTex}${dateTex}\\\\`);

        const cleanBullets = proj.bullets.map((b) => b.trim()).filter(Boolean);
        if (cleanBullets.length > 0) {
          lines.push(`\\begin{itemize}[${bulletOpts}]`);
          for (const bullet of cleanBullets) {
            lines.push(`  \\item ${formatInlineLatex(bullet)}`);
          }
          lines.push('\\end{itemize}');
        }
        if (idx < nonEmpty.length - 1 && sp.entryGap > 0) {
          lines.push(`\\vspace{${pt(sp.entryGap)}}`);
        }
      });
    }

    if (key === 'education' && data.education.length > 0) {
      const nonEmpty = data.education.filter((e) => e.school.trim() || e.degree.trim());
      if (nonEmpty.length === 0) continue;

      lines.push('');
      lines.push(`%==== ${title} ====%`);
      lines.push(`\\resumeSection{${escapeLatex(title)}}`);

      nonEmpty.forEach((edu, idx) => {
        const schoolLine = edu.location.trim()
          ? `\\textbf{${escapeLatex(edu.school)}} \\hfill ${escapeLatex(edu.location)}\\\\`
          : `\\textbf{${escapeLatex(edu.school)}}\\\\`;
        lines.push(schoolLine);

        const degreeParts = [];
        if (edu.degree.trim()) degreeParts.push(escapeLatex(edu.degree));
        if (edu.gpa.trim()) degreeParts.push(`\\textit{GPA: ${escapeLatex(edu.gpa)}}`);
        const leftDegree = degreeParts.join(' ');
        const datesPart = edu.dates.trim() ? escapeLatex(edu.dates) : '';
        if (leftDegree || datesPart) {
          lines.push(datesPart ? `${leftDegree} \\hfill ${datesPart}\\\\` : `${leftDegree}\\\\`);
        }
        if (edu.details.trim()) {
          if (sp.subtitleGap > 0) lines.push(`\\vspace{${pt(sp.subtitleGap * 0.5)}}`);
          lines.push(`\\textit{${escapeLatex(edu.details)}}\\par`);
        }
        if (idx < nonEmpty.length - 1 && sp.entryGap > 0) {
          lines.push(`\\vspace{${pt(sp.entryGap)}}`);
        }
      });
    }

    if (key === 'skills' && data.skills.length > 0) {
      const nonEmpty = data.skills.filter((s) => s.category.trim() || s.items.trim());
      if (nonEmpty.length === 0) continue;

      lines.push('');
      lines.push(`%==== ${title} ====%`);
      lines.push(`\\resumeSection{${escapeLatex(title)}}`);
      lines.push('\\begin{tabularx}{\\textwidth}{@{}l X@{}}');
      nonEmpty.forEach((skill, idx) => {
        const cat = skill.category.trim() ? `\\textbf{${escapeLatex(skill.category)}:}` : '';
        const items = escapeLatex(skill.items.trim());
        const rowEnd = idx < nonEmpty.length - 1 && sp.skillGap > 0 ? `\\\\[${pt(sp.skillGap)}]` : '\\\\';
        lines.push(`  ${cat} & ${items} ${rowEnd}`);
      });
      lines.push('\\end{tabularx}');
    }
  }

  lines.push('');
  lines.push('\\end{document}');
  lines.push('');
  return lines.join('\n');
}
