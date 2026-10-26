package com.clientportal.repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.clientportal.entity.Payment;
import com.clientportal.entity.PaymentStatus;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    List<Payment> findByProject_ProjectId(Long projectId);

    List<Payment> findByProject_Client_ClientId(Long clientId);

    Optional<Payment> findByOrderId(String orderId);

    Optional<Payment> findByTransactionId(String transactionId);

    @Query("""
        SELECT COALESCE(SUM(p.amount), 0)
        FROM Payment p
        WHERE p.project.projectId = :projectId
          AND p.paymentStatus = :status
        """)
    BigDecimal sumAmountByProject_ProjectIdAndPaymentStatus(
            @Param("projectId") Long projectId,
            @Param("status") PaymentStatus status
    );
}