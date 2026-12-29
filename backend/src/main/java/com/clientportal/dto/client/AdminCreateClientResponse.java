package com.clientportal.dto.client;

public record AdminCreateClientResponse(
    ClientResponse client,
    String temporaryPassword,
    String message
) {}
