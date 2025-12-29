import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const createPersonDuration = new Trend('create_person_duration');
const getPersonDuration = new Trend('get_person_duration');
const deletePersonDuration = new Trend('delete_person_duration');

// Base configuration
const BASE_URL = __ENV.BASE_URL || 'http://localhost:8001';

// Test data
const testPerson = {
    first_name: "John",
    last_name: "Doe",
    dob: "1990-01-15",
    address: {
        id: "addr_" + Math.random().toString(36).substr(2, 9),
        uprn: Math.floor(Math.random() * 1000000),
        address: {
            lines: ["123 Main St", "Apt 4B"],
            town: "London",
            county: "Greater London",
            postcode: "SW1A 1AA",
            country: {
                code: "GB",
                name: "United Kingdom"
            }
        },
        language: "en"
    }
};

// Export options - FIXED: Proper JSON structure
export let options = {
    // Scenario configuration based on environment variable
    scenarios: (function() {
        const scenario = __ENV.SCENARIO || 'smoke';
        
        const scenarios = {
            smoke: {
                smoke_test: {
                    executor: 'shared-iterations',
                    vus: 1,
                    iterations: 10,
                    maxDuration: '1m',
                }
            },
            load: {
                load_test: {
                    executor: 'ramping-vus',
                    startVUs: 0,
                    stages: [
                        { duration: '30s', target: 10 },
                        { duration: '1m', target: 50 },
                        { duration: '30s', target: 0 },
                    ],
                    gracefulRampDown: '30s',
                }
            },
            stress: {
                stress_test: {
                    executor: 'ramping-arrival-rate',
                    startRate: 0,
                    timeUnit: '1s',
                    preAllocatedVUs: 10,
                    maxVUs: 100,
                    stages: [
                        { duration: '2m', target: 10 },
                        { duration: '3m', target: 30 },
                        { duration: '1m', target: 10 },
                        { duration: '1m', target: 0 },
                    ],
                }
            }
        };
        
        return scenarios[scenario] || scenarios.smoke;
    })(),
    
    // Thresholds
    thresholds: {
        'http_req_duration': ['p(95)<2000', 'p(99)<3000'],
        'http_req_failed': ['rate<0.05'],
        'errors': ['rate<0.01'],
        'create_person_duration': ['p(95)<1000'],
        'get_person_duration': ['p(95)<500'],
    },
    
    // Tags
    tags: {
        environment: __ENV.ENV || 'local',
        api: 'person-address',
        scenario: __ENV.SCENARIO || 'smoke'
    },
    
    // Discard response bodies for better performance in load tests
    discardResponseBodies: __ENV.SCENARIO === 'stress' ? true : false,
};

// Helper function to create unique test data
function generateTestPerson() {
    const timestamp = Date.now();
    const randomId = Math.random().toString(36).substr(2, 9);
    
    return {
        first_name: `Test${timestamp}`,
        last_name: `User${randomId}`,
        dob: "1990-01-15",
        address: {
            id: "addr_" + randomId,
            uprn: Math.floor(Math.random() * 1000000),
            address: {
                lines: [`${Math.floor(Math.random() * 1000)} Test St`],
                town: "Test Town",
                county: "Test County",
                postcode: "TE5T 1NG",
                subdivision: {
                    code: "TS",
                    name: "Test State"
                },
                country: {
                    code: "GB",
                    name: "United Kingdom"
                }
            },
            language: "en"
        }
    };
}

export function setup() {
    console.log(`🚀 Starting test against: ${BASE_URL}`);
    console.log(`📊 Scenario: ${__ENV.SCENARIO || 'smoke'}`);
    console.log(`🌍 Environment: ${__ENV.ENV || 'local'}`);
    return { 
        baseUrl: BASE_URL,
        testData: generateTestPerson()
    };
}

export default function(data) {
    const { baseUrl, testData } = data;
    
    // Group 1: Test GET all persons
    group('GET All Persons', function() {
        const response = http.get(`${baseUrl}/persons`);
        
        check(response, {
            'GET /persons status is 200': (r) => r.status === 200,
            'GET /persons has valid JSON': (r) => {
                try {
                    r.json();
                    return true;
                } catch (e) {
                    return false;
                }
            }
        });
        
        errorRate.add(response.status !== 200);
        
        // Add a small delay
        sleep(0.5);
    });
    
    // Group 2: Test POST create person
    let createdPersonId = null;
    
    group('CREATE Person', function() {
        const headers = { 
            'Content-Type': 'application/json',
            'User-Agent': 'K6-Performance-Test/1.0'
        };
        
        const startTime = Date.now();
        const response = http.post(
            `${baseUrl}/persons`,
            JSON.stringify(testData),
            { headers }
        );
        const duration = Date.now() - startTime;
        createPersonDuration.add(duration);
        
        check(response, {
            'POST /persons status is 201': (r) => r.status === 201,
            'POST /persons returns person_id': (r) => {
                try {
                    const body = r.json();
                    return body && body.person_id;
                } catch (e) {
                    return false;
                }
            }
        });
        
        errorRate.add(response.status !== 201);
        
        if (response.status === 201) {
            try {
                const body = response.json();
                createdPersonId = body.person_id;
                console.log(`✅ Created person with ID: ${createdPersonId}`);
            } catch (e) {
                console.error('Failed to parse response:', e);
            }
        }
        
        sleep(0.5);
    });
    
    // Group 3: Test GET specific person (if created successfully)
    if (createdPersonId) {
        group('GET Specific Person', function() {
            const startTime = Date.now();
            const response = http.get(`${baseUrl}/persons/${createdPersonId}`);
            const duration = Date.now() - startTime;
            getPersonDuration.add(duration);
            
            check(response, {
                'GET /persons/{id} status is 200': (r) => r.status === 200,
                'GET /persons/{id} has correct data': (r) => {
                    try {
                        const body = r.json();
                        return body && body.first_name === testData.first_name;
                    } catch (e) {
                        return false;
                    }
                }
            });
            
            errorRate.add(response.status !== 200);
            
            sleep(0.5);
        });
        
        // Group 4: Test DELETE person
        group('DELETE Person', function() {
            const startTime = Date.now();
            const response = http.del(`${baseUrl}/persons/${createdPersonId}`);
            const duration = Date.now() - startTime;
            deletePersonDuration.add(duration);
            
            check(response, {
                'DELETE /persons/{id} status is 204': (r) => r.status === 204
            });
            
            errorRate.add(response.status !== 204);
            
            if (response.status === 204) {
                console.log(`🗑️ Deleted person with ID: ${createdPersonId}`);
            }
            
            sleep(0.5);
        });
    }
    
    // Random sleep between iterations
    sleep(Math.random() * 2 + 1);
}

export function teardown(data) {
    console.log('🏁 Test execution completed');
    console.log('📈 View Grafana dashboard at: http://localhost:3000');
    console.log('🔑 Login: admin/admin');
}