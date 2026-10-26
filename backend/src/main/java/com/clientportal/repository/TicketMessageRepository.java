package com.clientportal.repository;

import com.clientportal.entity.TicketMessage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TicketMessageRepository extends JpaRepository<TicketMessage, Long> {
    List<TicketMessage> findByTicket_TicketIdOrderByCreatedAtAsc(Long ticketId);
    long countByTicket_TicketId(Long ticketId);
}
