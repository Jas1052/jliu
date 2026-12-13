import { DEFAULT_SPACING, getContactItems, parseInlineSegments } from './state.js';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderInlineHtml(text) {
  return parseInlineSegments(text)
    .map((seg) => {
      const safe = escapeHtml(seg.text);
      if (seg.bold) return `<strong>${safe}</strong>`;
      if (seg.italic) return `<em>${safe}</em>`;
      return safe;
    })
    .join('');
}

export function renderResumePreview(container, data) {
  const { meta, basics } = data;
  const sp = { ...DEFAULT_SPACING, ...(meta.spacing || {}) };
  const template = meta.template || 'classic-latex';
  const isJakes = template === 'jakes-tech';

  const sheet = document.createElement('div');
  sheet.className = `resume-sheet tpl-${template}`;
  sheet.style.setProperty('--rm-font-size', `${meta.fontSize}pt`);
  sheet.style.setProperty('--rm-margin', `${meta.margin}in`);
  sheet.style.setProperty('--rm-line-height', String(meta.lineSpacing));
  sheet.style.setProperty('--rm-accent', meta.accentColor || '#1d4e89');
  sheet.style.setProperty('--rm-header-gap', `${sp.headerGap}pt`);
  sheet.style.setProperty('--rm-section-gap', `${sp.sectionGap}pt`);
  sheet.style.setProperty('--rm-section-title-gap', `${sp.sectionTitleGap}pt`);
  sheet.style.setProperty('--rm-entry-gap', `${sp.entryGap}pt`);
  sheet.style.setProperty('--rm-role-gap', `${sp.roleGap}pt`);
  sheet.style.setProperty('--rm-subtitle-gap', `${sp.subtitleGap}pt`);
  sheet.style.setProperty('--rm-bullet-gap', `${sp.bulletGap}pt`);
  sheet.style.setProperty('--rm-bullet-indent', `${sp.bulletIndent}pt`);
  sheet.style.setProperty('--rm-skill-gap', `${sp.skillGap}pt`);

  const html = [];

  // Header / Profile
  const contacts = getContactItems(basics);
  const sep = isJakes ? ' | ' : ' \u00B7 ';
  const contactHtml = contacts
    .map((item) => {
      const label = escapeHtml(item.label);
      return item.href
        ? `<a href="${escapeHtml(item.href)}" target="_blank" rel="noopener noreferrer">${label}</a>`
        : `<span>${label}</span>`;
    })
    .join(`<span class="rs-sep">${sep}</span>`);

  html.push('<header class="rs-header">');
  html.push(`<h1 class="rs-name">${escapeHtml(basics.name || 'Your Name')}</h1>`);
  if ((basics.headline || '').trim()) {
    html.push(`<p class="rs-headline">${escapeHtml(basics.headline.trim())}</p>`);
  }
  if (contactHtml) {
    html.push(`<div class="rs-contact">${contactHtml}</div>`);
  }
  html.push('</header>');

  // Sections
  for (const key of meta.sectionOrder) {
    if (!meta.sectionVisibility[key]) continue;
    const title = meta.sectionTitles[key] || key;

    if (key === 'summary' && (basics.summary || '').trim()) {
      html.push('<section class="rs-section">');
      html.push(`<h2 class="rs-section-title">${escapeHtml(title)}</h2>`);
      html.push(`<p class="rs-paragraph">${renderInlineHtml(basics.summary.trim())}</p>`);
      html.push('</section>');
    }

    if (key === 'experience') {
      const validExps = data.experience.filter(
        (exp) =>
          exp.company.trim() ||
          exp.roles.some(
            (r) =>
              r.title.trim() ||
              r.subtitle.trim() ||
              r.summary.trim() ||
              r.bullets.some((b) => b.trim())
          )
      );
      if (validExps.length === 0) continue;

      html.push('<section class="rs-section">');
      html.push(`<h2 class="rs-section-title">${escapeHtml(title)}</h2>`);

      for (const exp of validExps) {
        html.push('<div class="rs-entry">');
        html.push('<div class="rs-row rs-row-company">');
        html.push(`<span class="rs-bold">${escapeHtml(exp.company)}</span>`);
        if (exp.location.trim()) {
          html.push(`<span class="rs-right">${escapeHtml(exp.location)}</span>`);
        }
        html.push('</div>');

        for (const role of exp.roles) {
          html.push('<div class="rs-role">');
          if (role.title.trim() || role.dates.trim()) {
            html.push('<div class="rs-row">');
            html.push(`<span class="rs-italic">${escapeHtml(role.title)}</span>`);
            if (role.dates.trim()) {
              html.push(`<span class="rs-right">${escapeHtml(role.dates)}</span>`);
            }
            html.push('</div>');
          }
          if (role.subtitle.trim()) {
            html.push(
              `<div class="rs-subtitle">${escapeHtml(role.subtitle.trim())}</div>`
            );
          }
          if (role.summary.trim()) {
            html.push(
              `<p class="rs-paragraph">${renderInlineHtml(role.summary.trim())}</p>`
            );
          }
          const cleanBullets = role.bullets.map((b) => b.trim()).filter(Boolean);
          if (cleanBullets.length > 0) {
            html.push('<ul class="rs-bullets">');
            for (const b of cleanBullets) {
              html.push(`<li>${renderInlineHtml(b)}</li>`);
            }
            html.push('</ul>');
          }
          html.push('</div>');
        }
        html.push('</div>');
      }

      html.push('</section>');
    }

    if (key === 'projects') {
      const validProjs = data.projects.filter(
        (p) => p.name.trim() || p.tech.trim() || p.bullets.some((b) => b.trim())
      );
      if (validProjs.length === 0) continue;

      html.push('<section class="rs-section">');
      html.push(`<h2 class="rs-section-title">${escapeHtml(title)}</h2>`);

      for (const proj of validProjs) {
        html.push('<div class="rs-entry">');
        html.push('<div class="rs-row">');
        const namePart = proj.url.trim()
          ? `<a class="rs-bold" href="${escapeHtml(/^https?:\/\//i.test(proj.url) ? proj.url : `https://${proj.url}`)}" target="_blank" rel="noopener noreferrer">${escapeHtml(proj.name)}</a>`
          : `<span class="rs-bold">${escapeHtml(proj.name)}</span>`;
        const techPart = proj.tech.trim()
          ? `<span class="rs-sep"> | </span><span class="rs-italic">${escapeHtml(proj.tech)}</span>`
          : '';
        html.push(`<span>${namePart}${techPart}</span>`);
        if (proj.dates.trim()) {
          html.push(`<span class="rs-right">${escapeHtml(proj.dates)}</span>`);
        }
        html.push('</div>');

        const cleanBullets = proj.bullets.map((b) => b.trim()).filter(Boolean);
        if (cleanBullets.length > 0) {
          html.push('<ul class="rs-bullets">');
          for (const b of cleanBullets) {
            html.push(`<li>${renderInlineHtml(b)}</li>`);
          }
          html.push('</ul>');
        }
        html.push('</div>');
      }

      html.push('</section>');
    }

    if (key === 'education') {
      const validEdus = data.education.filter((e) => e.school.trim() || e.degree.trim());
      if (validEdus.length === 0) continue;

      html.push('<section class="rs-section">');
      html.push(`<h2 class="rs-section-title">${escapeHtml(title)}</h2>`);

      for (const edu of validEdus) {
        html.push('<div class="rs-entry">');
        html.push('<div class="rs-row">');
        html.push(`<span class="rs-bold">${escapeHtml(edu.school)}</span>`);
        if (edu.location.trim()) {
          html.push(`<span class="rs-right">${escapeHtml(edu.location)}</span>`);
        }
        html.push('</div>');

        if (edu.degree.trim() || edu.gpa.trim() || edu.dates.trim()) {
          const gpaHtml = edu.gpa.trim()
            ? `${edu.degree.trim() ? ' ' : ''}<span class="rs-italic">GPA: ${escapeHtml(edu.gpa.trim())}</span>`
            : '';
          html.push('<div class="rs-row">');
          html.push(`<span>${escapeHtml(edu.degree.trim())}${gpaHtml}</span>`);
          if (edu.dates.trim()) {
            html.push(`<span class="rs-right">${escapeHtml(edu.dates)}</span>`);
          }
          html.push('</div>');
        }

        if (edu.details.trim()) {
          html.push(`<div class="rs-italic">${escapeHtml(edu.details.trim())}</div>`);
        }
        html.push('</div>');
      }

      html.push('</section>');
    }

    if (key === 'skills') {
      const validSkills = data.skills.filter((s) => s.category.trim() || s.items.trim());
      if (validSkills.length === 0) continue;

      html.push('<section class="rs-section">');
      html.push(`<h2 class="rs-section-title">${escapeHtml(title)}</h2>`);
      html.push('<table class="rs-skills-table"><tbody>');
      for (const s of validSkills) {
        const cat = s.category.trim() ? `${escapeHtml(s.category.trim())}:` : '';
        html.push('<tr>');
        html.push(`<td class="rs-skill-cat">${cat}</td>`);
        html.push(`<td class="rs-skill-items">${renderInlineHtml(s.items.trim())}</td>`);
        html.push('</tr>');
      }
      html.push('</tbody></table>');
      html.push('</section>');
    }
  }

  sheet.innerHTML = html.join('');
  container.replaceChildren(sheet);
  return sheet;
}
