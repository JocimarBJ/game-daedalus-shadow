package dev.utfpr.daedalusshadow.level.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record LevelRequestDto(
        @NotNull(message = "level number is required")
        @Positive(message = "level number must be positive")
        Integer levelNumber,

        @NotBlank(message = "seed is required")
        @Size(max = 255, message = "seed must contain at most 255 characters")
        String seed,

        @NotNull(message = "height is required")
        @Positive(message = "height must be positive")
        Integer height,

        @NotNull(message = "width is required")
        @Positive(message = "width must be positive")
        Integer width
) {
}
