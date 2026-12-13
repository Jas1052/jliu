import {
  DEFAULT_SPACING,
  SPACING_PRESETS,
  TEMPLATES,
  createBlankResume,
  createSampleResume,
  loadSavedResume,
  makeId,
  normalizeResumeData,
  saveResume,
} from './state.js';
import { generateLatex } from './tex-generator.js';
import { importLatex } from './tex-importer.js';
import { generatePdf } from './pdf-generator.js';
import { renderResumePreview } from './preview.js';

const THEME_KEY = 'jasonjliu-resumemaker-theme';
const TABS = [
  { id: 'profile', label: 'Profile' },
  { id: 'experience', label: 'Experience' },
  { id: 'education', label: 'Education' },
  { id: 'skills', label: 'Skills' },
  { id: 'projects', label: 'Projects' },
  { id: 'layout', label: 'Layout' },
];

let state = loadSavedResume();
let activeTab = 'experience';
let previewMode = 'paper'; // 'paper' | 'tex'
let zoomMode = 'fit'; // 'fit' | '100'
let mobilePane = 'editor'; // 'editor' | 'preview'
let toastTimer = null;
let saveTimer = null;

// DOM refs
const root = document.documentElement;
const workspaceEl = document.getElementById('workspace');
const templateSelectEl = document.getElementById('template-select');
const sectionTabsEl = document.getElementById('section-tabs');
const editorScrollEl = document.getElementById('editor-scroll');
const previewCanvasEl = document.getElementById('preview-canvas');
const scaleOuterEl = document.getElementById('sheet-scale-outer');
const scaleInnerEl = document.getElementById('sheet-scale-inner');
const sheetHostEl = document.getElementById('sheet-host');
const texViewEl = document.getElementById('tex-view');
const texCodeEl = document.getElementById('tex-code');
const pagePillEl = document.getElementById('page-pill');
const zoomBtnEl = document.getElementById('btn-zoom-toggle');
const copyTexBtnEl = document.getElementById('btn-copy-tex');
const downloadTexBtnEl = document.getElementById('btn-download-tex');
const downloadPdfBtnEl = document.getElementById('btn-download-pdf');
const downloadJsonBtnEl = document.getElementById('btn-download-json');
const importJsonBtnEl = document.getElementById('btn-import-json');
const moreToggleEl = document.getElementById('btn-more-toggle');
const moreMenuEl = document.getElementById('more-menu');
const fileJsonInputEl = document.getElementById('file-import-json');
const fileTexInputEl = document.getElementById('file-import-tex');
const themeToggleEl = document.getElementById('btn-theme-toggle');
const toastEl = document.getElementById('toast');

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('is-visible');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('is-visible');
  }, 2600);
}

function fileSlug(name) {
  const clean = String(name || 'Resume')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return clean ? `${clean}_Resume` : 'Resume';
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveResume(state), 200);
}

/* ============================================================================
   Preview, Scaling & LaTeX Sync
   ============================================================================ */

function updateSheetScale() {
  const sheet = sheetHostEl.firstElementChild;
  if (!sheet) return;

  const sheetW = 816;
  const rawH = Math.max(1056, sheet.scrollHeight);
  const hasOverflow = rawH > 1068;

  scaleInnerEl.classList.toggle('has-overflow', hasOverflow);
  const estPages = Math.max(1, Math.ceil((rawH - 12) / 1056));
  pagePillEl.textContent =
    estPages === 1 ? '1 page' : `${estPages} pages (overflows 1 page)`;
  pagePillEl.classList.toggle('is-overflow', estPages > 1);

  const availW = Math.max(280, previewCanvasEl.clientWidth - 48);
  const scale = zoomMode === '100' ? 1 : Math.min(1, availW / sheetW);

  scaleInnerEl.style.width = `${sheetW}px`;
  scaleInnerEl.style.height = `${rawH}px`;
  scaleInnerEl.style.transform = `scale(${scale})`;
  scaleOuterEl.style.width = `${Math.round(sheetW * scale)}px`;
  scaleOuterEl.style.height = `${Math.round(rawH * scale)}px`;
}

function syncOutputs() {
  scheduleSave();
  renderResumePreview(sheetHostEl, state);
  texCodeEl.textContent = generateLatex(state);
  requestAnimationFrame(updateSheetScale);
}

/* ============================================================================
   Top Controls & Navigation
   ============================================================================ */

function renderTemplateSwitcher() {
  if (templateSelectEl.options.length === 0) {
    for (const tpl of TEMPLATES) {
      const opt = document.createElement('option');
      opt.value = tpl.id;
      opt.textContent = tpl.name;
      templateSelectEl.appendChild(opt);
    }
    templateSelectEl.addEventListener('change', () => {
      state.meta.template = templateSelectEl.value;
      if (activeTab === 'layout') renderEditor();
      syncOutputs();
    });
  }
  templateSelectEl.value = state.meta.template;
}

function renderSectionTabs() {
  sectionTabsEl.replaceChildren();
  for (const tab of TABS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tab-btn${activeTab === tab.id ? ' is-active' : ''}`;
    btn.id = `tab-${tab.id}`;
    btn.textContent = tab.label;
    btn.addEventListener('click', () => {
      activeTab = tab.id;
      renderSectionTabs();
      renderEditor();
      editorScrollEl.scrollTop = 0;
    });
    sectionTabsEl.appendChild(btn);
  }
}

/* ============================================================================
   Editor UI Builders
   ============================================================================ */

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'className') node.className = v;
    else if (k === 'textContent') node.textContent = v;
    else if (k === 'innerHTML') node.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v !== null && v !== undefined && v !== false) {
      node.setAttribute(k, v === true ? '' : String(v));
    }
  }
  for (const child of Array.isArray(children) ? children : [children]) {
    if (child === null || child === undefined) continue;
    node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

function makeField(label, value, onInput, { placeholder = '', type = 'text', full = false, multiline = false, rows = 2 } = {}) {
  const input = multiline
    ? el('textarea', { className: 'textarea', placeholder, rows })
    : el('input', { className: 'input', type, placeholder });
  input.value = value || '';
  input.addEventListener('input', (e) => {
    onInput(e.target.value);
    syncOutputs();
  });
  return el('div', { className: `field${full ? ' field-full' : ''}` }, [
    el('label', { textContent: label }),
    input,
  ]);
}

function makeIconBtn(svgPath, title, onClick, { danger = false, disabled = false } = {}) {
  const btn = el('button', {
    type: 'button',
    className: `btn-icon-sm${danger ? ' is-danger' : ''}`,
    title,
    'aria-label': title,
    disabled,
    innerHTML: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${svgPath}</svg>`,
  });
  btn.addEventListener('click', onClick);
  return btn;
}

const ICON_UP = '<path d="m18 15-6-6-6 6"/>';
const ICON_DOWN = '<path d="m6 9 6 6 6-6"/>';
const ICON_TRASH = '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>';

function moveItem(arr, index, delta) {
  const next = index + delta;
  if (next < 0 || next >= arr.length) return;
  const [item] = arr.splice(index, 1);
  arr.splice(next, 0, item);
}

function renderEditor() {
  editorScrollEl.replaceChildren();
  if (activeTab === 'profile') renderProfileEditor();
  else if (activeTab === 'experience') renderExperienceEditor();
  else if (activeTab === 'education') renderEducationEditor();
  else if (activeTab === 'skills') renderSkillsEditor();
  else if (activeTab === 'projects') renderProjectsEditor();
  else if (activeTab === 'layout') renderLayoutEditor();
}

function renderProfileEditor() {
  const b = state.basics;
  editorScrollEl.appendChild(
    el('div', { className: 'editor-header' }, [
      el('h2', { className: 'editor-title', textContent: 'Profile & Contact' }),
    ])
  );
  editorScrollEl.appendChild(
    el('p', {
      className: 'editor-hint',
      textContent: 'Leave any field blank to omit it from the header. Links are automatically clickable in the exported PDF and LaTeX.',
    })
  );

  const card = el('div', { className: 'card' }, [
    el('div', { className: 'field-grid' }, [
      makeField('Full Name', b.name, (v) => (b.name = v), { placeholder: 'Alex Rivera', full: true }),
      makeField('Optional Headline / Subtitle', b.headline, (v) => (b.headline = v), {
        placeholder: 'Optional tagline below name',
        full: true,
      }),
      makeField('Email', b.email, (v) => (b.email = v), { placeholder: 'name@example.com', type: 'email' }),
      makeField('Phone', b.phone, (v) => (b.phone = v), { placeholder: '555-019-2834' }),
      makeField('Website', b.website, (v) => (b.website = v), { placeholder: 'yourdomain.com' }),
      makeField('Location (optional)', b.location, (v) => (b.location = v), { placeholder: 'San Francisco, CA' }),
      makeField('LinkedIn', b.linkedin, (v) => (b.linkedin = v), { placeholder: 'linkedin.com/in/username' }),
      makeField('GitHub', b.github, (v) => (b.github = v), { placeholder: 'github.com/username' }),
    ]),
  ]);
  editorScrollEl.appendChild(card);

  // Optional Summary card
  const sumToggle = el('input', { type: 'checkbox', id: 'toggle-summary' });
  sumToggle.checked = Boolean(state.meta.sectionVisibility.summary);
  sumToggle.addEventListener('change', () => {
    state.meta.sectionVisibility.summary = sumToggle.checked;
    syncOutputs();
  });

  const sumCard = el('div', { className: 'card' }, [
    el('div', { className: 'card-head' }, [
      el('label', { className: 'toggle-left', for: 'toggle-summary' }, [
        sumToggle,
        el('span', { className: 'card-title', textContent: 'Include Summary Section' }),
      ]),
    ]),
    makeField('Summary', b.summary, (v) => (b.summary = v), {
      multiline: true,
      rows: 3,
      placeholder: 'Optional 2-3 sentence summary above experience.',
    }),
  ]);
  editorScrollEl.appendChild(sumCard);
}

function renderExperienceEditor() {
  const addCompanyBtn = el('button', {
    type: 'button',
    className: 'btn btn-sm',
    id: 'btn-add-company',
    textContent: '+ Add Company',
    onClick: () => {
      state.experience.push({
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
      });
      renderEditor();
      syncOutputs();
    },
  });

  editorScrollEl.appendChild(
    el('div', { className: 'editor-header' }, [
      el('h2', { className: 'editor-title', textContent: 'Experience' }),
      addCompanyBtn,
    ])
  );
  editorScrollEl.appendChild(
    el('p', {
      className: 'editor-hint',
      innerHTML: 'Supports multiple roles per company for promotions. Wrap text in <code>**bold**</code> or <code>*italic*</code> inside bullets.',
    })
  );

  state.experience.forEach((exp, expIdx) => {
    const rolesContainer = el('div');

    exp.roles.forEach((role, roleIdx) => {
      const bulletsWrap = el('div', { className: 'bullets-list' });

      role.bullets.forEach((bullet, bIdx) => {
        const ta = el('textarea', {
          className: 'textarea',
          rows: 2,
          placeholder: 'Describe measurable impact, architecture, and scale...',
        });
        ta.value = bullet;
        ta.addEventListener('input', (e) => {
          role.bullets[bIdx] = e.target.value;
          syncOutputs();
        });

        bulletsWrap.appendChild(
          el('div', { className: 'bullet-row' }, [
            ta,
            el('div', { className: 'bullet-controls' }, [
              makeIconBtn(ICON_UP, 'Move bullet up', () => {
                moveItem(role.bullets, bIdx, -1);
                renderEditor();
                syncOutputs();
              }, { disabled: bIdx === 0 }),
              makeIconBtn(ICON_DOWN, 'Move bullet down', () => {
                moveItem(role.bullets, bIdx, 1);
                renderEditor();
                syncOutputs();
              }, { disabled: bIdx === role.bullets.length - 1 }),
              makeIconBtn(ICON_TRASH, 'Remove bullet', () => {
                role.bullets.splice(bIdx, 1);
                renderEditor();
                syncOutputs();
              }, { danger: true }),
            ]),
          ])
        );
      });

      const roleActions = el('div', { className: 'card-actions' }, [
        makeIconBtn(ICON_UP, 'Move role up', () => {
          moveItem(exp.roles, roleIdx, -1);
          renderEditor();
          syncOutputs();
        }, { disabled: roleIdx === 0 }),
        makeIconBtn(ICON_DOWN, 'Move role down', () => {
          moveItem(exp.roles, roleIdx, 1);
          renderEditor();
          syncOutputs();
        }, { disabled: roleIdx === exp.roles.length - 1 }),
        exp.roles.length > 1
          ? makeIconBtn(ICON_TRASH, 'Delete role', () => {
              exp.roles.splice(roleIdx, 1);
              renderEditor();
              syncOutputs();
            }, { danger: true })
          : null,
      ]);

      const roleBox = el('div', { className: 'role-box' }, [
        el('div', { className: 'role-box-head' }, [
          el('span', { className: 'role-label', textContent: `Role ${roleIdx + 1}` }),
          roleActions,
        ]),
        el('div', { className: 'field-grid' }, [
          makeField('Role Title', role.title, (v) => (role.title = v), { placeholder: 'Senior Software Engineer' }),
          makeField('Dates', role.dates, (v) => (role.dates = v), { placeholder: 'Oct 2025 - Present' }),
          makeField('Team / Sub-role (optional)', role.subtitle, (v) => (role.subtitle = v), {
            placeholder: 'ML Lead, Google Cloud Storage (GCS)',
            full: true,
          }),
          makeField('Short Paragraph Summary (optional, e.g. for internships)', role.summary, (v) => (role.summary = v), {
            placeholder: 'Optional 1-line description instead of bullets',
            full: true,
          }),
        ]),
        el('div', { className: 'field', style: 'margin-top: 8px;' }, [
          el('label', { textContent: 'Impact Bullets' }),
          bulletsWrap,
        ]),
        el('div', { className: 'inline-footer' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            textContent: '+ Add Bullet',
            onClick: () => {
              role.bullets.push('');
              renderEditor();
              syncOutputs();
            },
          }),
        ]),
      ]);

      rolesContainer.appendChild(roleBox);
    });

    const card = el('div', { className: 'card' }, [
      el('div', { className: 'card-head' }, [
        el('h3', { className: 'card-title', textContent: exp.company.trim() || `Company ${expIdx + 1}` }),
        el('div', { className: 'card-actions' }, [
          makeIconBtn(ICON_UP, 'Move company up', () => {
            moveItem(state.experience, expIdx, -1);
            renderEditor();
            syncOutputs();
          }, { disabled: expIdx === 0 }),
          makeIconBtn(ICON_DOWN, 'Move company down', () => {
            moveItem(state.experience, expIdx, 1);
            renderEditor();
            syncOutputs();
          }, { disabled: expIdx === state.experience.length - 1 }),
          makeIconBtn(ICON_TRASH, 'Remove company', () => {
            state.experience.splice(expIdx, 1);
            renderEditor();
            syncOutputs();
          }, { danger: true }),
        ]),
      ]),
      el('div', { className: 'field-grid' }, [
        makeField('Company', exp.company, (v) => {
          exp.company = v;
        }, { placeholder: 'Google' }),
        makeField('Location (optional)', exp.location, (v) => (exp.location = v), { placeholder: 'Mountain View, CA' }),
      ]),
      rolesContainer,
      el('div', { className: 'inline-footer' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          textContent: '+ Add Role at Company',
          onClick: () => {
            exp.roles.push({
              id: makeId('role'),
              title: '',
              subtitle: '',
              dates: '',
              summary: '',
              bullets: [''],
            });
            renderEditor();
            syncOutputs();
          },
        }),
      ]),
    ]);

    editorScrollEl.appendChild(card);
  });
}

function renderEducationEditor() {
  const addBtn = el('button', {
    type: 'button',
    className: 'btn btn-sm',
    textContent: '+ Add Education',
    onClick: () => {
      state.education.push({
        id: makeId('edu'),
        school: '',
        location: '',
        degree: '',
        gpa: '',
        dates: '',
        details: '',
      });
      renderEditor();
      syncOutputs();
    },
  });

  editorScrollEl.appendChild(
    el('div', { className: 'editor-header' }, [
      el('h2', { className: 'editor-title', textContent: 'Education' }),
      addBtn,
    ])
  );

  state.education.forEach((edu, idx) => {
    editorScrollEl.appendChild(
      el('div', { className: 'card' }, [
        el('div', { className: 'card-head' }, [
          el('h3', { className: 'card-title', textContent: edu.school.trim() || `Institution ${idx + 1}` }),
          el('div', { className: 'card-actions' }, [
            makeIconBtn(ICON_UP, 'Move up', () => {
              moveItem(state.education, idx, -1);
              renderEditor();
              syncOutputs();
            }, { disabled: idx === 0 }),
            makeIconBtn(ICON_DOWN, 'Move down', () => {
              moveItem(state.education, idx, 1);
              renderEditor();
              syncOutputs();
            }, { disabled: idx === state.education.length - 1 }),
            makeIconBtn(ICON_TRASH, 'Remove education', () => {
              state.education.splice(idx, 1);
              renderEditor();
              syncOutputs();
            }, { danger: true }),
          ]),
        ]),
        el('div', { className: 'field-grid' }, [
          makeField('Institution', edu.school, (v) => (edu.school = v), { placeholder: 'University of Wisconsin-Madison' }),
          makeField('Location (optional)', edu.location, (v) => (edu.location = v), { placeholder: 'Madison, WI' }),
          makeField('Degree', edu.degree, (v) => (edu.degree = v), { placeholder: 'Bachelor of Science' }),
          makeField('Dates', edu.dates, (v) => (edu.dates = v), { placeholder: 'Sept 2017 - May 2020' }),
          makeField('GPA (optional)', edu.gpa, (v) => (edu.gpa = v), { placeholder: '3.82' }),
          makeField('Coursework / Minors / Honors', edu.details, (v) => (edu.details = v), {
            placeholder: 'Major: Computer Science; Minors: Mathematics, Business',
          }),
        ]),
      ])
    );
  });
}

function renderSkillsEditor() {
  const addBtn = el('button', {
    type: 'button',
    className: 'btn btn-sm',
    textContent: '+ Add Skill Row',
    onClick: () => {
      state.skills.push({ id: makeId('skill'), category: '', items: '' });
      renderEditor();
      syncOutputs();
    },
  });

  editorScrollEl.appendChild(
    el('div', { className: 'editor-header' }, [
      el('h2', { className: 'editor-title', textContent: 'Skills' }),
      addBtn,
    ])
  );
  editorScrollEl.appendChild(
    el('p', {
      className: 'editor-hint',
      textContent: 'Aligned cleanly in a two-column LaTeX tabular layout.',
    })
  );

  state.skills.forEach((skill, idx) => {
    editorScrollEl.appendChild(
      el('div', { className: 'card' }, [
        el('div', { className: 'card-head' }, [
          el('h3', { className: 'card-title', textContent: skill.category.trim() || `Row ${idx + 1}` }),
          el('div', { className: 'card-actions' }, [
            makeIconBtn(ICON_UP, 'Move up', () => {
              moveItem(state.skills, idx, -1);
              renderEditor();
              syncOutputs();
            }, { disabled: idx === 0 }),
            makeIconBtn(ICON_DOWN, 'Move down', () => {
              moveItem(state.skills, idx, 1);
              renderEditor();
              syncOutputs();
            }, { disabled: idx === state.skills.length - 1 }),
            makeIconBtn(ICON_TRASH, 'Remove skill row', () => {
              state.skills.splice(idx, 1);
              renderEditor();
              syncOutputs();
            }, { danger: true }),
          ]),
        ]),
        el('div', { className: 'field-grid' }, [
          makeField('Category', skill.category, (v) => (skill.category = v), { placeholder: 'Programming' }),
          makeField('Items', skill.items, (v) => (skill.items = v), {
            placeholder: 'Python, Java, C++, SQL, PyTorch, JAX',
          }),
        ]),
      ])
    );
  });
}

function renderProjectsEditor() {
  const projToggle = el('input', { type: 'checkbox', id: 'toggle-projects' });
  projToggle.checked = Boolean(state.meta.sectionVisibility.projects);
  projToggle.addEventListener('change', () => {
    state.meta.sectionVisibility.projects = projToggle.checked;
    syncOutputs();
  });

  const addBtn = el('button', {
    type: 'button',
    className: 'btn btn-sm',
    textContent: '+ Add Project',
    onClick: () => {
      state.meta.sectionVisibility.projects = true;
      state.projects.push({
        id: makeId('proj'),
        name: '',
        tech: '',
        dates: '',
        url: '',
        bullets: [''],
      });
      renderEditor();
      syncOutputs();
    },
  });

  editorScrollEl.appendChild(
    el('div', { className: 'editor-header' }, [
      el('h2', { className: 'editor-title', textContent: 'Projects' }),
      addBtn,
    ])
  );

  editorScrollEl.appendChild(
    el('div', { className: 'toggle-row', style: 'margin-bottom: 14px;' }, [
      el('label', { className: 'toggle-left', for: 'toggle-projects' }, [
        projToggle,
        el('span', { textContent: 'Show Projects section on resume' }),
      ]),
    ])
  );

  state.projects.forEach((proj, idx) => {
    const bulletsWrap = el('div', { className: 'bullets-list' });
    proj.bullets.forEach((bullet, bIdx) => {
      const ta = el('textarea', { className: 'textarea', rows: 2, placeholder: 'Key design choice or metric...' });
      ta.value = bullet;
      ta.addEventListener('input', (e) => {
        proj.bullets[bIdx] = e.target.value;
        syncOutputs();
      });
      bulletsWrap.appendChild(
        el('div', { className: 'bullet-row' }, [
          ta,
          el('div', { className: 'bullet-controls' }, [
            makeIconBtn(ICON_TRASH, 'Remove bullet', () => {
              proj.bullets.splice(bIdx, 1);
              renderEditor();
              syncOutputs();
            }, { danger: true }),
          ]),
        ])
      );
    });

    editorScrollEl.appendChild(
      el('div', { className: 'card' }, [
        el('div', { className: 'card-head' }, [
          el('h3', { className: 'card-title', textContent: proj.name.trim() || `Project ${idx + 1}` }),
          el('div', { className: 'card-actions' }, [
            makeIconBtn(ICON_UP, 'Move up', () => {
              moveItem(state.projects, idx, -1);
              renderEditor();
              syncOutputs();
            }, { disabled: idx === 0 }),
            makeIconBtn(ICON_DOWN, 'Move down', () => {
              moveItem(state.projects, idx, 1);
              renderEditor();
              syncOutputs();
            }, { disabled: idx === state.projects.length - 1 }),
            makeIconBtn(ICON_TRASH, 'Remove project', () => {
              state.projects.splice(idx, 1);
              renderEditor();
              syncOutputs();
            }, { danger: true }),
          ]),
        ]),
        el('div', { className: 'field-grid' }, [
          makeField('Project Name', proj.name, (v) => (proj.name = v), { placeholder: 'Distributed KV Store' }),
          makeField('Tech Stack', proj.tech, (v) => (proj.tech = v), { placeholder: 'Go, Raft, gRPC' }),
          makeField('Dates (optional)', proj.dates, (v) => (proj.dates = v), { placeholder: '2025' }),
          makeField('URL (optional)', proj.url, (v) => (proj.url = v), { placeholder: 'github.com/user/repo' }),
        ]),
        el('div', { className: 'field', style: 'margin-top: 8px;' }, [
          el('label', { textContent: 'Bullets' }),
          bulletsWrap,
        ]),
        el('div', { className: 'inline-footer' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            textContent: '+ Add Bullet',
            onClick: () => {
              proj.bullets.push('');
              renderEditor();
              syncOutputs();
            },
          }),
        ]),
      ])
    );
  });
}

function makeSliderRow({ id, label, hint, value, min, max, step, unit, digits = 1, onChange }) {
  const format = (v) => (digits === 0 ? `${Math.round(v)}${unit}` : `${Number(v).toFixed(digits)}${unit}`);
  const valEl = el('span', { className: 'slider-val', textContent: format(value) });
  const range = el('input', {
    type: 'range',
    id,
    min: String(min),
    max: String(max),
    step: String(step),
    value: String(value),
  });
  range.addEventListener('input', () => {
    const num = Number(range.value);
    valEl.textContent = format(num);
    onChange(num);
    syncOutputs();
  });
  return el('div', { className: 'slider-row' }, [
    el('div', { className: 'slider-head' }, [
      el('label', { for: id, textContent: label }),
      valEl,
    ]),
    hint ? el('p', { className: 'slider-hint', textContent: hint }) : null,
    range,
  ]);
}

function renderLayoutEditor() {
  const m = state.meta;
  if (!m.spacing) m.spacing = { ...DEFAULT_SPACING };
  const sp = m.spacing;

  editorScrollEl.appendChild(
    el('div', { className: 'editor-header' }, [
      el('h2', { className: 'editor-title', textContent: 'Global Layout & Spacing' }),
    ])
  );
  editorScrollEl.appendChild(
    el('p', {
      className: 'editor-hint',
      textContent: 'Fine-tune global typography and spacing across Live Preview, PDF, and LaTeX simultaneously. All settings are saved in your JSON export.',
    })
  );

  // Quick Density Presets
  const presetBtns = Object.entries(SPACING_PRESETS).map(([presetKey, preset]) =>
    el('button', {
      type: 'button',
      className: 'btn btn-sm preset-btn',
      id: `preset-${presetKey}`,
      textContent: preset.label,
      onClick: () => {
        m.fontSize = preset.fontSize;
        m.margin = preset.margin;
        m.lineSpacing = preset.lineSpacing;
        m.spacing = { ...preset.spacing };
        renderEditor();
        syncOutputs();
        showToast(`Applied ${preset.label} spacing preset`);
      },
    })
  );

  editorScrollEl.appendChild(
    el('div', { className: 'card' }, [
      el('div', { className: 'card-head' }, [
        el('h3', { className: 'card-title', textContent: 'Quick Density Presets' }),
      ]),
      el('div', { className: 'preset-row' }, presetBtns),
    ])
  );

  // Typography & Page Card
  const colorInput = el('input', { type: 'color', className: 'color-swatch', value: m.accentColor });
  const colorCodeEl = el('span', { className: 'slider-val', textContent: m.accentColor });
  colorInput.addEventListener('input', () => {
    m.accentColor = colorInput.value;
    colorCodeEl.textContent = m.accentColor;
    syncOutputs();
  });

  editorScrollEl.appendChild(
    el('div', { className: 'card' }, [
      el('div', { className: 'card-head' }, [
        el('h3', { className: 'card-title', textContent: 'Typography & Page' }),
      ]),
      makeSliderRow({
        id: 'slider-font-size',
        label: 'Base Font Size',
        value: m.fontSize,
        min: 8.5,
        max: 12.0,
        step: 0.5,
        unit: ' pt',
        digits: 1,
        onChange: (v) => (m.fontSize = v),
      }),
      makeSliderRow({
        id: 'slider-margin',
        label: 'Page Margins',
        value: m.margin,
        min: 0.35,
        max: 0.95,
        step: 0.05,
        unit: ' in',
        digits: 2,
        onChange: (v) => (m.margin = v),
      }),
      makeSliderRow({
        id: 'slider-line-height',
        label: 'Line Height',
        value: m.lineSpacing,
        min: 1.02,
        max: 1.35,
        step: 0.02,
        unit: 'x',
        digits: 2,
        onChange: (v) => (m.lineSpacing = v),
      }),
      m.template === 'modern-sans'
        ? el('div', { className: 'field' }, [
            el('label', { textContent: 'Accent Color (Modern Sans)' }),
            el('div', { className: 'color-row' }, [colorInput, colorCodeEl]),
          ])
        : null,
    ])
  );

  // Granular Spacing Controls Card
  const resetSpacingBtn = el('button', {
    type: 'button',
    className: 'btn btn-sm',
    id: 'btn-reset-spacing',
    textContent: 'Reset Defaults',
    onClick: () => {
      m.fontSize = 10.5;
      m.margin = 0.65;
      m.lineSpacing = 1.18;
      m.spacing = { ...DEFAULT_SPACING };
      renderEditor();
      syncOutputs();
      showToast('Reset spacing to defaults');
    },
  });

  editorScrollEl.appendChild(
    el('div', { className: 'card' }, [
      el('div', { className: 'card-head' }, [
        el('h3', { className: 'card-title', textContent: 'Granular Spacing' }),
        resetSpacingBtn,
      ]),
      makeSliderRow({
        id: 'slider-header-gap',
        label: 'Header Bottom Gap',
        hint: 'Space below name and contact bar before first section',
        value: sp.headerGap,
        min: 0,
        max: 18,
        step: 0.5,
        unit: ' pt',
        digits: 1,
        onChange: (v) => (sp.headerGap = v),
      }),
      makeSliderRow({
        id: 'slider-section-gap',
        label: 'Between Sections',
        hint: 'Space above Experience, Education, Skills, and Projects',
        value: sp.sectionGap,
        min: 2,
        max: 20,
        step: 0.5,
        unit: ' pt',
        digits: 1,
        onChange: (v) => (sp.sectionGap = v),
      }),
      makeSliderRow({
        id: 'slider-section-title-gap',
        label: 'Below Section Heading',
        hint: 'Space between section divider rule and first item',
        value: sp.sectionTitleGap,
        min: 1.5,
        max: 12,
        step: 0.5,
        unit: ' pt',
        digits: 1,
        onChange: (v) => (sp.sectionTitleGap = v),
      }),
      makeSliderRow({
        id: 'slider-entry-gap',
        label: 'Between Companies / Entries',
        hint: 'Space between distinct companies, projects, or schools',
        value: sp.entryGap,
        min: 0,
        max: 14,
        step: 0.5,
        unit: ' pt',
        digits: 1,
        onChange: (v) => (sp.entryGap = v),
      }),
      makeSliderRow({
        id: 'slider-role-gap',
        label: 'Between Roles (Same Company)',
        hint: 'Space between multiple roles under one employer',
        value: sp.roleGap,
        min: 0,
        max: 12,
        step: 0.5,
        unit: ' pt',
        digits: 1,
        onChange: (v) => (sp.roleGap = v),
      }),
      makeSliderRow({
        id: 'slider-subtitle-gap',
        label: 'Subtitles & Bullet Top Gap',
        hint: 'Space around team/sub-role lines and before bullet lists',
        value: sp.subtitleGap,
        min: 0,
        max: 8,
        step: 0.5,
        unit: ' pt',
        digits: 1,
        onChange: (v) => (sp.subtitleGap = v),
      }),
      makeSliderRow({
        id: 'slider-bullet-gap',
        label: 'Between Bullets',
        hint: 'Vertical space between individual bullet items',
        value: sp.bulletGap,
        min: 0,
        max: 6,
        step: 0.5,
        unit: ' pt',
        digits: 1,
        onChange: (v) => (sp.bulletGap = v),
      }),
      makeSliderRow({
        id: 'slider-bullet-indent',
        label: 'Bullet Indentation',
        hint: 'Horizontal left margin of bullet lists',
        value: sp.bulletIndent,
        min: 8,
        max: 24,
        step: 1,
        unit: ' pt',
        digits: 0,
        onChange: (v) => (sp.bulletIndent = v),
      }),
      makeSliderRow({
        id: 'slider-skill-gap',
        label: 'Between Skill Rows',
        hint: 'Vertical space between rows in the Skills table',
        value: sp.skillGap,
        min: 0,
        max: 6,
        step: 0.5,
        unit: ' pt',
        digits: 1,
        onChange: (v) => (sp.skillGap = v),
      }),
    ])
  );

  // Section order & visibility card
  const orderList = el('div');
  m.sectionOrder.forEach((key, idx) => {
    const cb = el('input', { type: 'checkbox' });
    cb.checked = Boolean(m.sectionVisibility[key]);
    cb.addEventListener('change', () => {
      m.sectionVisibility[key] = cb.checked;
      syncOutputs();
    });

    const titleInput = el('input', {
      type: 'text',
      className: 'input section-title-input',
      value: m.sectionTitles[key] || key,
      'aria-label': `Heading for ${key}`,
    });
    titleInput.addEventListener('input', (e) => {
      m.sectionTitles[key] = e.target.value;
      syncOutputs();
    });

    orderList.appendChild(
      el('div', { className: 'toggle-row' }, [
        el('div', { className: 'toggle-left' }, [cb, titleInput]),
        el('div', { className: 'card-actions' }, [
          makeIconBtn(ICON_UP, 'Move section up', () => {
            moveItem(m.sectionOrder, idx, -1);
            renderEditor();
            syncOutputs();
          }, { disabled: idx === 0 }),
          makeIconBtn(ICON_DOWN, 'Move section down', () => {
            moveItem(m.sectionOrder, idx, 1);
            renderEditor();
            syncOutputs();
          }, { disabled: idx === m.sectionOrder.length - 1 }),
        ]),
      ])
    );
  });

  editorScrollEl.appendChild(
    el('div', { className: 'card' }, [
      el('div', { className: 'card-head' }, [
        el('h3', { className: 'card-title', textContent: 'Section Order & Headings' }),
      ]),
      orderList,
    ])
  );
}

/* ============================================================================
   Event Wiring (Exports, Imports, Theme, Preview Modes)
   ============================================================================ */

// Preview mode switch (Live Preview vs LaTeX Source)
document.querySelectorAll('[data-preview-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    previewMode = btn.dataset.previewMode;
    document.querySelectorAll('[data-preview-mode]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.previewMode === previewMode);
    });
    const isTex = previewMode === 'tex';
    previewCanvasEl.classList.toggle('is-hidden', isTex);
    texViewEl.classList.toggle('is-active', isTex);
    copyTexBtnEl.hidden = !isTex;
    zoomBtnEl.hidden = isTex;
    if (!isTex) requestAnimationFrame(updateSheetScale);
  });
});

// Zoom toggle
zoomBtnEl.addEventListener('click', () => {
  zoomMode = zoomMode === 'fit' ? '100' : 'fit';
  zoomBtnEl.textContent = zoomMode === 'fit' ? 'Zoom: Fit' : 'Zoom: 100%';
  updateSheetScale();
});

// Copy LaTeX
copyTexBtnEl.addEventListener('click', async () => {
  const tex = generateLatex(state);
  try {
    await navigator.clipboard.writeText(tex);
    showToast('Copied LaTeX source to clipboard');
  } catch (_) {
    showToast('Unable to access clipboard');
  }
});

// Direct Import .json
importJsonBtnEl.addEventListener('click', () => {
  fileJsonInputEl.click();
});

// Download .json
downloadJsonBtnEl.addEventListener('click', () => {
  const filename = `${fileSlug(state.basics.name)}.json`;
  const json = JSON.stringify(state, null, 2);
  triggerDownload(new Blob([json], { type: 'application/json;charset=utf-8' }), filename);
  showToast(`Downloaded ${filename}`);
});

// Download .tex
downloadTexBtnEl.addEventListener('click', () => {
  const tex = generateLatex(state);
  const filename = `${fileSlug(state.basics.name)}.tex`;
  triggerDownload(new Blob([tex], { type: 'application/x-tex;charset=utf-8' }), filename);
  showToast(`Downloaded ${filename}`);
});

// Download .pdf
downloadPdfBtnEl.addEventListener('click', async () => {
  const origLabel = downloadPdfBtnEl.querySelector('.btn-label');
  const origHtml = origLabel ? origLabel.innerHTML : '';
  downloadPdfBtnEl.disabled = true;
  if (origLabel) origLabel.textContent = 'Building...';
  try {
    const { bytes, pageCount } = await generatePdf(state);
    const filename = `${fileSlug(state.basics.name)}.pdf`;
    triggerDownload(new Blob([bytes], { type: 'application/pdf' }), filename);
    pagePillEl.textContent =
      pageCount === 1 ? '1 page' : `${pageCount} pages (overflows 1 page)`;
    pagePillEl.classList.toggle('is-overflow', pageCount > 1);
    showToast(`Downloaded ${filename} (${pageCount} ${pageCount === 1 ? 'page' : 'pages'})`);
  } catch (err) {
    console.error(err);
    showToast(`PDF export failed: ${err.message}`);
  } finally {
    downloadPdfBtnEl.disabled = false;
    if (origLabel) origLabel.innerHTML = origHtml;
  }
});

// More options dropdown
const setMoreOpen = (open) => {
  moreMenuEl.classList.toggle('is-open', open);
  moreToggleEl.setAttribute('aria-expanded', String(open));
};

moreToggleEl.addEventListener('click', (e) => {
  e.stopPropagation();
  setMoreOpen(!moreMenuEl.classList.contains('is-open'));
});

document.addEventListener('click', (e) => {
  if (!moreMenuEl.contains(e.target) && e.target !== moreToggleEl) {
    setMoreOpen(false);
  }
});

document.getElementById('action-import-tex').addEventListener('click', () => {
  setMoreOpen(false);
  fileTexInputEl.click();
});

document.getElementById('action-load-sample').addEventListener('click', () => {
  setMoreOpen(false);
  state = createSampleResume();
  renderTemplateSwitcher();
  renderEditor();
  syncOutputs();
  showToast('Loaded sample resume');
});

document.getElementById('action-reset-blank').addEventListener('click', () => {
  setMoreOpen(false);
  state = createBlankResume();
  renderTemplateSwitcher();
  renderEditor();
  syncOutputs();
  showToast('Started blank resume');
});

fileTexInputEl.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    const imported = importLatex(text);
    imported.meta.template = state.meta.template;
    state = imported;
    renderTemplateSwitcher();
    renderEditor();
    syncOutputs();
    showToast(`Imported ${file.name}`);
  } catch (err) {
    console.error(err);
    showToast(`Could not parse ${file.name}`);
  }
});

fileJsonInputEl.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    state = normalizeResumeData(parsed);
    renderTemplateSwitcher();
    renderEditor();
    syncOutputs();
    showToast(`Imported ${file.name}`);
  } catch (err) {
    console.error(err);
    showToast(`Invalid JSON file: ${file.name}`);
  }
});

// Mobile pane toggle
document.querySelectorAll('[data-mobile-pane-btn]').forEach((btn) => {
  btn.addEventListener('click', () => {
    mobilePane = btn.dataset.mobilePaneBtn;
    workspaceEl.dataset.mobilePane = mobilePane;
    document.querySelectorAll('[data-mobile-pane-btn]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.mobilePaneBtn === mobilePane);
    });
    if (mobilePane === 'preview') requestAnimationFrame(updateSheetScale);
  });
});

// Theme toggle
const applyTheme = (theme) => {
  if (theme === 'dark') root.setAttribute('data-theme', 'dark');
  else root.removeAttribute('data-theme');
  themeToggleEl.setAttribute('aria-pressed', String(theme === 'dark'));
};

applyTheme(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

themeToggleEl.addEventListener('click', () => {
  const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch (_) {}
});

// Keep preview scaled cleanly on resize and once Latin Modern fonts load
window.addEventListener('resize', () => requestAnimationFrame(updateSheetScale));
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => requestAnimationFrame(updateSheetScale));
}

// Initial render
renderTemplateSwitcher();
renderSectionTabs();
renderEditor();
syncOutputs();
