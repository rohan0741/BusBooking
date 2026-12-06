package com.busbooking.trip;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface BusTripRepository extends JpaRepository<BusTrip, Long> {

	List<BusTrip> findByOriginIgnoreCaseAndDestinationIgnoreCaseAndDepartureTimeGreaterThanEqualAndDepartureTimeLessThanAndAvailableSeatsGreaterThanOrderByDepartureTimeAsc(
			String origin, String destination, LocalDateTime start, LocalDateTime end, int minimumAvailableSeats);
}
