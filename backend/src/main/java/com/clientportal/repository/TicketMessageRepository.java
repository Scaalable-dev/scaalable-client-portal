package com.clientportal.repository;

import com.clientportal.entity.TicketMessage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TicketMessageRepository extends JpaRepository<TicketMessage, Long> {
    List<TicketMessage> findByTicket_TicketIdOrderByCreatedAtAsc(Long ticketId);
    Optional<TicketMessage> findFirstByAttachmentUrl(String attachmentUrl);
    long countByTicket_TicketId(Long ticketId);
}
