package com.busbooking.trip;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class BusTripSearchTests {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private BusTripRepository busTripRepository;

	private final LocalDate travelDate = LocalDate.of(2030, 5, 12);

	@BeforeEach
	void setUp() {
		busTripRepository.deleteAll();
		busTripRepository.save(new BusTrip(
				"Morning Express",
				"Delhi",
				"Jaipur",
				LocalDateTime.of(travelDate, LocalTime.of(8, 0)),
				LocalDateTime.of(travelDate, LocalTime.of(13, 0)),
				new BigDecimal("650.00"),
				12));
		busTripRepository.save(new BusTrip(
				"Sold Out",
				"Delhi",
				"Jaipur",
				LocalDateTime.of(travelDate, LocalTime.of(9, 0)),
				LocalDateTime.of(travelDate, LocalTime.of(14, 0)),
				new BigDecimal("700.00"),
				0));
		busTripRepository.save(new BusTrip(
				"Next Day Express",
				"Delhi",
				"Jaipur",
				LocalDateTime.of(travelDate.plusDays(1), LocalTime.of(8, 0)),
				LocalDateTime.of(travelDate.plusDays(1), LocalTime.of(13, 0)),
				new BigDecimal("650.00"),
				12));
	}

	@Test
	void searchReturnsAvailableTripsForTheSelectedRouteAndDateInDepartureOrder() throws Exception {
		mockMvc.perform(get("/api/trips/search")
				.param("from", "delhi")
				.param("to", "JAIPUR")
				.param("date", travelDate.toString()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].busName").value("Morning Express"))
				.andExpect(jsonPath("$[0].availableSeats").value(12));
	}

	@Test
	void searchRejectsAnInvalidDate() throws Exception {
		mockMvc.perform(get("/api/trips/search")
				.param("from", "Delhi")
				.param("to", "Jaipur")
				.param("date", "not-a-date"))
				.andExpect(status().isBadRequest());
	}
}
