import http from 'k6/http';
import { check } from 'k6';

export class HttpClient {
    constructor(baseUrl) {
        this.baseUrl = baseUrl;
        this.headers = { 'Content-Type': 'application/json' };
    }

    setAuthToken(token) {
        this.headers['Authorization'] = `Bearer ${token}`;
    }

    get(endpoint, expectedStatus = 200) {
        const res = http.get(`${this.baseUrl}${endpoint}`, { headers: this.headers });
        this._validate(res, expectedStatus, 'GET', endpoint);
        return res;
    }

    post(endpoint, payload, expectedStatus = 201) {
        const res = http.post(`${this.baseUrl}${endpoint}`, JSON.stringify(payload), { headers: this.headers });
        this._validate(res, expectedStatus, 'POST', endpoint);
        return res;
    }

    delete(endpoint, expectedStatus = 204) {
        const res = http.del(`${this.baseUrl}${endpoint}`, null, { headers: this.headers });
        this._validate(res, expectedStatus, 'DELETE', endpoint);
        return res;
    }

    _validate(res, expectedStatus, method, endpoint) {
        console.log("res.timings.duration :::: "+res.timings.duration);
        check(res, {
            [`${method} ${endpoint}: status ${expectedStatus}`]: (r) => r.status === expectedStatus,
            [`${method} ${endpoint}: response time < 4s`]: (r) => r.timings.duration < 4
        });
    }
}