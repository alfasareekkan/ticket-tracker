namespace TicketTracker.Api.Services;

public class TriageUnavailableException(string message, Exception? innerException = null)
    : Exception(message, innerException);
