package com.clientportal.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "payments")
public class Payment {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long paymentId;
    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "project_id", nullable = false)
    private Project project;
    @Column(nullable = false, precision = 12, scale = 2) private BigDecimal amount;
    @Enumerated(EnumType.STRING) @Column(name = "payment_type", length = 20)
    private PaymentType paymentType = PaymentType.PROJECT;
    @Column(name = "project_amount", precision = 12, scale = 2) private BigDecimal projectAmount;
    @Column(name = "maintenance_amount", precision = 12, scale = 2) private BigDecimal maintenanceAmount;
    @Column(name = "maintenance_months", length = 500) private String maintenanceMonths;
    @Column(length = 50) private String paymentMethod;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20)
    private PaymentStatus paymentStatus = PaymentStatus.PENDING;
    @Column(length = 120) private String transactionId;
    @Column(name = "order_id", length = 120) private String orderId;
    @Column(name = "signature", length = 255) private String signature;
    @Column(name = "receipt_url", length = 500) private String receiptUrl;
    @Column(name = "notes", columnDefinition = "text") private String notes;
    private LocalDateTime paymentDate = LocalDateTime.now();

    public Payment() {}
    public Long getPaymentId() { return paymentId; }
    public Project getProject() { return project; }
    public void setProject(Project v) { project = v; }
    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal v) { amount = v; }
    public PaymentType getPaymentType() { return paymentType != null ? paymentType : PaymentType.PROJECT; }
    public void setPaymentType(PaymentType v) { paymentType = v != null ? v : PaymentType.PROJECT; }
    public BigDecimal getProjectAmount() {
        if (projectAmount != null) return projectAmount;
        return getPaymentType() == PaymentType.PROJECT && amount != null ? amount : BigDecimal.ZERO;
    }
    public void setProjectAmount(BigDecimal v) { projectAmount = v; }
    public BigDecimal getMaintenanceAmount() {
        if (maintenanceAmount != null) return maintenanceAmount;
        return getPaymentType() == PaymentType.MAINTENANCE && amount != null ? amount : BigDecimal.ZERO;
    }
    public void setMaintenanceAmount(BigDecimal v) { maintenanceAmount = v; }
    public String getMaintenanceMonths() { return maintenanceMonths; }
    public void setMaintenanceMonths(String v) { maintenanceMonths = v; }
    public String getPaymentMethod() { return paymentMethod; }
    public void setPaymentMethod(String v) { paymentMethod = v; }
    public PaymentStatus getPaymentStatus() { return paymentStatus; }
    public void setPaymentStatus(PaymentStatus v) { paymentStatus = v; }
    public String getTransactionId() { return transactionId; }
    public void setTransactionId(String v) { transactionId = v; }
    public String getOrderId() { return orderId; }
    public void setOrderId(String v) { orderId = v; }
    public String getSignature() { return signature; }
    public void setSignature(String v) { signature = v; }
    public String getReceiptUrl() { return receiptUrl; }
    public void setReceiptUrl(String v) { receiptUrl = v; }
    public String getNotes() { return notes; }
    public void setNotes(String v) { notes = v; }
    public LocalDateTime getPaymentDate() { return paymentDate; }
    public void setPaymentDate(LocalDateTime v) { paymentDate = v; }
}
