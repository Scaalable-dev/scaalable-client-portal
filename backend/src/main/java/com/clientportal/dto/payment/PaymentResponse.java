package com.clientportal.dto.payment;

import com.clientportal.entity.Payment;
import com.clientportal.entity.PaymentStatus;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PaymentResponse(
    Long paymentId,
    Long projectId,
    String projectName,
    BigDecimal amount,
    String paymentMethod,
    PaymentStatus paymentStatus,
    String transactionId,
    String orderId,
    String receiptUrl,
    String notes,
    LocalDateTime paymentDate
) {
    public static PaymentResponse from(Payment payment) {
        String pName = null;
        Long pId = null;
        if (payment.getProject() != null) {
            pId = payment.getProject().getProjectId();
            pName = payment.getProject().getProjectName();
        }
        String receiptUrl = (payment.getPaymentStatus() == PaymentStatus.SUCCESS
                && pId != null
                && payment.getPaymentId() != null)
            ? "/api/projects/" + pId + "/payments/" + payment.getPaymentId() + "/receipt"
            : null;

        return new PaymentResponse(
            payment.getPaymentId(),
            pId,
            pName,
            payment.getAmount(),
            payment.getPaymentMethod(),
            payment.getPaymentStatus(),
            payment.getTransactionId(),
            payment.getOrderId(),
            receiptUrl,
            payment.getNotes(),
            payment.getPaymentDate()
        );
    }
}
