package com.busbooking.trip;

import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/trips")
public class BusTripController {

	private final BusTripRepository busTripRepository;

	public BusTripController(BusTripRepository busTripRepository) {
		this.busTripRepository = busTripRepository;
	}

	@GetMapping("/search")
	public List<BusTripResponse> search(
			@RequestParam String from,
			@RequestParam String to,
			@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
		return busTripRepository
				.findByOriginIgnoreCaseAndDestinationIgnoreCaseAndDepartureTimeGreaterThanEqualAndDepartureTimeLessThanAndAvailableSeatsGreaterThanOrderByDepartureTimeAsc(
						from.trim(),
						to.trim(),
						date.atStartOfDay(),
						date.plusDays(1).atStartOfDay(),
						0)
				.stream()
				.map(BusTripResponse::from)
				.toList();
	}
}
