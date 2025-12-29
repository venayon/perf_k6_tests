// Import the k6 module (similar to Java imports)
import http from 'k6/http';
import { check, sleep } from 'k6';
import crypto from "k6/crypto";



// Setup function (runs once) - similar to @BeforeClass
export function setup() {
    console.log('Starting test suite...');  // Like System.out.println()
    return { baseUrl: 'https://test-api.k6.io' };
}

function vuIterUUID() {
    return (
        (__VU.toString(16).padStart(4, "0")) + "-" +
        (__ITER.toString(16).padStart(8, "0")) + "-" +
        uuidv4().slice(14)
    );
}

export function init() {
    // Configure different behavior per VU
    const ret =  {
        userType: ['admin', 'user', 'guest'][__VU % 3],
        thinkTime: 1 + (__VU % 5), // 1-5 seconds
        errorRate: 0.01 * (__VU % 10) // Vary error tolerance
    };
    console.log(ret);
}

export const options = {
    // 1. SMOKE TEST - Minimal load to verify basic functionality
    //    (Like a sanity check - "does the system start?")
    stages: [
        {duration: '30s', target: 5} // 1 user for 1 minute
    ],
    // Thresholds - Define pass/fail criteria (like test assertions)
    thresholds: {
        http_req_failed: ['rate<0.01'],    // Less than 1% failures
        http_req_duration: ['p(95)<500'],  // 95% of requests under 500ms
    }
}


// Think of this as @Test annotation in JUnit
// This is the main test function - k6 automatically executes it
export default function () {

    // HTTP request - similar to Java's HttpClient or RestTemplate
    // This is a GET request to the endpoint
    const expectedValue = 100;

    const ret =  {
        userType: ['admin', 'user', 'guest'][__VU % 3],
        thinkTime: 1 + (__VU % 5), // 1-5 seconds
        errorRate: 0.01 * (__VU % 10) // Vary error tolerance
    };
    console.log(`iteration ${__ITER} : [${ret.userType},${ret.thinkTime},${ret.errorRate}]`);
    // Assertions/Checks - similar to JUnit assertions
    check(expectedValue, 100);

    // Pause execution - similar to Thread.sleep()
    sleep(1); // Sleep for 1 second
}

// Teardown (runs once) - similar to @AfterClass
export function teardown(data) {
    console.log('Test completed. Cleanup...');
    console.log(`VU ${__VU} completed`);
}