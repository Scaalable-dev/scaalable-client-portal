package com.clientportal.service;

import com.clientportal.entity.Payment;
import com.clientportal.entity.PaymentStatus;
import com.clientportal.entity.PaymentType;
import com.clientportal.entity.Project;
import com.clientportal.repository.PaymentRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Single authoritative source of truth for Project Build Budget and Monthly Maintenance Fee calculations.
 */
@Service
public class ProjectBillingService {

    private static final DateTimeFormatter MONTH_LABEL_FMT = DateTimeFormatter.ofPattern("MMM yyyy", Locale.ENGLISH);

    public record BillingSnapshot(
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
        LocalDate nextMaintenanceDueDate
    ) {}

    private final PaymentRepository payments;

    public ProjectBillingService(PaymentRepository payments) {
        this.payments = payments;
    }

    public BillingSnapshot compute(Project project) {
        return compute(project, YearMonth.now());
    }

    public BillingSnapshot compute(Project project, YearMonth currentMonth) {
        List<Payment> projectPayments = project.getProjectId() != null
            ? payments.findByProject_ProjectId(project.getProjectId())
            : List.of();
        return computeFromPayments(project, projectPayments, currentMonth);
    }

    public BillingSnapshot computeFromPayments(Project project, List<Payment> projectPayments, YearMonth currentMonth) {
        BigDecimal totalAmount = project.getTotalAmount() != null
            ? project.getTotalAmount().max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP)
            : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        BigDecimal paidProject = BigDecimal.ZERO;
        BigDecimal paidMaintenanceTotal = BigDecimal.ZERO;
        Set<YearMonth> paidMaintenanceMonths = new LinkedHashSet<>();

        for (Payment payment : projectPayments) {
            if (payment == null || payment.getPaymentStatus() != PaymentStatus.SUCCESS) {
                continue;
            }
            PaymentType type = payment.getPaymentType();
            if (type != PaymentType.MAINTENANCE) {
                BigDecimal portion = payment.getProjectAmount();
                if (portion != null && portion.compareTo(BigDecimal.ZERO) > 0) {
                    paidProject = paidProject.add(portion);
                }
            }
            if (type == PaymentType.MAINTENANCE || type == PaymentType.COMBINED) {
                BigDecimal mPortion = payment.getMaintenanceAmount();
                if (mPortion != null && mPortion.compareTo(BigDecimal.ZERO) > 0) {
                    paidMaintenanceTotal = paidMaintenanceTotal.add(mPortion);
                }
                paidMaintenanceMonths.addAll(parseMonths(payment.getMaintenanceMonths()));
            }
        }

        paidProject = paidProject.setScale(2, RoundingMode.HALF_UP);
        paidMaintenanceTotal = paidMaintenanceTotal.setScale(2, RoundingMode.HALF_UP);
        BigDecimal remaining = totalAmount.subtract(paidProject).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        int paidPercent;
        String paymentStatus;
        if (totalAmount.compareTo(BigDecimal.ZERO) == 0) {
            paidPercent = 100;
            paymentStatus = paidProject.compareTo(BigDecimal.ZERO) > 0 ? "SETTLED" : "NO_FEE";
        } else if (remaining.compareTo(BigDecimal.ZERO) == 0) {
            paidPercent = 100;
            paymentStatus = "SETTLED";
        } else if (paidProject.compareTo(BigDecimal.ZERO) > 0) {
            paidPercent = Math.min(99, paidProject
                .multiply(BigDecimal.valueOf(100))
                .divide(totalAmount, 0, RoundingMode.HALF_UP)
                .intValue());
            paymentStatus = "PARTIAL";
        } else {
            paidPercent = 0;
            paymentStatus = "PENDING";
        }

        BigDecimal monthlyFee = project.getMonthlyMaintenanceFee().max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        boolean maintEnabled = project.isMaintenanceEnabled() && monthlyFee.compareTo(BigDecimal.ZERO) > 0;
        String startMonthStr = resolveStartMonthString(project, currentMonth);
        String currentMonthStr = currentMonth.toString();
        String currentMonthLabel = currentMonth.format(MONTH_LABEL_FMT);

        List<String> overdueMonths = new ArrayList<>();
        List<String> unpaidMonths = new ArrayList<>();
        boolean paidThisMonth = paidMaintenanceMonths.contains(currentMonth);

        if (maintEnabled) {
            YearMonth startMonth = parseYearMonthOrDefault(startMonthStr, currentMonth);
            if (startMonth.isAfter(currentMonth)) {
                // Future start date: nothing due yet
            } else {
                YearMonth cursor = startMonth;
                while (!cursor.isAfter(currentMonth)) {
                    if (!paidMaintenanceMonths.contains(cursor)) {
                        String ym = cursor.toString();
                        unpaidMonths.add(ym);
                        if (cursor.isBefore(currentMonth)) {
                            overdueMonths.add(ym);
                        }
                    }
                    cursor = cursor.plusMonths(1);
                }
            }
        }

        BigDecimal totalMaintenanceDue = maintEnabled
            ? monthlyFee.multiply(BigDecimal.valueOf(unpaidMonths.size())).setScale(2, RoundingMode.HALF_UP)
            : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        String maintenanceStatus;
        LocalDate nextDueDate;
        if (!maintEnabled) {
            maintenanceStatus = "DISABLED";
            nextDueDate = null;
        } else if (!overdueMonths.isEmpty()) {
            maintenanceStatus = "OVERDUE";
            nextDueDate = currentMonth.atDay(1);
        } else if (!unpaidMonths.isEmpty()) {
            maintenanceStatus = "DUE";
            nextDueDate = currentMonth.atDay(1);
        } else {
            maintenanceStatus = "PAID";
            nextDueDate = currentMonth.plusMonths(1).atDay(1);
        }

        return new BillingSnapshot(
            totalAmount,
            paidProject,
            remaining,
            paidPercent,
            paymentStatus,
            maintEnabled,
            monthlyFee,
            startMonthStr,
            currentMonthStr,
            currentMonthLabel,
            paidThisMonth,
            List.copyOf(overdueMonths),
            List.copyOf(unpaidMonths),
            totalMaintenanceDue,
            paidMaintenanceTotal,
            maintenanceStatus,
            nextDueDate
        );
    }

    public static Set<YearMonth> parseMonths(String csv) {
        Set<YearMonth> out = new LinkedHashSet<>();
        if (csv == null || csv.isBlank()) {
            return out;
        }
        for (String token : csv.split(",")) {
            String trimmed = token.trim();
            if (!trimmed.isEmpty()) {
                try {
                    out.add(YearMonth.parse(trimmed));
                } catch (Exception ignored) {
                }
            }
        }
        return out;
    }

    public static String formatMonthLabel(String yearMonthStr) {
        try {
            return YearMonth.parse(yearMonthStr.trim()).format(MONTH_LABEL_FMT);
        } catch (Exception e) {
            return yearMonthStr;
        }
    }

    private String resolveStartMonthString(Project project, YearMonth fallback) {
        String raw = project.getMaintenanceStartMonth();
        if (raw != null && !raw.isBlank()) {
            try {
                return YearMonth.parse(raw.trim()).toString();
            } catch (Exception ignored) {
            }
        }
        return fallback.toString();
    }

    private YearMonth parseYearMonthOrDefault(String raw, YearMonth fallback) {
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        try {
            return YearMonth.parse(raw.trim());
        } catch (Exception e) {
            return fallback;
        }
    }
}
