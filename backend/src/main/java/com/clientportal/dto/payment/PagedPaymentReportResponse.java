package com.clientportal.dto.payment;

import java.math.BigDecimal;
import java.util.List;

public record PagedPaymentReportResponse(
    List<PaymentResponse> payments,
    int page,
    int size,
    long totalElements,
    int totalPages,
    long totalTransactions,
    BigDecimal successfulAmount,
    BigDecimal pendingAmount,
    BigDecimal failedAmount
) {}
