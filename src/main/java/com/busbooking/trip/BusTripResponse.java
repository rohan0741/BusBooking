package com.busbooking.trip;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record BusTripResponse(
		Long id,
		String busName,
		String origin,
		String destination,
		LocalDateTime departureTime,
		LocalDateTime arrivalTime,
		BigDecimal fare,
		int availableSeats) {

	public static BusTripResponse from(BusTrip trip) {
		return new BusTripResponse(
				trip.getId(),
				trip.getBusName(),
				trip.getOrigin(),
				trip.getDestination(),
				trip.getDepartureTime(),
				trip.getArrivalTime(),
				trip.getFare(),
				trip.getAvailableSeats());
	}
}
