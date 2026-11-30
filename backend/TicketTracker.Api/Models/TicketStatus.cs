using System.ComponentModel;

namespace TicketTracker.Api.Models;

[TypeConverter(typeof(SnakeCaseEnumConverter<TicketStatus>))]
public enum TicketStatus
{
    Open,
    InProgress,
    Closed
}
