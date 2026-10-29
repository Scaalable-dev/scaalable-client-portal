package com.clientportal;

import com.clientportal.entity.ServiceEntity;
import com.clientportal.repository.ServiceRepository;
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
    public static void main(String[] args) { SpringApplication.run(ClientPortalApplication.class, args); }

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
