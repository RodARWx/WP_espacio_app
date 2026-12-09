package com.espacio.backend.shared.web;

import com.espacio.backend.catalog.domain.DomainInvariantException;
import jakarta.servlet.http.HttpServletRequest;
import java.net.URI;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(DomainInvariantException.class)
    public ProblemDetail handleDomainInvariant(DomainInvariantException ex, HttpServletRequest request) {
        HttpStatus status = switch (ex.errorCode()) {
            case "PROPERTY_NOT_FOUND", "VISIT_NOT_FOUND" -> HttpStatus.NOT_FOUND;
            case "PROPERTY_DELETED", "VISIT_DELETED" -> HttpStatus.GONE;
            default -> HttpStatus.UNPROCESSABLE_ENTITY;
        };
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, ex.getMessage());
        problem.setType(URI.create("https://api.espacio.ec/errors/" + ex.errorCode().toLowerCase().replace('_', '-')));
        problem.setTitle("Domain Invariant Violation");
        problem.setInstance(URI.create(request.getRequestURI()));
        problem.setProperty("errorCode", ex.errorCode());
        problem.setProperty("timestamp", Instant.now().toString());
        return problem;
    }
}
