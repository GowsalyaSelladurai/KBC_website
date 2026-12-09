import fs from "node:fs/promises";
import path from "node:path";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import {
  PDFDocument,
  StandardFonts,
  rgb,
  pushGraphicsState,
  popGraphicsState,
  rectangle,
  clip,
  endPath,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";

export type CertificatePdfData = {
  studentName: string;
  courseTitle: string;
  certificateNumber: string;
  completionDate: string;
  verificationUrl: string;
};

const A4_LANDSCAPE_WIDTH = 841.89;
const A4_LANDSCAPE_HEIGHT = 595.28;

const COLORS = {
  ivory: rgb(250 / 255, 245 / 255, 237 / 255), // #FAF5ED
  cream: rgb(247 / 255, 241 / 255, 232 / 255), // #F7F1E8
  warmSand: rgb(232 / 255, 216 / 255, 197 / 255), // #E8D8C5
  white: rgb(1, 1, 1),
  obsidian: rgb(18 / 255, 20 / 255, 20 / 255), // #121414
  charcoal: rgb(36 / 255, 37 / 255, 34 / 255), // #242522
  gold: rgb(201 / 255, 164 / 255, 92 / 255), // #C9A45C
  deepGold: rgb(154 / 255, 116 / 255, 43 / 255), // #9A742B
  champagne: rgb(239 / 255, 232 / 255, 168 / 255), // #EFE8A8
  muted: rgb(107 / 255, 98 / 255, 85 / 255), // #6B6255
};

/**
 * Normalizes text so standard PDF WinAnsi fonts never fail on unexpected Unicode glyphs.
 */
function toWinAnsiSafe(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function drawCenteredText(
  page: PDFPage,
  text: string,
  centerX: number,
  y: number,
  font: PDFFont,
  size: number,
  color: ReturnType<typeof rgb>,
  letterSpacing = 0
) {
  const safeText = toWinAnsiSafe(text);
  if (!safeText) return;

  if (letterSpacing <= 0) {
    const textWidth = font.widthOfTextAtSize(safeText, size);
    page.drawText(safeText, {
      x: centerX - textWidth / 2,
      y,
      size,
      font,
      color,
    });
    return;
  }

  const chars = Array.from(safeText);
  const totalWidth =
    chars.reduce((acc, ch) => acc + font.widthOfTextAtSize(ch, size), 0) +
    letterSpacing * Math.max(0, chars.length - 1);

  let cursorX = centerX - totalWidth / 2;
  for (const ch of chars) {
    page.drawText(ch, { x: cursorX, y, size, font, color });
    cursorX += font.widthOfTextAtSize(ch, size) + letterSpacing;
  }
}

function drawDiamond(
  page: PDFPage,
  cx: number,
  cy: number,
  radius: number,
  color: ReturnType<typeof rgb>
) {
  page.drawSvgPath(
    `M ${cx} ${cy + radius} L ${cx + radius} ${cy} L ${cx} ${cy - radius} L ${cx - radius} ${cy} Z`,
    { color }
  );
}

function fitFontSize(
  text: string,
  font: PDFFont,
  maxWidth: number,
  preferredSize: number,
  minSize: number
): number {
  const safe = toWinAnsiSafe(text);
  let size = preferredSize;
  while (size > minSize && font.widthOfTextAtSize(safe, size) > maxWidth) {
    size -= 0.5;
  }
  return size;
}

function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = toWinAnsiSafe(text).split(" ").filter(Boolean);
  if (words.length === 0) return [""];

  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        break;
      }
    }
  }

  if (lines.length < maxLines && current) {
    const usedWordCount = lines
      .join(" ")
      .split(" ")
      .filter(Boolean).length;
    const remaining = words.slice(usedWordCount).join(" ");
    lines.push(remaining || current);
  }

  return lines.slice(0, maxLines);
}

export async function generateCertificatePdf(
  data: CertificatePdfData
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`KBC Academy Certificate - ${toWinAnsiSafe(data.certificateNumber)}`);
  pdfDoc.setSubject(`Certificate of Professional Completion for ${toWinAnsiSafe(data.studentName)}`);
  pdfDoc.setAuthor("Kavyas Beauty Center Salon Academy");

  const page = pdfDoc.addPage([A4_LANDSCAPE_WIDTH, A4_LANDSCAPE_HEIGHT]);
  const W = A4_LANDSCAPE_WIDTH;
  const H = A4_LANDSCAPE_HEIGHT;
  const sideW = 217.5; // 290px * 0.75
  const mainW = W - sideW;
  const mainCenterX = sideW + mainW / 2;
  const sideCenterX = sideW / 2;

  const serif = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const serifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const sansBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Main background (ivory cream)
  page.drawRectangle({
    x: 0,
    y: 0,
    width: W,
    height: H,
    color: COLORS.ivory,
  });

  // Subtle warm sand accent band on right edge for luxury depth
  page.drawRectangle({
    x: sideW,
    y: 0,
    width: mainW,
    height: H,
    color: COLORS.cream,
    opacity: 0.45,
  });

  // Left luxury obsidian side panel
  page.drawRectangle({
    x: 0,
    y: 0,
    width: sideW,
    height: H,
    color: COLORS.obsidian,
  });

  // Clipped decorative circles inside side panel
  page.pushOperators(
    pushGraphicsState(),
    rectangle(0, 0, sideW, H),
    clip(),
    endPath()
  );
  page.drawCircle({
    x: 15,
    y: H - 20,
    size: 155,
    borderColor: COLORS.gold,
    borderWidth: 0.8,
    borderOpacity: 0.25,
  });
  page.drawCircle({
    x: sideW - 15,
    y: 25,
    size: 112,
    borderColor: COLORS.champagne,
    borderWidth: 0.8,
    borderOpacity: 0.2,
  });
  page.pushOperators(popGraphicsState());

  // Side panel inner gold border
  page.drawRectangle({
    x: 21,
    y: 21,
    width: sideW - 42,
    height: H - 42,
    borderColor: COLORS.gold,
    borderWidth: 0.8,
    borderOpacity: 0.55,
  });

  // Outer & inner certificate frames across entire page
  page.drawRectangle({
    x: 11.25,
    y: 11.25,
    width: W - 22.5,
    height: H - 22.5,
    borderColor: COLORS.gold,
    borderWidth: 1,
  });
  page.drawRectangle({
    x: 15.75,
    y: 15.75,
    width: W - 31.5,
    height: H - 31.5,
    borderColor: COLORS.gold,
    borderWidth: 0.75,
    borderOpacity: 0.4,
  });

  // Embed KBC Logo on left panel
  const logoSetting = await prisma.siteSetting.findUnique({
  where: { key: "academy_logo" },
});

const logoUrl =
  logoSetting?.value?.startsWith("/uploads/academy/")
    ? logoSetting.value
    : "/KBC logo.png";

const logoPath = path.join(
  process.cwd(),
  "public",
  decodeURIComponent(logoUrl.replace(/^\//, ""))
);
  try {
    const logoBuffer = await fs.readFile(logoPath);
const logoBytes = Uint8Array.from(logoBuffer);
const extension = path.extname(logoPath).toLowerCase();

const logoImage =
  extension === ".jpg" || extension === ".jpeg"
    ? await pdfDoc.embedJpg(logoBytes)
    : extension === ".png"
      ? await pdfDoc.embedPng(logoBytes)
      : null;

if (!logoImage) {
  throw new Error("Unsupported certificate logo format");
}
    const scaled = logoImage.scaleToFit(148, 102);
    page.drawImage(logoImage, {
      x: sideCenterX - scaled.width / 2,
      y: H - 152 + (102 - scaled.height) / 2,
      width: scaled.width,
      height: scaled.height,
    });
  } catch {
    drawCenteredText(page, "KBC", sideCenterX, H - 115, serifBold, 28, COLORS.gold, 4);
  }

  // Side divider with gold diamond
  page.drawLine({
    start: { x: sideCenterX - 56, y: H - 182 },
    end: { x: sideCenterX - 10, y: H - 182 },
    thickness: 0.8,
    color: COLORS.gold,
  });
  drawDiamond(page, sideCenterX, H - 182, 3.2, COLORS.champagne);
  page.drawLine({
    start: { x: sideCenterX + 10, y: H - 182 },
    end: { x: sideCenterX + 56, y: H - 182 },
    thickness: 0.8,
    color: COLORS.gold,
  });

  // Side panel titles
  drawCenteredText(page, "THE ART", sideCenterX, H - 225, serif, 17, COLORS.ivory, 3);
  drawCenteredText(page, "OF BEAUTY", sideCenterX, H - 250, serif, 17, COLORS.ivory, 3);

  // Ornamental gold diamond cluster
  drawDiamond(page, sideCenterX - 12, H - 286, 2, COLORS.gold);
  drawDiamond(page, sideCenterX, H - 286, 4.2, COLORS.gold);
  drawDiamond(page, sideCenterX + 12, H - 286, 2, COLORS.gold);

  // Side quote
  drawCenteredText(page, "Learn", sideCenterX, H - 334, serifItalic, 15, COLORS.champagne, 1);
  drawCenteredText(page, "Create", sideCenterX, H - 360, serifItalic, 15, COLORS.champagne, 1);
  drawCenteredText(page, "Inspire", sideCenterX, H - 386, serifItalic, 15, COLORS.champagne, 1);

  // Side bottom branding
  drawCenteredText(
    page,
    "KBC  -  SALON ACADEMY",
    sideCenterX,
    46,
    sansBold,
    7.5,
    COLORS.gold,
    1.5
  );

  // Main Panel Header
  const topLabelY = H - 56;
  page.drawLine({
    start: { x: sideW + 58, y: topLabelY + 3 },
    end: { x: mainCenterX - 132, y: topLabelY + 3 },
    thickness: 0.7,
    color: COLORS.gold,
  });
  drawCenteredText(
    page,
    "ACADEMY OF BEAUTY & PROFESSIONAL ARTS",
    mainCenterX,
    topLabelY,
    sans,
    7.2,
    COLORS.obsidian,
    1.4
  );
  page.drawLine({
    start: { x: mainCenterX + 132, y: topLabelY + 3 },
    end: { x: W - 58, y: topLabelY + 3 },
    thickness: 0.7,
    color: COLORS.gold,
  });

  // Main Heading
  drawCenteredText(
    page,
    "HONOURING YOUR ACHIEVEMENT",
    mainCenterX,
    H - 96,
    sansBold,
    7.5,
    COLORS.deepGold,
    2.2
  );
  drawCenteredText(page, "Certificate", mainCenterX, H - 146, serifBold, 44, COLORS.obsidian);
  drawCenteredText(
    page,
    "OF PROFESSIONAL COMPLETION",
    mainCenterX,
    H - 170,
    sans,
    8.5,
    COLORS.muted,
    2.4
  );

  // Awardee Section
  drawCenteredText(
    page,
    "This distinction is proudly awarded to",
    mainCenterX,
    H - 216,
    serifItalic,
    12.5,
    COLORS.muted
  );

  const studentNameSize = fitFontSize(
    data.studentName,
    serifBold,
    mainW - 110,
    30,
    18
  );
  drawCenteredText(
    page,
    data.studentName,
    mainCenterX,
    H - 256,
    serifBold,
    studentNameSize,
    COLORS.obsidian
  );

  // Name underline with diamond
  const nameLineY = H - 274;
  page.drawLine({
    start: { x: mainCenterX - 135, y: nameLineY },
    end: { x: mainCenterX - 10, y: nameLineY },
    thickness: 0.9,
    color: COLORS.gold,
  });
  drawDiamond(page, mainCenterX, nameLineY, 3.2, COLORS.gold);
  page.drawLine({
    start: { x: mainCenterX + 10, y: nameLineY },
    end: { x: mainCenterX + 135, y: nameLineY },
    thickness: 0.9,
    color: COLORS.gold,
  });

  drawCenteredText(
    page,
    "for completing the professional academy course",
    mainCenterX,
    H - 304,
    serifItalic,
    12,
    COLORS.muted
  );

  // Course Title (wrapped cleanly if long)
  const courseFontSize = fitFontSize(data.courseTitle, serifBold, mainW - 120, 21, 15);
  const courseLines = wrapText(data.courseTitle, serifBold, courseFontSize, mainW - 120, 2);
  courseLines.forEach((line, index) => {
    drawCenteredText(
      page,
      line,
      mainCenterX,
      H - 336 - index * 24,
      serifBold,
      courseFontSize,
      COLORS.deepGold
    );
  });

  const messageBaseY = courseLines.length > 1 ? H - 388 : H - 372;
  drawCenteredText(
    page,
    "With appreciation for your passion, dedication and artistry",
    mainCenterX,
    messageBaseY,
    serifItalic,
    10.5,
    COLORS.muted
  );
  drawCenteredText(
    page,
    "in the pursuit of beauty and excellence.",
    mainCenterX,
    messageBaseY - 15,
    serifItalic,
    10.5,
    COLORS.muted
  );

  // Signatures & Completion Date row
  const footerY = 102;
  const leftSigX = sideW + 125;
  const rightSigX = W - 155;

  page.drawLine({
    start: { x: leftSigX - 58, y: footerY + 14 },
    end: { x: leftSigX + 58, y: footerY + 14 },
    thickness: 0.8,
    color: COLORS.obsidian,
    opacity: 0.65,
  });
  drawCenteredText(page, "Director", leftSigX, footerY, sans, 8.5, COLORS.obsidian, 0.8);

  drawCenteredText(
    page,
    "COMPLETION DATE",
    mainCenterX,
    footerY + 18,
    sansBold,
    7,
    COLORS.deepGold,
    1.5
  );
  drawCenteredText(
    page,
    data.completionDate,
    mainCenterX,
    footerY + 2,
    serifBold,
    11.5,
    COLORS.obsidian
  );

  page.drawLine({
    start: { x: rightSigX - 58, y: footerY + 14 },
    end: { x: rightSigX + 58, y: footerY + 14 },
    thickness: 0.8,
    color: COLORS.obsidian,
    opacity: 0.65,
  });
  drawCenteredText(page, "Instructor", rightSigX, footerY, sans, 8.5, COLORS.obsidian, 0.8);

  // Verification QR Code (bottom-right inside main panel)
  const qrBuffer = await QRCode.toBuffer(data.verificationUrl, {
    type: "png",
    width: 240,
    margin: 1,
    errorCorrectionLevel: "M",
    color: {
      dark: "#121414",
      light: "#FFFFFF",
    },
  });
  const qrImage = await pdfDoc.embedPng(qrBuffer);
  const qrBoxSize = 50;
  const qrX = W - 82;
  const qrY = 44;

  page.drawRectangle({
    x: qrX - 5,
    y: qrY - 14,
    width: qrBoxSize + 10,
    height: qrBoxSize + 19,
    color: COLORS.white,
    borderColor: COLORS.gold,
    borderWidth: 0.75,
  });
  page.drawImage(qrImage, {
    x: qrX,
    y: qrY,
    width: qrBoxSize,
    height: qrBoxSize,
  });
  drawCenteredText(
    page,
    "VERIFY",
    qrX + qrBoxSize / 2,
    qrY - 10,
    sansBold,
    6,
    COLORS.obsidian,
    1.4
  );

  // Bottom Certificate Metadata
  drawCenteredText(
    page,
    `CERTIFICATE NO. ${data.certificateNumber}   -   KBC SALON ACADEMY`,
    mainCenterX - 18,
    40,
    sans,
    7.5,
    COLORS.muted,
    1.2
  );

  return pdfDoc.save();
}
