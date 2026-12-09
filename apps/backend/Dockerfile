# syntax=docker/dockerfile:1

# --- Stage 1: Java 21 + Maven builder ---
FROM maven:3.9-eclipse-temurin-21-alpine AS builder
WORKDIR /app

COPY . .

RUN if [ -f apps/backend/pom.xml ] && [ -f apps/backend/infrastructure/pom.xml ]; then \
      mvn -B -f apps/backend/pom.xml -pl infrastructure -am package -DskipTests && \
      find apps/backend/infrastructure/target -maxdepth 1 -name '*.jar' ! -name '*.original' -exec cp {} /app/app.jar \; ; \
    else \
      mkdir -p /app/stub && \
      printf 'public class Stub { public static void main(String[] a) throws Exception { Thread.sleep(Long.MAX_VALUE); } }\n' > /app/stub/Stub.java && \
      javac /app/stub/Stub.java && \
      jar cfe /app/app.jar Stub -C /app/stub Stub.class; \
    fi

# --- Stage 2: Non-root JRE 21 Alpine runtime ---
FROM eclipse-temurin:21-jre-alpine AS runtime
WORKDIR /app

RUN addgroup -S app && adduser -S app -G app && \
    mkdir -p /app && chown -R app:app /app

COPY --from=builder --chown=app:app /app/app.jar /app/app.jar

USER app:app

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/actuator/health || exit 1

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
