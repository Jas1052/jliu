import { DEFAULT_SPACING, getContactItems, parseInlineSegments } from './state.js';

const PAGE_W = 612; // US Letter width in pt (8.5in)
const PAGE_H = 792; // US Letter height in pt (11in)

const FONT_PATHS = {
  romanRegular: 'fonts/lmroman10-regular.otf',
  romanBold: 'fonts/lmroman10-bold.otf',
  romanItalic: 'fonts/lmroman10-italic.otf',
  romanBoldItalic: 'fonts/lmroman10-bolditalic.otf',
  romanSmallCaps: 'fonts/lmromancaps10-regular.otf',
  sansRegular: 'fonts/lmsans10-regular.otf',
  sansBold: 'fonts/lmsans10-bold.otf',
  sansItalic: 'fonts/lmsans10-oblique.otf',
};

const fontBufferCache = new Map();

async function fetchFontBuffer(key) {
  if (fontBufferCache.has(key)) {
    return fontBufferCache.get(key);
  }
  const res = await fetch(FONT_PATHS[key]);
  if (!res.ok) {
    throw new Error(`Failed to load font ${FONT_PATHS[key]} (HTTP ${res.status})`);
  }
  const buf = await res.arrayBuffer();
  fontBufferCache.set(key, buf);
  return buf;
}

function hexToPdfRgb(hex, rgbFn) {
  const clean = String(hex || '#1d4e89').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return rgbFn(0.114, 0.306, 0.537);
  return rgbFn(
    parseInt(clean.slice(0, 2), 16) / 255,
    parseInt(clean.slice(2, 4), 16) / 255,
    parseInt(clean.slice(4, 6), 16) / 255
  );
}

function sanitizePdfText(str) {
  return String(str || '')
    .replace(/\u2014/g, '-')
    .replace(/\u2013/g, '-')
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201C|\u201D/g, '"')
    .replace(/\u00A0/g, ' ');
}

function addUriAnnotation(pdfDoc, page, rect, url) {
  const { PDFName, PDFString } = window.PDFLib;
  const linkAnnotation = pdfDoc.context.register(
    pdfDoc.context.obj({
      Type: 'Annot',
      Subtype: 'Link',
      Rect: rect,
      Border: [0, 0, 0],
      A: {
        Type: 'Action',
        S: 'URI',
        URI: PDFString.of(url),
      },
    })
  );
  const existingAnnots = page.node.lookup(PDFName.of('Annots'));
  if (existingAnnots) {
    existingAnnots.push(linkAnnotation);
  } else {
    page.node.set(PDFName.of('Annots'), pdfDoc.context.obj([linkAnnotation]));
  }
}

export async function generatePdf(data) {
  if (!window.PDFLib || !window.fontkit) {
    throw new Error('PDF libraries failed to load.');
  }
  const { PDFDocument, rgb } = window.PDFLib;

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(window.fontkit);

  const meta = data.meta;
  const sp = { ...DEFAULT_SPACING, ...(meta.spacing || {}) };
  const basics = data.basics;
  const template = meta.template || 'classic-latex';
  const isModernSans = template === 'modern-sans';
  const isJakes = template === 'jakes-tech';

  pdfDoc.setTitle(`${basics.name || 'Resume'} - Resume`);
  pdfDoc.setAuthor(basics.name || '');
  pdfDoc.setCreator('Resume Maker');

  let fonts;
  if (isModernSans) {
    const [regBuf, boldBuf, italBuf] = await Promise.all([
      fetchFontBuffer('sansRegular'),
      fetchFontBuffer('sansBold'),
      fetchFontBuffer('sansItalic'),
    ]);
    const [regular, bold, italic] = await Promise.all([
      pdfDoc.embedFont(regBuf, { subset: false }),
      pdfDoc.embedFont(boldBuf, { subset: false }),
      pdfDoc.embedFont(italBuf, { subset: false }),
    ]);
    fonts = { regular, bold, italic, boldItalic: bold, smallCaps: bold };
  } else {
    const [regBuf, boldBuf, italBuf, biBuf, scBuf] = await Promise.all([
      fetchFontBuffer('romanRegular'),
      fetchFontBuffer('romanBold'),
      fetchFontBuffer('romanItalic'),
      fetchFontBuffer('romanBoldItalic'),
      fetchFontBuffer('romanSmallCaps'),
    ]);
    const [regular, bold, italic, boldItalic, smallCaps] = await Promise.all([
      pdfDoc.embedFont(regBuf, { subset: false }),
      pdfDoc.embedFont(boldBuf, { subset: false }),
      pdfDoc.embedFont(italBuf, { subset: false }),
      pdfDoc.embedFont(biBuf, { subset: false }),
      pdfDoc.embedFont(scBuf, { subset: false }),
    ]);
    fonts = { regular, bold, italic, boldItalic, smallCaps };
  }

  const marginPt = Number(meta.margin || 0.65) * 72;
  const baseSize = Number(meta.fontSize || 10.5);
  const lineSpacing = Number(meta.lineSpacing || 1.18);
  const lineH = baseSize * lineSpacing;
  const contentW = PAGE_W - marginPt * 2;
  const leftX = marginPt;
  const rightX = PAGE_W - marginPt;
  const bottomY = marginPt;

  const ink = rgb(0.06, 0.06, 0.07);
  const mutedInk = rgb(0.28, 0.3, 0.34);
  const accent = isModernSans ? hexToPdfRgb(meta.accentColor, rgb) : ink;
  const ruleColor = isModernSans ? accent : rgb(0.15, 0.15, 0.15);

  let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let pageCount = 1;
  let y = PAGE_H - marginPt;

  const newPage = () => {
    page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    pageCount += 1;
    y = PAGE_H - marginPt;
  };

  const ensureSpace = (heightNeeded) => {
    if (y - heightNeeded < bottomY) {
      newPage();
    }
  };

  const pickFont = (bold, italic) => {
    if (bold && italic) return fonts.boldItalic;
    if (bold) return fonts.bold;
    if (italic) return fonts.italic;
    return fonts.regular;
  };

  const wrapRichText = (text, maxWidth, fontSize) => {
    const segments = parseInlineSegments(sanitizePdfText(text));
    const tokens = [];
    for (const seg of segments) {
      const parts = seg.text.split(/(\s+)/);
      for (const part of parts) {
        if (!part) continue;
        tokens.push({
          text: part,
          bold: seg.bold,
          italic: seg.italic,
          isSpace: /^\s+$/.test(part),
        });
      }
    }

    const lines = [];
    let currentLine = [];
    let currentW = 0;

    for (const tok of tokens) {
      const font = pickFont(tok.bold, tok.italic);
      const tokW = font.widthOfTextAtSize(tok.text, fontSize);

      if (currentLine.length === 0 && tok.isSpace) continue;

      if (currentW + tokW > maxWidth && currentLine.length > 0 && !tok.isSpace) {
        while (currentLine.length > 0 && currentLine[currentLine.length - 1].isSpace) {
          currentLine.pop();
        }
        lines.push(currentLine);
        currentLine = [tok];
        currentW = tokW;
      } else {
        currentLine.push(tok);
        currentW += tokW;
      }
    }

    if (currentLine.length > 0) {
      while (currentLine.length > 0 && currentLine[currentLine.length - 1].isSpace) {
        currentLine.pop();
      }
      if (currentLine.length > 0) lines.push(currentLine);
    }

    return lines;
  };

  const drawRichLines = (lines, x, fontSize, lineStep, color = ink) => {
    for (const lineTokens of lines) {
      ensureSpace(lineStep);
      const baseline = y - fontSize * 0.85;
      let cursorX = x;
      for (const tok of lineTokens) {
        const font = pickFont(tok.bold, tok.italic);
        page.drawText(tok.text, { x: cursorX, y: baseline, size: fontSize, font, color });
        cursorX += font.widthOfTextAtSize(tok.text, fontSize);
      }
      y -= lineStep;
    }
  };

  const drawBullet = (text) => {
    const indent = sp.bulletIndent;
    const bulletX = leftX + indent - 8;
    const textX = leftX + indent;
    const availW = contentW - indent;
    const lines = wrapRichText(text, availW, baseSize);
    if (lines.length === 0) return;

    ensureSpace(Math.min(lines.length, 2) * lineH);

    lines.forEach((lineTokens, idx) => {
      if (idx > 0) ensureSpace(lineH);
      const baseline = y - baseSize * 0.85;
      if (idx === 0) {
        page.drawCircle({
          x: bulletX + 1.5,
          y: baseline + baseSize * 0.28,
          size: Math.max(1.25, baseSize * 0.145),
          color: ink,
        });
      }
      let cursorX = textX;
      for (const tok of lineTokens) {
        const font = pickFont(tok.bold, tok.italic);
        page.drawText(tok.text, { x: cursorX, y: baseline, size: baseSize, font, color: ink });
        cursorX += font.widthOfTextAtSize(tok.text, baseSize);
      }
      y -= lineH;
    });
    y -= sp.bulletGap;
  };

  const drawTwoColumnLine = ({
    leftText,
    leftFont,
    leftSize = baseSize,
    leftColor = ink,
    leftHref = null,
    extraLeft = null,
    rightText = '',
    rightFont = fonts.regular,
    rightSize = baseSize,
    rightColor = ink,
    step = lineH,
  }) => {
    ensureSpace(step);
    const baseline = y - leftSize * 0.85;
    const cleanLeft = sanitizePdfText(leftText);
    const cleanRight = sanitizePdfText(rightText);

    let cursorX = leftX;
    if (cleanLeft) {
      page.drawText(cleanLeft, { x: cursorX, y: baseline, size: leftSize, font: leftFont, color: leftColor });
      const w = leftFont.widthOfTextAtSize(cleanLeft, leftSize);
      if (leftHref) {
        addUriAnnotation(pdfDoc, page, [cursorX, baseline - 2, cursorX + w, baseline + leftSize], leftHref);
      }
      cursorX += w;
    }

    if (extraLeft) {
      for (const part of extraLeft) {
        const cleanPart = sanitizePdfText(part.text);
        if (!cleanPart) continue;
        page.drawText(cleanPart, {
          x: cursorX,
          y: baseline,
          size: part.size || leftSize,
          font: part.font || fonts.regular,
          color: part.color || leftColor,
        });
        cursorX += (part.font || fonts.regular).widthOfTextAtSize(cleanPart, part.size || leftSize);
      }
    }

    if (cleanRight) {
      const rw = rightFont.widthOfTextAtSize(cleanRight, rightSize);
      page.drawText(cleanRight, {
        x: Math.max(cursorX + 8, rightX - rw),
        y: baseline,
        size: rightSize,
        font: rightFont,
        color: rightColor,
      });
    }

    y -= step;
  };

  const drawSectionHeader = (title) => {
    const cleanTitle = sanitizePdfText(title);
    const headingSize = isJakes ? baseSize + 1.2 : baseSize + 1.4;
    ensureSpace(sp.sectionGap + headingSize + sp.sectionTitleGap + lineH * 2);
    y -= sp.sectionGap;

    const label = isModernSans ? cleanTitle.toUpperCase() : cleanTitle;
    const font = isModernSans ? fonts.bold : fonts.smallCaps;
    const baseline = y - headingSize * 0.82;

    page.drawText(label, {
      x: leftX,
      y: baseline,
      size: headingSize,
      font,
      color: isModernSans ? accent : ink,
    });

    const ruleY = baseline - 3.5;
    page.drawLine({
      start: { x: leftX, y: ruleY },
      end: { x: rightX, y: ruleY },
      thickness: isModernSans ? 0.75 : 0.5,
      color: ruleColor,
    });

    y = ruleY - sp.sectionTitleGap;
  };

  // Profile Header
  const nameStr = sanitizePdfText(basics.name || 'Your Name');
  const nameSize = isModernSans ? baseSize * 2.15 : isJakes ? baseSize * 2.05 : baseSize * 2.15;
  const nameFont = isModernSans ? fonts.bold : fonts.smallCaps;
  const nameW = nameFont.widthOfTextAtSize(nameStr, nameSize);
  const nameX = isModernSans ? leftX : leftX + Math.max(0, (contentW - nameW) / 2);

  page.drawText(nameStr, {
    x: nameX,
    y: y - nameSize * 0.82,
    size: nameSize,
    font: nameFont,
    color: ink,
  });
  y -= nameSize * 1.05;

  if ((basics.headline || '').trim()) {
    const hlText = sanitizePdfText(basics.headline.trim());
    const hlSize = baseSize - 0.3;
    const hlFont = isModernSans ? fonts.regular : fonts.italic;
    const hlW = hlFont.widthOfTextAtSize(hlText, hlSize);
    const hlX = isModernSans ? leftX : leftX + Math.max(0, (contentW - hlW) / 2);
    y -= sp.subtitleGap * 0.5;
    page.drawText(hlText, {
      x: hlX,
      y: y - hlSize * 0.8,
      size: hlSize,
      font: hlFont,
      color: isModernSans ? accent : mutedInk,
    });
    y -= hlSize * 1.2 + sp.subtitleGap * 0.5;
  }

  const contacts = getContactItems(basics);
  if (contacts.length > 0) {
    const contactSize = Math.max(8.5, baseSize - 1.0);
    const sep = isJakes ? '  |  ' : '  \u00B7  ';
    const sepW = fonts.regular.widthOfTextAtSize(sep, contactSize);

    const contactLines = [];
    let lineItems = [];
    let lineW = 0;

    for (const item of contacts) {
      const label = sanitizePdfText(item.label);
      const w = fonts.regular.widthOfTextAtSize(label, contactSize);
      const addedW = lineItems.length === 0 ? w : sepW + w;
      if (lineW + addedW > contentW && lineItems.length > 0) {
        contactLines.push({ items: lineItems, width: lineW });
        lineItems = [{ ...item, label, width: w }];
        lineW = w;
      } else {
        lineItems.push({ ...item, label, width: w });
        lineW += addedW;
      }
    }
    if (lineItems.length > 0) contactLines.push({ items: lineItems, width: lineW });

    for (const cl of contactLines) {
      const baseline = y - contactSize * 0.85;
      let cx = isModernSans ? leftX : leftX + Math.max(0, (contentW - cl.width) / 2);
      cl.items.forEach((item, idx) => {
        if (idx > 0) {
          page.drawText(sep, {
            x: cx,
            y: baseline,
            size: contactSize,
            font: fonts.regular,
            color: mutedInk,
          });
          cx += sepW;
        }
        page.drawText(item.label, {
          x: cx,
          y: baseline,
          size: contactSize,
          font: fonts.regular,
          color: ink,
        });
        if (item.href) {
          addUriAnnotation(
            pdfDoc,
            page,
            [cx, baseline - 2, cx + item.width, baseline + contactSize],
            item.href
          );
        }
        cx += item.width;
      });
      y -= contactSize * 1.32;
    }
  }

  y -= sp.headerGap;

  // Sections
  for (const key of meta.sectionOrder) {
    if (!meta.sectionVisibility[key]) continue;
    const sectionTitle = meta.sectionTitles[key] || key;

    if (key === 'summary' && (basics.summary || '').trim()) {
      drawSectionHeader(sectionTitle);
      const lines = wrapRichText(basics.summary.trim(), contentW, baseSize);
      drawRichLines(lines, leftX, baseSize, lineH);
    }

    if (key === 'experience') {
      const validExps = data.experience.filter(
        (exp) =>
          exp.company.trim() ||
          exp.roles.some(
            (r) => r.title.trim() || r.subtitle.trim() || r.summary.trim() || r.bullets.some((b) => b.trim())
          )
      );
      if (validExps.length === 0) continue;

      drawSectionHeader(sectionTitle);

      validExps.forEach((exp, expIdx) => {
        ensureSpace(lineH * 3);
        drawTwoColumnLine({
          leftText: exp.company,
          leftFont: fonts.bold,
          rightText: exp.location,
          rightFont: fonts.regular,
          rightColor: isModernSans ? mutedInk : ink,
          step: lineH,
        });

        exp.roles.forEach((role, roleIdx) => {
          if (role.title.trim() || role.dates.trim()) {
            drawTwoColumnLine({
              leftText: role.title,
              leftFont: fonts.italic,
              rightText: role.dates,
              rightFont: fonts.regular,
              rightColor: isModernSans ? mutedInk : ink,
              step: lineH,
            });
          }

          if (role.subtitle.trim()) {
            y -= sp.subtitleGap * 0.5;
            const subLines = wrapRichText(role.subtitle.trim(), contentW, baseSize);
            drawRichLines(subLines, leftX, baseSize, lineH, isModernSans ? accent : ink);
          }

          if (role.summary.trim()) {
            y -= sp.subtitleGap * 0.5;
            const sumLines = wrapRichText(role.summary.trim(), contentW, baseSize);
            drawRichLines(sumLines, leftX, baseSize, lineH, ink);
          }

          const cleanBullets = role.bullets.map((b) => b.trim()).filter(Boolean);
          if (cleanBullets.length > 0) {
            y -= sp.subtitleGap;
            for (const bullet of cleanBullets) {
              drawBullet(bullet);
            }
          }

          if (roleIdx < exp.roles.length - 1) {
            y -= sp.roleGap;
          }
        });

        if (expIdx < validExps.length - 1) {
          y -= sp.entryGap;
        }
      });
    }

    if (key === 'projects') {
      const validProjs = data.projects.filter(
        (p) => p.name.trim() || p.tech.trim() || p.bullets.some((b) => b.trim())
      );
      if (validProjs.length === 0) continue;

      drawSectionHeader(sectionTitle);

      validProjs.forEach((proj, idx) => {
        ensureSpace(lineH * 2.5);
        const projUrl = proj.url.trim()
          ? /^https?:\/\//i.test(proj.url.trim())
            ? proj.url.trim()
            : `https://${proj.url.trim()}`
          : null;
        const extra = [];
        if (proj.tech.trim()) {
          extra.push({ text: '  |  ', font: fonts.regular, color: mutedInk });
          extra.push({ text: proj.tech.trim(), font: fonts.italic, color: ink });
        }

        drawTwoColumnLine({
          leftText: proj.name,
          leftFont: fonts.bold,
          leftHref: projUrl,
          extraLeft: extra,
          rightText: proj.dates,
          rightFont: fonts.regular,
          rightColor: isModernSans ? mutedInk : ink,
          step: lineH,
        });

        const cleanBullets = proj.bullets.map((b) => b.trim()).filter(Boolean);
        if (cleanBullets.length > 0) {
          y -= sp.subtitleGap;
          for (const bullet of cleanBullets) {
            drawBullet(bullet);
          }
        }

        if (idx < validProjs.length - 1) {
          y -= sp.entryGap;
        }
      });
    }

    if (key === 'education') {
      const validEdus = data.education.filter((e) => e.school.trim() || e.degree.trim());
      if (validEdus.length === 0) continue;

      drawSectionHeader(sectionTitle);

      validEdus.forEach((edu, idx) => {
        ensureSpace(lineH * 2.5);
        drawTwoColumnLine({
          leftText: edu.school,
          leftFont: fonts.bold,
          rightText: edu.location,
          rightFont: fonts.regular,
          rightColor: isModernSans ? mutedInk : ink,
          step: lineH,
        });

        const extra = [];
        if (edu.gpa.trim()) {
          extra.push({
            text: `${edu.degree.trim() ? '  ' : ''}GPA: ${edu.gpa.trim()}`,
            font: fonts.italic,
            color: ink,
          });
        }
        if (edu.degree.trim() || edu.gpa.trim() || edu.dates.trim()) {
          drawTwoColumnLine({
            leftText: edu.degree,
            leftFont: fonts.regular,
            extraLeft: extra,
            rightText: edu.dates,
            rightFont: fonts.regular,
            rightColor: isModernSans ? mutedInk : ink,
            step: lineH,
          });
        }

        if (edu.details.trim()) {
          y -= sp.subtitleGap * 0.5;
          const detLines = wrapRichText(`*${edu.details.trim()}*`, contentW, baseSize);
          drawRichLines(detLines, leftX, baseSize, lineH, ink);
        }

        if (idx < validEdus.length - 1) {
          y -= sp.entryGap;
        }
      });
    }

    if (key === 'skills') {
      const validSkills = data.skills.filter((s) => s.category.trim() || s.items.trim());
      if (validSkills.length === 0) continue;

      drawSectionHeader(sectionTitle);

      let maxCatW = 0;
      for (const s of validSkills) {
        if (!s.category.trim()) continue;
        const label = `${sanitizePdfText(s.category.trim())}:`;
        const w = fonts.bold.widthOfTextAtSize(label, baseSize);
        if (w > maxCatW) maxCatW = w;
      }
      const colGap = 12;
      const colW = Math.min(contentW * 0.32, maxCatW + colGap);
      const valX = leftX + colW;
      const valW = contentW - colW;

      validSkills.forEach((s, idx) => {
        const catLabel = s.category.trim() ? `${sanitizePdfText(s.category.trim())}:` : '';
        const valLines = wrapRichText(s.items.trim(), valW, baseSize);
        const rows = Math.max(1, valLines.length);
        ensureSpace(rows * lineH);

        const firstBaseline = y - baseSize * 0.85;
        if (catLabel) {
          page.drawText(catLabel, {
            x: leftX,
            y: firstBaseline,
            size: baseSize,
            font: fonts.bold,
            color: ink,
          });
        }

        if (valLines.length > 0) {
          drawRichLines(valLines, valX, baseSize, lineH, ink);
        } else {
          y -= lineH;
        }
        if (idx < validSkills.length - 1) {
          y -= sp.skillGap;
        }
      });
    }
  }

  const bytes = await pdfDoc.save();
  return { bytes, pageCount };
}
