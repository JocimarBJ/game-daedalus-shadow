package dev.utfpr.daedalusshadow.level;

import dev.utfpr.daedalusshadow.level.dto.LevelProgressRequestDto;
import dev.utfpr.daedalusshadow.level.dto.LevelRequestDto;
import dev.utfpr.daedalusshadow.user.CustomUserPrincipal;
import dev.utfpr.daedalusshadow.user.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class LevelControllerTest {
    @Mock
    private LevelService levelService;

    @InjectMocks
    private LevelController levelController;

    private UUID userId;
    private UUID levelId;
    private CustomUserPrincipal principal;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        levelId = UUID.randomUUID();
        User user = new User();
        user.setId(userId);
        principal = new CustomUserPrincipal(user);
    }

    @Test
    void createsLevelAndReturnsCreated() {
        Level level = level();
        when(levelService.create(userId, new LevelRequestDto(1, "seed", 10, 12))).thenReturn(level);

        ResponseEntity<?> response = levelController.create(
                principal,
                new LevelRequestDto(1, "seed", 10, 12)
        );

        assertEquals(HttpStatus.CREATED, response.getStatusCode());
        verify(levelService).create(userId, new LevelRequestDto(1, "seed", 10, 12));
    }

    @Test
    void listsAuthenticatedUsersLevels() {
        when(levelService.findAllByUser(userId)).thenReturn(List.of(level()));

        ResponseEntity<?> response = levelController.findAll(principal);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        verify(levelService).findAllByUser(userId);
    }

    @Test
    void recordsProgressForAuthenticatedUser() {
        LevelProgressRequestDto progress = new LevelProgressRequestDto(60);
        when(levelService.recordProgress(userId, levelId, progress)).thenReturn(level());

        ResponseEntity<?> response = levelController.recordProgress(principal, levelId, progress);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        verify(levelService).recordProgress(userId, levelId, progress);
    }

    @Test
    void deletesLevelAndReturnsNoContent() {
        ResponseEntity<Void> response = levelController.delete(principal, levelId);

        assertEquals(HttpStatus.NO_CONTENT, response.getStatusCode());
        verify(levelService).delete(userId, levelId);
    }

    private Level level() {
        Level level = new Level();
        level.setId(levelId);
        level.setUser(principal.getUser());
        level.setLevelNumber(1);
        level.setSeed("seed");
        level.setHeight(10);
        level.setWidth(12);
        return level;
    }
}
