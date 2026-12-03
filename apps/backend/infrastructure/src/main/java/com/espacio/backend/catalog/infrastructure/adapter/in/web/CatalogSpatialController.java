package com.espacio.backend.catalog.infrastructure.adapter.in.web;

import com.espacio.backend.catalog.application.port.in.EvaluateSpaceFitUseCase;
import com.espacio.backend.catalog.application.port.in.PublishPropertyUseCase;
import com.espacio.backend.catalog.domain.Property;
import com.espacio.backend.catalog.domain.SpaceFitEvaluation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Positive;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/properties")
public class CatalogSpatialController {

    private final PublishPropertyUseCase publishPropertyUseCase;
    private final EvaluateSpaceFitUseCase evaluateSpaceFitUseCase;

    public CatalogSpatialController(
            PublishPropertyUseCase publishPropertyUseCase,
            EvaluateSpaceFitUseCase evaluateSpaceFitUseCase
    ) {
        this.publishPropertyUseCase = publishPropertyUseCase;
        this.evaluateSpaceFitUseCase = evaluateSpaceFitUseCase;
    }

    @PostMapping("/{propertyId}/publish")
    public ResponseEntity<PublishResponse> publish(@PathVariable UUID propertyId) {
        Property published = publishPropertyUseCase.publishProperty(propertyId);
        return ResponseEntity.ok(new PublishResponse(published.propertyId(), published.status().name()));
    }

    @PostMapping("/{propertyId}/space-fit")
    public ResponseEntity<SpaceFitEvaluation.Result> evaluateSpaceFit(
            @PathVariable UUID propertyId,
            @Valid @RequestBody SpaceFitRequest request
    ) {
        List<SpaceFitEvaluation.SpaceFitItem> items = request.items().stream()
                .map(i -> new SpaceFitEvaluation.SpaceFitItem(i.name(), i.length(), i.width(), i.height(), i.quantity()))
                .toList();
        SpaceFitEvaluation.Result result = evaluateSpaceFitUseCase.evaluateSpaceFit(
                propertyId,
                request.targetRoomName(),
                request.circulationFactor() == null ? 1.3 : request.circulationFactor(),
                items
        );
        return ResponseEntity.ok(result);
    }

    public record PublishResponse(UUID propertyId, String status) {}

    public record SpaceFitRequest(
            String targetRoomName,
            Double circulationFactor,
            @NotEmpty List<@Valid SpaceFitItemPayload> items
    ) {}

    public record SpaceFitItemPayload(
            @NotBlank String name,
            @Positive double length,
            @Positive double width,
            @Positive double height,
            @Min(1) int quantity
    ) {}
}
