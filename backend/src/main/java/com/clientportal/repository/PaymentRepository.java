package com.clientportal.repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.clientportal.entity.Payment;
import com.clientportal.entity.PaymentStatus;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    List<Payment> findByProject_ProjectId(Long projectId);

    Page<Payment> findByProject_ProjectIdOrderByPaymentDateDescPaymentIdDesc(Long projectId, Pageable pageable);

    List<Payment> findAllByOrderByPaymentDateDescPaymentIdDesc();

    Page<Payment> findAllByOrderByPaymentDateDescPaymentIdDesc(Pageable pageable);

    Page<Payment> findByPaymentStatusOrderByPaymentDateDescPaymentIdDesc(PaymentStatus paymentStatus, Pageable pageable);

    List<Payment> findByProject_Client_ClientId(Long clientId);

    Optional<Payment> findByOrderId(String orderId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Payment p WHERE p.orderId = :orderId")
    Optional<Payment> findByOrderIdForUpdate(@Param("orderId") String orderId);

    Optional<Payment> findByTransactionId(String transactionId);

    @Query("""
        SELECT COALESCE(SUM(
            CASE
                WHEN p.paymentType = com.clientportal.entity.PaymentType.MAINTENANCE THEN 0
                WHEN p.projectAmount IS NOT NULL THEN p.projectAmount
                ELSE p.amount
            END
        ), 0)
        FROM Payment p
        WHERE p.project.projectId = :projectId
          AND p.paymentStatus = :status
        """)
    BigDecimal sumProjectAmountByProject_ProjectIdAndPaymentStatus(
            @Param("projectId") Long projectId,
            @Param("status") PaymentStatus status
    );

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

    @Query("""
        SELECT COALESCE(SUM(p.amount), 0)
        FROM Payment p
        WHERE p.paymentStatus = :status
        """)
    BigDecimal sumAmountByPaymentStatus(@Param("status") PaymentStatus status);
}
