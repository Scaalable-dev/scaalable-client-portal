package com.clientportal.dto.payment;

import com.clientportal.entity.Project;
import com.clientportal.service.ProjectBillingService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record ProjectPaymentSummaryResponse(
    Long projectId,
    String projectName,
    BigDecimal totalAmount,
    BigDecimal paidAmount,
    BigDecimal remainingAmount,
    int paidPercent,
    String paymentStatus,
    boolean maintenanceEnabled,
    BigDecimal monthlyMaintenanceFee,
    String maintenanceStartMonth,
    String currentBillingMonth,
    String currentBillingMonthLabel,
    boolean maintenancePaidThisMonth,
    List<String> overdueMaintenanceMonths,
    List<String> unpaidMaintenanceMonths,
    BigDecimal totalMaintenanceDue,
    BigDecimal maintenancePaidTotal,
    String maintenanceStatus,
    LocalDate nextMaintenanceDueDate,
    List<PaymentResponse> payments,
    int page,
    int size,
    long totalPayments,
    int totalPages
) {
    public static ProjectPaymentSummaryResponse of(
            Project project,
            ProjectBillingService.BillingSnapshot billing,
            List<PaymentResponse> paymentRows,
            int page,
            int size,
            long totalPayments,
            int totalPages) {
        return new ProjectPaymentSummaryResponse(
            project.getProjectId(),
            project.getProjectName(),
            billing.totalAmount(),
            billing.paidAmount(),
            billing.remainingAmount(),
            billing.paidPercent(),
            billing.paymentStatus(),
            billing.maintenanceEnabled(),
            billing.monthlyMaintenanceFee(),
            billing.maintenanceStartMonth(),
            billing.currentBillingMonth(),
            billing.currentBillingMonthLabel(),
            billing.maintenancePaidThisMonth(),
            billing.overdueMaintenanceMonths(),
            billing.unpaidMaintenanceMonths(),
            billing.totalMaintenanceDue(),
            billing.maintenancePaidTotal(),
            billing.maintenanceStatus(),
            billing.nextMaintenanceDueDate(),
            paymentRows,
            page,
            size,
            totalPayments,
            totalPages
        );
    }
}
