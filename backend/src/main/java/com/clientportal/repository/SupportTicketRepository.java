package com.clientportal.repository;

import com.clientportal.entity.SupportTicket;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface SupportTicketRepository extends JpaRepository<SupportTicket, Long> {

    @Query("SELECT t FROM SupportTicket t LEFT JOIN FETCH t.project LEFT JOIN FETCH t.client ORDER BY t.updatedAt DESC")
    List<SupportTicket> findAllWithProjectAndClient();

    @Query("SELECT t FROM SupportTicket t LEFT JOIN FETCH t.project LEFT JOIN FETCH t.client WHERE t.client.clientId = :clientId ORDER BY t.updatedAt DESC")
    List<SupportTicket> findByClient_ClientIdOrderByUpdatedAtDesc(@Param("clientId") Long clientId);

    @Query("SELECT t FROM SupportTicket t LEFT JOIN FETCH t.project LEFT JOIN FETCH t.client WHERE t.project.projectId = :projectId ORDER BY t.updatedAt DESC")
    List<SupportTicket> findByProject_ProjectIdOrderByUpdatedAtDesc(@Param("projectId") Long projectId);

    @Query("SELECT t FROM SupportTicket t LEFT JOIN FETCH t.project LEFT JOIN FETCH t.client WHERE t.ticketId = :ticketId")
    Optional<SupportTicket> findWithProjectAndClientById(@Param("ticketId") Long ticketId);

    Optional<SupportTicket> findByTicketNumber(String ticketNumber);

    boolean existsByTicketNumber(String ticketNumber);

    Optional<SupportTicket> findFirstByAttachmentUrl(String attachmentUrl);

    long countByStatus(String status);
}
