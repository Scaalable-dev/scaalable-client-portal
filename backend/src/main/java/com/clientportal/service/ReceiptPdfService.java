package com.clientportal.service;

import com.clientportal.entity.Client;
import com.clientportal.entity.Payment;
import com.clientportal.entity.PaymentType;
import com.clientportal.entity.Project;
import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Optional;

/**
 * Generates official payment receipt PDFs dynamically in memory on demand (no disk storage).
 */
@Service
public class ReceiptPdfService {

    private static final Color HEADER_BG = new Color(15, 23, 42);
    private static final Color BRAND_BLUE = new Color(0, 130, 249);
    private static final Color SUCCESS_BG = new Color(240, 253, 244);
    private static final Color SUCCESS_BORDER = new Color(187, 247, 208);
    private static final Color SUCCESS_TEXT = new Color(21, 128, 61);
    private static final Color BORDER_GRAY = new Color(226, 232, 240);
    private static final Color LABEL_GRAY = new Color(100, 116, 139);
    private static final Color DARK_TEXT = new Color(15, 23, 42);
    private static final Color SUBTLE_BG = new Color(248, 250, 252);

    private final String companyName;

    public ReceiptPdfService(@Value("${app.cashfree.company-name:Scaalable Portal}") String companyName) {
        this.companyName = (companyName != null && !companyName.isBlank()) ? companyName : "Scaalable Portal";
    }

    public byte[] generateReceiptPdf(Payment payment, Optional<CashfreeService.CashfreeTransactionDetails> liveDetails) {
        if (payment == null) {
            throw new IllegalArgumentException("Payment record is required to generate receipt");
        }

        Project project = payment.getProject();
        Client client = project != null ? project.getClient() : null;
        CashfreeService.CashfreeTransactionDetails gw = liveDetails != null ? liveDetails.orElse(null) : null;

        BigDecimal amount = (gw != null && gw.paymentAmount() != null)
            ? gw.paymentAmount()
            : (payment.getAmount() != null ? payment.getAmount() : BigDecimal.ZERO);
        String currency = (gw != null && gw.paymentCurrency() != null && !gw.paymentCurrency().isBlank())
            ? gw.paymentCurrency().toUpperCase(Locale.ROOT)
            : "INR";

        String txnId = firstNonBlank(gw != null ? gw.cfPaymentId() : null, payment.getTransactionId(), "TXN-" + payment.getPaymentId());
        String orderId = firstNonBlank(gw != null ? gw.orderId() : null, payment.getOrderId(), "—");
        String methodLabel = firstNonBlank(gw != null ? gw.paymentMethodLabel() : null, payment.getPaymentMethod(), "CASHFREE");
        String methodDetail = gw != null && gw.paymentMethodDetail() != null && !gw.paymentMethodDetail().isBlank()
            ? methodLabel + " (" + gw.paymentMethodDetail() + ")"
            : methodLabel;
        String bankRef = firstNonBlank(gw != null ? gw.bankReference() : null, "—");

        String dateStr;
        if (gw != null && gw.paymentTime() != null && !gw.paymentTime().isBlank()) {
            dateStr = gw.paymentTime();
        } else {
            LocalDateTime dt = payment.getPaymentDate() != null ? payment.getPaymentDate() : LocalDateTime.now();
            dateStr = dt.format(DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a"));
        }

        String projectLabel = project != null
            ? firstNonBlank(project.getProjectName(), "Project") + " (PRJ-" + String.format("%04d", project.getProjectId() != null ? project.getProjectId() : 0L) + ")"
            : "Project Payment";
        String clientCompany = client != null ? firstNonBlank(client.getCompanyName(), "Client") : "Client";
        String clientEmail = client != null ? firstNonBlank(client.getEmail(), "—") : "—";
        String clientPhone = client != null ? firstNonBlank(client.getPhone(), "—") : "—";

        NumberFormat nf = NumberFormat.getNumberInstance(Locale.forLanguageTag("en-IN"));
        nf.setMinimumFractionDigits(2);
        nf.setMaximumFractionDigits(2);
        String amountText = currency + " " + nf.format(amount);

        String sourceLabel = (gw != null && gw.verifiedLiveFromGateway())
            ? "Cashfree PG v3 Live Verification"
            : "Portal Ledger Record";

        PaymentType pType = payment.getPaymentType();
        String categoryLabel = switch (pType) {
            case MAINTENANCE -> "Monthly Maintenance Fee";
            case COMBINED -> "Project Build + Monthly Maintenance";
            case PROJECT -> "Project Build Payment";
        };
        StringBuilder breakdown = new StringBuilder();
        if (pType == PaymentType.PROJECT || pType == PaymentType.COMBINED) {
            BigDecimal projAmt = payment.getProjectAmount() != null ? payment.getProjectAmount() : amount;
            breakdown.append("Project Build: ").append(currency).append(" ").append(nf.format(projAmt));
        }
        if (pType == PaymentType.MAINTENANCE || pType == PaymentType.COMBINED) {
            if (!breakdown.isEmpty()) breakdown.append("\n");
            BigDecimal maintAmt = payment.getMaintenanceAmount() != null ? payment.getMaintenanceAmount() : amount;
            String monthsText = formatMonthsSummary(payment.getMaintenanceMonths());
            breakdown.append("Monthly Maintenance")
                .append(monthsText.isBlank() ? "" : " (" + monthsText + ")")
                .append(": ").append(currency).append(" ").append(nf.format(maintAmt));
        }

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document document = new Document(PageSize.A4, 42, 42, 42, 42);
        try {
            PdfWriter.getInstance(document, out);
            document.open();

            Font brandFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 18, Color.WHITE);
            Font headerSubFont = FontFactory.getFont(FontFactory.HELVETICA, 9.5f, new Color(203, 213, 225));
            Font badgeFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, SUCCESS_TEXT);
            Font amountLabelFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9.5f, SUCCESS_TEXT);
            Font amountValueFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 24, SUCCESS_TEXT);
            Font labelFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8.5f, LABEL_GRAY);
            Font valueFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10.5f, DARK_TEXT);
            Font monoFont = FontFactory.getFont(FontFactory.COURIER_BOLD, 9.5f, DARK_TEXT);
            Font footerFont = FontFactory.getFont(FontFactory.HELVETICA, 8.5f, LABEL_GRAY);

            // Header bar
            PdfPTable header = new PdfPTable(new float[]{3.2f, 1.3f});
            header.setWidthPercentage(100);
            header.setSpacingAfter(18);

            PdfPCell leftHeader = new PdfPCell();
            leftHeader.setBackgroundColor(HEADER_BG);
            leftHeader.setBorder(Rectangle.NO_BORDER);
            leftHeader.setPadding(18);
            Paragraph brandP = new Paragraph(companyName.toUpperCase(Locale.ROOT), brandFont);
            brandP.setSpacingAfter(3);
            leftHeader.addElement(brandP);
            leftHeader.addElement(new Paragraph("Official Payment Receipt", headerSubFont));

            PdfPCell rightHeader = new PdfPCell();
            rightHeader.setBackgroundColor(HEADER_BG);
            rightHeader.setBorder(Rectangle.NO_BORDER);
            rightHeader.setPadding(18);
            rightHeader.setVerticalAlignment(Element.ALIGN_MIDDLE);
            rightHeader.setHorizontalAlignment(Element.ALIGN_RIGHT);

            PdfPTable badgeTable = new PdfPTable(1);
            badgeTable.setWidthPercentage(90);
            PdfPCell badgeCell = new PdfPCell(new Phrase("PAID SUCCESSFULLY", badgeFont));
            badgeCell.setBackgroundColor(SUCCESS_BG);
            badgeCell.setBorderColor(SUCCESS_BORDER);
            badgeCell.setPaddingTop(6);
            badgeCell.setPaddingBottom(6);
            badgeCell.setHorizontalAlignment(Element.ALIGN_CENTER);
            badgeTable.addCell(badgeCell);
            rightHeader.addElement(badgeTable);

            header.addCell(leftHeader);
            header.addCell(rightHeader);
            document.add(header);

            // Amount highlight card
            PdfPTable amountCard = new PdfPTable(1);
            amountCard.setWidthPercentage(100);
            amountCard.setSpacingAfter(18);
            PdfPCell amountCell = new PdfPCell();
            amountCell.setBackgroundColor(SUCCESS_BG);
            amountCell.setBorderColor(SUCCESS_BORDER);
            amountCell.setBorderWidth(1f);
            amountCell.setPadding(16);
            Paragraph amtLabelP = new Paragraph("AMOUNT RECEIVED", amountLabelFont);
            amtLabelP.setAlignment(Element.ALIGN_CENTER);
            amtLabelP.setSpacingAfter(4);
            Paragraph amtValP = new Paragraph(amountText, amountValueFont);
            amtValP.setAlignment(Element.ALIGN_CENTER);
            amountCell.addElement(amtLabelP);
            amountCell.addElement(amtValP);
            amountCard.addCell(amountCell);
            document.add(amountCard);

            // Transaction details 2-column grid
            PdfPTable grid = new PdfPTable(new float[]{1f, 1f});
            grid.setWidthPercentage(100);
            grid.setSpacingAfter(18);

            addDetailCell(grid, "RECEIPT NUMBER", "RCP-" + (payment.getPaymentId() != null ? payment.getPaymentId() : "0"), labelFont, monoFont, false);
            addDetailCell(grid, "PAYMENT DATE", dateStr, labelFont, valueFont, false);
            addDetailCell(grid, "PROJECT", projectLabel, labelFont, valueFont, true);
            addDetailCell(grid, "BILLED TO", clientCompany + "\n" + clientEmail + " | " + clientPhone, labelFont, valueFont, true);
            addDetailCell(grid, "CASHFREE PAYMENT ID", txnId, labelFont, monoFont, false);
            addDetailCell(grid, "CASHFREE ORDER ID", orderId, labelFont, monoFont, false);
            addDetailCell(grid, "PAYMENT METHOD", methodDetail, labelFont, valueFont, true);
            addDetailCell(grid, "BANK REFERENCE / UTR", bankRef, labelFont, monoFont, true);
            addDetailCell(grid, "VERIFICATION SOURCE", sourceLabel, labelFont, valueFont, false);
            addDetailCell(grid, "PAYMENT CATEGORY", categoryLabel, labelFont, valueFont, false);
            addDetailCell(grid, "ITEMIZED BREAKDOWN", breakdown.toString(), labelFont, valueFont, true);
            addDetailCell(grid, "PAYMENT NOTES", firstNonBlank(payment.getNotes(), "Project invoice payment"), labelFont, valueFont, true);

            document.add(grid);

            // Blue divider bar
            PdfPTable divider = new PdfPTable(1);
            divider.setWidthPercentage(100);
            divider.setSpacingAfter(12);
            PdfPCell lineCell = new PdfPCell(new Phrase(""));
            lineCell.setBackgroundColor(BRAND_BLUE);
            lineCell.setBorder(Rectangle.NO_BORDER);
            lineCell.setFixedHeight(2f);
            divider.addCell(lineCell);
            document.add(divider);

            Paragraph footer = new Paragraph(
                "This PDF receipt was generated on demand for " + companyName
                    + ". No signature is required.\nTransaction records are reconciled with Cashfree Payments PG API v3.",
                footerFont
            );
            footer.setAlignment(Element.ALIGN_CENTER);
            document.add(footer);

            document.close();
            return out.toByteArray();
        } catch (DocumentException e) {
            throw new IllegalStateException("Failed to generate PDF receipt", e);
        }
    }

    private void addDetailCell(PdfPTable table, String label, String value, Font labelFont, Font valueFont, boolean shaded) {
        PdfPCell cell = new PdfPCell();
        cell.setBorderColor(BORDER_GRAY);
        cell.setBorderWidth(0.75f);
        cell.setPadding(10);
        if (shaded) {
            cell.setBackgroundColor(SUBTLE_BG);
        }
        Paragraph lbl = new Paragraph(label, labelFont);
        lbl.setSpacingAfter(3);
        Paragraph val = new Paragraph(value, valueFont);
        cell.addElement(lbl);
        cell.addElement(val);
        table.addCell(cell);
    }

    private String formatMonthsSummary(String csv) {
        if (csv == null || csv.isBlank()) return "";
        String[] parts = csv.split(",");
        StringBuilder sb = new StringBuilder();
        for (String p : parts) {
            String trimmed = p.trim();
            if (trimmed.isEmpty()) continue;
            if (!sb.isEmpty()) sb.append(", ");
            sb.append(ProjectBillingService.formatMonthLabel(trimmed));
        }
        return sb.toString();
    }

    private String firstNonBlank(String... candidates) {
        if (candidates == null) return "";
        for (String c : candidates) {
            if (c != null && !c.isBlank()) {
                return c.trim();
            }
        }
        return "";
    }
}
