package com.clientportal.dto.payment;

import com.clientportal.entity.Payment;
import com.clientportal.entity.PaymentStatus;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PaymentResponse(
    Long paymentId,
    Long projectId,
    BigDecimal amount,
    String paymentMethod,
    PaymentStatus paymentStatus,
    String transactionId,
    LocalDateTime paymentDate
) {
    public static PaymentResponse from(Payment payment) {
        return new PaymentResponse(
            payment.getPaymentId(),
            payment.getProject().getProjectId(),
            payment.getAmount(),
            payment.getPaymentMethod(),
            payment.getPaymentStatus(),
            payment.getTransactionId(),
            payment.getPaymentDate()
        );
    }
}
