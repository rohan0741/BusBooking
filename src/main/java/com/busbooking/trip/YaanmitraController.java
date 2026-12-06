package com.busbooking.trip;

import java.time.LocalDate;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import tools.jackson.databind.JsonNode;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/journeys")
public class YaanmitraController {

	private final YaanmitraService yaanmitraService;

	public YaanmitraController(YaanmitraService yaanmitraService) {
		this.yaanmitraService = yaanmitraService;
	}

	@GetMapping("/places")
	public JsonNode suggestPlaces(@RequestParam @NotBlank @Size(max = 60) String q) {
		return yaanmitraService.suggestPlaces(q.trim());
	}

	@GetMapping("/search")
	public JsonNode search(
			@RequestParam @NotBlank @Size(max = 80) String from,
			@RequestParam @NotBlank @Size(max = 80) String to,
			@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
			@RequestParam(defaultValue = "1") @Min(1) @Max(9) int passengers) {
		return yaanmitraService.search(from.trim(), to.trim(), date, passengers);
	}
}
