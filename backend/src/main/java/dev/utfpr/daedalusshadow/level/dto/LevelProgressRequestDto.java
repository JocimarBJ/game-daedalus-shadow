package dev.utfpr.daedalusshadow.level.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

public record LevelProgressRequestDto(
        @NotNull(message = "elapsed time is required")
        @PositiveOrZero(message = "elapsed time cannot be negative")
        Integer elapsedSeconds
) {
}
