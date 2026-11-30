FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src
COPY TicketTracker.Api/TicketTracker.Api.csproj TicketTracker.Api/
RUN dotnet restore TicketTracker.Api/TicketTracker.Api.csproj
COPY TicketTracker.Api/ TicketTracker.Api/
RUN dotnet publish TicketTracker.Api/TicketTracker.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:11.0
WORKDIR /app
COPY --from=build /app .
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "TicketTracker.Api.dll"]
