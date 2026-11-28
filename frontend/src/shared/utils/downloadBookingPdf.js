function escapePdfText(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/([\\()])/g, '\\$1');
}

function createPdf(lines) {
  const content = [
    'BT',
    '/F1 11 Tf',
    '50 790 Td',
    ...lines.flatMap((line, index) => [
      ...(index ? ['0 -20 Td'] : []),
      `(${escapePdfText(line)}) Tj`,
    ]),
    'ET',
  ].join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let document = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(document.length);
    document += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = document.length;
  document += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    document += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  document += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([document], { type: 'application/pdf' });
}

function download(lines, filename) {
  const url = URL.createObjectURL(createPdf(lines));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadETicket(booking) {
  const ref = booking.bookingReference || booking.id;
  download([
    'VoyageCraft E-Ticket',
    `Booking reference: ${ref || 'Not provided'}`,
    `Status: ${booking.status || 'Not provided'}`,
    `Booking type: ${booking.bookingType || 'Not provided'}`,
    `Customer: ${booking.customerName || 'Not provided'}`,
    `Email: ${booking.customerEmail || 'Not provided'}`,
    `Travelers: ${booking.travelersCount ?? 'Not provided'}`,
    `Seat labels: ${booking.seatLabels?.length ? booking.seatLabels.join(', ') : 'Not provided by booking record'}`,
    `Booked on: ${booking.createdAt || 'Not provided'}`,
    `Total: ${booking.currency || 'INR'} ${booking.totalAmount ?? 'Not provided'}`,
  ], `voyagecraft-eticket-${ref || 'booking'}.pdf`);
}

export function downloadGstInvoice(booking) {
  const ref = booking.bookingReference || booking.id;
  download([
    'VoyageCraft GST Invoice',
    `Invoice reference: ${ref || 'Not provided'}`,
    `Customer: ${booking.customerName || 'Not provided'}`,
    `Email: ${booking.customerEmail || 'Not provided'}`,
    `Booking date: ${booking.createdAt || 'Not provided'}`,
    `Booking type: ${booking.bookingType || 'Not provided'}`,
    `Taxable value / GST breakdown: Not provided by booking record`,
    `Supplier GSTIN: Not provided by booking record`,
    `Invoice total: ${booking.currency || 'INR'} ${booking.totalAmount ?? 'Not provided'}`,
  ], `voyagecraft-gst-invoice-${ref || 'booking'}.pdf`);
}
