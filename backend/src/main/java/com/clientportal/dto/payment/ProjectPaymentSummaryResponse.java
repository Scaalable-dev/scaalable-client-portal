package com.clientportal.dto.payment;

import java.math.BigDecimal;
import java.util.List;

public record ProjectPaymentSummaryResponse(
    Long projectId,
    String projectName,
    BigDecimal totalAmount,
    BigDecimal paidAmount,
    BigDecimal remainingAmount,
    List<PaymentResponse> payments,
    int page,
    int size,
    long totalPayments,
    int totalPages
) {}
