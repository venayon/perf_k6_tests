import papaparse from 'https://jslib.k6.io/papaparse/5.1.1/index.js';
import {SharedArray} from 'k6/data';

/**
 * DataProvider - Manages test data from CSV or generated sources
 * Responsibility: Provide consistent test data across test iterations
 */
export class DataProvider {
    constructor(source, csvPath) {
        this.source = source;
        this.data = source === 'csv' ? this._loadCsv(csvPath) : null;
        this.generator = new DataGenerator();
    }

    /**
     * Load CSV data using SharedArray for memory efficiency
     * @param {string} path - Path to CSV file
     * @returns {SharedArray} Parsed CSV data
     */
    _loadCsv(path) {
        return new SharedArray('csvData', function () {
            return papaparse.parse(open(path), {header: true}).data;
        });
    }

    /**
     * Get test data by index
     * @param {number} index - Data index (typically VU number)
     * @returns {Object} Test data object
     */
    getData(index) {
        return this.source === 'csv'
            ? this.data[index % this.data.length]
            : this.generator.generate(index);
    }
}

/**
 * DataGenerator - Generates realistic test data
 * Uses native JavaScript for random data generation
 */
class DataGenerator {
    constructor() {
        this.counter = 0;
        this.syllables = "ba,be,bi,bo,bu,ca,ce,ci,co,cu,da,de,di,do,du,ra,re,ri,ro,ru,la,le,li,lo,lu,ma,me,mi,mo,mu".split(',');
        this.letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    }

    _generateAddressLines() {
        return [
            `${this._rnd(1, 9999)} ${this._genName(2, 3)} ${this._genName(2, 3)} Street`,
            `Unit ${this._rnd(1, 500)}-${this.letters[this._rnd(0, 25)]}`
        ];
    }


    /**
     * Generate complete test data record
     * @param {number} seed - Seed for reproducible data
     * @returns {Object} Generated test data
     *
     */
    generate(seed) {
        this.counter = seed;
        const token = this._genToken();
        const firstName = this._genName(2, 4);
        const lastName = this._genName(2, 5);

        return {
            first_name: firstName,
            last_name: lastName,
            dob: this._genDate(1940, 2005),

            address: {
                id: `addr_${token}`,
                uprn: this.counter,
                address: {

                    lines: this._generateAddressLines(),
                    town: this._genName(2, 4),
                    county: this._genName(2, 4),
                    postcode: this._genPostcode(),
                    subdivision: {
                        code: "GB-SCT",
                        name: "United Kingdom"
                    },

                    country: {
                        code: "GB",
                        name: "United Kingdom"
                    }
                },
                localCustodian: {
                    code: this._rnd(1000, 9999),
                    name: `${this._genName(2, 4)} Council`
                },
                location: [
                    this._rndFloat(-4.5, -3.9, 6), // longitude
                    this._rndFloat(55.7, 56.1, 6) // latitude
                ],
                language: "en"
            }
        };

    }

    /**
     * Generate random integer between min and max (inclusive)
     * @private
     */
    _rnd(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    /**
     * Generate random float with specified precision
     * @private
     */
    _rndFloat(min, max, precision = 6) {
        return +(Math.random() * (max - min) + min).toFixed(precision);
    }

    /**
     * Pick random element from array
     * @private
     */
    _pick(arr) {
        return arr[this._rnd(0, arr.length - 1)];
    }

    /**
     * Generate random name from syllables
     * @private
     */
    _genName(minSyllables = 2, maxSyllables = 4) {
        let name = "";
        const syllableCount = this._rnd(minSyllables, maxSyllables);
        for (let i = 0; i < syllableCount; i++) {
            name += this._pick(this.syllables);
        }
        return name.charAt(0).toUpperCase() + name.slice(1);
    }

    /**
     * Generate random date in YYYY-MM-DD format
     * @private
     */
    _genDate(startYear = 1940, endYear = 2005) {
        const year = this._rnd(startYear, endYear);
        const month = this._rnd(1, 12);
        const day = this._rnd(1, 28);
        return `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
    }

    /**
     * Generate UK-style postcode
     * @private
     */
    _genPostcode() {
        return `${this._pick(this.letters)}${this._rnd(1, 9)}${this._pick(this.letters)} ${this._rnd(1, 9)}${this._pick(this.letters)}${this._pick(this.letters)}`;
    }

    /**
     * Generate unique token
     * @private
     */
    _genToken() {
        return Date.now().toString(36) +
            Math.random().toString(36).slice(2) +
            (++this.counter).toString(36);
    }
}
