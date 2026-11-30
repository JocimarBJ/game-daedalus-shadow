package dev.utfpr.daedalusshadow.exception.exceptiontypes;

public class LevelAlreadyExistsException extends RuntimeException {
    public LevelAlreadyExistsException(Integer levelNumber) {
        super("A level with number " + levelNumber + " already exists for this user.");
    }
}
