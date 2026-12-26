package com.clientportal;

import com.clientportal.entity.ServiceEntity;
import com.clientportal.repository.ServiceRepository;
import com.clientportal.service.CashfreeService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;

@SpringBootApplication
public class ClientPortalApplication {

    private static final Logger log = LoggerFactory.getLogger(ClientPortalApplication.class);

    public static void main(String[] args) { SpringApplication.run(ClientPortalApplication.class, args); }

    @Bean
    CommandLineRunner auditStartupReadiness(
            CashfreeService cashfree,
            @Value("${app.admin.password}") String adminPassword,
            @Value("${app.jwt.secret}") String jwtSecret) {
        return args -> {
            log.info("Cashfree Payments initialized [env={}, liveCredentialsConfigured={}]",
                cashfree.getEnvironment(), cashfree.isRealKeyConfigured());
            if ("admin".equals(adminPassword) || "ChangeMe123!".equals(adminPassword)) {
                log.warn("SECURITY WARNING: Default ADMIN_PASSWORD is active. Set a strong ADMIN_PASSWORD in .env before production launch.");
            }
            if (jwtSecret.contains("change-this-local-development-secret-key")) {
                log.warn("SECURITY WARNING: Default JWT_SECRET is active. Rotate JWT_SECRET in .env before production launch.");
            }
        };
    }

    @Bean
    CommandLineRunner initUploadDirectories(@Value("${app.uploads.directory:./uploads}") String uploadDir) {
        return args -> {
            try {
                Path root = Paths.get(uploadDir).toAbsolutePath().normalize();
                Files.createDirectories(root);
                Files.createDirectories(root.resolve("tickets"));
            } catch (Exception ignored) {}
        };
    }

    @Bean
    CommandLineRunner seedServices(ServiceRepository repository) {
        return args -> {
            List<ServiceEntity> defaultServices = List.of(
                new ServiceEntity("Website Design & Development", "Modern, responsive websites and web application development."),
                new ServiceEntity("UI/UX Engineering", "User interface and experience design and engineering."),
                new ServiceEntity("Search Engine Optimization", "SEO strategies, keyword optimization, and organic ranking growth."),
                new ServiceEntity("AI Automation Solutions", "Intelligent workflows, AI integrations, and process automation."),
                new ServiceEntity("Software Engineering", "Custom software development, robust APIs, and scalable systems."),
                new ServiceEntity("Digital Growth", "Digital marketing, growth strategies, and performance scaling."),
                new ServiceEntity("IT Support & Managed Services", "IT infrastructure, 24/7 technical support, and systems management.")
            );

            for (ServiceEntity service : defaultServices) {
                if (!repository.existsByNameIgnoreCase(service.getName())) {
                    repository.save(service);
                }
            }
        };
    }
}
