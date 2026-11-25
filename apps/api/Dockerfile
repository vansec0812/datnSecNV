FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
RUN --mount=type=cache,target=/root/.m2 mvn -B dependency:go-offline
COPY src src
RUN --mount=type=cache,target=/root/.m2 mvn -B verify
FROM eclipse-temurin:21-jre
WORKDIR /app
RUN groupadd --system venha && useradd --system --gid venha venha && mkdir -p /data/files && chown venha:venha /data/files
COPY --from=build /build/target/ve-nha-0.1.0.jar app.jar
USER venha
ENTRYPOINT ["java","-jar","app.jar"]
