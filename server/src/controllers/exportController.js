const Complaint = require('../models/Complaint');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../utils/constants');
const { scopeFor } = require('../utils/scope');

const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');

/**
 * GET /api/export/complaints/csv
 * Export complaints to CSV.
 */
const exportComplaints_CSV = asyncHandler(async (req, res) => {
  const { status, priority, category, department, startDate, endDate } = req.query;

  // Build filter
  const filter = { isDeleted: false };

  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (category) filter.category = category;
  if (department) filter['assignedTo.department'] = department;

  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) filter.createdAt.$lte = new Date(endDate);
  }

  // Apply scope (user can only export their own data or admins can export all)
  const scope = scopeFor(req.user);
  const scoped = { ...filter, ...scope };

  const complaints = await Complaint.find(scoped)
    .populate('category', 'name')
    .populate('createdBy', 'name email room phone')
    .populate('assignedTo', 'name email')
    .lean();

  // Create CSV
  const rows = [
    ['Ticket No', 'Title', 'Description', 'Status', 'Priority', 'Category', 'Location', 'Reported By', 'Assigned To', 'Created At', 'Resolved At', 'Closed At', 'Resolution Time (hrs)'],
  ];

  complaints.forEach((c) => {
    const resolutionHours = c.resolvedAt ? Math.round((c.resolvedAt - c.createdAt) / (1000 * 60 * 60)) : '';
    rows.push([
      c.ticketNo,
      c.title,
      c.description.replace(/\n/g, ' '),
      c.status,
      c.priority,
      c.category?.name || '—',
      c.location,
      c.createdBy?.name || '—',
      c.assignedTo?.name || '—',
      new Date(c.createdAt).toLocaleString(),
      c.resolvedAt ? new Date(c.resolvedAt).toLocaleString() : '—',
      c.closedAt ? new Date(c.closedAt).toLocaleString() : '—',
      resolutionHours,
    ]);
  });

  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="complaints_${new Date().toISOString().split('T')[0]}.csv"`);
  res.send(csv);
});

/**
 * GET /api/export/complaints/excel
 * Export complaints to Excel workbook.
 */
const exportComplaints_Excel = asyncHandler(async (req, res) => {
  const { status, priority, category, department, startDate, endDate } = req.query;

  // Build filter
  const filter = { isDeleted: false };

  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (category) filter.category = category;
  if (department) filter['assignedTo.department'] = department;

  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) filter.createdAt.$lte = new Date(endDate);
  }

  const scope = scopeFor(req.user);
  const scoped = { ...filter, ...scope };

  const complaints = await Complaint.find(scoped)
    .populate('category', 'name')
    .populate('createdBy', 'name email room phone')
    .populate('assignedTo', 'name email')
    .lean();

  // Create Excel workbook
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Complaints');

  // Header row
  const headers = ['Ticket No', 'Title', 'Description', 'Status', 'Priority', 'Category', 'Location', 'Reported By', 'Reporter Email', 'Assigned To', 'Created At', 'Resolved At', 'Closed At', 'Resolution Time (hrs)'];
  worksheet.addRow(headers);

  // Format header
  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4472C4' } };

  // Add data rows
  complaints.forEach((c) => {
    const resolutionHours = c.resolvedAt ? Math.round((c.resolvedAt - c.createdAt) / (1000 * 60 * 60)) : '';
    worksheet.addRow([
      c.ticketNo,
      c.title,
      c.description,
      c.status,
      c.priority,
      c.category?.name || '—',
      c.location,
      c.createdBy?.name || '—',
      c.createdBy?.email || '—',
      c.assignedTo?.name || '—',
      new Date(c.createdAt).toLocaleString(),
      c.resolvedAt ? new Date(c.resolvedAt).toLocaleString() : '—',
      c.closedAt ? new Date(c.closedAt).toLocaleString() : '—',
      resolutionHours,
    ]);
  });

  // Auto-fit columns
  worksheet.columns.forEach((col) => {
    col.width = Math.max(15, col.header.length + 2);
  });

  // Send to client
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="complaints_${new Date().toISOString().split('T')[0]}.xlsx"`);

  await workbook.xlsx.write(res);
  res.end();
});

/**
 * GET /api/export/complaints/pdf
 * Export complaints summary to PDF.
 */
const exportComplaints_PDF = asyncHandler(async (req, res) => {
  const { status, priority, category, department, startDate, endDate } = req.query;

  // Build filter
  const filter = { isDeleted: false };

  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (category) filter.category = category;
  if (department) filter['assignedTo.department'] = department;

  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) filter.createdAt.$lte = new Date(endDate);
  }

  const scope = scopeFor(req.user);
  const scoped = { ...filter, ...scope };

  const complaints = await Complaint.find(scoped)
    .populate('category', 'name')
    .populate('createdBy', 'name email')
    .populate('assignedTo', 'name')
    .lean()
    .limit(1000); // Limit for PDF performance

  // Create PDF
  const doc = new PDFDocument({ margin: 40 });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="complaints_${new Date().toISOString().split('T')[0]}.pdf"`);

  doc.pipe(res);

  // Title
  doc.fontSize(20).font('Helvetica-Bold').text('Complaint Report', { align: 'center' });
  doc.fontSize(10).font('Helvetica').text(`Generated: ${new Date().toLocaleString()}`, { align: 'center' });
  doc.moveDown(0.5);

  // Summary
  const byStatus = {};
  const byPriority = {};

  complaints.forEach((c) => {
    byStatus[c.status] = (byStatus[c.status] || 0) + 1;
    byPriority[c.priority] = (byPriority[c.priority] || 0) + 1;
  });

  doc.fontSize(12).font('Helvetica-Bold').text('Summary');
  doc.fontSize(10).font('Helvetica');
  doc.text(`Total Complaints: ${complaints.length}`);
  doc.text(`By Status: ${Object.entries(byStatus).map(([k, v]) => `${k} (${v})`).join(', ')}`);
  doc.text(`By Priority: ${Object.entries(byPriority).map(([k, v]) => `${k} (${v})`).join(', ')}`);
  doc.moveDown(1);

  // Table of complaints
  if (complaints.length > 0) {
    doc.fontSize(12).font('Helvetica-Bold').text('Complaints List');
    doc.fontSize(9).font('Helvetica');

    const pageWidth = doc.page.width - 80;
    const colWidths = [40, 150, 80, 60, 60];

    // Header
    doc.rect(40, doc.y, pageWidth, 18).fill('#4472C4');
    doc.fillColor('#FFFFFF');
    doc.text('Ticket', 45, doc.y + 4, { width: colWidths[0] });
    doc.text('Title', 85, doc.y - 14, { width: colWidths[1] });
    doc.text('Status', 235, doc.y - 14, { width: colWidths[2] });
    doc.text('Priority', 295, doc.y - 14, { width: colWidths[3] });
    doc.text('Created', 355, doc.y - 14, { width: colWidths[4] });

    doc.moveDown(1);

    // Data rows
    doc.fillColor('#000000');
    complaints.slice(0, 100).forEach((c, i) => {
      if (doc.y > 700) doc.addPage();

      const y = doc.y;
      doc.text(c.ticketNo, 45, y, { width: colWidths[0] });
      doc.text(c.title, 85, y, { width: colWidths[1] });
      doc.text(c.status, 235, y, { width: colWidths[2] });
      doc.text(c.priority, 295, y, { width: colWidths[3] });
      doc.text(new Date(c.createdAt).toLocaleDateString(), 355, y, { width: colWidths[4] });

      if (i < complaints.length - 1) doc.moveDown(0.4);
    });

    if (complaints.length > 100) {
      doc.moveDown(0.5);
      doc.fontSize(9).text(`... and ${complaints.length - 100} more complaints`);
    }
  }

  doc.end();
});

module.exports = {
  exportComplaints_CSV,
  exportComplaints_Excel,
  exportComplaints_PDF,
};
