package dev.utfpr.daedalusshadow.exception.exceptiontypes;

public class LevelNotFoundException extends RuntimeException {
    public LevelNotFoundException(String message) {
        super("Level not found. " + message);
    }
}
