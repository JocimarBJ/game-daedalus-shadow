package dev.utfpr.daedalusshadow.level;

import dev.utfpr.daedalusshadow.exception.exceptiontypes.LevelAlreadyExistsException;
import dev.utfpr.daedalusshadow.exception.exceptiontypes.LevelNotFoundException;
import dev.utfpr.daedalusshadow.level.dto.LevelProgressRequestDto;
import dev.utfpr.daedalusshadow.level.dto.LevelRequestDto;
import dev.utfpr.daedalusshadow.user.User;
import dev.utfpr.daedalusshadow.user.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class LevelServiceTest {
    @Mock
    private LevelRepository levelRepository;

    @Mock
    private UserService userService;

    @InjectMocks
    private LevelService levelService;

    private UUID userId;
    private User user;
    private LevelRequestDto request;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        user = new User();
        user.setId(userId);
        request = new LevelRequestDto(1, "seed-1", 10, 12);
    }

    @Test
    void createsLevelForCurrentUser() {
        when(levelRepository.existsByUser_IdAndLevelNumber(userId, 1)).thenReturn(false);
        when(userService.findEntityById(userId)).thenReturn(user);
        when(levelRepository.save(any(Level.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Level result = levelService.create(userId, request);

        assertEquals(user, result.getUser());
        assertEquals(1, result.getLevelNumber());
        assertEquals("seed-1", result.getSeed());
        assertFalse(result.isCompleted());
        assertNotNull(result.getCreatedAt());
        verify(levelRepository).save(any(Level.class));
    }

    @Test
    void rejectsDuplicateLevelNumberForSameUser() {
        when(levelRepository.existsByUser_IdAndLevelNumber(userId, 1)).thenReturn(true);

        assertThrows(LevelAlreadyExistsException.class, () -> levelService.create(userId, request));

        verify(userService, never()).findEntityById(any());
        verify(levelRepository, never()).save(any());
    }

    @Test
    void listsOnlyLevelsForUserInNumberOrder() {
        List<Level> levels = List.of(new Level(), new Level());
        when(levelRepository.findAllByUser_IdOrderByLevelNumberAsc(userId)).thenReturn(levels);

        assertEquals(levels, levelService.findAllByUser(userId));
        verify(levelRepository).findAllByUser_IdOrderByLevelNumberAsc(userId);
    }

    @Test
    void doesNotExposeLevelOwnedByAnotherUser() {
        UUID levelId = UUID.randomUUID();
        when(levelRepository.findByIdAndUser_Id(levelId, userId)).thenReturn(Optional.empty());

        assertThrows(LevelNotFoundException.class, () -> levelService.findById(userId, levelId));
    }

    @Test
    void updatesOwnedLevel() {
        UUID levelId = UUID.randomUUID();
        Level level = existingLevel(levelId);
        LevelRequestDto update = new LevelRequestDto(2, "seed-2", 15, 16);
        when(levelRepository.findByIdAndUser_Id(levelId, userId)).thenReturn(Optional.of(level));
        when(levelRepository.existsByUser_IdAndLevelNumberAndIdNot(userId, 2, levelId)).thenReturn(false);
        when(levelRepository.save(level)).thenReturn(level);

        Level result = levelService.update(userId, levelId, update);

        assertEquals(2, result.getLevelNumber());
        assertEquals("seed-2", result.getSeed());
        assertEquals(15, result.getHeight());
        assertEquals(16, result.getWidth());
        assertNotNull(result.getUpdatedAt());
        verify(levelRepository).save(level);
    }

    @Test
    void resetsProgressWhenLevelConfigurationChanges() {
        UUID levelId = UUID.randomUUID();
        Level level = existingLevel(levelId);
        level.setCompleted(true);
        level.setBestTimeSeconds(60);
        level.setCompletedAt(Instant.now());
        LevelRequestDto update = new LevelRequestDto(1, "new-seed", 10, 12);
        when(levelRepository.findByIdAndUser_Id(levelId, userId)).thenReturn(Optional.of(level));
        when(levelRepository.existsByUser_IdAndLevelNumberAndIdNot(userId, 1, levelId)).thenReturn(false);
        when(levelRepository.save(level)).thenReturn(level);

        Level result = levelService.update(userId, levelId, update);

        assertFalse(result.isCompleted());
        assertNull(result.getBestTimeSeconds());
        assertNull(result.getCompletedAt());
    }

    @Test
    void rejectsDuplicateNumberWhenUpdating() {
        UUID levelId = UUID.randomUUID();
        Level level = existingLevel(levelId);
        LevelRequestDto update = new LevelRequestDto(2, "seed-2", 15, 16);
        when(levelRepository.findByIdAndUser_Id(levelId, userId)).thenReturn(Optional.of(level));
        when(levelRepository.existsByUser_IdAndLevelNumberAndIdNot(userId, 2, levelId)).thenReturn(true);

        assertThrows(LevelAlreadyExistsException.class, () -> levelService.update(userId, levelId, update));

        verify(levelRepository, never()).save(any());
    }

    @Test
    void recordsCompletionAndKeepsBestTime() {
        UUID levelId = UUID.randomUUID();
        Level level = existingLevel(levelId);
        level.setBestTimeSeconds(90);
        LevelProgressRequestDto progress = new LevelProgressRequestDto(75);
        when(levelRepository.findByIdAndUser_Id(levelId, userId)).thenReturn(Optional.of(level));
        when(levelRepository.save(level)).thenReturn(level);

        Level result = levelService.recordProgress(userId, levelId, progress);

        assertTrue(result.isCompleted());
        assertEquals(75, result.getBestTimeSeconds());
        assertNotNull(result.getCompletedAt());
        assertNotNull(result.getUpdatedAt());
    }

    @Test
    void keepsBestTimeWhenNewCompletionIsSlower() {
        UUID levelId = UUID.randomUUID();
        Level level = existingLevel(levelId);
        level.setBestTimeSeconds(75);
        level.setCompleted(true);
        Instant firstCompletion = Instant.parse("2026-01-01T00:00:00Z");
        level.setCompletedAt(firstCompletion);
        when(levelRepository.findByIdAndUser_Id(levelId, userId)).thenReturn(Optional.of(level));
        when(levelRepository.save(level)).thenReturn(level);

        Level result = levelService.recordProgress(userId, levelId, new LevelProgressRequestDto(90));

        assertEquals(75, result.getBestTimeSeconds());
        assertEquals(firstCompletion, result.getCompletedAt());
    }

    @Test
    void deletesOnlyOwnedLevel() {
        UUID levelId = UUID.randomUUID();
        Level level = existingLevel(levelId);
        when(levelRepository.findByIdAndUser_Id(levelId, userId)).thenReturn(Optional.of(level));

        levelService.delete(userId, levelId);

        verify(levelRepository).delete(level);
    }

    private Level existingLevel(UUID levelId) {
        Level level = new Level();
        level.setId(levelId);
        level.setUser(user);
        level.setLevelNumber(1);
        level.setSeed("seed-1");
        level.setHeight(10);
        level.setWidth(12);
        return level;
    }
}
