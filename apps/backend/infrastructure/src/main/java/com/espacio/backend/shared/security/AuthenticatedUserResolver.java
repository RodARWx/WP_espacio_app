package com.espacio.backend.shared.security;

import java.util.Optional;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

/**
 * Resolves the authenticated user identity from JWT claims when available.
 * Falls back to trusted test/dev headers only when there is no JWT UUID identity.
 */
public final class AuthenticatedUserResolver {

    private AuthenticatedUserResolver() {
    }

    public static String resolveActorId(String headerUserId, String fallback) {
        Optional<String> jwtUserId = resolveJwtUserId();
        if (jwtUserId.isPresent()) {
            return jwtUserId.get();
        }
        if (headerUserId != null && !headerUserId.isBlank()) {
            return headerUserId.trim();
        }
        return (fallback == null || fallback.isBlank()) ? "anonymous-user" : fallback;
    }

    public static UUID resolveTenantUuid(UUID headerTenantId, String headerUserId, UUID bodyTenantId) {
        Optional<UUID> jwtUuid = resolveJwtUuid();
        if (jwtUuid.isPresent()) {
            return jwtUuid.get();
        }
        if (headerTenantId != null) {
            return headerTenantId;
        }
        if (bodyTenantId != null) {
            return bodyTenantId;
        }
        if (headerUserId != null && !headerUserId.isBlank()) {
            try {
                return UUID.fromString(headerUserId.trim());
            } catch (IllegalArgumentException ignored) {
                // fall through
            }
        }
        return null;
    }

    public static Optional<String> resolveJwtUserId() {
        return resolveJwtUuid().map(UUID::toString).or(() -> resolveJwtClaim("user_id"));
    }

    public static Optional<UUID> resolveJwtUuid() {
        Optional<Jwt> jwt = currentJwt();
        if (jwt.isEmpty()) {
            return Optional.empty();
        }
        Optional<UUID> sub = toUuid(jwt.get().getSubject());
        if (sub.isPresent()) {
            return sub;
        }
        return resolveJwtClaim("user_id").flatMap(AuthenticatedUserResolver::toUuid);
    }

    private static Optional<String> resolveJwtClaim(String claimName) {
        return currentJwt()
                .map(token -> token.getClaimAsString(claimName))
                .filter(value -> value != null && !value.isBlank())
                .map(String::trim);
    }

    private static Optional<Jwt> currentJwt() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication instanceof JwtAuthenticationToken jwtAuthenticationToken) {
            return Optional.ofNullable(jwtAuthenticationToken.getToken());
        }
        if (authentication != null && authentication.getPrincipal() instanceof Jwt jwt) {
            return Optional.of(jwt);
        }
        return Optional.empty();
    }

    private static Optional<UUID> toUuid(String value) {
        if (value == null || value.isBlank()) {
            return Optional.empty();
        }
        try {
            return Optional.of(UUID.fromString(value.trim()));
        } catch (IllegalArgumentException ex) {
            return Optional.empty();
        }
    }
}
