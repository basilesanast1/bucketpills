(() => {
  "use strict";

  const W = 2480;
  const H = 3508;
  const POINT_W = 595;
  const POINT_H = 842;
  const sx = W / POINT_W;
  const sy = H / POINT_H;

  const canvas = document.getElementById("invoiceCanvas");
  const ctx = canvas.getContext("2d");
  const form = document.getElementById("orderForm");
  const status = document.getElementById("exportStatus");
  const pdfButton = document.getElementById("pdfButton");
  const pngButton = document.getElementById("pngButton");
  const jpgButton = document.getElementById("jpgButton");

  let currentOrderId = null;
  let hasInvoice = false;

  const fields = {
    sender: document.getElementById("sender"),
    receiver: document.getElementById("receiver"),
    date: document.getElementById("date"),
    amount: document.getElementById("amount"),
    cost: document.getElementById("cost"),
    phone: document.getElementById("phone"),
    email: document.getElementById("email")
  };

  function setDefaultDate() {
    const now = new Date();
    const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
      .toISOString().slice(0, 10);
    fields.date.value = localDate;
  }

  function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function drawText(text, x, y, sizePt, bold = false, maxWidthPt = 0) {
    const fontSize = sizePt * sy;
    ctx.font = `${bold ? "700" : "400"} ${fontSize}px Arial, "DejaVu Sans", sans-serif`;
    ctx.textBaseline = "top";
    const maxWidth = maxWidthPt > 0 ? maxWidthPt * sx : Infinity;
    const lineHeight = fontSize * 1.28;
    const words = String(text).split(/\s+/);
    const lines = [];
    let line = "";

    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);

    ctx.fillStyle = "#262626";
    lines.forEach((item, index) => {
      ctx.fillText(item, x * sx, y * sy + index * lineHeight);
    });

    return lines.length * lineHeight / sy;
  }

  function line(x1, y1, x2, y2, color = "#c0c0c0", widthPt = 0.8) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = widthPt * sx;
    ctx.moveTo(x1 * sx, y1 * sy);
    ctx.lineTo(x2 * sx, y2 * sy);
    ctx.stroke();
  }

  function drawInvoice(data, orderId) {
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    // Header — positions follow the original Cairo PDF layout.
    ctx.fillStyle = "#1a2e4d";
    drawText("Σύστημα Διακίνησης Κουβαδοχαπιών", 45, 50, 16, true, 505);

    line(45, 95, 550, 95, "#264c80", 2);

    ctx.fillStyle = "#262626";
    drawText(`Αριθμός παραγγελίας: ${orderId}`, 45, 120, 11, true, 505);
    drawText("ΣΤΟΙΧΕΙΑ ΠΑΡΑΓΓΕΛΙΑΣ", 45, 175, 15, true, 505);
    line(45, 205, 550, 205, "#bfbfbf", 1);

    const amountText = String(data.amount);
    const costText = `${data.cost.toFixed(2)} EUR`;

    const labels = [
      "Αποστολέας:",
      "Παραλήπτης:",
      "Ημερομηνία:",
      "Ποσότητα κουβαδοχαπιών:",
      "Κόστος:",
      "Τηλέφωνο παραλήπτη:",
      "Email παραλήπτη:"
    ];

    const values = [
      data.sender,
      data.receiver,
      data.date,
      amountText,
      costText,
      data.phone,
      data.email
    ];

    let y = 235;

    for (let i = 0; i < labels.length; i++) {
      const labelHeight = drawText(labels[i], 45, y, 10, true, 185);
      const valueHeight = drawText(values[i], 245, y, 10, false, 300);
      const rowHeight = Math.max(labelHeight, valueHeight);
      y += rowHeight + 18;
      line(45, y - 7, 550, y - 7, "#d9d9d9", 0.6);
    }

    ctx.fillStyle = "#666666";
    drawText(
      "Το παρόν έγγραφο αποτελεί καταχώριση παραγγελίας.",
      45, 755, 9, false, 505
    );
    drawText(
      "Σύστημα Διακίνησης Κουβαδοχαπιών",
      45, 780, 9, true, 505
    );

    ctx.restore();
  }

  function readForm() {
    const amount = Number(fields.amount.value);
    const normalizedCost = fields.cost.value.trim().replace(",", ".");
    const cost = Number(normalizedCost);

    if (!form.reportValidity()) return null;

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      fields.amount.setCustomValidity("Η ποσότητα πρέπει να είναι θετικός ακέραιος.");
      fields.amount.reportValidity();
      fields.amount.setCustomValidity("");
      return null;
    }

    if (!Number.isFinite(cost) || cost < 0 || normalizedCost === "") {
      fields.cost.setCustomValidity("Εισαγάγετε έγκυρο μη αρνητικό κόστος.");
      fields.cost.reportValidity();
      fields.cost.setCustomValidity("");
      return null;
    }

    return {
      sender: fields.sender.value.trim(),
      receiver: fields.receiver.value.trim(),
      date: fields.date.value,
      amount,
      cost,
      phone: fields.phone.value.trim(),
      email: fields.email.value.trim()
    };
  }

  function makeOrderId() {
    const d = new Date();
    const pad = n => String(n).padStart(2, "0");
    const stamp = [
      d.getFullYear(),
      pad(d.getMonth() + 1),
      pad(d.getDate())
    ].join("") + "_" + [
      pad(d.getHours()),
      pad(d.getMinutes()),
      pad(d.getSeconds())
    ].join("");
    const suffix = String(Math.floor(Math.random() * 1000)).padStart(3, "0");
    return `${stamp}_${suffix}`;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function canvasBlob(type, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error("Δεν ήταν δυνατή η δημιουργία της εικόνας."));
      }, type, quality);
    });
  }

  async function exportPng() {
    if (!hasInvoice) return;
    try {
      const blob = await canvasBlob("image/png");
      downloadBlob(blob, `Order_${currentOrderId}.png`);
      status.textContent = "Το PNG εξήχθη σε ανάλυση 2480 × 3508 pixels (A4, 300 DPI).";
    } catch (error) {
      status.textContent = error.message;
    }
  }

  async function exportJpeg() {
    if (!hasInvoice) return;
    try {
      const blob = await canvasBlob("image/jpeg", 0.96);
      downloadBlob(blob, `Order_${currentOrderId}.jpg`);
      status.textContent = "Το JPEG εξήχθη σε ανάλυση 2480 × 3508 pixels (A4, 300 DPI).";
    } catch (error) {
      status.textContent = error.message;
    }
  }

  async function exportPdf() {
    if (!hasInvoice) return;
    if (!window.jspdf || !window.jspdf.jsPDF) {
      status.textContent = "Δεν φορτώθηκε η βιβλιοθήκη PDF. Ελέγξτε τη σύνδεσή σας και ανανεώστε τη σελίδα.";
      return;
    }

    try {
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true
      });

      const image = canvas.toDataURL("image/png");
      pdf.addImage(image, "PNG", 0, 0, 210, 297, undefined, "FAST");
      pdf.save(`Order_${currentOrderId}.pdf`);
      status.textContent = "Το PDF A4 εξήχθη επιτυχώς. Η εμφάνισή του αντιστοιχεί στην προεπισκόπηση και στις εικόνες.";
    } catch (error) {
      status.textContent = `Αποτυχία εξαγωγής PDF: ${error.message}`;
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    const data = readForm();
    if (!data) return;

    currentOrderId = makeOrderId();
    drawInvoice(data, currentOrderId);
    hasInvoice = true;

    pdfButton.disabled = false;
    pngButton.disabled = false;
    jpgButton.disabled = false;

    status.textContent =
      `Έτοιμο παραστατικό ${currentOrderId}. Επιλέξτε PDF, PNG ή JPEG. Τα στοιχεία δεν αποθηκεύονται.`;
  });

  pdfButton.addEventListener("click", exportPdf);
  pngButton.addEventListener("click", exportPng);
  jpgButton.addEventListener("click", exportJpeg);

  // Show the invoice template before the first order is entered.
  drawInvoice({
    sender: "—",
    receiver: "—",
    date: "YYYY-MM-DD",
    amount: "—",
    cost: 0,
    phone: "—",
    email: "—"
  }, "ΠΡΟΕΠΙΣΚΟΠΗΣΗ");

  setDefaultDate();
})();
