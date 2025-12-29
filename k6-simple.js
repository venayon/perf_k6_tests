import http from 'k6/http';
import { check, sleep } from 'k6';

// Simple options without complex scenarios
export let options = {
    stages: [
        { duration: '30s', target: 10 },
        { duration: '1m', target: 50 },
        { duration: '30s', target: 0 },
    ],
    thresholds: {
        http_req_duration: ['p(95)<2000'],
        http_req_failed: ['rate<0.1'],
    },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8001';

export default function () {
    // Test 1: GET all persons
    const getRes = http.get(`${BASE_URL}/persons`);
    check(getRes, { 'status was 200': (r) => r.status == 200 });

    // Test 2: Create a person
    const personData = JSON.stringify({
        first_name: "Test",
        last_name: "User",
        dob: "1990-01-01",
        address: {
            id: "test123",
            uprn: 123456,
            address: {
                lines: ["123 Test St"],
                town: "Testville",
                postcode: "12345",
                country: {
                    code: "US",
                    name: "United States"
                }
            },
            language: "en"
        }
    });

    const headers = { 'Content-Type': 'application/json' };
    const createRes = http.post(`${BASE_URL}/persons`, personData, { headers });
    check(createRes, { 'status was 201': (r) => r.status == 201 });

    sleep(1);
}