package com.espacio.backend.catalog.domain;

public final class DomainInvariantException extends RuntimeException {

    private final String errorCode;

    public DomainInvariantException(String errorCode, String message) {
        super(message);
        this.errorCode = errorCode;
    }

    public String errorCode() {
        return errorCode;
    }
}
