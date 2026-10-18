package com.clientportal.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "clients", uniqueConstraints = @UniqueConstraint(columnNames = "email"))
public class Client {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long clientId;
    @Column(nullable = false, length = 100) private String companyName;
    @Column(length = 255) private String companyAddress;
    @Column(length = 50) private String city;
    @Column(nullable = false, length = 100) private String email;
    @Column(length = 20) private String phone;
    @JsonIgnore @Column(nullable = false) private String passwordHash;
    @Column(nullable = false) private LocalDateTime registeredAt = LocalDateTime.now();

    public Client() {}
    public Long getClientId() { return clientId; }
    public String getCompanyName() { return companyName; }
    public void setCompanyName(String v) { companyName = v; }
    public String getCompanyAddress() { return companyAddress; }
    public void setCompanyAddress(String v) { companyAddress = v; }
    public String getCity() { return city; }
    public void setCity(String v) { city = v; }
    public String getEmail() { return email; }
    public void setEmail(String v) { email = v; }
    public String getPhone() { return phone; }
    public void setPhone(String v) { phone = v; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String v) { passwordHash = v; }
    public LocalDateTime getRegisteredAt() { return registeredAt; }
}
