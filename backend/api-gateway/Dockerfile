FROM maven:3.9.9-eclipse-temurin-17-alpine AS build
WORKDIR /app
COPY pom.xml .
RUN mvn dependency:go-offline -B
COPY src ./src
RUN mvn clean package -DskipTests

FROM eclipse-temurin:17-jre-alpine
# Security: run as non-root user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
# Security: restrict file permissions
RUN chown appuser:appgroup app.jar && chmod 500 app.jar
USER appuser
EXPOSE 8080
# Security: disable JMX remote, enable container-aware JVM settings
ENTRYPOINT ["java", "-Dcom.sun.management.jmxremote=false", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar"]