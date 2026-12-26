FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
COPY src ./src
RUN mvn -q -DskipTests package

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN mkdir -p /app/uploads /app/logs
COPY --from=build /app/target/client-portal-backend-1.0.0.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java","-DLOG_PATH=/app/logs","-jar","app.jar"]
