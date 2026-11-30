package dev.utfpr.daedalusshadow.level;

import dev.utfpr.daedalusshadow.exception.exceptiontypes.LevelAlreadyExistsException;
import dev.utfpr.daedalusshadow.exception.exceptiontypes.LevelNotFoundException;
import dev.utfpr.daedalusshadow.level.dto.LevelProgressRequestDto;
import dev.utfpr.daedalusshadow.level.dto.LevelRequestDto;
import dev.utfpr.daedalusshadow.user.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class LevelService {
    private final LevelRepository levelRepository;
    private final UserService userService;

    @Transactional
    public Level create(UUID userId, LevelRequestDto request) {
        if (levelRepository.existsByUser_IdAndLevelNumber(userId, request.levelNumber())) {
            throw new LevelAlreadyExistsException(request.levelNumber());
        }

        Level level = new Level();
        level.setUser(userService.findEntityById(userId));
        applyRequest(level, request);
        level.setCreatedAt(Instant.now());
        return levelRepository.save(level);
    }

    @Transactional(readOnly = true)
    public List<Level> findAllByUser(UUID userId) {
        return levelRepository.findAllByUser_IdOrderByLevelNumberAsc(userId);
    }

    @Transactional(readOnly = true)
    public Level findById(UUID userId, UUID levelId) {
        return findOwnedLevel(userId, levelId);
    }

    @Transactional
    public Level update(UUID userId, UUID levelId, LevelRequestDto request) {
        Level level = findOwnedLevel(userId, levelId);
        if (levelRepository.existsByUser_IdAndLevelNumberAndIdNot(
                userId,
                request.levelNumber(),
                levelId
        )) {
            throw new LevelAlreadyExistsException(request.levelNumber());
        }

        boolean levelChanged = !level.getLevelNumber().equals(request.levelNumber())
                || !level.getSeed().equals(request.seed())
                || !level.getHeight().equals(request.height())
                || !level.getWidth().equals(request.width());
        applyRequest(level, request);
        if (levelChanged) {
            level.setCompleted(false);
            level.setBestTimeSeconds(null);
            level.setCompletedAt(null);
        }
        level.setUpdatedAt(Instant.now());
        return levelRepository.save(level);
    }

    @Transactional
    public Level recordProgress(UUID userId, UUID levelId, LevelProgressRequestDto request) {
        Level level = findOwnedLevel(userId, levelId);
        Instant now = Instant.now();

        if (!level.isCompleted()) {
            level.setCompletedAt(now);
        }
        level.setCompleted(true);
        if (level.getBestTimeSeconds() == null
                || request.elapsedSeconds() < level.getBestTimeSeconds()) {
            level.setBestTimeSeconds(request.elapsedSeconds());
        }
        level.setUpdatedAt(now);
        return levelRepository.save(level);
    }

    @Transactional
    public void delete(UUID userId, UUID levelId) {
        Level level = findOwnedLevel(userId, levelId);
        levelRepository.delete(level);
    }

    private Level findOwnedLevel(UUID userId, UUID levelId) {
        return levelRepository.findByIdAndUser_Id(levelId, userId)
                .orElseThrow(() -> new LevelNotFoundException("No level found with id " + levelId));
    }

    private void applyRequest(Level level, LevelRequestDto request) {
        level.setLevelNumber(request.levelNumber());
        level.setSeed(request.seed());
        level.setHeight(request.height());
        level.setWidth(request.width());
    }
}
