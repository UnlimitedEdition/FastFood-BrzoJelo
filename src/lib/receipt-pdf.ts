// Dynamic import - loaded only when generating PDF
async function getJsPDF() {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  return { jsPDF, autoTable };
}

interface ReceiptData {
  restaurant: {
    name: string;
    address: string;
    phone: string;
  };
  order: {
    id: string;
    created_at: string;
    type: string;
    table_number: number | null;
    customer_phone: string | null;
    notes: string | null;
    status: string;
    total: number;
  };
  items: {
    name: string;
    quantity: number;
    price: number;
    notes: string | null;
  }[];
  delivery?: {
    address: string;
    driver_name: string | null;
    status: string;
  };
  receivedBy?: string;
  isDriverCopy?: boolean;
}

const TYPE_LABELS: Record<string, string> = {
  na_mestu: "Na mestu",
  za_poneti: "Za poneti",
  dostava: "Dostava",
};

const STATUS_LABELS: Record<string, string> = {
  nova: "Nova",
  priprema: "U pripremi",
  gotova: "Gotova",
  recepcija: "Predata",
  otkazana: "Otkazana",
};

export async function generateReceiptPDF(data: ReceiptData) {
  const { jsPDF, autoTable } = await getJsPDF();
  // 80mm receipt-style format
  const doc = new jsPDF({ unit: "mm", format: [80, 200] });
  const w = 80;
  let y = 8;

  // Header
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(data.restaurant.name, w / 2, y, { align: "center" });
  y += 5;
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(80);
  if (data.restaurant.address) {
    doc.text(data.restaurant.address, w / 2, y, { align: "center" });
    y += 3.5;
  }
  if (data.restaurant.phone) {
    doc.text(`Tel: ${data.restaurant.phone}`, w / 2, y, { align: "center" });
    y += 3.5;
  }
  doc.setTextColor(0);

  // Divider
  y += 1;
  (doc as any).setLineDashPattern([1, 1], 0);
  doc.line(4, y, w - 4, y);
  y += 4;

  // Driver copy label
  if (data.isDriverCopy) {
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("KOPIJA ZA DOSTAVLJACA", w / 2, y, { align: "center" });
    y += 6;
  }

  // Order info
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.text(`Racun #${data.order.id.slice(0, 8).toUpperCase()}`, 4, y);
  y += 4;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);

  const orderDate = new Date(data.order.created_at);
  const dateStr = orderDate.toLocaleDateString("sr-RS", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const timeStr = orderDate.toLocaleTimeString("sr-RS", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const info: [string, string][] = [
    ["Datum:", `${dateStr} ${timeStr}`],
    ["Tip:", TYPE_LABELS[data.order.type] || data.order.type],
    ["Status:", STATUS_LABELS[data.order.status] || data.order.status],
  ];

  if (data.order.table_number) {
    info.push(["Sto:", `#${data.order.table_number}`]);
  }
  if (data.order.customer_phone) {
    info.push(["Telefon:", data.order.customer_phone]);
  }
  if (data.receivedBy) {
    info.push(["Primio:", data.receivedBy]);
  }
  if (data.delivery) {
    info.push(["Adresa:", data.delivery.address]);
    if (data.delivery.driver_name) {
      info.push(["Dostavljac:", data.delivery.driver_name]);
    }
  }

  info.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold");
    doc.text(label, 4, y);
    doc.setFont("helvetica", "normal");
    doc.text(value, 22, y);
    y += 3.5;
  });

  // Divider
  y += 1;
  doc.line(4, y, w - 4, y);
  y += 3;

  // Items table
  autoTable(doc, {
    startY: y,
    head: [["Stavka", "Kol", "Cena", "Ukupno"]],
    body: data.items.map((item) => [
      item.name + (item.notes ? `\n(${item.notes})` : ""),
      item.quantity.toString(),
      `${item.price.toLocaleString("sr-RS")}`,
      `${(item.price * item.quantity).toLocaleString("sr-RS")}`,
    ]),
    theme: "plain",
    styles: { fontSize: 7, cellPadding: 1.5, overflow: "linebreak" },
    headStyles: { fontStyle: "bold", fillColor: false, textColor: [0, 0, 0] },
    columnStyles: {
      0: { cellWidth: 30 },
      1: { halign: "center", cellWidth: 8 },
      2: { halign: "right", cellWidth: 15 },
      3: { halign: "right", cellWidth: 17 },
    },
    margin: { left: 4, right: 4 },
  });

  y = (doc as any).lastAutoTable?.finalY ?? y + 30;
  y += 2;

  // Total
  doc.line(4, y, w - 4, y);
  y += 4;
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("UKUPNO:", 4, y);
  doc.text(`${data.order.total.toLocaleString("sr-RS")} RSD`, w - 4, y, { align: "right" });
  y += 2;
  doc.line(4, y, w - 4, y);

  // Notes
  if (data.order.notes) {
    y += 4;
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.text(`Napomena: ${data.order.notes}`, 4, y, { maxWidth: w - 8 });
    y += 6;
  }

  // Footer
  y += 5;
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100);
  doc.text("Hvala na poseti!", w / 2, y, { align: "center" });
  y += 3;
  doc.text("www.brzojelo.rs", w / 2, y, { align: "center" });

  // Resize page to content
  const pageHeight = y + 10;
  (doc.internal.pageSize as any).setHeight(pageHeight);

  return doc;
}

export async function downloadReceipt(data: ReceiptData) {
  const doc = await generateReceiptPDF(data);
  doc.save(`racun-${data.order.id.slice(0, 8)}.pdf`);
}

export async function getReceiptBlobURL(data: ReceiptData): Promise<string> {
  const doc = await generateReceiptPDF(data);
  return doc.output("bloburl").toString();
}
