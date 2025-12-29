/**
 * K6 Performance Test Suite - Main Entry Point
 *
 * Architecture Pattern: Test Runner (similar to JUnit Runner)
 * - TestSuite: Manages test lifecycle and execution
 * - JourneyRegistry: Discovers and registers test journeys
 * - ExecutionContext: Provides test fixtures and dependencies
 */

import { config } from './config/config.js';
import { DataProvider } from './utils/dataProvider.js';
import { HttpClient } from './utils/httpClient.js';
import { PersonDataJourney } from './journeys/personDataJourney.js';
import { group } from 'k6';

/**
 * K6 Test Options Configuration
 * Similar to JUnit @Test annotations and test suite configuration
 */
export let options = {
    vus: __ENV.VUS || 1,
    duration: __ENV.DURATION || '1s',
    thresholds: {
        http_req_duration: ['p(95)<2000'],      // 95th percentile < 2s
        http_req_failed: ['rate<0.1'],          // Error rate < 10%
        'http_req_duration{journey:*}': ['p(95)<2000']  // Per-journey metrics
    },
    tags: {
        test_suite: 'api_performance',
        environment: __ENV.TEST_ENV || 'dev'
    }
};

// Configure InfluxDB output for Grafana dashboards
if (config.influxDb.url) {
    options.ext = {
        loadimpact: {
            projectID: 3525134,
            name: 'API Performance Test'
        }
    };
}

/**
 * ExecutionContext - Provides test fixtures and dependencies
 * Similar to JUnit @BeforeClass setup
 * Responsibility: Initialize and manage shared test resources
 */
class ExecutionContext {
    constructor() {
        this.dataProvider = null;
        this.clients = {};
    }

    /**
     * Initialize test context before execution
     * @returns {ExecutionContext} Configured context instance
     */
    setup() {
        this._initializeDataProvider();
        this._initializeHttpClients();
        return this;
    }

    /**
     * Initialize data provider based on configuration
     * @private
     */
    _initializeDataProvider() {
        this.dataProvider = new DataProvider(config.dataSource, config.csvPath);
        console.log(`Data Provider initialized: ${config.dataSource} source`);
    }

    /**
     * Initialize HTTP clients for each API base URL
     * @private
     */
    _initializeHttpClients() {
        Object.entries(config.baseUrls).forEach(([name, url]) => {
            this.clients[name] = new HttpClient(url);
        });
        console.log(`HTTP Clients initialized: ${Object.keys(this.clients).join(', ')}`);
    }

    /**
     * Get configured data provider
     * @returns {DataProvider}
     */
    getDataProvider() {
        return this.dataProvider;
    }

    /**
     * Get HTTP clients map
     * @returns {Object} Map of service name to HttpClient
     */
    getClients() {
        return this.clients;
    }
}

/**
 * JourneyRegistry - Discovers and manages test journeys
 * Similar to JUnit test discovery and @Test method registration
 * Responsibility: Journey lifecycle management and discovery
 */
class JourneyRegistry {
    constructor(context) {
        this.context = context;
        this.journeys = new Map();
    }

    /**
     * Register a journey for execution
     * @param {string} name - Unique journey identifier
     * @param {Function} JourneyClass - Journey class constructor
     * @returns {JourneyRegistry} For method chaining
     */
    register(name, JourneyClass) {
        const journey = new JourneyClass(
            name,
            this.context.getClients(),
            this.context.getDataProvider()
        );
        this.journeys.set(name, journey);
        return this;
    }

    /**
     * Get journey by name
     * @param {string} name - Journey identifier
     * @returns {BaseJourney|undefined}
     */
    get(name) {
        return this.journeys.get(name);
    }

    /**
     * Get all registered journeys
     * @returns {Array<BaseJourney>}
     */
    getAll() {
        return Array.from(this.journeys.values());
    }

    /**
     * Get all journey names
     * @returns {Array<string>}
     */
    getNames() {
        return Array.from(this.journeys.keys());
    }

    /**
     * Check if journey exists
     * @param {string} name - Journey identifier
     * @returns {boolean}
     */
    has(name) {
        return this.journeys.has(name);
    }
}

/**
 * TestSuite - Main test orchestrator
 * Similar to JUnit test runner
 * Responsibility: Test selection, validation, and execution
 */
class TestSuite {
    constructor(registry, journeyFilter) {
        this.registry = registry;
        this.journeyFilter = journeyFilter;
        this.selectedJourneys = [];
    }

    /**
     * Initialize test suite - select and validate journeys
     * Similar to JUnit @BeforeClass
     */
    initialize() {
        this._selectJourneys();
        this._validateSelection();
        this._logTestPlan();
    }

    /**
     * Select journeys based on filter
     * @private
     */
    _selectJourneys() {
        if (this.journeyFilter === 'all') {
            this.selectedJourneys = this.registry.getAll();
        } else {
            const journey = this.registry.get(this.journeyFilter);
            if (journey) {
                this.selectedJourneys = [journey];
            }
        }
    }

    /**
     * Validate journey selection
     * @private
     * @throws {Error} If journey not found
     */
    _validateSelection() {
        if (this.selectedJourneys.length === 0) {
            const available = this.registry.getNames().join(', ');
            throw new Error(
                `❌ Journey '${this.journeyFilter}' not found.\n` +
                `Available journeys: ${available}\n` +
                `Use --env JOURNEY=<name> or --env JOURNEY=all`
            );
        }
    }

    /**
     * Log test execution plan
     * @private
     */
    _logTestPlan() {
        console.log('='.repeat(60));
        console.log('🚀 K6 Performance Test Suite');
        console.log('='.repeat(60));
        console.log(`Environment: ${options.tags.environment}`);
        console.log(`Virtual Users: ${options.vus}`);
        console.log(`Duration: ${options.duration}`);
        console.log(`Journey Filter: ${this.journeyFilter}`);
        console.log(`Selected Journeys: ${this.selectedJourneys.map(j => j.name).join(', ')}`);
        console.log('='.repeat(60));
    }

    /**
     * Execute all selected journeys
     * Similar to JUnit @Test method execution
     * @param {number} vuIndex - Virtual user index
     */
    run(vuIndex) {
        this.selectedJourneys.forEach(journey => {
            this._executeJourney(journey, vuIndex);
        });
    }

    /**
     * Execute single journey with error handling
     * @private
     * @param {BaseJourney} journey - Journey to execute
     * @param {number} vuIndex - Virtual user index
     */
    _executeJourney(journey, vuIndex) {
        group(journey.name, () => {
            try {
                journey.execute(vuIndex);
            } catch (error) {
                console.error(`❌ Journey '${journey.name}' failed for VU ${vuIndex}:`, error.message);
                throw error; // Re-throw to mark test as failed
            }
        });
    }
}

// =============================================================================
// TEST SUITE SETUP (Similar to JUnit Suite Configuration)
// =============================================================================

/**
 * Setup phase - Initialize execution context and registry
 */
const context = new ExecutionContext().setup();
const registry = new JourneyRegistry(context);

/**
 * Register test journeys here
 * Add new journeys by calling registry.register(name, JourneyClass)
 *
 * Example:
 *   registry.register('UserRegistration', UserRegistrationJourney)
 *           .register('Checkout', CheckoutJourney)
 *           .register('ReturnOrder', ReturnOrderJourney);
 */
registry
    .register('PersonDataJourney', PersonDataJourney);
// .register('Checkout', CheckoutJourney)
// .register('ReturnOrder', ReturnOrderJourney);

/**
 * Initialize test suite with journey filter
 */
const testSuite = new TestSuite(registry, config.journey);
testSuite.initialize();

// =============================================================================
// TEST EXECUTION (K6 Entry Point)
// =============================================================================

/**
 * Default function - K6 test execution entry point
 * Similar to JUnit test runner calling @Test methods
 * Called once per iteration per virtual user
 */
export default function() {
    testSuite.run(__ITER);
}

/**
 * Setup function - Called once before test starts
 * Similar to JUnit @BeforeAll
 */
export function setup() {
    console.log('✅ Test setup complete');
    return { startTime: new Date().toISOString() };
}

/**
 * Teardown function - Called once after test completes
 * Similar to JUnit @AfterAll
 * @param {Object} data - Data returned from setup()
 */
export function teardown(data) {
    console.log('='.repeat(60));
    console.log('✅ Test execution complete');
    console.log(`Started at: ${data.startTime}`);
    console.log(`Completed at: ${new Date().toISOString()}`);
    console.log('='.repeat(60));
}
