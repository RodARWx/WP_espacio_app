package com.espacio.backend.scheduling.domain;

public enum VisitStatus {
    PENDING_PAYMENT,
    REQUESTED,
    CONFIRMED,
    CHECKED_IN,
    CANCELLED_BY_TENANT,
    CANCELLED_BY_LANDLORD,
    CANCELLED_BY_CLOSURE,
    LANDLORD_NO_SHOW,
    EXPIRED,
    DELETED
}
