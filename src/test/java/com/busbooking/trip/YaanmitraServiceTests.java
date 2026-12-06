package com.busbooking.trip;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.time.LocalDate;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

class YaanmitraServiceTests {

	private static final String API_BASE_URL = "https://yaanmitra.in/api/public/v1";

	@Test
	void suggestPlacesRequestsMatchesForQuery() {
		RestClient.Builder builder = RestClient.builder();
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		server.expect(requestTo(API_BASE_URL + "/places?q=D"))
				.andExpect(method(HttpMethod.GET))
				.andRespond(withSuccess("""
						{
						  "query": "D",
						  "places": [
						    { "id": "delhi", "name": "Delhi", "state": "Delhi" }
						  ]
						}
						""", MediaType.APPLICATION_JSON));

		YaanmitraService service = new YaanmitraService(builder.build(), API_BASE_URL);
		var response = service.suggestPlaces("D");

		assertEquals("Delhi", response.path("places").get(0).path("name").asText());
		assertEquals("delhi", response.path("places").get(0).path("id").asText());
		server.verify();
	}

	@Test
	void searchRequestsRouteAndReturnsUpstreamJson() {
		RestClient.Builder builder = RestClient.builder();
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		server.expect(requestTo(API_BASE_URL + "/routes/Delhi/Jaipur?date=2030-05-12&passengers=2"))
				.andExpect(method(HttpMethod.GET))
				.andRespond(withSuccess("""
						{
						  "data": "live",
						  "modes": [
						    {
						      "mode": "bus",
						      "options": [
						        { "operator": "Example Operator" }
						      ]
						    }
						  ]
						}
						""", MediaType.APPLICATION_JSON));

		YaanmitraService service = new YaanmitraService(builder.build(), API_BASE_URL);
		var response = service.search("Delhi", "Jaipur", LocalDate.of(2030, 5, 12), 2);

		assertEquals("live", response.path("data").asText());
		assertEquals("bus", response.path("modes").get(0).path("mode").asText());
		assertEquals("Example Operator",
				response.path("modes").get(0).path("options").get(0).path("operator").asText());
		server.verify();
	}

	@Test
	void searchPreservesUpstreamRateLimitStatus() {
		RestClient.Builder builder = RestClient.builder();
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		server.expect(requestTo(API_BASE_URL + "/routes/Delhi/Jaipur?date=2030-05-12&passengers=1"))
				.andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS)
						.contentType(MediaType.APPLICATION_JSON)
						.body("{\"message\":\"Rate limit reached\"}"));

		YaanmitraService service = new YaanmitraService(builder.build(), API_BASE_URL);
		ResponseStatusException exception = assertThrows(
				ResponseStatusException.class,
				() -> service.search("Delhi", "Jaipur", LocalDate.of(2030, 5, 12), 1));

		assertEquals(HttpStatus.TOO_MANY_REQUESTS, exception.getStatusCode());
		server.verify();
	}
}
