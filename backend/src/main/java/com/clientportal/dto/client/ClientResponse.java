package com.clientportal.dto.client;

import com.clientportal.entity.Client;
import java.time.LocalDateTime;

public record ClientResponse(
    Long clientId,
    String companyName,
    String companyAddress,
    String city,
    String email,
    String phone,
    long projectCount,
    LocalDateTime registeredAt
) {
    public static ClientResponse of(Client client, long projectCount) {
        return new ClientResponse(
            client.getClientId(),
            client.getCompanyName(),
            client.getCompanyAddress(),
            client.getCity(),
            client.getEmail(),
            client.getPhone(),
            projectCount,
            client.getRegisteredAt()
        );
    }
}
