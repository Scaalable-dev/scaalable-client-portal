package com.clientportal.dto.project;

import com.clientportal.entity.Project;
import com.clientportal.entity.ProjectStatus;
import com.clientportal.service.ProjectBillingService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;

public record ProjectResponse(
    Long projectId,
    Long clientId,
    String companyName,
    String clientEmail,
    String clientPhone,
    String clientCity,
    String companyAddress,
    Long serviceId,
    String serviceName,
    String projectName,
    String description,
    ProjectStatus projectStatus,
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
    Integer progressPercentage,
    LocalDate estimatedDeadline,
    String completedDetails,
    String scopeSummary,
    LocalDate startDate,
    LocalDate targetLaunchDate,
    String projectManagerName,
    String projectManagerEmail,
    String projectManagerPhone,
    String projectManagerRole,
    LocalDateTime createdAt
) {
    public static ProjectResponse from(Project project) {
        BigDecimal total = project.getTotalAmount() != null ? project.getTotalAmount() : BigDecimal.ZERO;
        YearMonth now = YearMonth.now();
        return from(project, new ProjectBillingService.BillingSnapshot(
            total,
            BigDecimal.ZERO,
            total,
            total.compareTo(BigDecimal.ZERO) == 0 ? 100 : 0,
            total.compareTo(BigDecimal.ZERO) == 0 ? "NO_FEE" : "PENDING",
            project.isMaintenanceEnabled(),
            project.getMonthlyMaintenanceFee(),
            project.getMaintenanceStartMonth(),
            now.toString(),
            now.toString(),
            false,
            List.of(),
            List.of(),
            BigDecimal.ZERO,
            BigDecimal.ZERO,
            project.isMaintenanceEnabled() ? "DUE" : "DISABLED",
            null
        ));
    }

    public static ProjectResponse from(Project project, ProjectBillingService.BillingSnapshot billing) {
        var client = project.getClient();
        return new ProjectResponse(
            project.getProjectId(),
            client != null ? client.getClientId() : null,
            client != null ? client.getCompanyName() : null,
            client != null ? client.getEmail() : null,
            client != null ? client.getPhone() : null,
            client != null ? client.getCity() : null,
            client != null ? client.getCompanyAddress() : null,
            project.getService() != null ? project.getService().getServiceId() : null,
            project.getService() != null ? project.getService().getName() : null,
            project.getProjectName(),
            project.getDescription(),
            project.getProjectStatus(),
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
            project.getProgressPercentage() != null ? project.getProgressPercentage() : 0,
            project.getEstimatedDeadline(),
            project.getCompletedDetails(),
            project.getScopeSummary(),
            project.getStartDate(),
            project.getTargetLaunchDate(),
            project.getProjectManagerName(),
            project.getProjectManagerEmail(),
            project.getProjectManagerPhone(),
            project.getProjectManagerRole(),
            project.getCreatedAt()
        );
    }
}
