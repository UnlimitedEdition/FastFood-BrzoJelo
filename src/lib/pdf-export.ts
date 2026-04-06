// Dynamic imports - jsPDF is ~200KB, only load when PDF is exported
async function getJsPDF() {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  return { jsPDF, autoTable };
}

// Serbian Latin → ASCII transliteration (jsPDF helvetica doesn't support č,ć,š,ž,đ)
function lat(text: string): string {
  const map: Record<string, string> = {
    č: "c", ć: "c", š: "s", ž: "z", đ: "dj",
    Č: "C", Ć: "C", Š: "S", Ž: "Z", Đ: "Dj",
  };
  return text.replace(/[čćšžđČĆŠŽĐ]/g, (c) => map[c] || c);
}

interface PDFReportOptions {
  title: string;
  period: string;
  periodDays: number; // 1, 7, or 30
  restaurant: string;
  summary: { label: string; value: string }[];
  dailyData: { day: string; orders: number; revenue: number; avg: number }[];
  topItems: { name: string; sold: number; revenue: number }[];
  hourlyData: { hour: string; orders: number; revenue: number }[];
}

/**
 * Fill in missing days so the table shows every day in the period, even with 0 orders.
 */
function fillDailyGaps(data: PDFReportOptions["dailyData"], periodDays: number): PDFReportOptions["dailyData"] {
  const result: PDFReportOptions["dailyData"] = [];
  const dataMap = new Map(data.map((d) => [d.day, d]));

  for (let i = periodDays - 1; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const key = date.toLocaleDateString("sr-RS", { day: "2-digit", month: "2-digit", year: "numeric" });
    const existing = dataMap.get(key);
    result.push(existing || { day: key, orders: 0, revenue: 0, avg: 0 });
  }

  return result;
}

export async function exportAnalyticsPDF(opts: PDFReportOptions) {
  const { jsPDF, autoTable } = await getJsPDF();
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  let y = 15;

  // Fill missing days
  const dailyFull = fillDailyGaps(opts.dailyData, opts.periodDays);

  // Header
  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  doc.text(lat(opts.restaurant), 14, y);
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100);
  doc.text(lat(`Izvestaj: ${opts.title} | Period: ${opts.period}`), 14, y + 8);
  doc.text(lat(`Generisano: ${new Date().toLocaleDateString("sr-RS")} ${new Date().toLocaleTimeString("sr-RS", { hour: "2-digit", minute: "2-digit" })}`), 14, y + 14);
  doc.setTextColor(0);

  // Summary boxes
  y = 38;
  const boxW = (pageW - 28 - 18) / 4;
  opts.summary.forEach((s, i) => {
    const x = 14 + i * (boxW + 6);
    doc.setFillColor(245, 245, 245);
    doc.roundedRect(x, y, boxW, 18, 2, 2, "F");
    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.text(lat(s.label), x + 4, y + 6);
    doc.setFontSize(14);
    doc.setTextColor(0);
    doc.setFont("helvetica", "bold");
    doc.text(lat(s.value), x + 4, y + 14);
    doc.setFont("helvetica", "normal");
  });

  // Daily table - full width
  y = 62;
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text(lat("Promet po danima"), 14, y);
  doc.setFont("helvetica", "normal");

  const totalOrders = dailyFull.reduce((s, d) => s + d.orders, 0);
  const totalRevenue = dailyFull.reduce((s, d) => s + d.revenue, 0);

  autoTable(doc, {
    startY: y + 3,
    head: [[lat("Datum"), lat("Narudzbine"), lat("Promet (RSD)"), lat("Prosek (RSD)")]],
    body: dailyFull.map((d) => [
      d.day,
      d.orders.toString(),
      d.revenue.toLocaleString("sr-RS"),
      d.avg.toLocaleString("sr-RS"),
    ]),
    foot: [[
      "UKUPNO",
      totalOrders.toString(),
      totalRevenue.toLocaleString("sr-RS"),
      totalOrders > 0 ? Math.round(totalRevenue / totalOrders).toLocaleString("sr-RS") : "0",
    ]],
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [230, 57, 70], textColor: 255, fontStyle: "bold" },
    footStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: 50 },
      1: { halign: "center", cellWidth: 35 },
      2: { halign: "right", cellWidth: 45 },
      3: { halign: "right", cellWidth: 40 },
    },
    margin: { left: 14, right: 14 },
  });

  // New page - Top items + Hourly
  doc.addPage();
  y = 15;

  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text(lat("Top stavke iz menija"), 14, y);
  doc.setFont("helvetica", "normal");

  autoTable(doc, {
    startY: y + 3,
    head: [["#", lat("Stavka"), lat("Prodato (kom)"), lat("Prihod (RSD)")]],
    body: opts.topItems.map((item, i) => [
      (i + 1).toString(),
      lat(item.name),
      item.sold.toString(),
      item.revenue.toLocaleString("sr-RS"),
    ]),
    foot: opts.topItems.length > 0
      ? [[
          "",
          "UKUPNO",
          opts.topItems.reduce((s, i) => s + i.sold, 0).toString(),
          opts.topItems.reduce((s, i) => s + i.revenue, 0).toLocaleString("sr-RS"),
        ]]
      : [],
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [69, 123, 157], textColor: 255, fontStyle: "bold" },
    footStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: "bold" },
    columnStyles: {
      0: { halign: "center", cellWidth: 15 },
      1: { cellWidth: 80 },
      2: { halign: "center", cellWidth: 40 },
      3: { halign: "right", cellWidth: 45 },
    },
    margin: { left: 14, right: 14 },
  });

  // Hourly table
  const finalY = (doc as any).lastAutoTable?.finalY ?? 100;
  y = finalY + 12;

  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text(lat("Distribucija po satima"), 14, y);
  doc.setFont("helvetica", "normal");

  autoTable(doc, {
    startY: y + 3,
    head: [[lat("Sat"), lat("Narudzbine"), lat("Promet (RSD)")]],
    body: opts.hourlyData.map((h) => [
      h.hour,
      h.orders.toString(),
      h.revenue.toLocaleString("sr-RS"),
    ]),
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [42, 157, 143], textColor: 255, fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: 40 },
      1: { halign: "center", cellWidth: 35 },
      2: { halign: "right", cellWidth: 45 },
    },
    margin: { left: 14, right: 14 },
  });

  // Footer on all pages
  const totalPages = (doc as any).getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const h = doc.internal.pageSize.getHeight();
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(lat(`BrzoJelo - ${opts.restaurant}`), 14, h - 7);
    doc.text(`Strana ${i} / ${totalPages}`, pageW - 14, h - 7, { align: "right" });
  }

  doc.save(`${opts.restaurant.replace(/\s+/g, "-")}_${opts.period}_izvestaj.pdf`);
}

export async function exportOrdersPDF(
  restaurant: string,
  orders: {
    id: string;
    date: string;
    type: string;
    items: string;
    total: number;
    status: string;
    phone: string;
  }[]
) {
  const { jsPDF, autoTable } = await getJsPDF();
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text(lat(`${restaurant} — Narudzbine`), 14, 15);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100);
  doc.text(lat(`Generisano: ${new Date().toLocaleDateString("sr-RS")} ${new Date().toLocaleTimeString("sr-RS", { hour: "2-digit", minute: "2-digit" })}`), 14, 22);
  doc.setTextColor(0);

  autoTable(doc, {
    startY: 28,
    head: [["ID", lat("Datum/Vreme"), "Tip", lat("Stavke"), lat("Ukupno (RSD)"), "Status", "Telefon"]],
    body: orders.map((o) => [
      o.id.slice(0, 8),
      o.date,
      lat(o.type),
      lat(o.items),
      o.total.toLocaleString("sr-RS"),
      lat(o.status),
      o.phone || "—",
    ]),
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 2.5, overflow: "linebreak" },
    headStyles: { fillColor: [230, 57, 70], textColor: 255, fontStyle: "bold", fontSize: 8 },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 35 },
      2: { cellWidth: 22 },
      3: { cellWidth: 80 },
      4: { halign: "right", cellWidth: 30 },
      5: { cellWidth: 25 },
      6: { cellWidth: 30 },
    },
    margin: { left: 14, right: 14 },
  });

  const totalPages = (doc as any).getNumberOfPages();
  const pageW = doc.internal.pageSize.getWidth();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const h = doc.internal.pageSize.getHeight();
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(lat(`BrzoJelo - ${restaurant}`), 14, h - 7);
    doc.text(`Strana ${i} / ${totalPages}`, pageW - 14, h - 7, { align: "right" });
  }

  doc.save(`${restaurant.replace(/\s+/g, "-")}_narudzbine_${new Date().toISOString().slice(0, 10)}.pdf`);
}
