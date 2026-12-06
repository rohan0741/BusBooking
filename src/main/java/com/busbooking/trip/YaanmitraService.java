package com.busbooking.trip;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;

import org.springframework.web.util.UriComponentsBuilder;

@Service
public class YaanmitraService {

	private final RestClient restClient;
	private final String apiBaseUrl;

	@Autowired
	public YaanmitraService(@Value("${yaanmitra.api.base-url}") String apiBaseUrl) {
		this(RestClient.create(), apiBaseUrl);
	}

	YaanmitraService(RestClient restClient, String apiBaseUrl) {
		this.restClient = restClient;
		this.apiBaseUrl = apiBaseUrl;
	}

	public JsonNode suggestPlaces(String query) {
		URI uri = UriComponentsBuilder.fromUriString(apiBaseUrl)
				.pathSegment("places")
				.queryParam("q", query)
				.encode(StandardCharsets.UTF_8)
				.build()
				.toUri();
		return get(uri);
	}

	public JsonNode search(String from, String to, LocalDate date, int passengers) {
		URI uri = UriComponentsBuilder.fromUriString(apiBaseUrl)
				.pathSegment("routes", from, to)
				.queryParam("date", date)
				.queryParam("passengers", passengers)
				.encode(StandardCharsets.UTF_8)
				.build()
				.toUri();

		return get(uri);
	}

	private JsonNode get(URI uri) {
		try {
			JsonNode response = restClient.get()
					.uri(uri)
					.retrieve()
					.body(JsonNode.class);
			if (response == null) {
				throw new ResponseStatusException(
						HttpStatus.BAD_GATEWAY,
						"Travel data provider returned an empty response");
			}
			return response;
		} catch (RestClientResponseException exception) {
			if (exception.getStatusCode().is4xxClientError()) {
				throw new ResponseStatusException(
						exception.getStatusCode(),
						"Travel data provider rejected the search request",
						exception);
			}
			throw new ResponseStatusException(
					HttpStatus.BAD_GATEWAY,
					"Travel data provider could not complete the search",
					exception);
		} catch (RestClientException exception) {
			throw new ResponseStatusException(
					HttpStatus.BAD_GATEWAY,
					"Travel data provider is unavailable",
					exception);
		}
	}
}
