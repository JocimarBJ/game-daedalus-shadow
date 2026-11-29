package dev.utfpr.daedalusshadow.level;

import dev.utfpr.daedalusshadow.level.dto.LevelProgressRequestDto;
import dev.utfpr.daedalusshadow.level.dto.LevelRequestDto;
import dev.utfpr.daedalusshadow.level.dto.LevelResponseDto;
import dev.utfpr.daedalusshadow.user.CustomUserPrincipal;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/levels")
@RequiredArgsConstructor
public class LevelController {
    private final LevelService levelService;

    @PostMapping
    public ResponseEntity<LevelResponseDto> create(
            @AuthenticationPrincipal CustomUserPrincipal principal,
            @Valid @RequestBody LevelRequestDto request
    ) {
        LevelResponseDto response = new LevelResponseDto(
                levelService.create(principal.getUser().getId(), request)
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public ResponseEntity<List<LevelResponseDto>> findAll(
            @AuthenticationPrincipal CustomUserPrincipal principal
    ) {
        List<LevelResponseDto> response = levelService
                .findAllByUser(principal.getUser().getId())
                .stream()
                .map(LevelResponseDto::new)
                .toList();
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{levelId}")
    public ResponseEntity<LevelResponseDto> findById(
            @AuthenticationPrincipal CustomUserPrincipal principal,
            @PathVariable UUID levelId
    ) {
        return ResponseEntity.ok(new LevelResponseDto(
                levelService.findById(principal.getUser().getId(), levelId)
        ));
    }

    @PutMapping("/{levelId}")
    public ResponseEntity<LevelResponseDto> update(
            @AuthenticationPrincipal CustomUserPrincipal principal,
            @PathVariable UUID levelId,
            @Valid @RequestBody LevelRequestDto request
    ) {
        return ResponseEntity.ok(new LevelResponseDto(
                levelService.update(principal.getUser().getId(), levelId, request)
        ));
    }

    @PatchMapping("/{levelId}/progress")
    public ResponseEntity<LevelResponseDto> recordProgress(
            @AuthenticationPrincipal CustomUserPrincipal principal,
            @PathVariable UUID levelId,
            @Valid @RequestBody LevelProgressRequestDto request
    ) {
        return ResponseEntity.ok(new LevelResponseDto(
                levelService.recordProgress(principal.getUser().getId(), levelId, request)
        ));
    }

    @DeleteMapping("/{levelId}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal CustomUserPrincipal principal,
            @PathVariable UUID levelId
    ) {
        levelService.delete(principal.getUser().getId(), levelId);
        return ResponseEntity.noContent().build();
    }
}
