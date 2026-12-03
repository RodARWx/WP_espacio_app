package com.espacio.backend.catalog.application.port.in;

import com.espacio.backend.catalog.domain.SpaceFitEvaluation;
import java.util.List;
import java.util.UUID;

public interface EvaluateSpaceFitUseCase {
    SpaceFitEvaluation.Result evaluateSpaceFit(
            UUID propertyId,
            String targetRoomName,
            double circulationFactor,
            List<SpaceFitEvaluation.SpaceFitItem> items
    );
}
