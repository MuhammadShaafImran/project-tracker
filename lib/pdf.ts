import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { formatDate, formatTenure } from "@/lib/format";

const INK = rgb(0, 0, 0);
const BODY = rgb(0.424, 0.4, 0.376); // #6c6660
const MUTED = rgb(0.612, 0.58, 0.553); // #9c948d
const HAIRLINE = rgb(0.89, 0.851, 0.82); // #e3d9d1
const BLUE = rgb(0.424, 0.388, 0.847); // #6c63d8

export type CompletionReportData = {
  name: string;
  email: string;
  status: string;
  joiningDate: Date;
  completionDate: Date | null;
  hoursPerWeek: number;
  engagement: string;
  university: string | null;
  degree: string | null;
  skills: string | null;
  mentor: string | null;
  projects: {
    title: string;
    status: string;
    progress: number;
    role: string;
    completed: boolean;
  }[];
  attendance: {
    daysPresent: number;
    daysAbsent: number;
    daysLeave: number;
    hoursWorked: number;
    missedCheckouts: number;
  };
  performance: {
    periodLabel: string;
    average: number;
    quality: number;
    timeliness: number;
    communication: number;
    initiative: number;
    attendance: number;
    comment: string | null;
    reviewer: string;
  } | null;
};

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 56;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawRule(page: PDFPage, y: number) {
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: PAGE_WIDTH - MARGIN, y },
    thickness: 0.75,
    color: HAIRLINE,
  });
}

function drawSectionTitle(page: PDFPage, font: PDFFont, label: string, y: number): number {
  drawRule(page, y + 14);
  page.drawText(label.toUpperCase(), {
    x: MARGIN,
    y,
    size: 8.5,
    font,
    color: MUTED,
  });
  return y - 20;
}

export async function buildCompletionReport(data: CompletionReportData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Internship Completion Report — ${data.name}`);
  pdf.setAuthor("Intern & Project Management Platform");
  pdf.setSubject("Internship completion report");

  const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  let y = PAGE_HEIGHT - MARGIN;

  // Masthead
  page.drawRectangle({ x: MARGIN, y: y - 3, width: 24, height: 3, color: BLUE });
  y -= 26;
  page.drawText("Intern & Project Management", {
    x: MARGIN,
    y,
    size: 9,
    font: regular,
    color: BODY,
  });
  y -= 30;
  page.drawText("Internship Completion Report", {
    x: MARGIN,
    y,
    size: 22,
    font: bold,
    color: INK,
  });
  y -= 20;
  page.drawText(data.name, { x: MARGIN, y, size: 13, font: regular, color: BODY });
  y -= 14;
  page.drawText(
    `${data.email} · ${data.engagement === "PART_TIME" ? "Part-time" : "Full-time"} · ${data.hoursPerWeek} h/week`,
    { x: MARGIN, y, size: 9, font: regular, color: MUTED },
  );

  // Summary strip
  y -= 34;
  const tenureEnd = data.completionDate ?? new Date();
  const strip = [
    { label: "TENURE", value: formatTenure(data.joiningDate, tenureEnd) },
    { label: "JOINED", value: formatDate(data.joiningDate) },
    { label: "COMPLETED", value: formatDate(data.completionDate) },
    { label: "HOURS LOGGED", value: `${data.attendance.hoursWorked.toFixed(1)} h` },
  ];
  const stripWidth = CONTENT_WIDTH / strip.length;
  page.drawRectangle({
    x: MARGIN,
    y: y - 46,
    width: CONTENT_WIDTH,
    height: 58,
    color: rgb(0.969, 0.961, 0.957),
  });
  strip.forEach((item, index) => {
    const x = MARGIN + 14 + index * stripWidth;
    page.drawText(item.label, { x, y: y - 4, size: 7.5, font: regular, color: MUTED });
    page.drawText(item.value, { x, y: y - 22, size: 10, font: bold, color: INK });
  });

  y -= 78;

  // Profile
  y = drawSectionTitle(page, regular, "Profile", y);
  const profileRows: [string, string][] = [
    ["University", data.university || "—"],
    ["Degree", data.degree || "—"],
    ["Mentor", data.mentor || "—"],
    ["Skills", data.skills || "—"],
    ["Current status", data.status],
  ];
  for (const [label, value] of profileRows) {
    page.drawText(label, { x: MARGIN, y, size: 9, font: regular, color: MUTED });
    const lines = wrap(value, regular, 10, CONTENT_WIDTH - 150);
    page.drawText(lines[0] ?? "—", { x: MARGIN + 150, y, size: 10, font: regular, color: INK });
    y -= 16;
  }

  // Projects
  y -= 8;
  y = drawSectionTitle(page, regular, "Projects", y);
  if (data.projects.length === 0) {
    page.drawText("No projects assigned.", { x: MARGIN, y, size: 10, font: regular, color: BODY });
    y -= 16;
  } else {
    page.drawText("PROJECT", { x: MARGIN, y, size: 7.5, font: regular, color: MUTED });
    page.drawText("STATUS", { x: MARGIN + 300, y, size: 7.5, font: regular, color: MUTED });
    page.drawText("PROGRESS", { x: MARGIN + 400, y, size: 7.5, font: regular, color: MUTED });
    y -= 6;
    drawRule(page, y);
    y -= 14;
    for (const project of data.projects) {
      const lines = wrap(project.title, regular, 10, 280);
      page.drawText(lines[0] ?? "", { x: MARGIN, y, size: 10, font: regular, color: INK });
      page.drawText(`${project.completed ? "Completed" : project.status}`, {
        x: MARGIN + 300,
        y,
        size: 9,
        font: regular,
        color: BODY,
      });
      page.drawText(`${project.progress}%`, {
        x: MARGIN + 400,
        y,
        size: 9,
        font: regular,
        color: BODY,
      });
      y -= 15;
      if (y < MARGIN + 200) break;
    }
  }

  // Attendance
  y -= 8;
  y = drawSectionTitle(page, regular, "Attendance", y);
  const attendanceRows: [string, string][] = [
    ["Days present", String(data.attendance.daysPresent)],
    ["Days absent", String(data.attendance.daysAbsent)],
    ["Days on approved leave", String(data.attendance.daysLeave)],
    ["Hours worked", `${data.attendance.hoursWorked.toFixed(1)}`],
    ["Missed check-outs", String(data.attendance.missedCheckouts)],
  ];
  attendanceRows.forEach(([label, value], index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = MARGIN + column * (CONTENT_WIDTH / 2);
    const rowY = y - row * 16;
    page.drawText(label, { x, y: rowY, size: 9, font: regular, color: MUTED });
    page.drawText(value, { x: x + 150, y: rowY, size: 10, font: regular, color: INK });
  });
  y -= Math.ceil(attendanceRows.length / 2) * 16 + 8;

  // Performance
  y = drawSectionTitle(page, regular, "Performance", y);
  if (!data.performance) {
    page.drawText("No final performance score recorded.", { x: MARGIN, y, size: 10, font: regular, color: BODY });
    y -= 18;
  } else {
    page.drawText(`Final score · ${data.performance.periodLabel}`, {
      x: MARGIN,
      y,
      size: 9,
      font: regular,
      color: MUTED,
    });
    page.drawText(data.performance.average.toFixed(1), {
      x: MARGIN + 300,
      y: y - 4,
      size: 22,
      font: bold,
      color: INK,
    });
    page.drawText("/ 5", { x: MARGIN + 340, y: y - 4, size: 10, font: regular, color: MUTED });
    y -= 26;
    const scores: [string, number][] = [
      ["Task quality", data.performance.quality],
      ["Timeliness", data.performance.timeliness],
      ["Communication", data.performance.communication],
      ["Initiative", data.performance.initiative],
      ["Attendance", data.performance.attendance],
    ];
    for (const [label, score] of scores) {
      page.drawText(label, { x: MARGIN, y, size: 9, font: regular, color: BODY });
      // five-step scale
      for (let step = 0; step < 5; step += 1) {
        page.drawRectangle({
          x: MARGIN + 130 + step * 13,
          y: y - 1,
          width: 10,
          height: 6,
          color: step < score ? BLUE : HAIRLINE,
        });
      }
      page.drawText(String(score), { x: MARGIN + 205, y, size: 9, font: regular, color: BODY });
      y -= 14;
    }
    if (data.performance.comment) {
      y -= 4;
      page.drawText(`Reviewer · ${data.performance.reviewer}`, {
        x: MARGIN,
        y,
        size: 8,
        font: regular,
        color: MUTED,
      });
      y -= 14;
      for (const line of wrap(data.performance.comment, regular, 9.5, CONTENT_WIDTH)) {
        page.drawText(line, { x: MARGIN, y, size: 9.5, font: regular, color: BODY });
        y -= 13;
        if (y < MARGIN + 60) break;
      }
    }
  }

  // Footer
  page.drawLine({
    start: { x: MARGIN, y: MARGIN - 6 },
    end: { x: PAGE_WIDTH - MARGIN, y: MARGIN - 6 },
    thickness: 0.75,
    color: HAIRLINE,
  });
  page.drawText(
    `Generated ${formatDate(new Date())} · Intern & Project Management Platform · Confidential`,
    { x: MARGIN, y: MARGIN - 20, size: 7.5, font: regular, color: MUTED },
  );
  page.drawText("Page 1 of 1", {
    x: PAGE_WIDTH - MARGIN - 40,
    y: MARGIN - 20,
    size: 7.5,
    font: regular,
    color: MUTED,
  });

  return pdf.save();
}
