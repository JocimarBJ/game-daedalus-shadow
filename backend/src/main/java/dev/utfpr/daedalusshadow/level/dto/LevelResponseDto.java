package dev.utfpr.daedalusshadow.level.dto;

import dev.utfpr.daedalusshadow.level.Level;

import java.time.Instant;
import java.util.UUID;

public record LevelResponseDto(
        UUID id,
        Integer levelNumber,
        String seed,
        Integer height,
        Integer width,
        boolean completed,
        Integer bestTimeSeconds,
        Instant completedAt,
        Instant createdAt,
        Instant updatedAt
) {
    public LevelResponseDto(Level level) {
        this(
                level.getId(),
                level.getLevelNumber(),
                level.getSeed(),
                level.getHeight(),
                level.getWidth(),
                level.isCompleted(),
                level.getBestTimeSeconds(),
                level.getCompletedAt(),
                level.getCreatedAt(),
                level.getUpdatedAt()
        );
    }
}
