package dev.utfpr.daedalusshadow.level;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface LevelRepository extends JpaRepository<Level, UUID> {
    List<Level> findAllByUser_IdOrderByLevelNumberAsc(UUID userId);
    Optional<Level> findByIdAndUser_Id(UUID levelId, UUID userId);
    boolean existsByUser_IdAndLevelNumber(UUID userId, Integer levelNumber);
    boolean existsByUser_IdAndLevelNumberAndIdNot(UUID userId, Integer levelNumber, UUID levelId);
}
