package com.clientportal;

import com.clientportal.entity.ServiceEntity;
import com.clientportal.repository.ServiceRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class ClientPortalApplication {
    public static void main(String[] args) { SpringApplication.run(ClientPortalApplication.class, args); }

    @Bean
    CommandLineRunner seedServices(ServiceRepository repository) {
        return args -> {
            if (repository.count() == 0) {
                repository.save(new ServiceEntity("Web Development", "Websites and web applications"));
                repository.save(new ServiceEntity("Mobile App Development", "Android and iOS applications"));
                repository.save(new ServiceEntity("UI/UX Design", "Interface and experience design"));
                repository.save(new ServiceEntity("Digital Marketing", "Digital marketing services"));
            }
        };
    }
}
