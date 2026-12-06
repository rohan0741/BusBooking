package com.busbooking.trip;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "bus_trips")
public class BusTrip {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false)
	private String busName;

	@Column(nullable = false)
	private String origin;

	@Column(nullable = false)
	private String destination;

	@Column(nullable = false)
	private LocalDateTime departureTime;

	@Column(nullable = false)
	private LocalDateTime arrivalTime;

	@Column(nullable = false, precision = 10, scale = 2)
	private BigDecimal fare;

	@Column(nullable = false)
	private int availableSeats;

	protected BusTrip() {
	}

	public BusTrip(String busName, String origin, String destination, LocalDateTime departureTime,
			LocalDateTime arrivalTime, BigDecimal fare, int availableSeats) {
		this.busName = busName;
		this.origin = origin;
		this.destination = destination;
		this.departureTime = departureTime;
		this.arrivalTime = arrivalTime;
		this.fare = fare;
		this.availableSeats = availableSeats;
	}

	public Long getId() {
		return id;
	}

	public String getBusName() {
		return busName;
	}

	public String getOrigin() {
		return origin;
	}

	public String getDestination() {
		return destination;
	}

	public LocalDateTime getDepartureTime() {
		return departureTime;
	}

	public LocalDateTime getArrivalTime() {
		return arrivalTime;
	}

	public BigDecimal getFare() {
		return fare;
	}

	public int getAvailableSeats() {
		return availableSeats;
	}
}
