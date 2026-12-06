# Bus Booking

BusBooking is a Java 21 / Spring Boot journey-search app. Its search page reads
bus listings from the read-only Yaanmitra comparison API and sends users to the
operator's booking page. It does not reserve seats or confirm tickets.

## Run locally

Open PowerShell in this folder and run:

```powershell
.\mvnw.cmd spring-boot:run
```

Open <http://localhost:8080>. Search results are fetched from the upstream API;
the application does not seed sample bus trips.
Origin and destination fields provide place suggestions as the user types.

The upstream base URL can be changed with `YAANMITRA_API_BASE_URL`. By default
it is `https://yaanmitra.in/api/public/v1`.

## Data freshness and booking

Yaanmitra may return a stored result up to 48 hours old or run a limited live
search. The page shows the result type, read time, source, and fare label.
Availability and final fare must be confirmed on the operator's site. Booking
links leave BusBooking; seat selection, seat holds, payment, and ticket
confirmation are not handled here.

## Offers and coupons

The offers section is a manually curated snapshot from official AbhiBus and
redBus offer pages. Entries include their source, verification date, and any
published expiry; entries older than seven days or past their expiry are
hidden until reviewed. Update `curatedOffers` in `src/main/resources/static/app.js`
when rechecking the partner pages. These are booking-platform promotions, not
guaranteed operator discounts, and final eligibility and savings are confirmed
on the partner's checkout page.

Yaanmitra's API documentation requires this attribution:

> Data via Yaanmitra; fares from the named operators' public pages. Confirm before booking.

The API documents limits of 30 requests per minute overall and 6 live searches
per minute. Handle rate-limit responses by waiting before retrying.

## PostgreSQL

For PostgreSQL, create a `bus_booking` database and configure `DATABASE_URL`,
`DATABASE_USERNAME`, and `DATABASE_PASSWORD`, then start with the `postgres`
profile:

```powershell
$env:SPRING_PROFILES_ACTIVE = "postgres"
.\mvnw.cmd spring-boot:run
```

## Run tests

```powershell
.\mvnw.cmd test
```

## Deploy to Render

The repository includes a Dockerfile and Render Blueprint. In Render, create a
new Blueprint and connect this GitHub repository; Render will build and deploy
the web service from `render.yaml`.

The included configuration uses Render's free web-service plan, which spins
down after 15 minutes without traffic and can take about a minute to wake up.
Use it for a preview, not production. The app currently uses an in-memory H2
database, so database contents are not persistent. Add a persistent database
before storing bookings or other user data.
